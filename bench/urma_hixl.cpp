// Ascend 950DT, HIXL 9.2.1. A single process starts two engines on devices 0 and 1.
// The DDR engine binds the card opposite the measured HBM and registers only MEM_HOST.
// The loopback connection is for control, not a transport fallback.
#include <acl/acl.h>
#include <hixl/hixl.h>
#include <array>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <stdexcept>
#include <string>
#include <vector>

namespace {
constexpr size_t capacity = 64u << 20;
constexpr int deadlineMs = 15000;
using Clock = std::chrono::steady_clock;
using Config = std::map<hixl::AscendString, hixl::AscendString>;

void check(int64_t status, const char *operation) {
    if (status != 0) {
        const char *reason = aclGetRecentErrMsg();
        std::fprintf(stderr, "%s failed (%lld) %s\n", operation,
                     static_cast<long long>(status), reason ? reason : "");
        throw std::runtime_error("benchmark aborted");
    }
}
#define CHECK(call) check((call), #call)

class Endpoint {
public:
    const std::string place;
    const int device;
    const bool host;
    const hixl::AscendString name;
    hixl::Hixl engine;
    aclrtContext ctx = nullptr;
    void *ptr = nullptr;
    hixl::MemHandle handle = nullptr;
    bool initialized = false;
    Endpoint(std::string label, int id, int port)
        : place(label), device(id), host(label == "ddr"),
          name(("127.0.0.1:" + std::to_string(port)).c_str()) {}
    void init(const Config &options) {
        CHECK(aclrtSetDevice(device));
        CHECK(aclrtGetCurrentContext(&ctx));
        CHECK(engine.Initialize(name, options));
        initialized = true;
        current();
        if (host) {
            CHECK(aclrtMallocHost(&ptr, capacity));
            std::memset(ptr, 0, capacity);
        } else {
            CHECK(aclrtMalloc(&ptr, capacity, ACL_MEM_MALLOC_NORMAL_ONLY));
        }
        hixl::MemDesc desc{};
        desc.addr = reinterpret_cast<uintptr_t>(ptr);
        desc.len = capacity;
        CHECK(engine.RegisterMem(desc, host ? hixl::MEM_HOST : hixl::MEM_DEVICE, handle));
    }
    void current() { CHECK(aclrtSetCurrentContext(ctx)); }
    void prepare(const uint8_t *src, size_t bytes) {
        current();
        if (host) std::memcpy(ptr, src, bytes);
        else CHECK(aclrtMemcpy(ptr, capacity, src, bytes, ACL_MEMCPY_HOST_TO_DEVICE));
    }
    void verify(const uint8_t *expected, uint8_t *scratch, size_t bytes) {
        current();
        if (host) std::memcpy(scratch, ptr, bytes);
        else CHECK(aclrtMemcpy(scratch, capacity, ptr, bytes, ACL_MEMCPY_DEVICE_TO_HOST));
        if (std::memcmp(scratch, expected, bytes) != 0)
            throw std::runtime_error("destination byte check failed");
    }
    ~Endpoint() {
        if (ctx) aclrtSetCurrentContext(ctx);
        if (handle) engine.DeregisterMem(handle);
        if (initialized) engine.Finalize();
        if (ptr) {
            if (host) aclrtFreeHost(ptr);
            else aclrtFree(ptr);
        }
    }
};

void measure(Endpoint &local, Endpoint &peer, hixl::TransferOp op, bool probe) {
    const bool write = op == hixl::WRITE;
    Endpoint &src = write ? local : peer;
    Endpoint &dst = write ? peer : local;
    std::vector<uint8_t> data(capacity), scratch(capacity);
    std::vector<hixl::TransferOpDesc> ops(1);
    ops[0].local_addr = reinterpret_cast<uintptr_t>(local.ptr);
    ops[0].remote_addr = reinterpret_cast<uintptr_t>(peer.ptr);
    for (size_t bytes = 64; bytes <= capacity; bytes *= 4) {
        // Probe the same sizes as the timed run.
        ops[0].len = bytes;
        std::array<long long, 101> samples{};
        for (int phase = 0; phase < 2; ++phase) {
            const unsigned salt = (write ? 53u : 19u) + 113u * phase;
            for (size_t i = 0; i < bytes; ++i)
                data[i] = static_cast<uint8_t>(1u + ((i * 37u) ^ (i >> 8) ^ (i >> 16) ^ salt) % 255u);
            std::memset(scratch.data(), 0, bytes);
            src.prepare(data.data(), bytes);
            dst.prepare(scratch.data(), bytes);
            local.current();
            const size_t count = probe ? 1 : (phase ? samples.size() : 8);
            for (size_t i = 0; i < count; ++i) {
                auto t0 = Clock::now();
                const auto status = local.engine.TransferSync(peer.name, op, ops, deadlineMs);
                auto t1 = Clock::now();
                check(status, "HIXL TransferSync");
                if (phase)
                    samples[i] = std::chrono::duration_cast<std::chrono::nanoseconds>(t1 - t0).count();
            }
            dst.verify(data.data(), scratch.data(), bytes);
        }
        std::printf("%s,urma,hixl,%s,%s,%zu,%s", probe ? "PROBE" : "SAMPLE",
                    src.place.c_str(), dst.place.c_str(), bytes, write ? "WRITE" : "READ");
        if (!probe) for (auto t : samples) std::printf(",%lld", t);
        std::puts("");
        std::fflush(stdout);
    }
}
int id(const std::string &p) {
    return p == "npu0" ? 0 : p == "npu1" ? 1 : p == "ddr" ? -1 : -2;
}
void run(std::string a, std::string b, int port, std::string mode, bool probe) {
    const bool ddr = a == "ddr" || b == "ddr";
    const char *cfg = ddr
        ? R"({"comm_resource_config.protocol_desc":["ub_ctp:device","ub_ctp:host"]})"
        : R"({"comm_resource_config.protocol_desc":["ub_ctp:device"]})";
    const Config options{{hixl::OPTION_GLOBAL_RESOURCE_CONFIG, cfg}};
    Endpoint peer(b, b == "ddr" ? 1 - id(a) : id(b), port);
    Endpoint local(a, a == "ddr" ? 1 - id(b) : id(a), port + 1);
    std::fprintf(stderr, "Initiator %s (engine %d), target %s (engine %d), %s\n",
                 a.c_str(), local.device, b.c_str(), peer.device, cfg);
    peer.init(options);
    local.init(options);
    local.current();
    CHECK(local.engine.Connect(peer.name, deadlineMs));
    try {
        if (mode != "read") measure(local, peer, hixl::WRITE, probe);
        if (mode != "write") measure(local, peer, hixl::READ, probe);
    } catch (...) {
        aclrtSetCurrentContext(local.ctx);
        local.engine.Disconnect(peer.name, deadlineMs);
        throw;
    }
    local.current();
    CHECK(local.engine.Disconnect(peer.name, deadlineMs));
}
} // namespace

int main(int argc, char **argv) {
    if (argc < 4 || argc > 6) {
        std::fprintf(stderr, "Usage: %s LOCAL PEER PORT [both|read|write] [probe]\n", argv[0]);
        return 2;
    }
    const std::string a = argv[1], b = argv[2], mode = argc >= 5 ? argv[4] : "both";
    char *end = nullptr;
    const auto port = std::strtol(argv[3], &end, 10);
    if (id(a) < -1 || id(b) < -1 || a == b || *end || port < 1024 || port > 65534 ||
        (mode != "both" && mode != "read" && mode != "write") ||
        (argc == 6 && std::strcmp(argv[5], "probe"))) return 2;
    if (aclInit(nullptr) != ACL_SUCCESS) return 1;
    int rc = 0;
    try { run(a, b, static_cast<int>(port), mode, argc == 6); }
    catch (const std::exception &e) { std::fprintf(stderr, "%s\n", e.what()); rc = 1; }
    for (int i : {0, 1}) if (aclrtResetDevice(i) != ACL_SUCCESS) rc = 1;
    if (aclFinalize() != ACL_SUCCESS) rc = 1;
    return rc;
}
