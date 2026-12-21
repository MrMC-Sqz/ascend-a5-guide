# 昇腾 A5 交互图解

[打开交互实验室](https://mrmc-sqz.github.io/ascend-a5-guide/#labs) · [阅读 20 章手册](https://mrmc-sqz.github.io/ascend-a5-guide/#ch01) · [DDR → HBM](https://mrmc-sqz.github.io/ascend-a5-guide/?route=h2d#transfer) · [HBM → DDR](https://mrmc-sqz.github.io/ascend-a5-guide/?route=d2h#transfer)

主机 CPU 运行应用，主机内存叫 DDR。每张 NPU 有自己的高速内存 HBM，AI Core 在卡内执行计算。从整机开始，跟着一份数据，看看程序怎样指挥硬件。

网页是独立的 [index.html](index.html)。下载后可离线阅读、播放和交互。打开外部源码链接需要联网。网页不会连接服务器，也不需要安装 CANN。

## 八个可以动手的实验

| 入口 | 试一试 |
| --- | --- |
| [整机探索](https://mrmc-sqz.github.io/ascend-a5-guide/#explore) | 任选一张卡，点进 AI Core，再分开看 AIC 和 AIV。点代码定位硬件。 |
| [计算实验室](https://mrmc-sqz.github.io/ascend-a5-guide/#compute) | 改一个数，追踪 NPU 0 相加、跨卡传输和 NPU 1 的 ReLU。切到矩阵乘法，点结果格查看对应的行与列。 |
| [搬运演示](https://mrmc-sqz.github.io/ascend-a5-guide/#transfer) | 在图上点选两个端点，逐步看谁发请求、谁搬数据。 |
| [双屏对比](https://mrmc-sqz.github.io/ascend-a5-guide/#compare) | 对照同一条路径，观察 URMA 提交工作请求时，UBMem 的数据在哪里。手机上两栏上下排列。 |
| [地址映射](https://mrmc-sqz.github.io/ascend-a5-guide/#mapping) | 先映射，跳过授权尝试读取。再授权、写值、读回，最后解除映射。 |
| [Jetty 通信](https://mrmc-sqz.github.io/ascend-a5-guide/#jetty) | 试试 WRITE、READ 和 SEND。把发送队列填满，再让硬件执行，从完成队列取回记录。 |
| [源码探索](https://mrmc-sqz.github.io/ascend-a5-guide/#source) | 分别跟读 torch.add、AllReduce 和 SHMEM 单边写。点击代码行定位对应提交和文件。 |
| [性能实验室](https://mrmc-sqz.github.io/ascend-a5-guide/#performance) | 保持输入相同，切换双缓冲和通信重叠，观察时间轴。进阶模式展开模型假设。 |

**怎样看证据**　实机验证只覆盖标明的属性查询和数据校验。源码确认对应特定版本的实现。架构推演用浏览器模型解释过程。待验证的路径仍需跟踪。并排演示按教学阶段对齐，时间轴的速率、耗时和加速比均为模型值，不能当作设备基准成绩。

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

**主机与设备之间**，示例程序对普通 `aclrtMemcpy` 往返和 AIV 双向映射搬运做了逐字节校验。表中主机发起的 READ 和 WRITE 来自 [CANN 驱动的 UB 同步拷贝分支](https://gitcode.com/cann/driver/blob/44955dd9fd6c151f9ddf03613756b9387b7bc1fa/src/ascend_hal/svm/v3/op/ub_adapt/svm_ub_memcpy.c#L43)。单凭 `aclrtMemcpy` 成功无法确定本次调用是否走了该分支。

**跨卡部分**依据 CANN SHMEM 的 [UDMA](https://gitcode.com/cann/shmem/blob/21f679339e8f940a7bd662eaddcc59c5101969b0/src/device/gm2gm/engine/shmem_device_udma.hpp#L1585) 和 [MTE](https://gitcode.com/cann/shmem/blob/21f679339e8f940a7bd662eaddcc59c5101969b0/src/device/gm2gm/engine/shmem_device_mte.hpp#L187) 源码绘制。网页按教学顺序拆解动作，未采集硬件执行轨迹。

## 在 A5 上复现主机与设备的双向搬运

以下命令在 Linux、昇腾 950DT 和 CANN 9.2.1 环境中使用。进入仓库目录，按实际安装位置加载环境，选择一张空闲卡。下例使用逻辑设备 0。

```bash
source /usr/local/Ascend/cann/set_env.sh
p="$ASCEND_HOME_PATH"
bisheng -x asc --npu-arch=dav-3510 -O2 -std=c++17 \
  -I"$p/include" host_transfer.asc -L"$p/lib64" \
  -lascendcl -lruntime -lstdc++ -o host_transfer
./host_transfer 0
```

[host_transfer.asc](host_transfer.asc) 先用普通拷贝做一次往返，再注册主机内存，取得设备可以访问的地址。向量核每次读入 64 KiB 到核内缓冲区，再写到目标位置，16 次搬完 1 MiB。两个方向使用不同的测试数据。

逻辑设备 0 至 7 均通过上述三项校验。以 NPU 0 为例。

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
