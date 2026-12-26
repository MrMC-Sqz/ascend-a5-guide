# 昇腾 A5 交互图解

[学习路径](https://mrmc-sqz.github.io/ascend-a5-guide/) · [知识地图](https://mrmc-sqz.github.io/ascend-a5-guide/#map) · [交互实验室](https://mrmc-sqz.github.io/ascend-a5-guide/#labs) · [阅读 30 章手册](https://mrmc-sqz.github.io/ascend-a5-guide/#lesson-01) · [DDR → HBM](https://mrmc-sqz.github.io/ascend-a5-guide/?route=h2d#transfer) · [HBM → DDR](https://mrmc-sqz.github.io/ascend-a5-guide/?route=d2h#transfer)

主机 CPU 运行应用，主机内存叫 DDR。每张 NPU 有自己的高速内存 HBM，AI Core 在卡内执行计算。从整机开始，跟着一份数据，看看程序怎样指挥硬件。

网页是独立的 [index.html](index.html)。下载后可离线阅读、播放和交互。打开外部源码链接需要联网。网页不会连接服务器，也不需要安装 CANN。

## 先确认你要走哪条路径

这个工作区有两个互补入口。工作区根目录另有 7 章 UnifiedBus 教程，讲协议体系、资源管理和软件栈。当前仓库的 30 章 A5 图解把 CPU、NPU、CANN、URMA 和 UBMem 放进一台昇腾 950DT 的具体数据流。两套章节编号彼此独立，不要把根目录的第 1–7 章和这里的第 1–30 章当成同一套目录。只浏览当前仓库时，直接按下面的 30 章路径阅读即可。

### 20–30 分钟快速路径

只想先建立工作模型时，按 **01 → 02 → 07 → 11 → 13 → 25** 浏览。每章先看导语、主图和结论，再按兴趣打开实验。想继续追源码和性能，再读 **20 → 24 → 27**。走完后应能回答三个问题：数据存在哪里、谁发起请求、怎样确认请求真的完成。

| 快速路径 | 重点收获 |
| --- | --- |
| 01 → 02 | CPU、NPU、DDR、HBM、流和任务怎样配合 |
| 07 | 一行向量加法怎样进入设备执行 |
| 11 → 13 | URMA 队列访问和 UBMem 地址访问有什么差异 |
| 20 → 24 | 继续追 `aclrtMemcpy`、Jetty 和 AllReduce 的执行分支 |
| 25 | 先核对设备编号和拓扑 |
| 27 | 需要性能细节时再读计时口径和时间线 |

### 完整路径

需要系统学习时，按下面六篇顺序阅读。第 30 章是术语和资料索引，适合查阅，不计入必修进度。第 29 章是高级架构选读，可以在理解通信模型后再读。

### 阅读和复现的前置条件

| 目标 | 需要什么 | 能得到什么 |
| --- | --- | --- |
| 离线阅读 | 浏览器 | 章节、图解和本地交互 |
| 网页模拟 | 浏览器，支持 JavaScript | 路径演示、队列实验、映射实验和模拟时间轴 |
| 真机复现 | Linux、昇腾 950DT、CANN 9.2.1、`bisheng`、一张或两张空闲卡 | `host_transfer`、设备属性查询和 bench 数据复算/重测 |

网页中的“源码确认”表示指定提交存在对应实现。“架构推演”表示为了教学把多个动作拆成可观察步骤。“实机验证”只覆盖页面注明的设备、软件版本和测试条件。

## 六篇完整学习路径

| 从这里开始 | 要回答的问题 |
| --- | --- |
| [01–04　认识整机](https://mrmc-sqz.github.io/ascend-a5-guide/#lesson-01) | CPU 和 NPU 怎样分工？任务和数据分别走哪条路？两条流如何配合？ |
| [05–08　理解计算](https://mrmc-sqz.github.io/ascend-a5-guide/#lesson-05) | 一行加法怎样交给计算核？分块、步长和布局怎样影响搬运？ |
| [09–14　理解通信](https://mrmc-sqz.github.io/ascend-a5-guide/#lesson-09) | URMA 怎样通过 Jetty 提交请求？UBMem 怎样按地址访存？MTE、UDMA 和 SDMA 各管哪一步？ |
| [15–19　理解通信软件栈](https://mrmc-sqz.github.io/ascend-a5-guide/#lesson-15) | HCCL 算子怎样用到 HCOMM 的通道？什么时候用 SHMEM 或 HIXL？ |
| [20–24　从接口追到硬件](https://mrmc-sqz.github.io/ascend-a5-guide/#lesson-20) | 怎样从一行拷贝或集合通信调用追到执行分支？ |
| [25–30　实机与性能](https://mrmc-sqz.github.io/ascend-a5-guide/#lesson-25) | 进程选中了哪张卡？怎样核对拓扑、设备能力、实测曲线和时间线？ |

**知识地图**从一张 NPU 卡出发，串起 41 个概念和 6 个示例。点开 [AI Core](https://mrmc-sqz.github.io/ascend-a5-guide/#map-core) 看矩阵核与向量核的分工，或跟着[向量加法](https://mrmc-sqz.github.io/ascend-a5-guide/#map-route-add-pytorch)从 PyTorch 走到设备端。图上数字表示讲解顺序，实际执行路径取决于版本、设备和运行配置。

**动手验证理解**　试着在[第 2 章](https://mrmc-sqz.github.io/ascend-a5-guide/#lesson-02)去掉流间等待，看看加法何时可能抢先读取输入。在[第 25 章](https://mrmc-sqz.github.io/ascend-a5-guide/#lesson-25)切换容器和裸机，对照同一个选卡号在两种环境里指向哪张卡。[第 27 章](https://mrmc-sqz.github.io/ascend-a5-guide/#lesson-27)从一笔实测记录讲起，介绍怎样用 msprof 时间线核对执行情况。

**通信模型**　UB 功能层提供 [URMA 异步访问](https://mrmc-sqz.github.io/ascend-a5-guide/#map-urma)和 [UBMem 同步访存](https://mrmc-sqz.github.io/ascend-a5-guide/#map-ubmem)。[Jetty](https://mrmc-sqz.github.io/ascend-a5-guide/#map-jetty) 是 URMA 的基本通信单元。可以按步骤比较[队列写入](https://mrmc-sqz.github.io/ascend-a5-guide/#map-route-put-shmem)和[映射写入](https://mrmc-sqz.github.io/ascend-a5-guide/#map-route-mapped-shmem)。

**阅读与查找**　从章节进入实验后，可以返回原章或查看相关章节。首页会记住上次打开的章节和手动标记的学习进度，数据只保存在当前浏览器。按 `/` 或 `⌘/Ctrl + K` 搜索章节、实验室、术语和接口。旧链接 `#ch01` 至 `#ch20` 仍指向原内容，新目录使用 `#lesson-01` 至 `#lesson-30`。

旧 `#ch01` 至 `#ch20` 锚点保持旧章节语义，与新 `#lesson-01` 至 `#lesson-30` 的序号不一一对应。分享新链接时优先使用 `#lesson-XX`。

## 九个可以动手的实验

| 入口 | 试一试 |
| --- | --- |
| [整机探索](https://mrmc-sqz.github.io/ascend-a5-guide/#explore) | 任选一张卡，点进 AI Core，再分开看 AIC 和 AIV。点代码定位硬件。 |
| [计算实验室](https://mrmc-sqz.github.io/ascend-a5-guide/#compute) | 改一个数，追踪 NPU 0 相加、跨卡传输和 NPU 1 的 ReLU。切到矩阵乘法，点结果格查看对应的行与列。 |
| [搬运路径演示](https://mrmc-sqz.github.io/ascend-a5-guide/#transfer) | 在图上点选两个端点，逐步看谁发请求、谁搬数据。 |
| [搬运引擎实验室](https://mrmc-sqz.github.io/ascend-a5-guide/#engines) | 从通路矩阵选两块内存，点 MTE、UDMA、SDMA 查看执行步骤和代码。再看 Host CPU、AICPU、AIV 与 CCU 各自负责哪段工作。 |
| [URMA 与 UBMem 对比](https://mrmc-sqz.github.io/ascend-a5-guide/#compare) | 对照同一条路径，观察 URMA 提交工作请求时，UBMem 的数据在哪里。手机上两栏上下排列。 |
| [UBMem 地址映射实验室](https://mrmc-sqz.github.io/ascend-a5-guide/#mapping) | 先映射，跳过授权尝试读取。再授权、写值、读回，最后解除映射。 |
| [URMA 的 Jetty 实验室](https://mrmc-sqz.github.io/ascend-a5-guide/#jetty) | 通过标准 Jetty 试试 WRITE、READ 和 SEND。把发送队列填满，再让硬件执行，从完成队列取回记录。 |
| [源码探索](https://mrmc-sqz.github.io/ascend-a5-guide/#source) | 分别跟读 torch.add、AllReduce 和 SHMEM 单边写。点击代码行定位对应提交和文件。 |
| [性能实验室](https://mrmc-sqz.github.io/ascend-a5-guide/#performance) | 对比 0、1 卡和主机 DDR 的实测带宽、P50 与 P95 延迟，或切换到模拟时间轴观察任务重叠。 |

**怎样看证据**　实机验证覆盖标明的属性、数据校验和计时。源码确认对应特定版本的实现。并排演示按教学阶段对齐，[模拟时间轴](https://mrmc-sqz.github.io/ascend-a5-guide/?view=sim#performance) 使用假设值。实测曲线单独取自设备测试，两者可以随时切换。

性能实验横跨不同 API、发起方、执行引擎和计时边界，页面数据用于理解路径和测试方法，不能直接读成 URMA 与 UBMem 的协议性能排名。主机方向、卡间方向、HIXL 官方批量和单 descriptor 对照的完整口径见 [`bench/README.md`](bench/README.md)。

## 先看 MTE3 写到哪里

1. 打开[跨卡写入](https://mrmc-sqz.github.io/ascend-a5-guide/#engines)，点 MTE3。SHMEM 的 URMA 示例中，MTE3 把工作项写入发送队列，门铃通知 UDMA 去搬 HBM 里的正文。
2. 保持两端不变，切换到 [UBMem](https://mrmc-sqz.github.io/ascend-a5-guide/?engine=ubmem#engines)。MTE2 从源卡读入一块正文，MTE3 向映射的目标地址写出。核内 UB 是暂存区，卡间 UB 是互联。
3. 切换到[同卡复制](https://mrmc-sqz.github.io/ascend-a5-guide/?engine=sdma#engines)，对照系统 SDMA 和向量核 MTE。打开[矩阵核](https://mrmc-sqz.github.io/ascend-a5-guide/?engine=mte1#engines)，观察 MTE2、MTE1 和 Fixpipe 各自连接的存储。

图中代码按步骤简写，源码链接指向具体实现。通路矩阵覆盖 13 组起终点，空格只代表没有对应的教学示例。下方性能解读沿用已发布的 0、1 卡实测数据，跨卡实测使用 HIXL 和 AIV 搬运核，不能把耗时直接归给图中的 SHMEM 函数。

## 0、1 卡实测带宽与延迟

[打开双图](https://mrmc-sqz.github.io/ascend-a5-guide/#performance) · [测试程序与复现步骤](bench/) · [汇总 CSV](bench/summary.csv) · [逐次耗时 CSV](bench/samples.csv)

在昇腾 950DT 上于 2026-12-25 复测 6 个数据方向、11 档大小（64 B 到 64 MiB）。220 个测量点各预热 8 次、计时 101 次。HIXL 设备缓冲区使用 `ACL_MEM_MALLOC_HUGE_ONLY`，跨卡 AIV 使用 `ACL_MEM_MALLOC_HUGE_FIRST_P2P`。下表取 1 MiB，分别列出主机端到端中位耗时与按该耗时换算的有效带宽。卡间对照使用源端写入。网页还可勾选 URMA 读、单 AIV 搬运，并导出全部测量点。

| 数据方向 | URMA 耗时 / 带宽 | UBMem 16 AIV 耗时 / 带宽 |
| --- | --- | --- |
| DDR → NPU 0 | 38.88 μs / 26.97 GB/s | 34.49 μs / 30.40 GB/s |
| NPU 0 → DDR | 38.89 μs / 26.96 GB/s | 32.02 μs / 32.75 GB/s |
| DDR → NPU 1 | 38.81 μs / 27.02 GB/s | 34.35 μs / 30.53 GB/s |
| NPU 1 → DDR | 29.52 μs / 35.52 GB/s | 31.85 μs / 32.92 GB/s |
| NPU 0 → NPU 1 | 71.18 μs / 14.73 GB/s | 44.59 μs / 23.52 GB/s |
| NPU 1 → NPU 0 | 78.57 μs / 13.35 GB/s | 35.03 μs / 29.93 GB/s |

主机 URMA 测的是同步 `aclrtMemcpy`，卡间 URMA 测的是 HIXL 的设备端 UB CTP，设备 HBM 使用大页分配。UBMem 的计时包括核函数启动和等待流完成，跨卡 HBM 使用 P2P 大页策略。复核发现，HIXL 旧版 `ACL_MEM_MALLOC_NORMAL_ONLY` 在 16 MiB 以上出现约 10 GB/s 的慢路径。改用 HIXL 示例使用的 `ACL_MEM_MALLOC_HUGE_ONLY` 后，16 MiB 和 64 MiB 分别恢复到约 45.06 和 50.58 GB/s。结果只适用于这里的实现、内存分配策略和单笔同步调用，不能用来推断硬件峰值。

## 先跟着 1 MiB 数据走一遍

1. 选 CPU 的 DDR 作源、NPU 0 的 HBM 作目标。点「下一步」，对照图里亮起的部件和这一步调用的接口。
2. 切换 URMA 和 UBMem。前者通过队列提交工作请求，后者让设备通过映射地址访问内存。观察蓝色请求和橙色数据分别往哪走。
3. 交换起点和终点。数据从 HBM 回到 DDR 时，谁先发请求？

## 哪些路径有实测依据

| 数据方向 | URMA 示例 | UBMem 示例 |
| --- | --- | --- |
| DDR → 本卡 HBM | 主机提交 WRITE，把数据写到设备 | NPU 向量核 AIV 读映射的 DDR，写入本卡 HBM |
| 本卡 HBM → DDR | 主机提交 READ，设备数据返回主机 | AIV 读本卡 HBM，写入映射的 DDR |
| 一张卡的 HBM → 另一张卡的 HBM | 源卡提交请求，UDMA 执行写入 | 源卡通过对端映射分块写入 |

**主机与设备之间**，示例程序对普通 `aclrtMemcpy` 往返和 AIV 双向映射搬运做了逐字节校验。表中主机发起的 READ 和 WRITE 来自 [CANN 驱动的 UB 同步拷贝分支](https://gitcode.com/cann/driver/blob/44955dd9fd6c151f9ddf03613756b9387b7bc1fa/src/ascend_hal/svm/v3/op/ub_adapt/svm_ub_memcpy.c#L43)。单凭返回值无法判定后端。另对 0、1 卡做了[独立驱动诊断](bench/trace.csv)，两个方向各档均观察到 URMA 提交。

**跨卡部分**依据 CANN SHMEM 的 [UDMA](https://gitcode.com/cann/shmem/blob/21f679339e8f940a7bd662eaddcc59c5101969b0/src/device/gm2gm/engine/shmem_device_udma.hpp#L1585) 和 [MTE](https://gitcode.com/cann/shmem/blob/21f679339e8f940a7bd662eaddcc59c5101969b0/src/device/gm2gm/engine/shmem_device_mte.hpp#L187) 源码绘制。网页按教学顺序拆解动作，未采集硬件执行轨迹。

## 在 A5 上复现主机与设备的双向搬运

以下命令在 Linux、昇腾 950DT 和 CANN 9.2.1 环境中使用。进入仓库目录，按实际安装位置加载环境，选择一张空闲卡。下例使用用户设备 ID 0。若在容器中运行或设置了可见设备列表，请先按[第 25 章](https://mrmc-sqz.github.io/ascend-a5-guide/#lesson-25)核对物理设备。

```bash
source /usr/local/Ascend/cann/set_env.sh
p="$ASCEND_HOME_PATH"
bisheng -x asc --npu-arch=dav-3510 -O2 -std=c++17 \
  -I"$p/include" host_transfer.asc -L"$p/lib64" \
  -lascendcl -lruntime -lstdc++ -o host_transfer
./host_transfer 0
```

[host_transfer.asc](host_transfer.asc) 先用普通拷贝做一次往返，再注册主机内存，取得设备可以访问的地址。向量核每次读入 64 KiB 到核内缓冲区，再写到目标位置，16 次搬完 1 MiB。两个方向使用不同的测试数据。

测试时程序可见的设备 0 至 7 均通过上述三项校验。以 NPU 0 为例。

```text
NPU 0 link=2 AIV=1 UDMA=0 memcpy-roundtrip=PASS mapped=OK mapped-H2D=PASS mapped-D2H=PASS unregistered=OK
```

- `link=2` 表示主机通过 UB 连接设备。这里的 UB 指 UnifiedBus。核内暂存区也简称 UB，英文是 Unified Buffer。
- `AIV=1 UDMA=0` 只说明这类注册的主机内存支持 AIV 访问，设备侧 UDMA 不支持该映射。主机驱动能否提交 URMA 请求需要另行判断。
- `mapped-H2D` 和 `mapped-D2H` 分别是主机到设备、设备到主机的数据校验结果。若输出 `mapping=SKIP`，说明当前设备未报告 AIV 映射支持，程序跳过了映射搬运。

## 只想查询设备属性

[inspect_a5.cpp](inspect_a5.cpp) 可查询可见设备、核数、局部缓冲容量和连接类型。沿用上面的环境变量编译。可选的 `--host-map` 会在设备 0 临时创建上下文，查询各引擎访问已注册主机内存的能力。

```bash
g++ -std=c++17 inspect_a5.cpp -I"$p/include" -L"$p/lib64" -lascendcl -o inspect_a5
./inspect_a5
./inspect_a5 --host-map
```
