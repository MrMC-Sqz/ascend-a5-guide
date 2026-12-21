// 昇腾 A5 图解，第 16–17 章。以 Linux 的 CANN 9.2.1 接口为例。
// 在已安装 toolkit 的服务器上编译。下列目录以手册里的机器为例。
// source /usr/local/Ascend/cann/set_env.sh
// SDK=/usr/local/Ascend/cann/aarch64-linux
// g++ -std=c++17 inspect_a5.cpp -I"$SDK/include" -L"$SDK/lib64" -lascendcl -o inspect_a5
// ./inspect_a5                 # 查询可见设备的基本属性
// ./inspect_a5 --host-map     # 另在逻辑设备 0 创建临时上下文，查询 Host 映射能力
// 不提交算子，不发起传输。创建上下文仍会暂时使用设备资源。
#include <acl/acl_rt.h>
#include <cstdint>
#include <cstring>
#include <iostream>

bool success(const char* step, aclError rc)
{
    if (rc == ACL_SUCCESS) return true;
    std::cerr << step << " failed, rc = " << rc << '\n';
    return false;
}

bool showProperties(uint32_t device)
{
    // 数字枚举随头文件解释。主机连接类型和卡间可达性要分开查。
    const struct { const char* name; aclrtDevAttr key; } fields[] = {
        {"AI CPU", ACL_DEV_ATTR_AICPU_CORE_NUM},
        {"Cube", ACL_DEV_ATTR_CUBE_CORE_NUM},
        {"Vector", ACL_DEV_ATTR_VECTOR_CORE_NUM},
        {"UB per Vector (available bytes)", ACL_DEV_ATTR_UBUF_PER_VECTOR_CORE},
        {"L2 (bytes)", ACL_DEV_ATTR_L2_CACHE_SIZE},
        {"Host connection", ACL_DEV_ATTR_HD_CONNECT_TYPE},
        {"Architecture", ACL_DEV_ATTR_NPU_ARCH}
    };
    bool ok = true;
    std::cout << "NPU " << device << '\n';
    for (const auto& f : fields) {
        int64_t value = 0;
        if (!success(f.name, aclrtGetDeviceInfo(device, f.key, &value))) {
            ok = false;
            continue;
        }
        std::cout << "  " << f.name << " = " << value;
        if (f.key == ACL_DEV_ATTR_HD_CONNECT_TYPE && value == ACL_HOST_DEVICE_CONNECT_TYPE_UB)
            std::cout << " (UB)";
        std::cout << '\n';
    }
    return ok;
}

bool showHostMap()
{
    aclrtContext ctx = nullptr;
    if (!success("aclrtCreateContext", aclrtCreateContext(&ctx, 0))) return false;
    const struct { const char* name; aclrtHacType type; } engines[] = {
        {"STARS", ACL_RT_HAC_TYPE_STARS}, {"AICPU", ACL_RT_HAC_TYPE_AICPU},
        {"AIC", ACL_RT_HAC_TYPE_AIC}, {"AIV", ACL_RT_HAC_TYPE_AIV},
        {"PCIEDMA", ACL_RT_HAC_TYPE_PCIEDMA}, {"RDMA", ACL_RT_HAC_TYPE_RDMA},
        {"SDMA", ACL_RT_HAC_TYPE_SDMA}, {"DVPP", ACL_RT_HAC_TYPE_DVPP},
        {"UDMA", ACL_RT_HAC_TYPE_UDMA}, {"CCU", ACL_RT_HAC_TYPE_CCU}
    };
    std::cout << "NPU 0 access to registered Host memory\n";
    bool ok = true;
    for (const auto& e : engines) {
        // rc 表示本次 API 调用的成败，cap 才是该引擎的能力。
        aclrtHostMemMapCapability cap{};
        const auto rc = aclrtHostMemMapCapabilities(0, e.type, &cap);
        if (!success(e.name, rc)) {
            ok = false;
            continue;
        }
        std::cout << "  " << e.name << " = " << static_cast<int>(cap) << '\n';
    }
    return success("aclrtDestroyContext", aclrtDestroyContext(ctx)) && ok;
}

int main(int argc, char** argv)
{
    const bool hostMap = argc == 2 && std::strcmp(argv[1], "--host-map") == 0;
    if (argc != 1 && !hostMap) {
        std::cerr << "Usage: inspect_a5 [--host-map]\n";
        return 2;
    }
    if (!success("aclInit", aclInit(nullptr))) return 1;
    uint32_t count = 0;
    bool ok = success("aclrtGetDeviceCount", aclrtGetDeviceCount(&count));
    if (ok) {
        std::cout << "Visible devices = " << count << '\n';
        for (uint32_t id = 0; id < count; ++id) ok = showProperties(id) && ok;
        if (count >= 2) {
            int32_t peer = 0;
            if (success("aclrtDeviceCanAccessPeer", aclrtDeviceCanAccessPeer(&peer, 0, 1)))
                std::cout << "Peer capability 0 -> 1 = " << peer << '\n';
            else ok = false;
        }
        if (hostMap) {
            if (count > 0) ok = showHostMap() && ok;
            else { std::cerr << "No visible NPU for --host-map\n"; ok = false; }
        }
    }
    return success("aclFinalize", aclFinalize()) && ok ? 0 : 1;
}
