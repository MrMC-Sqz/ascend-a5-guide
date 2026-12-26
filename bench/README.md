# 0、1 卡的搬运实测

[打开性能实验室](https://mrmc-sqz.github.io/ascend-a5-guide/#performance) · [汇总表](summary.csv) · [每次耗时](samples.csv) · [主机诊断](trace.csv) · [卡间诊断](pair.csv)

这组实验回答一个具体问题。程序在一台昇腾 950DT 服务器上发起一笔搬运，等到可以发下一笔，一共过去了多久？所有数值来自 2026-12-25 的复测，程序选用的用户设备 ID 为 0、1。每次只测一条通路。网页离线读取这批结果。

> **先看比较边界**　这里的 URMA、UBMem 和 HIXL 数据使用了不同的入口 API、发起方、执行引擎和计时范围。它们用于解释数据路径和实验方法，不能直接当成协议性能排名。只有计时边界、数据方向、内存分配和完成条件一致时，数值才适合放在同一组比较。

## 版本和证据矩阵

| 项目 | 本次记录 | 证据状态 |
| --- | --- | --- |
| 设备 | 昇腾 950DT，用户设备 0、1 | 实机 |
| CANN | 9.2.1 | 实机 |
| HIXL | 固定提交 `1cdc56e1` | 源码与实机诊断 |
| Driver | 固定提交 `44955dd9` | 源码与实机诊断 |
| SHMEM | 固定提交 `21f67933` | 源码核对，未逐次采集硬件轨迹 |
| 测试方式 | 单通路、同步调用、101 次样本或官方 runner 5 次 | 实验方法 |

网页中的结论分别使用“实机”“源码”“架构推演”和“假设模型”标记。实机结果只适用于上表设备、软件版本和测试条件。源码链接固定到提交号，避免后续分支变化悄悄改变结论。

## 先分清数据方向和发起方

箭头始终指向接收数据的内存。WRITE 由源端发起，READ 由目标端发起。主机发起的写和 NPU 发起的读，可以把同一份数据送到同一片 HBM。

| 数据方向 | URMA 路径和计时边界 | UBMem 路径和计时边界 |
| --- | --- | --- |
| DDR → HBM 0 或 1 | CPU 发起 WRITE，同步 `aclrtMemcpy` 调用到返回 | 目标卡 AIV 读映射 DDR，写本地 HBM |
| HBM 0 或 1 → DDR | CPU 发起 READ，同步 `aclrtMemcpy` 调用到返回 | 源卡 AIV 读本地 HBM，写映射 DDR |
| HBM 0 → 1 或 1 → 0 | 源卡侧 WRITE 或目标卡侧 READ，计时覆盖 `Hixl::TransferSync` 整次调用 | 源卡 AIV 读本地 HBM，写对端映射 |

两种 UBMem 配置都从主机发起核函数开始计时，计到 `aclrtSynchronizeStream` 返回。`aiv1` 只使用一颗向量核。`aiv16` 使用 `min(16, bytes / 32)` 颗，所以 64 B 和 256 B 分别只用 2 颗和 8 颗。各核处理互不重叠的一段，先由 MTE2 读到核内 Unified Buffer，等事件完成，再由 MTE3 写出，分块上限 64 KiB。这里的 UBMem 是对映射内存访问方式的简称。

## 怎样知道走了哪条通路

- **主机 URMA**　`aclrtMemcpy` 接口没有强制指定后端。主机缓冲区用 `aclrtMallocHost` 分配。独立进程用同一接口、方向和大小开驱动调试日志。只统计 `PROBE_BEGIN` 和 `PROBE_END` 之间的单次调用，排除准备和校验时的拷贝。[trace.py](trace.py) 检查 44 段均有 `svm_urma_chan_submit` 与 `Svm_fill_jfs_info`。CSV 中的两个计数是日志匹配行数，不可解释为硬件操作次数。方向取自主机视角，见 [UB 同步拷贝源码](https://gitcode.com/cann/driver/blob/44955dd9fd6c151f9ddf03613756b9387b7bc1fa/src/ascend_hal/svm/v3/op/ub_adapt/svm_ub_memcpy.c#L43) 和 [Jetty 请求构造](https://gitcode.com/cann/driver/blob/44955dd9fd6c151f9ddf03613756b9387b7bc1fa/src/ascend_hal/svm/v3/urma_adapt/urma_jetty/svm_urma_jetty.c#L288)。计时程序保守输出 `baseline,aclrt,COPY`，汇总脚本核对诊断后才将其归为 `urma,svm`。
- **卡间 URMA**　[urma_hixl.cpp](urma_hixl.cpp) 在单进程中创建两个引擎，各自注册 HBM，仅启用 `ub_ctp:device`。设备 HBM 使用 `ACL_MEM_MALLOC_HUGE_ONLY`，这是 CANN HIXL 设备示例采用的分配方式。回环端口用于控制面。独立诊断检查 [HIXL 端点匹配](https://gitcode.com/cann/hixl/blob/1cdc56e1cc2cc477cd62ac114741ef2cd282dfed/src/hixl/engine/endpoint_matcher.cc#L73) 的 `ub_ctp / device / UB_D2D` 和 [BatchTransferDeviceSync](https://gitcode.com/cann/hixl/blob/1cdc56e1cc2cc477cd62ac114741ef2cd282dfed/src/hixl/cs/hixl_cs_client.cc#L933) 完成记录。`is_get=0` 为 WRITE，`is_get=1` 为 READ。每点两次探测，各一次校验。[check_pair.py](check_pair.py) 逐点检查共 44 项。发布版探测循环已从最初的 1 MiB 单点扩展到全部 11 档，正式计时逻辑相同。
- **UBMem**　[mapped_bench.asc](mapped_bench.asc) 对 DDR 查询 AIV 映射支持，调用 `aclrtHostRegisterV2`、`aclrtHostGetDevicePointer`。跨卡时先确认 PeerAccess 能力并双向开启，用 `ACL_MEM_MALLOC_HUGE_FIRST_P2P` 分配 HBM。核函数对设备可访问的地址执行 `AscendC::DataCopy`。只有初始化和读回校验在计时外使用常规拷贝。

**未收录的测试**　主机与设备混合端点的 HIXL 探测建链超时，四条主机方向均采用单独验证的同步拷贝分支。卡间额外测试了目标卡 AIV 主动读对端 HBM，两张卡作发起方时均在 64 KiB 出现内容不一致。两轮全部排除，包括较小的点。跨卡 UBMem 曲线全部来自通过双向校验的源端写。以上现象局限于本次程序和环境，原因未确定，不能据此断言硬件不支持这些操作。

## 数值怎样得到

- 昇腾 950DT，CANN 9.2.1。本次完整复测未设置 `A5_CPUS`，主机线程由系统调度，未锁频，未清缓存，复用同一组地址。采样前检查两张卡均无其他运行进程。若要复现固定亲和性，应显式设置 `A5_CPUS` 并把它记录在实验结果中。
- 数据量从 64 B 到 64 MiB，每次乘 4，共 11 档。每个配置先预热 8 次，再取 101 个独立的同步调用耗时。两个阶段更换源数据图案并清空目标，在各阶段结束后全量逐字节比较。没有逐次在计时区内做校验。
- 主机 `steady_clock` 记录纳秒。分配、注册、建链、数据准备、读回校验、资源释放和单独的诊断轮都不计时。正式计时关闭调试日志。诊断说明相同配置选择的通路，未逐次跟踪计时调用或采集硬件计数器。
- 101 个用时升序排列，P50 取第 51 个，P95 取第 96 个。纳秒除以 1,000 得微秒。有效带宽按单份载荷字节数除以 P50 纳秒数，结果为十进制 GB/s。无异常值剔除、插值或读写流量加倍。
- 4 个主机方向各 3 组，2 个卡间方向各 4 组，共 20 组 × 11 档 × 101 次 = 22,220 个计时值。`samples.csv` 中 `ns_001` 至 `ns_101` 保留原采样顺序。网页数据由这些计时值生成。

> 下面的数字属于“单次同步调用”组。官方批量和单 descriptor 数据在后文单独说明，不与这组数字混合。

复测后，0 卡向 1 卡写入 1 MiB 时，HIXL 中位耗时 71.18 µs，有效带宽为 14.73 GB/s。16 AIV 映射写入为 44.59 µs，对应 23.52 GB/s。换成 4 MiB，HIXL 为 31.06 GB/s，16 AIV 为 43.60 GB/s。HIXL 16 MiB 为 45.06 GB/s，64 MiB 为 50.58 GB/s。此前 64 MiB 约 10 GB/s 的曲线来自设备缓冲区使用 `ACL_MEM_MALLOC_NORMAL_ONLY` 的旧测试，复测改用 HIXL 官方示例采用的 `ACL_MEM_MALLOC_HUGE_ONLY` 后消失。它说明页分配策略会改变端到端结果，不能把旧曲线解释成链路在大包时只有 10 GB/s。这里比较的是具体软件栈、分配策略和单请求的完成速度，不能直接推算物理链路峰值或多请求并发吞吐。

## 官方 HIXL benchmark 口径复测

页面里的“官方口径”数据集来自同一台 A5 实机上的固定提交 HIXL `comm_benchmark`。这里选择 `transport=ub`，因为它使用 HIXL 的 UB LocalCommRes，和本教程的设备侧 UB 通路对应。官方 runner 的 `TransferOneBlockStep` 会把固定总量拆成多个 `TransferOpDesc`，再在一次 `TransferSync` 中提交。

固定参数如下。

- `memory=device`，`remote_memory=device`，两方向均为 `op=write`，也就是 NPU0 → NPU1 和 NPU1 → NPU0 的 D2rD。
- `transfer_size=1G`，`buffer_size=1G`，`loops=5`。
- `block_sizes=16K,128K,512K,1M,4M,16M,64M,1G`。对应 descriptor 批量为 65536、8192、2048、1024、256、64、16、1。
- 每个点的带宽是 5 次完整 `TransferSync` 的官方 runner 平均值。`avg_latency_us` 是官方结果里的兼容字段。源码把它写成 `time_us / trans_num`，因此这里把它解释为单个 descriptor 的平均耗时，不能当作 P95。

完整 16 点见 [official_ub_summary.csv](official_ub_summary.csv)。官方结果的 `consistency` 为 `not_checked`，这组数据用于吞吐和耗时比较，没有把它宣称为逐字节校验结果。

为了和页面原来的单次 HIXL 实测直接对照，又按同一官方 runner 增加了 [official_ub_single_descriptor.csv](official_ub_single_descriptor.csv)。这组数据保持 `transport=ub`、`buffer_size=1 GiB`、`loops=5` 和设备方向不变，每档令 `transfer_size=block_size`，所以每次 `TransferSync` 只提交 1 个 descriptor。比如 128 KiB 点的总量就是 128 KiB，descriptor 批量是 1。

两组数据的含义可以这样读。批量官方口径里，`block_size` 是每个 descriptor 的块大小，`transfer_size` 是一次 `TransferSync` 的总量，descriptor 批量为 `transfer_size ÷ block_size`。单 descriptor 对照里，`block_size = transfer_size`，descriptor 批量固定为 1。64 MiB 前向第一次尝试遇到端口占用，16 KiB 反向第一次尝试遇到设备资源初始化失败，两个失败点都被排除并用新端口重跑。官方重跑没有设置 `A5_CPUS`，所以主机线程亲和性由系统调度。

官方源码对应关系。

- [benchmark README](https://gitcode.com/cann/hixl/blob/1cdc56e1cc2cc477cd62ac114741ef2cd282dfed/benchmarks/README.md)
- [TransferOneBlockStep 与 TransferSync](https://gitcode.com/cann/hixl/blob/1cdc56e1cc2cc477cd62ac114741ef2cd282dfed/benchmarks/comm_benchmark/common/client_runner.cc#L461)
- [官方 950 性能表](https://gitcode.com/cann/hixl/blob/1cdc56e1cc2cc477cd62ac114741ef2cd282dfed/benchmarks/performance.md)

复现实验命令。

```bash
./hixl_comm_bench --role=target --device_id=0 \
  --local_engine=127.0.0.1:49101 --memory=device --peer_count=1 \
  --peer_wait_s=120 --transport=ub
./hixl_comm_bench --role=initiator --device_id=1 \
  --local_engine=127.0.0.1:49100 --remote_engine=127.0.0.1:49101 \
  --memory=device --remote_memory=device --op=write --transport=ub \
  --transfer_size=1G --buffer_size=1G \
  --block_sizes=16K --loops=5
```

实际复测按同样参数顺序跑完 8 个 block size，每个点使用一对新的回环端口。

单 descriptor 对照只需把同一命令中的总量改成当前 block size。例如 128 KiB。

```bash
./hixl_comm_bench --role=initiator --device_id=1 \
  --local_engine=127.0.0.1:49400 --remote_engine=127.0.0.1:49401 \
  --memory=device --remote_memory=device --op=write --transport=ub \
  --transfer_size=128K --buffer_size=1G \
  --block_sizes=128K --loops=5
```

## 本地复算与设备复现

仅复算公开数据需要 Python 3.8 或更高版本，在 `bench` 目录执行。

```bash
python3 aggregate.py samples.csv > /tmp/a5-summary.csv
cmp summary.csv /tmp/a5-summary.csv
python3 aggregate.py --json samples.csv > /tmp/a5-points.json
```

重测需要 Linux、CANN 9.2.1、HIXL 开发库、g++、bisheng、两张空闲的逻辑卡 0 和 1，以及连续 8 个可用的本地回环端口。网页里的纯阅读和数据复算不需要设备，只有下面的设备重测需要这些条件。确认卡号与 NUMA 亲和性后，在 `bench` 目录执行。按本机安装位置调整环境脚本。

```bash
source /usr/local/Ascend/cann/set_env.sh
npu-smi info
npu-smi info -t topo
# 可设置 A5_CPUS 为本机合适的 taskset CPU 列表，A5_PORT 为起始端口。
bash run.sh
```

[run.sh](run.sh) 整理了这次使用的编译和测试命令，只运行纳入结果的配置。默认端口从 36240 开始。每个测试在独立进程中顺序执行，日志和输出都放在新建的临时目录，路径会在终端打印。若驱动日志格式、设备占用状态或 CANN 版本不同，脚本可能停止。请核实失败的检查后再使用数据。原始日志可能包含设备标识和内存地址，不要直接公开。
