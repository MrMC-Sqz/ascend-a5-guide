const notes=[
['先找主机程序和它能直接使用的 DDR。两颗 CPU 属于同一台主机。','查看中间的连接关系。这里主机与设备之间走 UB，卡间也走 UB。','每张卡有自己的计算核、通信单元和高速内存。这里展开 0 和 1 号卡，完整的八卡拓扑见第 25 章。'],
['四个橙色模块属于同一个 950DT 封装，不是四张卡。','两颗计算裸片协同工作。操作系统在这个例子里仍将整颗芯片列作一个 NPU。','看两侧的 I/O 裸片和中间的裸片间连接。这里的 D2D 指 Die-to-Die。'],
['从左侧 L1 开始，两个矩阵块分别进入 L0A 与 L0B，乘加结果在 L0C 累积。','向量核把临时数据放在 Unified Buffer，取到寄存器计算，再写回。'],
['Host 将工作放进流，STARS 按依赖调度。输入必须就绪，计算才可使用它。','输入从主机拷入 HBM。设备核按块取数，经存储层次进入局部缓冲。','向量指令让多个位置同时相加。第一个位置的 1 加 10 得到 11。','结果写回设备内存，主机确认任务完成后可按需回读。绿色完成通知与橙色结果有不同含义。'],
['CPU 先准备两份长度为 4 的数组。','分别拷入两个数组，共 32 字节。图中没有把代码、元数据等算入。','令 alpha 为 1，逐元素计算 x + alpha × y。','读回四个 FP32，共 16 字节。'],
['每个 rank 都有一份完整的本地输入。这里两份数组长度相同，对应位置需要求和。','把对应的元素相加。实际通信算法可以把算术分散在各端完成。','每个 rank 都得到完整的四个和。'],
['URMA 提交工作请求。在启用完成通知时，软件可以查到状态，读回的数据在指定缓冲区中。','UBMem 使用事先取得的有效地址，访存指令本身就能表达要访问哪里。'],
['源段、目标段和通信端点已就绪。提交者填好 WR，由库生成可执行的队列项。','先确保队列内容对硬件可见，再通知硬件处理新请求。','非内联写入的正文从源内存出发，经过互联和对端权限检查后写入目标位置。','本例要求写回完成记录。提交者检查状态和请求编号，不能由此推断对方业务已经读完。'],
['A 的 0x8000 和 B 的 0x5000 在本例中对应同一个数组。','下标 2 乘以每项 4 字节，A 访问 0x8008。','请求送到 B 后还要做地址翻译与权限检查。','读请求从 A 去 B，数值 33 从 B 回 A。'],
['H2D 把主机数据交给设备，D2H 把设备数据带回主机。','左边可以推，右边也可以拉。箭头相同不代表请求发起者相同。','这里选取设备能使用的主机映射。还需要确认具体分配、引擎、权限和拓扑。','只标出逻辑起点和终点。若由设备 MTE 搬，正文会经过核内缓冲。'],
['调用 post 时输入的是工作请求 WR。','适配层编码地址、段和长度等信息，写入工作队列。','硬件处理队列项，按配置产生 CQE。','poll 从完成队列取出记录，检查状态和请求编号。'],
['调用者明确指定 AIV 引擎与 UB_MEM 协议。','取得的是设备可用的对端通信区地址。数组还没有被读到本地。','等待对端完成写入和数据发布。','读入局部暂存再写入输出，完成后通知对端可以复用。'],
['工作描述先进入队列，硬件根据它搬正文。quiet 在本例中处理完成等待。','这一路搬进核内的是正文。64 KiB 的暂存空间需要周转 16 轮。'],
['主机用原指针，设备用注册后的别名。数据还在 DDR。','另一进程导入共享标识，获得设备指针。存储仍在最初分配它的那张卡上。'],
['通道选中 UB_MEM 后，向量核通过映射后的设备地址访问。','同样使用向量核，换到 AIV_URMA 配置后可以组织队列请求。','CCU 依照预置算法组织搬运、同步以及归约。'],
['非对角线格子均为 UB。管理工具没有给出每一跳的物理走线。','对角线表示自己到自己，无需跨卡。','0–3 号的亲和范围在 NUMA 3，4–7 号的亲和范围在 NUMA 1。'],
['对注册过的 Host 内存，这四类查询的输出枚举为 1。','其余六项输出为 0。这个结果只回答本次 Host 映射问题。'],
['四个节点两两直连，总共六条无向连接。','从 0 到 3 可以经过接入、上层、接入三级交换设备。'],
['这里按教学读路径展开。主机准备数据、建流、建通道。','每端把自己的输入放到可共享缓冲，按约定通知对方。','从对方的通信缓冲取回数据，两个向量核分别执行本地加法。','确认对端不再依赖自己的旧输入，才能安全重用缓冲区。']
];
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const chapters=$$('article'), links=$$('#side nav a'), side=$('#side'), find=$('#find'),zoom=$('#zoom');
let current=0,timer=null,activeFigure=null;
function stop(){
  clearInterval(timer);timer=null;
  if(activeFigure){const p=activeFigure.querySelector('.play');p.textContent='演示';p.classList.remove('playing')}
  activeFigure=null;
}
function isLabPage(){return /^#(labs|explore|compute|transfer|engines|compare|mapping|jetty|source|performance)$/.test(location.hash)}
const book=[{"old":1,"title":"一台 NPU 服务器有哪些硬件","short":"一台 NPU 服务器","labs":["explore","transfer"],"num":"01","part":0},{"old":4,"title":"CPU 与 NPU 如何协作","short":"CPU 与 NPU 协作","labs":["compute","transfer"],"num":"02","part":0},{"old":2,"title":"NPU 内部架构","short":"NPU 内部架构","labs":["explore"],"num":"03","part":0},{"old":0,"title":"DDR、HBM 与片上存储","short":"三种存储的分工","labs":["explore","transfer","mapping"],"num":"04","part":0},{"old":3,"title":"AI Core、AIC 与 AIV","short":"AI Core、AIC 与 AIV","labs":["compute","explore"],"num":"05","part":1},{"old":0,"title":"MTE 与核内数据搬运","short":"MTE 与核内数据搬运","labs":["engines","compute"],"num":"06","part":1},{"old":5,"title":"一次向量加法如何执行","short":"向量加法","labs":["compute","source"],"num":"07","part":1},{"old":0,"title":"一次矩阵乘法如何执行","short":"矩阵乘法","labs":["compute","engines"],"num":"08","part":1},{"old":6,"title":"为什么需要多卡通信","short":"多卡通信的目的","labs":["source","performance"],"num":"09","part":2},{"old":10,"title":"UB、PCIe 与 HCCS","short":"UB、PCIe 与 HCCS","labs":["transfer","explore"],"num":"10","part":2},{"old":7,"title":"URMA 与 UBMem","short":"URMA 与 UBMem","labs":["compare","transfer"],"num":"11","part":2},{"old":8,"title":"URMA 的 Jetty 与完成通知","short":"URMA 的 Jetty 与队列","labs":["jetty"],"num":"12","part":2},{"old":9,"title":"UBMem 的映射与权限","short":"UBMem 的映射与权限","labs":["mapping"],"num":"13","part":2},{"old":0,"title":"MTE、UDMA 与 SDMA","short":"MTE、UDMA 与 SDMA","labs":["engines","compare"],"num":"14","part":2},{"old":0,"title":"CANN 通信软件全景","short":"CANN 通信软件全景","labs":["source"],"num":"15","part":3},{"old":12,"title":"HCCL 与 HCOMM","short":"HCCL 与 HCOMM","labs":["source","mapping"],"num":"16","part":3},{"old":0,"title":"SHMEM 与 HIXL","short":"SHMEM 与 HIXL","labs":["compare","source"],"num":"17","part":3},{"old":0,"title":"主机与设备的通信分工","short":"主机与设备的通信分工","labs":["engines"],"num":"18","part":3},{"old":15,"title":"通信算法与硬件选路","short":"通信算法与硬件选路","labs":["engines","source"],"num":"19","part":3},{"old":0,"title":"aclrtMemcpy 调用链","short":"aclrtMemcpy 调用链","labs":["transfer","engines"],"num":"20","part":4},{"old":11,"title":"liburma 工作请求","short":"liburma 工作请求","labs":["jetty"],"num":"21","part":4},{"old":14,"title":"UBMem 映射与访问","short":"UBMem 映射与访问","labs":["mapping","transfer"],"num":"22","part":4},{"old":13,"title":"两种跨卡搬运方式对比","short":"跨卡搬运对比","labs":["compare","engines","transfer","source"],"num":"23","part":4},{"old":19,"title":"AllReduce 调用链","short":"AllReduce 调用链","labs":["source","compute"],"num":"24","part":4},{"old":16,"title":"查看服务器拓扑","short":"查看服务器拓扑","labs":["explore"],"num":"25","part":5},{"old":17,"title":"查询设备与通信能力","short":"查询设备与通信能力","labs":["transfer","mapping"],"num":"26","part":5},{"old":0,"title":"带宽、延迟与性能瓶颈","short":"带宽与延迟","labs":["performance"],"num":"27","part":5},{"old":0,"title":"A5 实测数据分析","short":"A5 实测数据分析","labs":["performance","compare"],"num":"28","part":5},{"old":18,"title":"超节点与集群组网","short":"超节点与集群组网","labs":["explore"],"num":"29","part":5},{"old":20,"title":"术语速查与资料来源","short":"术语速查与资料来源","labs":["source","explore"],"num":"30","part":5}],parts=["认识整机","理解计算","理解通信","理解通信软件栈","从接口追到硬件","实机与性能"];
// 旧地址保留原文锚点，新地址使用学习顺序。
const inLibrary=()=>!location.hash||location.hash==='#home'||/^#map(?:-|$)/.test(location.hash);
const lesson=i=>'#lesson-'+book[i].num;
const readState=()=>{
 try{
  const d=JSON.parse(localStorage.getItem('a5.reader.v1'));
  if(d&&Number.isInteger(d.last)&&book[d.last]&&Array.isArray(d.done))return {last:d.last,done:[...new Set(d.done.filter(i=>Number.isInteger(i)&&book[i]))]}
 }catch{}
 return {last:null,done:[]}
};
const progress=readState();
function remember(){try{localStorage.setItem('a5.reader.v1',JSON.stringify(progress))}catch{}}
let stopSequence=()=>{},heads=[],scrollPending=false;
const rail=$('#chapter-rail'),outlineButton=$('#outline-btn');
function setOutline(yes){
 rail.classList.toggle('expanded',yes);
 outlineButton.setAttribute('aria-expanded',String(yes))
}
outlineButton.onclick=()=>setOutline(!rail.classList.contains('expanded'));
document.addEventListener('click',e=>{if(!rail.contains(e.target)&&!outlineButton.contains(e.target))setOutline(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')setOutline(false)});
function reading(){
 links.forEach((a,i)=>a.classList.toggle('finished',progress.done.includes(i)));
 const b=$('.shown .done-btn');
 if(b){
  const done=progress.done.includes(current);
  b.setAttribute('aria-pressed',String(done));b.textContent=done?'✓　已学完本章':'标记本章已学完'
 }
 $('#counter').textContent='已学完 '+progress.done.length+' / '+chapters.length+' 章';
 $('.progress').style.width=progress.done.length*100/chapters.length+'%'
}
function trackHead(){
 scrollPending=false;
 if(!heads.length||inLibrary()||isLabPage())return;
 const end=innerHeight+scrollY>=document.documentElement.scrollHeight-3;
 const i=end?heads.length-1:Math.max(0,heads.findLastIndex(h=>h.getBoundingClientRect().top<=150));
 rail.querySelectorAll('button').forEach((b,n)=>n===i?b.setAttribute('aria-current','location'):b.removeAttribute('aria-current'))
}
window.addEventListener('scroll',()=>{if(!scrollPending){scrollPending=true;requestAnimationFrame(trackHead)}},{passive:true});
function outline(ch){
 heads=[...ch.querySelectorAll('h1,h2,figure,.sequence,.practice,footer')];
 rail.replaceChildren();
 const label=document.createElement('b');label.textContent='本章导览';rail.append(label);
 heads.forEach((h,j)=>{
   const b=document.createElement('button');
   b.textContent=j===0?'开篇':h.matches('footer')?'资料来源':h.matches('figure,.sequence')?'交互图解':h.matches('.practice')?'相关实验':h.textContent.replace(/^[①②③] */,'');
   b.onclick=()=>{setOutline(false);window.scrollTo({top:j===0?0:h.getBoundingClientRect().top+scrollY-112,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})};
   rail.append(b)
 });
 const mapLink=document.createElement('a');
 mapLink.href='#map-'+chapterNodes[current];mapLink.textContent='在知识地图中查看 ↗';rail.append(mapLink);
 trackHead()
}
const chapterNodes='npu stream npu gm core mte aclnn aic rank bus urma jetty ubmem udma cann hcomm shmem ccu hccl acl jetty ubmem shmem hccl deviceid npu prof hixl bus cann'.split(' ');
function sequence(box){
 const prev=box.querySelector('.seq-prev'),next=box.querySelector('.seq-next'),play=box.querySelector('.seq-play');
 const steps=[...box.querySelectorAll('[data-caption]')];
 let index=0,loop;
 function pause(){clearInterval(loop);loop=null;play.textContent='演示'}
 function choose(k){
   index=k;prev.disabled=!k;next.disabled=k===steps.length-1;
   steps.forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===k));b.classList.toggle('passed',i<k)});
   box.querySelector('.seq-panel div').textContent=steps[k].dataset.caption;
   box.querySelector('.seq-panel span').textContent=(k+1)+' / '+steps.length;
   if(next.disabled)pause()
 }
 steps.forEach((b,i)=>b.onclick=()=>{pause();choose(i)});
 prev.onclick=()=>{pause();choose(index-1)};
 next.onclick=()=>{pause();choose(index+1)};
 play.onclick=()=>{
  if(loop){pause();return}
  stopSequence();stopSequence=pause;
  choose(0);play.textContent='暂停';loop=setInterval(()=>choose(index+1),4500)
 };
 choose(0)
}
$$('.sequence').forEach(sequence);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSequence()});
function openChapter(){
 stop();stopSequence();document.body.classList.remove('open');setOutline(false);
 if(find.open)find.close();if(zoom.open)zoom.close();
 const other=inLibrary();
 document.body.classList.toggle('overview',other);
 $('#library').hidden=!other;
 if(isLabPage())return;
 document.body.classList.remove('in-lab');
 if(other)return;
 current=Math.max(0,chapters.findIndex((c,i)=>'#'+c.id===location.hash||lesson(i)===location.hash));
 progress.last=current;remember();
 chapters.forEach((c,i)=>{
   c.classList.toggle('shown',i===current);
   links[i].classList.toggle('current',i===current);
   if(i===current)links[i].setAttribute('aria-current','page');else links[i].removeAttribute('aria-current')
 });
 $$('#side details').forEach((d,i)=>d.open=i===book[current].part);
 $('#trail').textContent=parts[book[current].part]+' / '+book[current].num;
 document.title=book[current].title+' · NPU 学习手册';
 links[current].scrollIntoView({block:'nearest'});window.scrollTo(0,0);
 reading();outline(chapters[current])
}
function go(n){if(chapters[n])location.hash=lesson(n)}

document.body.classList.add('live');
window.addEventListener('hashchange',openChapter);
if('scrollRestoration' in history)history.scrollRestoration='manual';

$('#shade').onclick=()=>document.body.classList.remove('open');
links.forEach(el=>el.onclick=()=>{document.body.classList.remove('open');if(el.hash===location.hash)window.scrollTo(0,0)});
let type=0;
$('#bigger').onclick=()=>{type=(type+1)%3;document.documentElement.style.setProperty('--font',[17,19,21][type]+'px')};
function showStep(fig,i){
  let note=fig.querySelector('.stepsnote');
  note.hidden=!i;note.textContent=i?notes[Number(fig.dataset.seq)][i-1]:'';
  fig.querySelectorAll('.step').forEach((btn,n)=>{btn.classList.toggle('active',i===n);btn.setAttribute('aria-pressed',String(i===n))});
  fig.querySelectorAll('[data-step]').forEach(el=>{
    const hit=el.dataset.step.split(' ').includes(String(i));
    el.classList.toggle('dim',!!i&&!hit);el.classList.toggle('lit',!!i&&hit);
  });
}
$$('article figure').forEach(fig=>{const n=Number(fig.closest('article').dataset.original)-1;
  const note=document.createElement('div');note.className='stepsnote';note.setAttribute('aria-live','polite');
  fig.querySelector('.plot').after(note);fig.dataset.seq=n;
  showStep(fig,0);
  fig.querySelectorAll('.step').forEach(b=>b.onclick=()=>{stop();showStep(fig,Number(b.dataset.i))});
  let play=fig.querySelector('.play');
  fig.querySelector('.plot').onclick=()=>fig.querySelector('.zoom').click();
  if(play)play.onclick=()=>{
    if(timer&&activeFigure===fig){stop();return}
    stop();activeFigure=fig;let i=1;showStep(fig,i);play.textContent='暂停';play.classList.add('playing');
    timer=setInterval(()=>{i++;if(i>=fig.querySelectorAll('.step').length){showStep(fig,0);stop()}else showStep(fig,i)},3900)
  };
  fig.querySelector('.zoom').onclick=()=>{
    stop();const copy=fig.querySelector('svg').cloneNode(true);
    copy.querySelectorAll('.lit').forEach(el=>el.classList.remove('lit'));
    copy.innerHTML=copy.innerHTML.replaceAll('arr-'+(n+1)+'-','big-'+(n+1)+'-');
    zoom.querySelector('.walk-open').hidden=![0,12].includes(n);
    zoom.querySelector('b').textContent=fig.querySelector('b').textContent;
    if(fig.querySelector('.step.active').dataset.i!=='0')zoom.querySelector('b').textContent+='  ·  '+fig.querySelector('.step.active').textContent;
    let well=zoom.querySelector('.enlarged');well.replaceChildren(copy);zoom.showModal();
    let width=Math.max(815,Math.min(well.clientWidth,innerHeight*1.58));
    function resize(){copy.style.width=width+'px'}
    zoom.querySelector('.zoommore').onclick=()=>{width=Math.min(3800,width*1.35);resize()};
    zoom.querySelector('.zoomless').onclick=()=>{width=Math.max(well.clientWidth*.68,width/1.35);resize()};
    resize();well.scrollTo(0,0);
  };
});
$$('.copy').forEach(btn=>btn.onclick=async()=>{
  let pre=btn.parentNode.nextElementSibling;
  try{await navigator.clipboard.writeText(pre.textContent);btn.textContent='已复制'}
  catch{let r=document.createRange();r.selectNodeContents(pre);getSelection().removeAllRanges();getSelection().addRange(r);btn.textContent=document.execCommand('copy')?'已复制':'已选中'}
  setTimeout(()=>btn.textContent='复制',1550)
});
let tile=$('#tile');
const chunkText=[...$('#ch13 svg').querySelectorAll('text')].find(el=>el.textContent.includes('每轮'));
tile.onchange=()=>{let n=1024/Number(tile.value);
  chunkText.textContent='每轮 '+tile.value+' KiB';
  notes[12][1]='本例把正文按 '+tile.value+' KiB 分块。要搬完 1 MiB，核内暂存空间需要周转 '+n+' 轮。';
  if($('#ch13 .step.active').dataset.i==='2')$('#ch13 .stepsnote').textContent=notes[12][1];$('#bars').innerHTML='<i></i>'.repeat(n);$('output').textContent='1 MiB 分成 '+n+' 轮'};
tile.onchange();
// 两个例子都只演示已知关系，设备不在线，时间轴没有单位。
function bindExample(id, render) {
 const box=document.getElementById(id);
 const buttons=box.querySelectorAll('[data-choice]');
 function choose(k) {
  box.dataset.mode=k;
  for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.choice===k));
  render(box,k);
 }
 for(const button of buttons)button.addEventListener('click',()=>choose(button.dataset.choice));
 choose(buttons[0].dataset.choice);
}
bindExample('stream-demo',(box,k)=>{
 const safe=k==='event';
 box.querySelector('.d-answer').innerHTML=safe?'<strong>可以安全使用输入。</strong>流 B 等到流 A 的拷贝完成，才启动依赖输入的计算。主机在最后一行等待流 B。':'<strong>结果没有保证。</strong>图中展示一种可能的执行顺序。流 B 可能读到旧值或尚未写完的数据。最后等流 B 也无法补上此前缺少的依赖。';
 box.querySelector('.d-code').textContent=[
  '// 两条流已创建，h 是已就绪的锁页内存',
  'aclrtMemcpyAsync(d, n, h, n,',
  '  ACL_MEMCPY_HOST_TO_DEVICE, a);',
  ...(safe?['aclrtRecordEvent(ready, a);','aclrtStreamWaitEvent(b, ready);']:['// 未建立流间依赖']),
  'run_add(d, b);  // 示意调用',
  'aclrtSynchronizeStream(b);'
 ].join('\n');
});
bindExample('id-demo',(box,k)=>{
 const limited=k==='subset';
 const values=limited?[0,1,6,1]:[0,0,0,1];
 box.querySelectorAll('.d-numbers b').forEach((b,i)=>b.textContent=values[i]);
 box.querySelector('.d-answer').textContent=limited?'容器内的可见列表为 1, 2。程序选第一个，也就是逻辑设备 1。在这个容器示例中，它映射到物理设备 6。':'假设在裸机上可见全部设备，未设置可见列表。程序选择的 0 对应逻辑设备 0 和物理设备 0。';
});


let corpus=chapters.map(c=>[...c.querySelectorAll('h1,h2,p,td,th,pre,figcaption,.tip,.figtop b,svg text')].map(x=>x.textContent).join('  ').replace(/\s+/g,' '));
const apiEntries=new Map();
chapters.forEach((ch,i)=>{
 for(const code of ch.querySelectorAll('pre,code')){
  for(const hit of code.textContent.matchAll(/\b(?:acl(?:nn|rt|shmem)[\w]+|urma_\w+|H(?:ccl|comm|ixl)[A-Z]\w+|DataCopy(?:Pad)?|Mmad|Fixpipe|LoadData|SetFlag|WaitFlag|TransferSync|TransferAsync|torch\.[\w.]+)\b/g)){
   const key=hit[0],entries=apiEntries.get(key)||new Set();
   entries.add(i);apiEntries.set(key,entries)
  }
 }
});
const termHome={Context:2,Event:2,STARS:3,Kernel:2,Tiling:7,Runtime:2,AscendCL:20,aclnn:7,torch_npu:7,rank:9,NUMA:25,msprof:27,PE:17,NDDMA:6,CPU:2,NPU:1,'AI Core':5,DDR:4,HBM:4,UDMA:14,MTE:6,MTE1:8,SDMA:14,AICPU:18,CCU:18,L1:8,L0C:8,Cube:8,Fixpipe:8,MTE2:6,MTE3:6,AIC:5,AIV:5,UB:10,UMMU:13,GM:4,UBMem:11,URMA:11,Jetty:12,JFS:12,JFR:12,JFC:12,WR:21,WQE:21,CQE:21,SGE:21,SQ:12,RQ:12,CQ:12,VA:13,PA:13,IPC:22,HCCL:16,SHMEM:17,Stream:2,Doorbell:21,HIXL:17,HCOMM:16};
function renderResults(){
 const q=$('#query').value.trim().toLowerCase().replaceAll('ub memory','ubmem').replaceAll('ub_mem','ubmem'),res=$('#results');
 res.replaceChildren();res.scrollTop=0;
 const group=(name,rows)=>{
   if(!rows.length)return;
   const t=document.createElement('div');t.className='result-category';t.textContent=name+'　'+rows.length;
   res.append(t,...rows)
 };
 function result(title,line,url){
   const a=document.createElement('a'),b=document.createElement('b'),small=document.createElement('small');
   a.href=url;b.textContent=title;a.append(b);
   if(line){
     const k=line.toLowerCase().indexOf(q);
     if(!q||k<0)small.textContent=line;
     else{
       const mark=document.createElement('mark');mark.textContent=line.slice(k,k+q.length);
       small.append((k>24?'…':'')+line.slice(Math.max(0,k-24),k),mark,line.slice(k+q.length,k+q.length+50)+(k+q.length+50<line.length?'…':''))
     }
     a.append(small)
   }
   a.onclick=()=>{
     find.close();
     if(location.hash===url)window.scrollTo(0,0);
     if(apiEntries.has(title)){
       const focusCode=()=>requestAnimationFrame(()=>{
         if(location.hash!==url)return;
         const code=[...document.querySelectorAll('article.shown pre,article.shown code')].find(el=>el.textContent.includes(title));
         if(code){code.scrollIntoView({block:'center'});code.classList.add('search-flash');setTimeout(()=>code.classList.remove('search-flash'),2000)}
       });
       if(location.hash===url)focusCode();else window.addEventListener('hashchange',focusCode,{once:true})
     }
   };
   return a
 }
 const match=v=>v.toLowerCase().includes(q);
 const terms=[],apis=[],toc=[],body=[],labs=document.createElement('div');
 for(const [k,v] of Object.entries(window.a5Terms||{})){
   if(!match(k)&&(/[a-z]/.test(q)||!match(v)))continue;
   const entry=window.mapKey?.(k),i=(termHome[k]||30)-1;
   const a=result(k+'　·　'+(entry?'知识地图':'第 '+book[i].num+' 章'),v,entry?'#map-'+entry:lesson(i));
   terms.push(a)
 }
 terms.sort((a,b)=>Number(b.innerText.toLowerCase().startsWith(q+'　'))-Number(a.innerText.toLowerCase().startsWith(q+'　')));
 for(const [k,set] of apiEntries)if(match(k)){
   const i=[...set].find(i=>[19,20,21,22,23].includes(i))??[...set][0];
   apis.push(result(k,'第 '+book[i].num+' 章　'+book[i].title,lesson(i)))
 }
 corpus.forEach((s,i)=>{
   const title=book[i].num+'　'+book[i].title;
   if(match(title)||match(parts[book[i].part]))toc.push(result(title,q?s:'',lesson(i)));
   else if(match(s))body.push(result(title,s,lesson(i)))
 });
 window.appendLabResults?.(q,labs);
 const allLabs=[...labs.children];
 if(!q){
  group('章节',toc);group('实验室',allLabs);group('术语',terms);group('接口',apis)
 }else{
  if(terms.some(t=>match(t.firstChild.textContent.split('　')[0])))group('术语',terms);
  if(apis.length)group('接口',apis);
  group('实验室',allLabs);group('章节',[...toc,...body]);
  if(!terms[0]?.parentNode)group('术语',terms)
 }
 if(!res.children.length)res.textContent='没有找到相关内容。试试 Jetty、AIV、DDR 或函数名。'
}

function search(){document.body.classList.remove('open');$('#query').value='';renderResults();find.showModal();$('#query').focus()}
$('#query').oninput=renderResults;
$('.search').onclick=search;
$$('.close').forEach(x=>x.onclick=()=>x.closest('dialog').close());
[zoom,find].forEach(x=>x.onclick=e=>{if(e.target===x)x.close()});
document.addEventListener('keydown',e=>{
  if(isLabPage()||inLibrary()||find.open||zoom.open||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented)return;
  if(e.key==='Escape')document.body.classList.remove('open');
  if(e.target.tagName==='SELECT')return;
  if(e.key==='/'){e.preventDefault();search()}
  if(e.key==='ArrowRight')go(current+1);
  if(e.key==='ArrowLeft')go(current-1);
});

openChapter();

$('#poster').onclick=()=>{
 stop();let well=zoom.querySelector('.enlarged');
 let svg=$('#foldout svg').cloneNode(true);svg.innerHTML=svg.innerHTML.replaceAll('arr-20-','poster-20-');
 well.replaceChildren(svg);
 zoom.querySelector('.walk-open').hidden=false;
 zoom.querySelector('b').textContent='整机全图　/　点右侧 NPU，演示从 NPU 0 写入';
 zoom.showModal();
 let w=Math.max(700,Math.min(990,well.clientWidth));
 function setZoom(){svg.style.width=w+'px'}setZoom();
 zoom.querySelector('.zoommore').onclick=()=>{w=Math.min(3400,w*1.3);setZoom()};
 zoom.querySelector('.zoomless').onclick=()=>{w=Math.max(300,w/1.3);setZoom()};
 well.scrollTo(0,0);
};

chapters.forEach(c=>{
 const srcs=[...c.querySelectorAll('footer a[href*="/blob/"]')];if(!srcs.length)return;
 const d=document.createElement('details');d.className='details';
 const summary=document.createElement('summary');summary.textContent='展开源码文件与行号';d.append(summary);
 srcs.forEach(a=>{
  const item=document.createElement('a');item.href=a.href;item.target='_blank';item.rel='noopener';
  let url=new URL(a.href);item.textContent=decodeURI(url.pathname.replace(/^\/(cann|openeuler)\//,'').replace(/\/blob\/[a-f0-9]+\//,'/'))+url.hash.replace('#L',':');
  a.title=item.textContent;d.append(item)
 });c.querySelector('footer').after(d)
});
$('#saveSample').onclick=()=>{
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([$('#queryExample').textContent],{type:'text/plain;charset=utf-8'}));
 link.download='inspect_a5.cpp';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),20000)
};
window.addEventListener('beforeprint',()=>{document.title='读懂一台 A5 服务器 · 昇腾 950DT 计算与通信图解';document.body.style.setProperty('--font','18px')});
window.addEventListener('afterprint',()=>{document.body.style.removeProperty('--font')});

(()=>{
// CANN SHMEM source references for this teaching example.
const repo='https://gitcode.com/cann/shmem/blob/21f679339e8f940a7bd662eaddcc59c5101969b0/';
const engine='src/device/gm2gm/engine/shmem_device_',ud=engine+'udma.hpp',mt=engine+'mte.hpp',
      udemo='examples/udma_demo/',mdemo='examples/shmem_perftest/mte_perftest/';
const stages={
  urma:['准备','发起','填单','提交','搬运','等待','同步'],
  ubmem:['准备','发起','寻址','读入','写出','等待','同步']
};

// -1 表示主机 DDR。只有非负编号可以传入 Runtime 作为设备号。
const hostRoute=()=>state.from===-1||state.to===-1;
const endpoint=id=>id===-1?'CPU DDR':'NPU '+id+' HBM';
const direction=()=>state.from===-1?'h2d':state.to===-1?'d2h':'d2d';
const hostStages={
 urma:['准备','调用','注册','提交','搬运','完成','校验'],
 ubmem:['准备','映射','启动','读入','写出','等待','校验']
};
const sample='https://github.com/MrMC-Sqz/ascend-a5-guide/blob/main/host_transfer.asc';
const driver='https://gitcode.com/cann/driver/blob/44955dd9fd6c151f9ddf03613756b9387b7bc1fa/src/ascend_hal/svm/v3/';
const copySrc=driver+'op/ub_adapt/svm_ub_memcpy.c',jfsSrc=driver+'urma_adapt/urma_jetty/svm_urma_jetty.c';

// 对照同一份 1 MiB 输入。驱动分支用于解释同步接口，不能由调用返回值反推出后端。
function describeHost(){
 const u=state.mode==='urma',h=state.from===-1,id=h?state.to:state.from,npu='NPU '+id;
 const op=h?'WRITE':'READ',dir=h?'H2D':'D2H',call=h?'HOST_TO_DEVICE':'DEVICE_TO_HOST';
 const k=state.block,j=state.index,idle='尚未写入',pending='1 MiB · 等待确认';
 const cpu='主机 CPU',d=npu+' · ',pre=h?'输入已放入 DDR':'设备上的输入已就绪';
 const zero={actor:cpu,title:'准备 DDR 和 HBM',
  text:'程序选中 '+npu+'，在 CPU 的主机内存和这张卡的设备内存各申请 1 MiB。'+(h?'CPU 已在 DDR 填好输入，等着搬进 HBM。':'先把测试数据放进 HBM，接下来把它搬回 DDR。'),
  layer:'应用 · CANN Runtime',ref:[sample,68],code:['aclrtCreateContext(&r.ctx, '+id+');','aclrtMallocHost(&r.h, bytes);','aclrtMalloc(&r.d, bytes,','    ACL_MEM_MALLOC_HUGE_FIRST);'],mark:[1,2,3],
  detail:u?'本机 8 张卡的普通双向拷贝都已校验。这里先确认主机调用的方向和完成边界，内部执行单元转到搬运引擎实验室。':'本机 8 张卡都能完成映射搬运。这里先确认 DDR 别名和端到端方向，核内执行细节转到搬运引擎实验室。'};
 const check={actor:cpu,title:h?'读回一份，逐字节比对':'CPU 检查写回的 DDR',
  text:h?'目标是 '+npu+' 的 HBM。CPU 再用一次普通 D2H 拷贝，把结果取回另一块 DDR，和原始输入比较。':'目标是主机的 DDR。同步完成后，CPU 可以直接读这份结果，和预先保留的输入逐字节比较。',
  layer:'样例 · 数据校验',ref:[sample,u?(h?82:83):h?99:107],
  code:u?[...(h?['aclrtMemcpy(r.check, bytes, r.d, bytes,','    ACL_MEMCPY_DEVICE_TO_HOST);']:['// D2H 已完成，检查两份 DDR 数据']),'equal("memcpy-roundtrip",','      r.h, r.check);']:[...(h?['aclrtMemcpy(r.check, bytes, r.d, bytes,','    ACL_MEMCPY_DEVICE_TO_HOST);']:[]),'equal("mapped-'+dir+'", r.h, r.check);','aclrtHostUnregister(r.h);'],
  mark:u?(h?[2,3]:[1,2]):h?[2,3]:[0,1],
  detail:u?'8 张卡的 memcpy-roundtrip 均为 PASS。校验覆盖 1,048,576 字节。0、1 卡另做的诊断记录了主机 URMA 提交，其他卡的后端仍需跟踪。':'8 张卡的 mapped-'+dir+' 均为 PASS。两个方向用不同的输入图案。两次核函数都执行完并校验后，程序才注销映射、释放内存。'};
 const steps=u?[zero,{
  actor:cpu+' · 同步调用',title:h?'主机发起一次写入':'主机发起一次读回',
  text:pre+'。CPU 调用 aclrtMemcpy，目标地址写在前面，源地址写在后面。'+(h?'从主机看，数据要送到设备。':'虽然数据从 NPU 出发，下命令的仍然是 CPU。'),
  layer:'应用 · '+dir,ref:[sample,h?81:82],code:['aclrtMemcpy(',(h?'    r.d, bytes,     // 目标 HBM':'    r.check, bytes, // 目标 DDR'),(h?'    r.h, bytes,     // 源 DDR':'    r.d, bytes,     // 源 HBM'),'    ACL_MEMCPY_'+call+');'],mark:[3],
  detail:'按实际方向传合法的 kind。9.2.1 同步接口把它列为预留参数，系统检查源和目标地址。它也不会替调用方同步其他流。接下来 4 步展开 SVM v3 选择 UB 同步拷贝实现时的内部过程，应用无需再调用这些私有接口。'
 },{
  actor:cpu+' · SVM 驱动',title:'让通信端口认得两块内存',
  text:'驱动申请通信通道，注册或复用主机内存段，取得可访问两端的段信息。'+(h?'DDR 是本地源，HBM 是远端目标。':'HBM 是远端源，DDR 是本地目标。'),
  layer:'驱动 · 准备内存段',ref:[copySrc,280],code:['svm_urma_chan_alloc(devid, &chan_id);','svm_ub_copy_register_seg_in_context(','    devid, host_info, dir,','    chan_id, &local_tseg);'],mark:[1,2,3],
  detail:'注册段给通信硬件提供地址范围和访问权限。这里无需把 DDR 映射成 AIV 能用的设备指针，数据仍在源内存里。'
 },{
  actor:cpu+' · 提交到 SQ',title:'提交一条 '+op+' 请求',
  text:'驱动填写源、目标、长度和操作码，通过 JFS 将请求提交到发送队列。'+(h?'主机要把本地数据写进设备，所以用 WRITE。':'主机要从设备取数据，所以用 READ。')+'队列里放的是任务说明。',
  layer:'URMA · 发送请求',ref:[jfsSrc,310],code:['// 本次操作为 URMA_OPC_'+op,'jetty->jfs_wrs[j].opcode = para->opcode;','jetty->jfs_wrs[j].flag.bs.complete_enable = 1;','urma_post_jfs_wr(jetty->jfs,','    /* 首条工作请求 */ first, &bad_wr);'],mark:[0,3,4],
  detail:'JFS 是 URMA 中只发送的单边 Jetty，关联发送队列 SQ。第 12 章还介绍了能收能发的标准 Jetty。一次拷贝可能拆成多条请求。'
 },{
  actor:'主机与 '+npu+' · UB 端口',title:h?'数据从 DDR 写入 HBM':'请求向下，数据向上',
  text:h?'主机侧通信硬件从 DDR 取出数据，沿 UB 互联发送。'+npu+' 侧接收并写入 HBM。CPU 负责发起，AIV 无需逐块接力。':'蓝色 READ 请求从主机发往 '+npu+'。设备读出 HBM，橙色数据沿 UB 返回主机并写进 DDR。两支箭头的方向相反。',
  layer:'驱动 · 方向与操作码',ref:[copySrc,43],code:['// 上一步操作码的选择依据','return (dir == SVM_H2D_CPY)','    ? URMA_OPC_WRITE','    : URMA_OPC_READ;'],mark:[h?2:3],
  detail:'这一刻由硬件搬数据，CPU 没有再调用一次拷贝。这里按驱动语义画出逻辑路径，省去缓存、分包和交换细节。'
 },{
  actor:cpu+' · 查询 CQ',title:'等到所有请求完成',
  text:'通信硬件写入完成记录。驱动先等待通知，再通过 JFC 从完成队列 CQ 取出记录并检查状态。成功后才清理本次资源，让同步拷贝返回。',
  layer:'URMA · 等待与检查',ref:[jfsSrc,382],code:['ascend_urma_wait_jfc(jetty->jfce,','    1, timeout_ms, &jfc);','cnt = urma_poll_jfc(','    jetty->jfc, 1, jetty->crs);','// 检查 URMA_CR_SUCCESS'],mark:[2,3,4],
  detail:'发送成功只说明工作已提交。完成记录描述通信结果，逐字节检查还需要应用自己做。'
 },check]:[zero,{
  actor:cpu+' · Runtime',title:'给 DDR 一个设备可用的地址',
  text:'CPU 确认 '+npu+' 的 AIV 支持访问已注册内存后，注册这块 DDR，再取出设备指针 mapped。它和 CPU 指针 r.h 指向同一份数据。',
  layer:'应用 · Host 映射',ref:[sample,88],code:['aclrtHostRegisterV2(r.h, bytes,','    ACL_HOST_REG_MAPPED);','aclrtHostGetDevicePointer(','    r.h, &mapped, 0);'],mark:[0,1,2,3],
  detail:'紫色表示地址关系。此时没有复制 1 MiB。设备别名只交给支持它的设备代码，普通 aclrtMemcpy 仍使用原始主机指针。'
 },{
  actor:cpu+' → '+npu+' AIV',title:'启动一个向量核',
  text:'CPU 把两个地址交给 mapped_copy。'+(h?'输入 alias 指向主机 DDR，输出 dev 指向本地 HBM。':'输入 dev 指向本地 HBM，输出 alias 指向主机 DDR。')+'核内留出 64 KiB 作临时缓冲。',
  layer:'应用 · 启动核函数',ref:[sample,h?98:106],code:['auto alias = static_cast<uint8_t*>(mapped);','auto dev = static_cast<uint8_t*>(r.d);','mapped_copy<<<1, nullptr, r.stream>>>(',h?'    alias, dev);':'    dev, alias);'],mark:[2,3],
  detail:'核函数按源、目标的顺序收参数。图中的核内 UB 是 Unified Buffer，跨设备连线的 UB 是 UnifiedBus。'
 },{
  actor:d+'AIV / MTE2',title:h?'向量核从 DDR 拉取一块':'从本地 HBM 读入一块',
  text:h?'MTE2 向映射的 DDR 地址发读请求。蓝色请求向上，橙色数据向下。第一块 64 KiB 直接进入这颗 AIV 的核内 UB。':'MTE2 把 '+npu+' 本地 HBM 的前 64 KiB 读进核内 UB。这一步在芯片内部完成，主机 DDR 还没收到数据。',
  layer:'核函数 · 读入',ref:[sample,21],code:['// input 指向 '+(h?'映射的 DDR':'本地 HBM'),'AscendC::DataCopy(buf, input[off], tile);','// MTE2 完成后，MTE3 才能读 buf','SetFlag<HardEvent::MTE2_MTE3>(0);','WaitFlag<HardEvent::MTE2_MTE3>(0);'],mark:[1],
  detail:'buf 是核内缓冲。tile 按 uint8_t 元素计数，一次读取 65,536 字节。事件保证写出单元不会提前使用缓冲。'
 },{
  actor:d+'AIV / MTE3',title:h?'把这一块写进 HBM':'沿 UB 把这一块写回 DDR',
  text:'第 '+k+' 块从偏移 '+((k-1)*64)+' KiB 开始。MTE3 '+(h?'把核内 UB 里的数据写进本卡 HBM。这一步只用本地通路。':'通过映射地址把核内 UB 里的数据写入主机 DDR。这一步跨越主机与设备之间的互联。'),
  layer:'核函数 · 写出',ref:[sample,25],code:['// output 指向 '+(h?'本地 HBM':'映射的 DDR'),'AscendC::DataCopy(output[off], buf, tile);','// 还有下一块时才复用缓冲','SetFlag<HardEvent::MTE3_MTE2>(0);','WaitFlag<HardEvent::MTE3_MTE2>(0);'],mark:[1],
  detail:'拖动滑块查看 16 次读写中的任意一次。每次都先读入、再写出。复用同一块缓冲前，必须等上一次写出完成。'
 },{
  actor:d+'AIV → 主机 CPU',title:'等最后一次写入结束',
  text:'16 块合计 1 MiB。核内用事件等最后一次 MTE3 写出结束。CPU 在流上等待核函数完成，随后才可以'+(h?'取回 HBM 里的结果做比对。':'安全读取 DDR 里的结果。'),
  layer:'核函数与主机 · 同步',ref:[sample,31],code:['// 设备内','SetFlag<HardEvent::MTE3_S>(0);','WaitFlag<HardEvent::MTE3_S>(0);','// 主机侧','aclrtSynchronizeStream(r.stream);'],mark:[2,4],
  detail:'核内事件解决搬运单元之间的先后顺序，流同步保证主机不会过早读取或注销仍在使用的内存。'
 },check];
 return {...steps[j],scratch:u?'无需使用':j<2?'未分配':j===2?'已预留 64 KiB':j<5?'第 '+(j===3?1:k)+' 块 · 64 KiB':'搬运结束',
  result:j<4?idle:j===4&&!u?k*64+' KiB / 1 MiB':j===4?pending:j===5?'1 MiB · 已完成':'1 MiB · 校验通过'};
}

function describe(){
 if(hostRoute())return describeHost();
 const u=state.mode==='urma',s=state.from,d=state.to,k=state.block;
 const src='NPU '+s,dst='NPU '+d,who=src+' · ',peer='int peer = '+d+';',idle='还没写入',pending='1 MiB · 等待同步';
 const pre={
   actor:'主机 CPU · 所有参与进程',title:'给两张卡准备好内存',
   text:'每个进程绑定一张卡，选择 URMA 请求入口或 UBMem 映射入口，并按相同顺序申请两块设备内存。我们把 1 MiB 输入放在 '+src+' 的 src，准备写进 '+dst+' 的 dst。',
   layer:'Host · 初始化节选',ref:u?[udemo+'main.cpp',65]:['include/host/shmem_host_def.h',246],
   code:['aclrtSetDevice(device_id);','// 选择 '+(u?'URMA 请求入口':'UBMem 映射入口'),'aclshmemx_init_attr(','    ACLSHMEMX_INIT_WITH_DEFAULT, &attr);','auto src = aclshmem_malloc(n);','auto dst = aclshmem_malloc(n);'],mark:[1,2],
   detail:'这一步只准备设备上下文、入口接口和两端 HBM。descriptor、队列以及具体执行引擎不在本页展开。',
   scratch:'暂未使用',result:idle
 };
 const launch={
   actor:who+' · 设备端接口',title:'源卡提交一次跨卡搬运',
   text:'CPU 启动设备侧通信代码。'+src+' 调用选定的 put 入口，把本地 src 指向的 1 MiB 数据提交到 '+dst+' 的 dst。peer 是目标参与者的编号，这里约定它等于卡号。',
   layer:'设备端 · SHMEM 接口',ref:u?[udemo+'udma_demo_kernel.cpp',54]:[mdemo+'mte_perftest_kernel.cpp',72],
   code:[peer,'// uint8_t，每个元素占 1 字节','int n = 1 << 20;',u?'aclshmemx_udma_put_nbi(':'aclshmemx_mte_put_nbi(',u?'    dst, src, scratch, n, peer, id);':'    dst, src, buf, 65536, n, peer, id);'],mark:[3,4],
   detail:'这里展示入口函数的参数和数据方向。调用返回时，跨卡搬运可能仍未结束，等待与完成边界见后续步骤。',
   scratch:u?'接口参数已准备':'映射地址已准备',result:idle
 };
 const end={
   actor:'主机 CPU · 所有参与进程',title:dst+' 可以使用结果了',
   text:'各进程先等待自己的任务流结束，再一起通过同步屏障。这样，'+dst+' 上的程序就知道这次写入已结束，可以安排后续计算。',
   layer:'Host · 同步写法示例',ref:['examples/udma_atomic_add/main.cpp',73],
   code:['// 各参与进程都执行','aclrtSynchronizeStream(stream);','aclshmem_barrier_all();','// 目标卡可以启动下一个核函数'],mark:[1,2],
   detail:'源数据仍在 '+src+' 的 HBM。两种方式都复制了 1 MiB，主机 DDR 没有中转这份数据。切换方式，再看第 4、5 步的橙色箭头。',
   scratch:'本轮结束',result:'1 MiB · 可供使用'
 };
 const ur=[
  {
   actor:who+'AIV 向量核',title:'写清从哪里搬、搬到哪里',
   text:'AIV 在核内暂存区填写工作描述符 WQE。它把目标地址和操作写入 SQE，再用 SGE 记录源地址与长度。1 MiB 的数据还留在源卡 HBM。',
   layer:'put 内部 · 简写',ref:[ud,1309],
   code:['// 发往哪里，执行哪种操作','aclshmemi_udma_fill_sqe_ctx<…>(', '    sqeUb, remote_addr, …);','// 从哪里读，读多少字节','aclshmemi_fill_sge_header_ctx(','    sge_ub, message_len, …);'],mark:[1,2,4,5],
   detail:'核内 UB 是 Unified Buffer，属于 AI Core 的本地存储。卡与卡之间的 UB 指灵衢互联，两者缩写相同。',scratch:'工作描述符 WQE',result:idle
  },{
   actor:who+'AIV 与 MTE3',title:'先写发送队列，再通知 UDMA',
   text:'AIV 内的搬运单元 MTE3 把描述符从核内 UB 搬到 Jetty 关联的发送队列 SQ。AIV 等待队列项写好，才写门铃寄存器，通知通信引擎 UDMA 取任务。',
   layer:'put 内部 · 简写',ref:[ud,1331],
   code:['aclshmemi_udma_copy_wqe_from_ub_to_sq_async<…>(…);','aclshmemi_udma_wait_wqe_copy_from_ub_to_sq<…>(…);','aclshmemi_udma_ring_sq_doorbell(','    cur_head, qp_ctx_entry);'],mark:[2,3],
   detail:'Jetty 是 URMA 的通信端点。蓝色箭头表示控制请求，要传的 1 MiB 还没离开源卡。',scratch:'已提交工作描述',result:idle
  },{
   actor:who+'UDMA → 对端 UMMU',title:'UDMA 把数据送到对端',
   text:'UDMA 按队列项从 '+src+' 的 HBM 取数，经 UB 端口发往 '+dst+'。对端进行地址翻译和权限检查，数据写入目标 HBM。橙线表示这 1 MiB 的路径。',
   layer:'硬件执行 · 回看触发处',ref:[ud,1052],
   code:['// 上一步写门铃的底层指令','st_dev(cur_head, door_bell_addr, 0);','','// 此时无需再调用搬运接口'],mark:[1],
   detail:'这 1 MiB 不经过源卡的核内 UB。图中把传输合并显示，一个请求在链路上可以拆成多个包。',scratch:'仅暂存过工作描述',result:pending
  },{
   actor:who+'UDMA 和 AIV',title:'查到这次写入的完成记录',
   text:'UDMA 把完成记录 CQE 放入完成队列 CQ。源卡 AIV 调用 quiet，等待并检查对应记录。图中绿色箭头表示完成信息。',
   layer:'设备端 · 等待接口与内部实现',ref:[ud,1441],
   code:['aclshmemx_udma_quiet(peer);','','// quiet 内部，默认队列 0','aclshmemi_udma_poll_cq(','    actual_pe, 0, state->cqe_cnt);'],mark:[0],
   detail:'quiet 解决源卡如何确认完成。目标卡何时开始下一项计算，还需要通信双方约定。',scratch:'可复用',result:pending
  }
 ];
 const mem=[
  {
   actor:who+'AIV 向量核',title:'算出能写到对端的地址',
   text:'AIV 先算出 dst 在本地对称内存里的偏移，再加上 '+dst+' 映射到本卡的起始地址。得到的指针可以在 '+src+' 上使用，但它指向另一张卡的 HBM。',
   layer:'put 内部 · 地址公式简写',ref:[mt,47],
   code:['auto ptr = aclshmem_ptr(dst, peer);','','// 按字节计算，对应函数内部','offset = addr(dst) - heap_base;','remote = p2p_device_heap_base[peer]','       + offset;'],mark:[0,4,5],
   detail:'紫色表示地址关系。算出指针时，数据没有移动。这条路径无需为每一块数据填写 Jetty 关联的队列项。',scratch:'暂存区仍为空',result:idle
  },{
   actor:who+'AIV 内的 MTE2',title:'从源 HBM 读出第一块',
   text:'MTE2 是负责读入的搬运单元。它从 '+src+' 的 HBM 取出前 65,536 字节，放进核内 UB。MTE3 要等这次读入完成，才能把同一块数据写出去。',
   layer:'put 循环内 · 首轮简写',ref:[mt,201],
   code:['aclshmemi_copy_gm2ub(','    buf, src, 65536);','// 由 MTE2 通知 MTE3','SetFlag<HardEvent::MTE2_MTE3>(id);','WaitFlag<HardEvent::MTE2_MTE3>(id);'],mark:[0,1],
   detail:'同样在用核内 UB，这次里面装的是准备传给对端的真实数据。此时橙线只出现在源卡内部。',scratch:'第 1 块 · 64 KiB',result:idle
  },{
   actor:who+'MTE3 → 对端 UMMU',title:'把第 '+k+' 块写进 '+dst,
   text:'MTE3 把暂存数据写到映射地址。地址译码器选出目的端口，数据通过 UB 互联，在对端翻译地址并检查权限，落入目标 HBM。',
   layer:'put 循环内 · 按字节简写',ref:[mt,204],
   code:['// 第 '+k+' 块，循环下标从 0 开始','int i = '+(k-1)+';','aclshmemi_copy_ub2gm(','    remote_ptr + i * 65536,','    buf, 65536);'],mark:[2,3,4],
   detail:'本轮从目标区偏移 '+((k-1)*65536).toLocaleString('en-US')+' 字节处开始，写入 65,536 字节。拖动滑块，对照循环下标和目标 HBM 的进度。',scratch:'第 '+k+' 块 · 64 KiB',result:(k===16?'1 MiB':k*64+' KiB')+' · '+k+' / 16 块'
  },{
   actor:who+'MTE2、MTE3 与 AIV',title:'16 块都要等写完',
   text:'前 15 轮，每次都要等 MTE3 写完，MTE2 才能复用这块暂存区。最后一次写出后，调用者再通过一对事件让标量控制单元等到 MTE3 完成。',
   layer:'设备端 · 最后一轮后',ref:[mdemo+'mte_perftest_kernel.cpp',76],
   code:['// 示例省略 AscendC 命名空间','SetFlag<HardEvent::MTE3_S>(id);','WaitFlag<HardEvent::MTE3_S>(id);'],mark:[1,2],
   detail:'1 MiB ÷ 64 KiB = 16 轮。这里汇总所有轮次。等待本卡搬运单元完成后，还要让对端知道它可以读取了。',scratch:'64 KiB · 已周转 16 次',result:pending
  }
 ];
 return [pre,launch,...(u?ur:mem),end][state.index]
}

function drawMachine(){
 const u=state.mode==='urma',step=state.index,src=state.from,dst=state.to,mirror=!hostRoute()&&src>dst;
 const ink='#17304d',muted='#516b80',edge='#bdd0e1',panel='#eef4f9',blue='#285be0',orange='#db6314',green='#087661',violet='#7745bf';
 const pal={ctrl:blue,data:orange,map:violet,done:green};
 let art=[],routes=[];
 const add=v=>art.push(v),X=x=>mirror?940-x:x;
 function rect(x,y,w,h,fill,stroke='none',r=7,t=1.45,cl=''){
   add('<rect class="'+cl+'" x="'+(mirror?940-x-w:x)+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+t+'"/>')
 }
 function t(x,y,text,col=ink,size=19,b=620){
   add('<text x="'+X(x)+'" y="'+(y+size*.35)+'" font-size="'+size+'" fill="'+col+'" text-anchor="middle" font-weight="'+b+'">'+text+'</text>')
 }
 function line(x,y,x2,y2,c=edge,w=2){add('<path d="M'+X(x)+' '+y+'L'+X(x2)+' '+y2+'" stroke="'+c+'" stroke-width="'+w+'" fill="none"/>')}
 function signal(c,pts){
   const path=typeof pts==='string'?pts:'M'+pts.map(([x,y])=>X(x)+' '+y).join('L');
   const long=typeof pts==='string'||(Math.abs(pts[0][0]-pts[pts.length-1][0])+Math.abs(pts[0][1]-pts[pts.length-1][1])>55);
   routes.push('<g data-flow="'+c+'"><path d="'+path+'" fill="none" stroke="#f9fbfd" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/><path d="'+path+'" fill="none" stroke="'+pal[c]+'" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.6" marker-end="url(#flow-'+c+')"/><path class="walk-stream" d="'+path+'" fill="none" stroke="white" stroke-linecap="round" stroke-width="2.2" stroke-dasharray="3 17" />'+(c==='data'&&long?'<path class="walk-payload" d="'+path+'" fill="none" stroke="#ce5307" stroke-linecap="round" stroke-width="8" stroke-dasharray="4 56"/>':'')+'</g>')
 }
 function glow(x,y,w,h,c,rad=10){
   if(!c)return;
   add('<g data-active="'+c+'">');rect(x-5,y-5,w+10,h+10,pal[c]+'18',pal[c],rad,2.6);add('</g>')
 }
 function startLabel(key){
   const title=hardware[key][0];
   add('<g class="walk-part" role="button" tabindex="0" data-part="'+key+'" aria-label="查看说明，'+title+'"><title>'+title+' · 点按查看作用</title>');
 }
 function part(x,y,w,h,title,sub,kind,c){
   startLabel(hostRoute()&&title==='核内 UB'?'本卡 UB':title==='AIV'&&x>500?(hostRoute()?'本卡 AIV':'peer'):title);
   const [bg,rim,fg]=({cpu:['white','#adc1d4',ink],core:['#dcf5ef','#75cabb',green],comm:['#e9f0ff','#9bb7fb',blue],addr:['#f2edff','#b9a7e9',violet],mem:['#fff2de','#efa959','#a74e0a'],idle:['#f9fbfc','#cedbe6','#5a7287']})[kind];
   if(kind==='core'&&title!=='核内 UB'||kind==='cpu'||kind==='idle')for(let i=9;i<h-4;i+=8){rect(x-6,y+i,6,3.5,rim,'none',1);rect(x+w,y+i,6,3.5,rim,'none',1)}
   glow(x,y,w,h,c);if(title==='核内 UB')rect(x,y+4,w,h-1,'#fff',rim,8);rect(x,y,w,h,bg,rim,8);
   t(x+w/2,y+h/2-(sub?12:0),title,fg,19.5,670);
   if(sub)t(x+w/2,y+h/2+14,sub,muted,16.5,490);add('</g>');
 }
 function mem(x,y,w,h,name,sub,c,isSource,interactive=true){
   if(!interactive)startLabel('DDR');
   if(interactive)add('<g class="mem-hit" data-card="'+(isSource?src:dst)+'" tabindex="0" role="button" aria-label="把 '+endpoint(isSource?src:dst)+' 设为'+(isSource?'目标':'源')+'，交换方向"><title>点按交换方向</title>');
   glow(x,y,w,h,c);
   for(let k of [6,3,0])rect(x,y+k,w,h-6,k?'white':'#fff2df','#ffa955',6,1.35,k?'':'hit-frame');
   for(let i=0;i<5;i++)rect(x+(mirror?w-40:14)+i*6,y+12,2.6,h-30,i%2?'#ffa955':'#bd5608','none',.8)
   t(x+w/2+(mirror?-13:13),y+h/2-15,name,'#a54b09',19.5,650);
   t(x+w/2+(mirror?-13:13),y+h/2+10,sub,muted,16.5,480);
   if(interactive){
     const fill=isSource||step>=5?16:(step===4?(u?16:state.block):0);
     for(let i=0;i<16;i++)rect(x+2+i*(w-2)/16,y+h+9,(w-2)/16-3,6,i<fill?(isSource?'#ee994d':step===6?green:orange):'#cedde7','none',2)
   }
   add('</g>');
 }
 function frame(x,y,w,h,title,badge){
   rect(x,y,w,h,panel,edge,15);
   const min=mirror?940-x-w:x;
   add('<rect x="'+(min+18)+'" y="'+(y+18)+'" width="10" height="10" rx="1.5" fill="'+ink+'"/>');
   add('<text x="'+(min+38)+'" y="'+(y+30)+'" font-size="19" fill="'+ink+'" font-weight="670">'+title+'</text><text x="'+(min+w-(hostRoute()&&y===319?128:17))+'" y="'+(y+30)+'" text-anchor="end" fill="'+muted+'" font-weight="500" font-size="17">'+badge+'</text>')
 }
 function queue(x,y,w,full,c){
   startLabel(hostRoute()?(full?'JFC':'JFS'):(full?'CQ':'Jetty'));glow(x,y,w,62,c);rect(x,y,w,62,'white',full?green:'#9db7ef');
   t(x+w/2,y+16,hostRoute()?(full?'JFC · CQ':'JFS · SQ'):(full?'CQ 完成队列':'Jetty · SQ'),full?green:blue,16,620);
   for(let i=0;i<5;i++)rect(x+10+i*27,y+32,22,21,i===0&&step>=3?(full?green:blue):'#f3f7fa',full?'#8bcdbb':'#b1c7ed',3,1);
   if(step>=3)t(x+21,y+42,full?'✓':'≡','white',17,650);add('</g>')
 }
 // The two NPU frames have fixed physical order. Only the data direction changes.
 const defs=Object.entries(pal).map(([id,c])=>'<marker id="flow-'+id+'" markerWidth="4.4" markerHeight="4.4" refX="3.95" refY="2.2" orient="auto"><path fill="'+c+'" d="M0 0L4.4 2.2L0 4.4L.9 2.2Z"/></marker>').join('');
 add('<svg viewBox="0 0 940 540" role="group" aria-label="'+(u?'URMA':'UBMem')+'，从 '+(hostRoute()?endpoint(src)+' 搬到 '+endpoint(dst):'NPU '+src+' 写入 NPU '+dst)+'" xmlns="http://www.w3.org/2000/svg" style="font-family:-apple-system,PingFang SC,Microsoft YaHei,sans-serif"><defs>'+defs+'</defs>');
 // 搬运页只保留端到端视图。内部执行单元在搬运引擎实验室展开。
 const hostView=hostRoute(),h=src===-1,device=h?dst:src;
 frame(13,10,914,123,'Host 主机','应用与入口接口');
 part(38,49,278,61,'CPU × 2',step===0?'准备参数':step>=5?'等待完成':'调用搬运接口','cpu',step===0?'ctrl':step>=5?'done':'');
 if(hostView) mem(616,49,278,68,'DDR',h?'源数据 · 1 MiB':'目标数据 · 1 MiB','',false,false);
 else part(616,49,278,61,'主机接口','负责启动与同步','idle',step===0?'ctrl':step>=5?'done':'');
 frame(13,193,371,332,'NPU '+(hostView?device:src),hostView?(h?'目标端':'源端'):'源端 · 发起');
 if(hostView){
   part(38,251,144,67,'入口 API',u?'URMA 请求':'UBMem 映射','comm',step===1?'ctrl':step>=4?'data':'');
   part(212,251,151,67,'端到端通路',h?'写入 HBM':'读回 DDR','comm',step>=4?'data':'');
   mem(38,450,325,55,'HBM',h?(step>=5?'目标已写入':'目标区 · 等待'): '源数据 · 1 MiB',step>=4?'data':step===6?'done':'',true);
 }else{
   part(38,251,144,67,'入口 API',u?'URMA 请求':'UBMem 映射','comm',step===1?'ctrl':step>=4?'data':'');
   part(212,251,151,67,'源侧访问',u?'提交请求':'使用映射地址','addr',step>=2?'ctrl':'');
   mem(38,450,325,55,'HBM · 源',step>=5?'1 MiB · 已发送':'1 MiB · 已就绪',step>=4?'data':step===6?'done':'',true);
 }
 frame(556,193,371,332,'NPU '+(hostView?device:dst),hostView?(h?'设备端':'主机端'):'目标端 · 接收');
 if(hostView){
   part(578,251,151,67,'目标接口',h?'接收 HBM':'接收 DDR','comm',step>=4?'data':'');
   part(759,251,144,67,'目标内存',h?'写入 HBM':'写入 DDR','mem',step>=5?'done':step>=4?'data':'');
   mem(578,450,325,55,h?'HBM · 目标':'DDR · 目标',step===6?'1 MiB · 可用':step>=4?'写入中':'等待写入',step===6?'done':step>=4?'data':'',false);
 }else{
   part(578,251,151,67,'目标接口','接收数据','comm',step>=4?'data':'');
   part(759,251,144,67,'目标内存','写入 HBM','mem',step===6?'done':step>=4?'data':'');
   mem(578,450,325,55,'HBM · 目标',step===6?'1 MiB · 可用':step>=4?'写入中':'等待写入',step===6?'done':step>=4?'data':'',false);
 }
 startLabel('UB 互联');rect(381,258,178,58,'#f7faff','#9db7e6',15,1.6);
 for(const y of [273,285,297])line(397,y,543,y,'#8daaf0',2.2);
 for(const x of [391,549]){rect(x-7,264,14,42,'#fff',blue,3);add('<circle cx="'+X(x)+'" cy="285" r="4.2" fill="#fff" stroke="'+blue+'" stroke-width="1.7"/>')}
 t(470,245,'UB 互联',blue,18.5);t(470,328,step>=4?(hostView?(h?'DDR → HBM':'HBM → DDR'):'NPU '+src+' → NPU '+dst):step>=5?'完成边界':'数据尚未跨端',step>=4?'#b4520b':step>=5?green:muted,16,570);add('</g>');
 const hostLink='M'+X(316)+' 79.5 L'+X(616)+' 79.5';
 if(hostView){
   signal('ctrl',hostLink);
   signal('data',h?[[730,117],[730,190],[730,450]]:[[730,450],[730,190],[730,117]]);
 }else{
   signal('ctrl',hostLink);
   const smoothBus='M'+X(363)+' 477 C'+X(376)+' 477 '+X(384)+' 467 '+X(384)+' 450 L'+X(384)+' 322 C'+X(384)+' 300 '+X(397)+' 285 '+X(418)+' 285 H'+X(522)+' C'+X(543)+' 285 '+X(556)+' 300 '+X(556)+' 322 L'+X(556)+' 450 C'+X(556)+' 467 '+X(564)+' 477 '+X(578)+' 477';
   signal('data',smoothBus);
 }
 if(step>=5)signal('done',hostView?[[730,450],[730,190],[178,110]]:[[730,477],[730,190],[178,110]]);
 add(routes.join(''));add('</svg>');return art.join('')
}

const lab=document.getElementById('transfer'),el=id=>document.getElementById('walk-'+id),big=el('zoom');
const state={mode:'urma',index:0,from:0,to:1,block:1};
let auto=null;let blocks=null;
const hardware={
 'CPU × 2':['CPU · 主机处理器','主机上有两颗 CPU。应用在这里分配内存、配置通信资源、启动核函数，并等待设备工作完成。'],
 'DDR':['DDR · 主机内存','CPU 运行程序会用到这块内存。起点和终点都选在 NPU 的 HBM，本例的 1 MiB 数据无需先回主机。'],
 'AIV':['AIV · AI Core 的向量核','它能执行向量运算，也有标量控制和搬运单元。这里用它发起写入。MTE2 可以把数据读进核内，MTE3 可以把数据写出去。'],
 'peer':['目标卡的 AIV','本例是单边写入，目标向量核无需逐块接收。程序按约定完成同步后，可在目标卡上启动计算。'],
 '核内 UB':['Unified Buffer · 核内暂存区','这块片上内存属于计算核。这里的 URMA 路线暂存工作描述，UBMem 路线暂存每一块实际数据。'],
 'UDMA':['UDMA · 通信引擎','收到门铃通知后，UDMA 读取发送队列中的工作描述，按地址和长度搬运数据，并按配置报告完成。'],
 'UMMU':['UMMU · 地址翻译与访问控制','硬件要确认请求能否访问指定内存，并把虚拟地址转换到实际存储位置。图里只展开对端这部分。'],
 'Jetty':['Jetty · URMA 通信端点','图中展开了它关联的发送队列 SQ。小格里放的是工作描述符。轮到 UDMA 执行时，才按描述符里的地址去读数据。'],
 'CQ':['CQ · 完成队列','硬件把完成记录写到这里。源卡知道请求的完成状态，并不意味着目标程序已读过数据。'],
 '对端映射':['对端映射 · 本卡看到的地址窗口','本卡能用一个地址访问对端内存。本例把 dst 在本地对称内存中的偏移，加到目标卡映射的起始地址上。'],
 '地址译码器':['Memory Decoder · 地址译码器','写入映射地址时，这个单元根据地址找出目的节点和地址信息，再由 UB 端口把访问送过去。'],
 'UB 互联':['UnifiedBus · 灵衢互联','端到端数据从源内存经过这条逻辑通路到达目标内存。实际端口、交换设备和跳数由系统决定。'],
 '入口 API':['搬运入口接口','这里展示应用如何选择 URMA 请求入口或 UBMem 映射入口。descriptor、队列和具体执行引擎请转到搬运引擎实验室。'],
 '端到端通路':['端到端数据通路','这里只追踪源内存、入口接口、互联和目标内存，不展开内部 descriptor 或 MTE/UDMA 过程。'],
 '目标接口':['目标端接口','目标侧只保留数据到达和可用的边界。完成通知与执行单元的细节在搬运引擎实验室查看。'],
 '源侧访问':['源端访问边界','源端只展示数据从哪块内存出发，以及接口如何把这次搬运交给通路。'],
 '目标内存':['目标内存边界','目标端只展示数据何时到达目标内存。具体由哪个执行单元完成，请转到搬运引擎实验室。'],
 '主机接口':['主机侧接口','CPU 负责调用 Runtime 接口和等待完成。DDR 是数据起点或终点时才进入这条端到端路径。']
};

// 按方向切换时保留当前设备，返回卡间视图时恢复原来那一对卡。
const matrix=el('matrix');
let cardPair=[0,1];
function setPath(path,mode=state.mode){
 if(!hostRoute())cardPair=[state.from,state.to];
 const id=hostRoute()?Math.max(state.from,state.to):state.from;
 if(path==='d2d'){
   const other=cardPair.includes(id)?cardPair.find(n=>n!==id):cardPair[1];
   [state.from,state.to]=cardPair.includes(id)?cardPair:[id,other];
 }else [state.from,state.to]=path==='h2d'?[-1,id]:[id,-1];
 state.mode=mode;state.block=1;state.index=0;
}
const initial=new URLSearchParams(location.search);
if(location.hash==='#transfer'&&['h2d','d2h'].includes(initial.get('route')))setPath(initial.get('route'),initial.get('mode')==='ubmem'?'ubmem':'urma');
lab.querySelectorAll('[data-pathway]').forEach(btn=>btn.onclick=()=>{setPath(btn.dataset.pathway);jump(0)});
el('compare').onclick=()=>{pause();matrix.showModal();matrix.scrollTop=0};
el('dismiss').onclick=()=>matrix.close();
matrix.onclick=e=>{if(e.target===matrix){
 const r=matrix.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)matrix.close()
}};
matrix.querySelectorAll('[data-run]').forEach(btn=>btn.onclick=()=>{
 matrix.close();setPath(...btn.dataset.run.split(' '));jump(0)
});
document.querySelectorAll('[data-example]').forEach(link=>link.addEventListener('click',()=>{
 const [path,mode]=link.dataset.example.split(' ');
 setPath(path,mode)
}));
function updateControls(){
 const host=hostRoute(),h=state.from===-1,npu=Math.max(state.from,state.to),dir=direction();
 lab.classList.toggle('host-route',host);
 el('pair').textContent=endpoint(state.from)+' → '+endpoint(state.to);
 lab.querySelectorAll('[data-pathway]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.pathway===dir)));
 matrix.querySelectorAll('[data-run]').forEach(btn=>btn.setAttribute('aria-current',String(btn.dataset.run===dir+' '+state.mode)));
 lab.querySelector('[data-mode="urma"] small').textContent=host?(h?'WRITE · 请求入口':'READ · 请求入口'):'请求入口';
 lab.querySelector('[data-mode="ubmem"] small').textContent=host?'AIV · 映射入口':'映射入口';
 el('ub').previousElementSibling.textContent=host?'NPU '+npu+' 源端状态':'源端状态';
 el('result').previousElementSibling.textContent=state.to===-1?'目标 DDR':'目标 HBM';
 lab.querySelector('.walk-legend small').textContent=host?'点 DDR 或 HBM 换向':'点部件看作用，点 HBM 换向';
}
Object.assign(hardware,{
 'Host UB':['UnifiedBus · 主机与设备互联','这台机器的 8 个设备均报告 Host 与 Device 通过 UB 连接。蓝色表示请求，橙色表示实际数据。读请求的方向与数据相反。'],
 '主机 UB 端口':['主机侧 UB 端口','队列路径中，主机侧通信硬件处理读写请求。映射路径中，主机侧响应设备对 DDR 的访问。图中省略了内存控制器和交换细节。'],
 '设备 UB 端口':['设备侧 UB 端口','它连接设备和主机。NPU 读取映射的 DDR 时，请求由设备发出，数据再从主机返回。'],
 '地址映射':['DDR 的设备地址','CPU 注册主机内存后取到一个设备可用的别名。图中紫色框表示地址关系，内存仍在主机上。'],
 'JFS':['JFS · URMA 发送端点','主机驱动通过 JFS 提交读写请求，描述长度、地址和操作。JFS 属于单边 Jetty，只绑定发送队列 SQ。'],
 'JFC':['JFC · URMA 完成对象','主机驱动通过 JFC 从关联的完成队列 CQ 取得记录，检查工作请求是否成功完成。'],
 '本卡 AIV':['AIV · 向量核','UBMem 路线上，由 AIV 控制 MTE2 读取和 MTE3 写出。主机驱动提交 URMA 请求时无需启动这个核。'],
 '本卡 UB':['Unified Buffer · 核内暂存区','本例的 AIV 路径用它暂存一块 64 KiB 的数据。主机发起 URMA 的路径无需经过核内暂存区。']
});

let previousPart=null;
function showPart(part){
 if(previousPart===part&&!el('help').hidden){closePart();return}
 previousPart=part;highlight(part);el('ddr').hidden=part.dataset.part!=='DDR';
 const [name,detail]=hardware[part.dataset.part];
 el('name').textContent=name;el('meaning').textContent=detail;el('help').hidden=false;
 (el('ddr').hidden?el('hide'):el('ddr')).focus({preventScroll:true})
}
function closePart(){
 highlight(null);el('help').hidden=true;if(previousPart&&previousPart.isConnected)previousPart.focus({preventScroll:true})
}
el('hide').onclick=closePart;
el('ddr').onclick=()=>{
 setPath('h2d');jump(0);el('src').focus({preventScroll:true})
};
function addPosterTarget(x,y,w,h,label,dst,mode){
 const hit=document.createElementNS('http://www.w3.org/2000/svg','rect');
 for(const [key,val] of Object.entries({class:'poster-target',x,y,width:w,height:h,rx:8,fill:'transparent',tabindex:0,role:'button','aria-label':label}))hit.setAttribute(key,val);
 hit.dataset.to=dst;hit.dataset.path=mode||'';
 const title=document.createElementNS('http://www.w3.org/2000/svg','title');title.textContent=label;hit.append(title);
 document.querySelector('#foldout svg').append(hit)
}
addPosterTarget(42,626,523,78,'从 NPU 0 的 HBM 写入 NPU 1',1);
for(let d=1;d<=7;d++)addPosterTarget(744,365+49*(d-1),155,36,'从 NPU 0 写到 NPU '+d+' 的 HBM',d);
addPosterTarget(14,761,440,150,'演示 URMA 队列写入',1,'urma');
addPosterTarget(482,761,444,150,'演示 UBMem 映射写入',1,'ubmem');
addPosterTarget(620,117,272,79,'从主机 DDR 搬到 NPU 0 的 HBM',-1);


function pause(){
 clearInterval(auto);clearInterval(blocks);auto=null;blocks=null;el('run').textContent='▷　自动演示';el('run').setAttribute('aria-label','自动演示');
}
// 搬运页只保留端到端语义。队列、描述符和 MTE 的内部过程移到搬运引擎实验室。
function pathSummary(desc,j,u){
 if(j<2||j>5)return desc;
 const api=u?'aclshmemx_udma_put_nbi':'aclshmemx_mte_put_nbi';
 const entry=u?'URMA 请求入口':'UBMem 映射入口';
 const host=hostRoute();
 const summaries=host?{
  2:{actor:'应用 · '+(u?'Runtime':'AIV'),title:'提交这次搬运',text:u?'应用通过 aclrtMemcpy 提交同步拷贝，运行时根据源地址和目标地址选择主机通信通路。':'应用把已注册的 DDR 别名地址交给 AIV 核函数，准备分块读写。',layer:'端到端接口',code:u?['aclrtMemcpy(dst, bytes, src, bytes,','    ACL_MEMCPY_'+(state.from===-1?'HOST_TO_DEVICE':'DEVICE_TO_HOST'),');']:['mapped_copy<<<1, nullptr, stream>>>(','    src_alias, dst, bytes);'],mark:[0,1]},
  3:{actor:'主机与设备',title:'数据进入选定通路',text:u?'请求进入主机与设备之间的通信通路，CPU 不再逐字节参与搬运。':'AIV 开始执行映射地址的分块读写，正文会经过核内 UB。',layer:'端到端路径',code:['// 数据沿选定通路传输','// 具体执行单元见搬运引擎'],mark:[0]},
  4:{actor:'主机与设备',title:'数据到达目标内存',text:u?'目标 HBM 或 DDR 收到这份数据，接口仍保持同步调用的边界。':'最后一块数据写入目标 HBM 或 DDR，随后进入流同步。',layer:'端到端路径',code:['// 源内存 → UB 互联 → 目标内存','// 不在本页展开 MTE / UDMA 细节'],mark:[0]},
  5:{actor:'应用 · 同步边界',title:'确认搬运结束',text:u?'同步接口返回前，运行时检查本次请求的完成状态。':'主机等待核函数和流完成，之后才可以读取结果或解除映射。',layer:'完成接口',code:u?['// aclrtMemcpy 返回即表示同步完成']:['aclrtSynchronizeStream(stream);'],mark:[0]}
 }:{
  2:{actor:'应用 · '+entry,title:'确定目标地址',text:u?'应用已经选择 URMA 入口，接下来由通信路径处理这次跨卡写入。':'应用已经拿到可访问的映射地址，接下来由核函数把正文写到目标 HBM。',layer:'端到端接口',code:[u?api+'(dst, src, scratch, n, peer, id);':'auto remote = aclshmem_ptr(dst, peer);'],mark:[0]},
  3:{actor:'源卡 · 发起接口',title:'提交一次跨卡写入',text:u?'put 接口提交的是一次远端写入请求，正文仍保留在源卡 HBM。':'put 接口让源卡按块读取本地 HBM，并写入对端映射地址。',layer:'端到端接口',code:[u?api+'(dst, src, scratch, n, peer, id);':'aclshmemx_mte_put_nbi(dst, src, buf, 65536, n, peer, id);'],mark:[0]},
  4:{actor:'源卡 → 目标卡',title:'正文沿 UB 互联到达目标',text:'数据从源内存进入目标内存。这里仅保留端到端方向，具体由哪个执行单元处理请求，请进入搬运引擎实验室查看。',layer:'端到端路径',code:['// 源 HBM → UB 互联 → 目标 HBM','// descriptor、Jetty、MTE、UDMA 见搬运引擎'],mark:[0]},
  5:{actor:'应用 · 完成边界',title:'等待这次写入完成',text:u?'应用等待本次远端写入完成，目标端随后才可以使用数据。':'应用等待最后一块写出完成，目标端随后才可以使用数据。',layer:'完成接口',code:u?['aclshmemx_udma_quiet(peer);']:['// 等待 MTE3 和流完成','aclrtSynchronizeStream(stream);'],mark:[0]}
 };
 return Object.assign({},desc,summaries[j],{detail:'硬件执行细节已集中到搬运引擎实验室。',ref:desc.ref});
}
function render(){
 el('help').hidden=true;
 updateControls();
 const u=state.mode==='urma',j=state.index;
 const desc=pathSummary(describe(),j,u);
 el('src').value=String(state.from);el('dst').value=String(state.to);
 lab.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(state.mode===b.dataset.mode)));
 [...el('rail').children].forEach((b,i)=>{
   b.classList.toggle('passed',i<j);
   if(i===j)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
   b.innerHTML='<span>'+(i+1)+'</span>'+(hostRoute()?hostStages:stages)[state.mode][i]
 });
 el('no').textContent='0'+(j+1)+' / 07';
 ['actor','title','text','layer','detail'].forEach(name=>el(name).textContent=desc[name]);
 el('ub').textContent=desc.scratch;el('result').textContent=desc.result;
 const engineStep=!hostRoute()&&j>=2&&j<=5;
 el('file').href=engineStep?'#engines':(hostRoute()?'':repo)+desc.ref[0]+'#L'+desc.ref[1];el('file').title=engineStep?'查看搬运引擎中的执行细节':desc.ref.join(' · L');
 el('file').textContent=engineStep?'去搬运引擎 ↗':'源码 L'+desc.ref[1]+' ↗';
 const key=x=>x===-1?'ddr':'npu'+x;
 const engineMode=state.mode==='ubmem'?'mem':'urma';
 const handoff='?engineRoute='+encodeURIComponent(key(state.from)+'-'+key(state.to))+'&engineMode='+engineMode+'#engines';
 lab.querySelectorAll('[data-engine-link]').forEach(a=>a.href=handoff);
 el('code').replaceChildren(...desc.code.map((line,i)=>{
   const span=document.createElement('span');span.textContent=line;span.tabIndex=0;span.role='button';span.title='查看这段代码对应的硬件';if(desc.mark.includes(i))span.className='keyline';return span
 }));
 el('slice').hidden=u||j!==4;el('block').textContent=state.block+' / 16';el('loop').value=state.block;
 el('prev').disabled=j===0;el('next').textContent=j===6?'再看一遍　↺':'下一步　→';
 el('svg').innerHTML=drawMachine();
 el('svg').style.setProperty('--offset',-(performance.now()%1250)+'ms');
}
function jump(j,automatic=false){
 if(!automatic||j===6)pause();
 if(j<4)state.block=1;
 state.index=Math.min(6,Math.max(0,j));render();
 if(automatic)playBlocks();
 if(matchMedia('(max-width:850px)').matches&&el('rail').getBoundingClientRect().top<-15)
   el('rail').scrollIntoView({block:'start'});
}
function swap(){
 pause();[state.from,state.to]=[state.to,state.from];render()
}
const rail=el('rail');
stages.urma.forEach((name,i)=>{
 const btn=document.createElement('button');btn.onclick=()=>jump(i);rail.append(btn)
});
for(const [id,key,opposite] of [['src','from','to'],['dst','to','from']]){
 const sel=el(id);
 sel.add(new Option('CPU · DDR',-1));
 for(let i=0;i<8;i++)sel.add(new Option('NPU '+i+' · HBM',i));
 sel.onchange=()=>{
   const val=Number(sel.value);
   if(!hostRoute())cardPair=[state.from,state.to];
   if(val===state[opposite])state[opposite]=state[key];
   state[key]=val;jump(0)
 }
}
lab.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
 pause();state.mode=b.dataset.mode;render()
});
el('swap').onclick=swap;el('prev').onclick=()=>jump(state.index-1);el('next').onclick=()=>jump((state.index+1)%7);
el('home').onclick=()=>jump(0);el('loop').oninput=()=>{pause();state.block=Number(el('loop').value);render()};
function playBlocks(){
 clearInterval(blocks);
 if(state.mode!=='ubmem'||state.index!==4||state.block>=16)return;
 const ms=Math.floor(5750/(16-state.block));
 blocks=setInterval(()=>{
   if(state.index!==4||state.mode!=='ubmem'||!auto){clearInterval(blocks);return}
   state.block++;render();if(state.block===16)clearInterval(blocks)
 },ms)
}
el('run').onclick=()=>{
 if(auto){pause();return}
 if(state.index===6)jump(0);
 el('run').textContent='Ⅱ　暂停';el('run').setAttribute('aria-label','暂停自动演示');
 el('help').hidden=true;auto=setInterval(()=>jump(state.index+1,true),6200);playBlocks()
};
el('grow').onclick=()=>{
 pause();el('help').hidden=true;const room=big.querySelector('.walk-large');
 room.innerHTML=el('svg').innerHTML.replaceAll('flow-','larger-flow-');
 room.querySelectorAll('.mem-hit,.walk-part').forEach(g=>['tabindex','role','aria-label'].forEach(attr=>g.removeAttribute(attr)));
 room.querySelectorAll('title').forEach(t=>t.remove());
 big.querySelector('b').textContent=(state.mode==='urma'?'URMA':'UBMem')+'　/　'+el('title').textContent;
 big.showModal();room.scrollTo(!hostRoute()&&state.from>state.to?room.scrollWidth:0,0)
};
big.querySelector('button').onclick=()=>big.close();big.onclick=e=>{if(e.target===big)big.close()};
function onCard(e){
 if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;
 const part=e.target.closest('#walk-svg [data-part]');
 if(part){
   e.preventDefault();e.stopPropagation();pause();showPart(part);return
 }
 const poster=e.target.closest('#zoom .poster-target');
 if(poster){
   e.preventDefault();e.stopPropagation();
   const num=Number(poster.dataset.to);
   state.from=num===-1?-1:0;state.to=num===-1?0:num;
   state.mode=poster.dataset.path||state.mode;state.index=0;state.block=1;
   location.hash='transfer';return
 }
 const card=e.target.closest('[data-walk-card],#walk-svg .mem-hit');if(!card)return;
 e.preventDefault();e.stopPropagation();
 if(card.hasAttribute('data-walk-card')){
   state.from=Number(card.dataset.walkCard);state.to=state.from===-1?0:1-state.from;state.index=0;state.block=1;
   location.hash='transfer';
 }else{
   const id=card.dataset.card;swap();
   if(e.type==='keydown')el('svg').querySelector('[data-card="'+id+'"]').focus()
 }
}
for(const event of ['click','keydown'])document.addEventListener(event,onCard,true);
const intro=document.querySelector('#ch01 .plot svg');
intro.setAttribute('role','group');
[...intro.querySelectorAll('text')].filter(x=>x.textContent==='HBM').forEach((t,i)=>{
 const g=t.closest('g[data-step]');g.dataset.walkCard=i;g.setAttribute('role','button');g.setAttribute('tabindex','0');
 g.setAttribute('aria-label','以 NPU '+i+' 的 HBM 为起点，进入搬运演示');
 const hint=document.createElementNS('http://www.w3.org/2000/svg','title');hint.textContent='从 NPU '+i+' 的 HBM 开始搬运';g.append(hint)
});
document.addEventListener('keydown',e=>{
 if(lab.hidden||big.open||document.querySelector('dialog[open]')||e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||e.target.matches('input,select'))return;
 if(e.key==='Escape'){if(!el('help').hidden)closePart();else location.hash=el('back').hash;return}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();jump(state.index+(e.key==='ArrowLeft'?-1:1))
 }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function route(event){
 const active=location.hash==='#transfer',wasActive=!lab.hidden;
 if(!active&&!wasActive)return;
 pause();if(big.open)big.close();if(matrix.open)matrix.close();if(picker.open)picker.close();
 document.body.classList.toggle('in-lab',active);lab.hidden=!active;
 if(active){
  const before=event?new URL(event.oldURL).hash:'';
  if(['#map-ddr','#map-acl'].includes(before)||before.startsWith('#map-route-copy-')){
    Object.assign(state,{from:-1,to:0,index:0,block:1,mode:before==='#map-acl'?'urma':'ubmem'})
  }
  document.title='内存搬运演示 · URMA 与 UBMem · 昇腾 A5 图解';render();
 }else{
  const sel=document.querySelector('nav a.current');if(sel)sel.scrollIntoView({block:'nearest'})
 }
 window.scrollTo(0,0)
}
// 复用同一个搬运模型，双屏绘制后恢复单屏状态。
window.a5Transfer={
 current:()=>({...state}),
 prepare(newState){pause();Object.assign(state,{index:0,block:1},newState)},
 snapshot(options,id){
  const old={...state};
  try{
   Object.assign(state,options);
   const info=describe();
   return {...info,href:(hostRoute()?'':repo)+info.ref[0]+'#L'+info.ref[1],svg:drawMachine().replaceAll('flow-',id+'-flow-')}
  }finally{Object.assign(state,old)}
 },
 open(options,pick=false){
  pause();Object.assign(state,options);render();
  if(pick)window.addEventListener('hashchange',()=>{if(!lab.hidden)el('pick').click()},{once:true});
  if(lab.hidden)location.hash='transfer'
 },
 pause,hardware
};
const picker=el('picker');
let first=null;
function chooseSource(n=null){
 first=n;
 const memBtn=i=>`<button data-end="${i}" aria-pressed="${i===n}">${i<0?'CPU':'NPU '+i}<span>${i<0?'DDR':'HBM'}</span></button>`;
 el('pick-title').textContent=n===null?'先点一块源内存':'从 '+endpoint(n)+' 搬到哪里？';
 el('pick-map').innerHTML=memBtn(-1)+'<div>UB 互联</div>'+Array.from({length:8},(_,i)=>memBtn(i)).join('');
 el('pick-tip').textContent=n===null?'主机 DDR 和任意一张卡的 HBM 都能作为起点。':'再点一块目标内存。点已选中的内存可取消。'
}
el('pick').onclick=()=>{pause();chooseSource();picker.showModal()};
el('pick-map').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const n=Number(b.dataset.end);
 if(first===null||n===first){chooseSource(n===first?null:n);el('pick-map').querySelector('[data-end="'+n+'"]').focus({preventScroll:true});return}
 picker.close();state.from=first;state.to=n;jump(0)
};
picker.querySelector('button').onclick=()=>picker.close();
function highlight(part){
 el('svg').querySelectorAll('[data-part],[data-card]').forEach(p=>p.classList.toggle('lab-picked',p===part));
 for(const line of el('code').children)line.classList.toggle('lab-line',!!part&&part.querySelector('[data-active]')&&line.classList.contains('keyline'))
}
el('code').onclick=e=>{
 const line=e.target.closest('span');if(!line)return;
 pause();
 const nodes=[...el('svg').querySelectorAll('[data-part], [data-card]')];
 const active=nodes.filter(p=>p.querySelector('[data-active]'));
 const byName=nodes.filter(p=>p.dataset.part&&line.textContent.includes(p.dataset.part));
 const selected=byName.length?byName:active;
 nodes.forEach(p=>p.classList.toggle('lab-picked',selected.includes(p)));
 for(const s of el('code').children)s.classList.toggle('lab-line',s===line);
 el('name').textContent=el('actor').textContent;
 el('meaning').textContent='此段代码对应「'+el('title').textContent+'」。蓝框标出相关硬件。';
 el('ddr').hidden=true;el('help').hidden=false;previousPart=null;
 if(innerWidth<=850&&el('svg').getBoundingClientRect().top<142)el('svg').scrollIntoView({block:'start'})
};
el('code').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();e.target.click()}};


window.addEventListener('hashchange',route);route()

})();

/* 页面布局、键盘和目录。章节 URL 与演示状态沿用原有逻辑。 */
(()=>{
 const compact=matchMedia('(max-width:1068px)'),phone=matchMedia('(max-width:833px)');
 const menu=$('#menu'),drawer=$('#side'),close=$('#closemenu'),input=$('#query'),topics=$$('.topic-list a');
 const isLab=isLabPage;
 function reflect(){
   const visible=compact.matches?document.body.classList.contains('open'):!document.body.classList.contains('wide-reading');
   menu.setAttribute('aria-expanded',String(visible));
   menu.setAttribute('aria-label',visible?'收起章节目录':'展开章节目录');
   const active=isLab()?null:topics[inLibrary()?(location.hash.startsWith('#map')?2:0):1];
   topics.forEach(a=>{if(a===active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
   if(visible&&!isLab()&&!inLibrary()){
     const list=drawer.querySelector('nav'),link=links[current],top=link.getBoundingClientRect().top-list.getBoundingClientRect().top;
     if(top<10||top+link.offsetHeight>list.clientHeight-15)list.scrollTop+=top-list.clientHeight*.45
   }
 }
 function adapt(){
   document.body.classList.remove('open');
   const target=phone.matches?$('.global .frame'):$('header .frame');
   if(menu.parentElement!==target)target.prepend(menu);
   reflect()
 }
 function dismiss(){document.body.classList.remove('open');menu.focus({preventScroll:true});reflect()}
 close.onclick=dismiss;$('#shade').onclick=dismiss;
 menu.onclick=()=>{
   if(!compact.matches){document.body.classList.toggle('wide-reading');reflect();return}
   document.body.classList.toggle('open');reflect();
   if(document.body.classList.contains('open'))links[current].focus({preventScroll:true})
 };
 $$('.global a,.product').forEach(link=>link.addEventListener('click',()=>{
   if(link.hash===location.hash)window.scrollTo(0,0)
 }));
 new MutationObserver(reflect).observe(document.body,{attributes:true,attributeFilter:['class']});
 compact.addEventListener('change',adapt);phone.addEventListener('change',adapt);
 window.addEventListener('hashchange',reflect);
 document.addEventListener('keydown',e=>{
   if(document.body.classList.contains('open')){
     if(e.key==='Escape'){e.preventDefault();dismiss();return}
     if(e.key==='Tab'){
       const last=[...drawer.querySelectorAll('summary,nav a')].filter(el=>el.offsetHeight).at(-1);
       if(e.shiftKey&&e.target===close){e.preventDefault();last.focus()}
       else if(!e.shiftKey&&e.target===last){e.preventDefault();close.focus()}
     }
   }
   if(find.open){
     if(!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;
     const options=$$('#results a');if(!options.length)return;
     if(e.key==='Enter'){if(e.target===input){e.preventDefault();options[0].click()}return}
     e.preventDefault();
     const j=options.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1);
     (j<0?input:options[Math.min(j,options.length-1)]).focus();
     return
   }
   if($('dialog[open]'))return;
   if((e.key.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey))||((isLab()||inLibrary())&&e.key==='/'&&!e.target.matches('input,select'))){
     e.preventDefault();search()
   }
 },true);
 // Keep the selected diagram and its explanation within reach on short screens.
 $$('figure').forEach(fig=>{
   fig.addEventListener('click',e=>{
     const button=e.target.closest('.step,.play');
     if(!button||button.matches('.play:not(.playing)'))return;
     const top=fig.querySelector('.steps').getBoundingClientRect().top;
     const end=fig.querySelector('.stepsnote:not([hidden])')||fig.querySelector('.plot');
     const spare=innerHeight-end.getBoundingClientRect().bottom-18;
     const room=top-106;
     if(spare<0&&room>0)window.scrollBy({
       top:Math.min(room,-spare),
       behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'
     })
   });
 });
 for(const modal of [$('#zoom'),$('#walk-zoom')]){
   const pane=modal.querySelector('.enlarged,.walk-large');
   const observer=new ResizeObserver(()=>pane.classList.toggle('pan',pane.scrollWidth>pane.clientWidth+4));
   observer.observe(pane);
   new MutationObserver(()=>{if(pane.firstElementChild)observer.observe(pane.firstElementChild)}).observe(pane,{childList:true})
 }
 for(const lead of $$('#ch01 p.lead,#ch17 p.lead')){
   const text=lead.textContent,k=text.indexOf('。')+1;
   const first=document.createElement('span');
   first.className='sentence';first.textContent=text.slice(0,k);
   lead.replaceChildren(first,text.slice(k))
 }
 adapt()
})();

(()=>{
'use strict';
const pages={
 labs:['A5 交互实验室','从整机里选一块芯片，跟着一份数据，看计算与通信怎样配合。','实验室'],
 explore:['整机探索','从主机和八张 NPU 出发，逐层查看芯片、计算核和内存。','整机探索'],
 compute:['计算实验室','亲手换一组数字，跟着加法、跨卡传输和矩阵乘法看数据怎样变化。','计算'],
 transfer:['搬运路径演示','选择源和目标，追踪端到端数据路径与入口接口。','搬运'],
 engines:['搬运引擎实验室','拆开 descriptor、队列、MTE、UDMA、SDMA 和完成通知，查看谁真正执行搬运。','搬运引擎'],
 compare:['URMA 与 UBMem 对比','用相同的起点和终点，对照队列请求和映射访问。','双屏对比'],
 mapping:['UBMem 地址映射实验室','在 NPU 0 上建立通往 NPU 1 的地址映射。试试跳过授权会发生什么。','UBMem 映射'],
 jetty:['URMA 的 Jetty 实验室','通过标准 Jetty 提交 WRITE、READ 和 SEND，观察发送队列、接收缓冲和完成记录。','URMA 端点'],
 source:['源码探索','从一行代码出发，逐层追到框架、运行时和硬件。','读源码'],
 performance:['性能实验室','对比 0、1 卡和主机内存之间的实测带宽与延迟，或用模拟时间轴观察计算与通信的重叠。','性能']
};
const $=s=>document.querySelector(s),shell=$('#laboratory'),frame=$('#lab-stage');
const modules={},register=(key,fn)=>modules[key]=fn;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const external=(href,label)=>`<a target="_blank" rel="noopener" href="${esc(href)}">${esc(label)} ↗</a>`;
const terms={
 Context:'运行时的设备上下文。线程通过当前上下文使用对应设备和流。不同库的同名上下文有各自的含义。',
 Event:'运行时事件可记录一条流的工作进度，并让另一条流等待。核内硬件事件有自己的作用范围。',
 STARS:'昇腾的硬件任务和资源调度器，可向计算和搬运等单元派发任务。',
 Kernel:'核函数，在设备上执行的程序。一次算子调用可以下发多个核函数。',
 Tiling:'根据数据形状和硬件资源确定分核、分块以及尾块的处理方式。',
 Runtime:'运行时，提供设备资源管理、任务提交和同步等能力。',
 AscendCL:'昇腾应用编程接口。以 aclrt 开头的接口主要负责运行时资源管理。',
 aclnn:'单算子接口前缀。示例先查工作区并取得执行计划，再提交到流。',
 torch_npu:'PyTorch 的昇腾适配，注册设备后端和集合通信等功能。',
 rank:'参与者在某个通信域中的编号。设备编号由运行环境另行确定。',
 NUMA:'非一致内存访问架构。处理器访问不同位置的内存可能有不同的代价。',
 msprof:'昇腾性能分析工具，可以另行采集设备任务及其时间线。',
 PE:'SHMEM 程序中的并行参与者，在这里按编号定位对端。',
 NDDMA:'用维度、步长等信息描述多维数据的搬运，适合按块或跨行取数。',
 'L2 Cache':'这里要看所属单元。950 上服务 AI 计算的 L2 与 AI CPU 自己的核内缓存要分开读。',
 HCOMM:'通信基础接口与实现，提供构建通道、管理资源和编排通信任务等能力。',
 HIXL:'面向数据传输的库，按本地与远端地址描述传输，具体实现取决于可用链路和配置。',
 CPU:'主机处理器。运行应用、准备内存、下发任务，最后检查结果。',
 NPU:'神经网络处理器。拥有自己的计算核、设备内存和通信硬件。',
 'AI Core':'NPU 的主要计算单元。向量、矩阵运算和数据搬运由不同部件承担。',
 DDR:'主机内存，存放 CPU 程序使用的数据。受支持的设备也可访问注册后的内存。',
 HBM:'高带宽内存。这台机器上每张卡有自己的设备内存。',
 UDMA:'设备侧通信搬运引擎。它可以执行队列里描述的读写任务。',
 MTE:'核内数据搬运单元。向量核示例中 MTE2 读入，MTE3 写出。',
 MTE1:'矩阵核的搬运流水。示例从 L1 把矩阵块装入 L0A 或 L0B，交给 Cube 运算。',
 SDMA:'系统级 DMA 引擎。示例由主机向设备流提交本地拷贝，让 SDMA 读写两块 HBM。',
 AICPU:'芯片内的通用处理器，可以执行通信调度程序，安排复制和同步。',
 CCU:'集合通信处理引擎。执行预先编排的通信算法，协调搬运、同步和归约计算。',
 L1:'在矩阵核示例里用于存放输入块的局部存储。',
 L0C:'矩阵乘加的累加结果所在的局部存储。',
 Cube:'负责执行矩阵乘加的计算单元，使用 L0A、L0B 提供的输入。',
 Fixpipe:'矩阵核的结果输出流水，可按给定格式将 L0C 的结果写到全局内存。',
 MTE2:'把全局内存中的数据搬到核内。具体目标取决于核类型与指令。',
 MTE3:'这里负责把向量核内的暂存数据写出到全局内存。',
 AIC:'矩阵计算核，含 Cube 矩阵运算单元，处理分块矩阵乘加等任务。',
 AIV:'向量计算核，能做逐元素计算，也能指挥核内搬运单元。',
 UB:'可能是芯片间的 UnifiedBus，也可能是向量核内的 Unified Buffer。看它指连线还是存储。',
 UMMU:'统一内存管理单元，参与地址翻译与访问检查。',
 GM:'全局内存的编程视图，通常覆盖设备内存，也可能包含可访问的映射。',
 UBMem:'UB Memory 的简称。通过建立地址映射与权限，让支持的设备以访存方式访问对端资源。',
 URMA:'灵衢的异步远程内存访问。应用或库可以用工作请求描述传输，通过队列提交并取得完成记录。',
 Jetty:'URMA 的基本通信单元。标准 Jetty 关联发送和接收队列，单边 Jetty 只关联其中一条。',
 JFS:'发送端点，属于单边 Jetty，只绑定发送队列 SQ。',
 JFR:'接收端点，属于单边 Jetty，只绑定接收队列 RQ，可为 SEND 提供缓冲区。',
 JFC:'URMA 的完成对象。每个 JFC 关联一条完成队列 CQ，多个 Jetty 可以共享同一个 JFC。',
 WR:'Work Request，软件提交的工作请求，描述一次操作。',
 WQE:'队列里的工作项，由硬件按规定格式读取。一个请求与工作项数量并非总是一一对应。',
 CQE:'完成队列中的记录，包含状态和请求标识等，不是原始数据。',
 SGE:'一段缓冲区的描述，包括地址、长度及相关内存段信息。',
 SQ:'发送队列，存放等待硬件处理的工作项。',RQ:'接收队列，存放已投递的接收请求。',CQ:'完成队列，存放硬件报告的结果。',
 VA:'虚拟地址。不同进程可以用不同的地址访问同一块物理内存。',PA:'物理地址。教学图用编号指代物理块，应用一般看不到真实物理地址。',
 IPC:'进程间通信。这里用它传递能标识同一份分配的共享句柄。',
 HCCL:'昇腾集合通信库，为多设备提供 AllReduce 等集合操作。',
 SHMEM:'提供共享内存编程接口的通信库。示例按参与者编号和对称内存偏移定位远端对象。',
 Stream:'按顺序排队的一组设备任务。之前的任务未必在接口返回时完成。',
 Doorbell:'门铃。通知硬件队列里有新工作，常由提交接口内部触发。'
};
const termList=Object.keys(terms).sort((a,b)=>b.length-a.length);
const termRx=new RegExp('\\b('+termList.join('|')+')\\b','g');
const tip=word=>terms[word]?`<button type="button" class="lab-term" data-term="${word}" aria-label="${word}，查看解释">${word}</button>`:esc(word);
const bubble=$('#term-pop');
function showTerm(btn){
 bubble.innerHTML=`<b>${esc(btn.dataset.term)}</b>${esc(terms[btn.dataset.term])}`;bubble.hidden=false;
 const box=btn.getBoundingClientRect(),w=bubble.offsetWidth,h=bubble.offsetHeight;
 bubble.style.left=Math.max(12,Math.min(innerWidth-w-12,(box.left+box.right-w)/2))+'px';
 bubble.style.top=(box.top>h+14?box.top-h-9:Math.min(innerHeight-h-10,box.bottom+9))+'px'
}
const hideTerm=()=>bubble.hidden=true;
for(const event of ['pointerover','focusin','click'])document.addEventListener(event,e=>{
 const btn=e.target.closest('[data-term]');if(btn)showTerm(btn);else if(event==='click')hideTerm()
});
for(const event of ['pointerout','focusout'])document.addEventListener(event,e=>{if(e.target.closest('[data-term]'))hideTerm()});
addEventListener('scroll',hideTerm,true);addEventListener('resize',hideTerm);
function annotate(node){
 if(!node||node.dataset.glossed)return;
 node.dataset.glossed='yes';const seen=new Set();
 for(const p of node.querySelectorAll('p:not(.lead),figcaption,aside.tip')){
  const tree=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),texts=[];
  while(tree.nextNode())if(!tree.currentNode.parentElement.closest('button,a,code,pre,svg,summary'))texts.push(tree.currentNode);
  for(const n of texts){
   const parts=n.data.split(termRx);if(parts.length===1)continue;
   n.replaceWith(...parts.map((w,i)=>{
    if(i%2===0||seen.has(w))return w;
    seen.add(w);const b=document.createElement('button');b.className='lab-term';b.dataset.term=w;b.textContent=w;b.setAttribute('aria-label',w+'，查看解释');return b
   }))
  }
 }
}
const screenIcon='<svg width="17" height="17" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8V3H8M12 3H17V8M17 12V17H12M8 17H3V12"/></svg>';
function focusMode(on){
 document.body.classList.toggle('lab-focus',on);
 for(const b of document.querySelectorAll('[data-focus-lab]')){
   b.innerHTML=screenIcon+'<span>'+(on?'退出全屏':'全屏')+'</span>';b.setAttribute('aria-label',on?'退出全屏':'全屏');b.setAttribute('aria-pressed',String(on))
 }
}
document.addEventListener('fullscreenchange',()=>focusMode(!!document.fullscreenElement));
function leaveFocus(){focusMode(false);if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}
document.querySelectorAll('[data-focus-lab]').forEach(b=>b.onclick=async()=>{
 if(document.body.classList.contains('lab-focus'))return leaveFocus();
 focusMode(true);scrollTo(0,0);
 try{await document.documentElement.requestFullscreen?.()}catch{} // 嵌入式浏览器可保留专注布局
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
 if(!bubble.hidden){hideTerm();e.stopImmediatePropagation()}
 else if(document.body.classList.contains('lab-focus')){e.stopImmediatePropagation();leaveFocus()}
},true);
const evidence=(level)=>`<span class="lab-evidence" data-level="${esc(level)}">${esc(level)}</span>`;
const code=(lines,selected)=>`<pre class="lab-code">${lines.map(l=>{
 const label=esc(typeof l==='string'?l:l.label);
 return l.part?`<button type="button" data-code-part="${esc(l.part)}" aria-pressed="${l.part===selected}">${label}</button>`:`<span>${label||' '}</span>`
}).join('')}</pre>`;
const pills=(values,current,attr)=>`<div class="lab-seg">${values.map(([id,text])=>`<button data-${attr}="${id}" aria-pressed="${id===current}">${text}</button>`).join('')}</div>`;
let advanced=false,draw=null,disposes=[];
// 手册中的关联章节可以直接进入实验。保留每一章的阅读顺序和手册首页。
const labGroups=[
 ['硬件与计算',['explore','compute']],
 ['数据搬运与通信',['transfer','engines','compare','jetty','mapping']],
 ['源码与性能',['source','performance']]
];
const practiceTips=[
 '点开任意一张卡，找出计算核和 HBM。','看主机提交任务之后，哪一步才真正读到数据。','从芯片点进 AI Core，比较 AIC 和 AIV。','点进向量核，看看核内 UB 与卡上 HBM 的位置。',
 '在向量加法和矩阵乘法之间切换，看看亮起的是哪个核。','从 HBM 读入向量核，找出 MTE2 的源和目的。','改一个输入，看两个向量怎样逐项相加。','选中结果矩阵左下角，验证这一格为什么等于 10。',
 '从两张卡的 all_reduce 调用跟到通信库。','点选起点和终点，比较同卡、跨卡与主机通路。','逐步对照队列里的请求和映射地址上的写入。','提交一条 WRITE，再从完成队列取回记录。','映射后先跳过授权，试试能不能读到数据。','找到 MTE3 写队列和 UDMA 搬数据的两个时刻。',
 '沿集合通信接口向下读，观察软件怎样选择算法。','从 AllReduce 找到通信资源与执行入口。','比较同一个 SHMEM 操作的两种实现。','在「谁在指挥搬运」里切换执行者，观察通知与数据的先后顺序。','选一条通路，检查有哪些硬件可以执行。',
 '从 CPU 的 DDR 到 NPU 0，分清提交请求与等待完成。','比较 WRITE 和 SEND 如何占用队列资源。','先拿到地址，再授权并读写一个值。','让两条通路从同一份 1 MiB 数据出发。','从框架入口逐层追到 AllReduce 的具体实现。',
 '按拓扑表找出 0 号卡、1 号卡和它们之间的互联。','切换主机方向，核对适用条件和实机证据。','对比 1 MiB 与 4 MiB，观察耗时和带宽怎样变化。','从 NPU 0 → 1 的 1 MiB 开始，再把源换成 CPU 的 DDR。','在八卡视图里区分可见设备和超节点规模。','挑一个熟悉的接口，检查它在调用链中的位置。'
];
book.forEach((d,i)=>{
 const body=chapters[i].querySelector('.paper'),key=d.labs[0];
 const tray=document.createElement('div');tray.className='practice';
 tray.innerHTML=`<a href="#${key}" class="lab-relation"><span>${pages[key][0]}</span><span>${practiceTips[i]}</span><span>进入 →</span></a>${d.labs.length>1?`<div>也可以试试　${d.labs.slice(1).map(k=>`<a href="#${k}">${pages[k][0]} ›</a>`).join('')}</div>`:''}`;
 (body.querySelector('figure,.sequence')||body.querySelector('.lead')).after(tray);
 const btn=document.createElement('button');
 btn.className='done-btn';
 btn.onclick=()=>{progress.done=progress.done.includes(i)?progress.done.filter(n=>n!==i):[...progress.done,i];remember();reading()};
 body.querySelector('footer').before(btn);
 const jump=tray.querySelector('a[href="#transfer"]');
 if(jump)jump.addEventListener('click',()=>{
  const host=['04','20','22','26'].includes(d.num);
  window.a5Transfer.prepare({from:host?-1:0,to:host?0:1,index:0,block:1,mode:host&&d.num!=='20'?'ubmem':'urma'})
 })
});
reading();if(!inLibrary()&&!isLabPage())outline(chapters[current]);
const labRelated=document.createElement('div'),walkRelated=document.createElement('div');
labRelated.className=walkRelated.className='backlinks';
frame.after(labRelated);$('#transfer .walk-notes').before(walkRelated);
let arrival='',launch='';
function labReturn(key){
 const bar=key==='transfer'?walkRelated:labRelated;
 bar.hidden=key==='labs';
 const matches=book.map((d,i)=>d.labs.includes(key)?i:-1).filter(i=>i>=0);
 const entry={explore:1,compute:7,transfer:23,engines:14,compare:11,jetty:12,mapping:13,source:24,performance:28};
 const n=arrival?Number(arrival)-1:matches.includes(progress.last)?progress.last:entry[key]?entry[key]-1:progress.last??0;
 const back=key==='transfer'?$('#walk-back'):$('.lab-title .lab-link');
 back.href=lesson(n);
 back.textContent=key==='labs'?'阅读手册 ↗':'← 第 '+book[n].num+' 章';
 back.setAttribute('aria-label','阅读第 '+book[n].num+' 章，'+book[n].title);
 if(key!=='labs'&&key!=='transfer'){
  const text=document.createElement('span');
  text.textContent='　· '+book[n].short;back.append(text)
 }
 $('.lab-foot a').href=lesson(n);
 bar.innerHTML='<b>相关章节</b><div>'+matches.map(i=>`<a href="${lesson(i)}">${book[i].num}　${book[i].title} ›</a>`).join('')+'</div>'
}
const quickLabs=$('.lab-links');
$('.global').after(quickLabs);
window.a5Terms=terms;

const ui={get advanced(){return advanced},refresh:fn=>draw=fn,cleanup:fn=>disposes.push(fn),tip,evidence,code};
const setLevel=()=>{
 shell.querySelectorAll('[data-level-set]').forEach(b=>b.setAttribute('aria-pressed',String(advanced===(b.dataset.levelSet==='more'))));
 shell.classList.toggle('is-advanced',advanced);
};
shell.querySelectorAll('[data-level-set]').forEach(b=>b.onclick=()=>{advanced=b.dataset.levelSet==='more';setLevel();draw?.()});
function useKeys(root,fn){
 const key=e=>{if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('select,input,textarea')||document.querySelector('dialog[open]'))return;
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();fn(e.key==='ArrowLeft'?-1:1)}};
 document.addEventListener('keydown',key);ui.cleanup(()=>document.removeEventListener('keydown',key))
}
const labs=labGroups.flatMap(([name,keys])=>keys);
$('.lab-links').innerHTML=labs.map(k=>`<a href="#${k}">${pages[k][2]}</a>`).join('');
const slots={};
for(const key of Object.keys(pages)){
 if(key==='transfer')continue;
 const slot=document.createElement('section');
 slot.id=key;slot.hidden=true;slot.setAttribute('aria-label',pages[key][0]);frame.append(slot);slots[key]=slot
}
function routeLab(event){
 const prior=event?.oldURL?new URL(event.oldURL).hash:'';
 arrival=book.find((d,i)=>lesson(i)===prior||'#'+chapters[i].id===prior)?.num||'';
 const mapPreset=prior.match(/^#map-(?:route-(\w+)-)?([a-z0-9]+)$/);
 launch=arrival||mapPreset?.[1]||mapPreset?.[2]||'';

 const key=location.hash.slice(1),active=Object.prototype.hasOwnProperty.call(pages,key),special=active&&key!=='transfer';
 hideTerm();leaveFocus();disposes.forEach(fn=>fn());disposes=[];draw=null;
 document.querySelectorAll('.lab-popup[open]').forEach(x=>x.close());
 document.body.classList.toggle('in-lab',active);
 for(const a of document.querySelectorAll('.lab-links a,.labs-link')){if(a.hash===location.hash||active&&a.classList.contains('labs-link'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 shell.hidden=!special;
 for(const slot of Object.values(slots)){slot.hidden=slot.id!==key;slot.replaceChildren()}
 if(active){
   labReturn(key);
   const tab=quickLabs.querySelector('[aria-current]');
   quickLabs.scrollLeft=tab&&tab.offsetLeft+tab.clientWidth>quickLabs.clientWidth-10?tab.offsetLeft-(quickLabs.clientWidth-tab.clientWidth)/2:0
 }
 if(!special){if(!active&&!inLibrary())annotate(document.querySelector('article.shown'));return}
 const [title,sub]=pages[key];shell.dataset.page=key;
 document.title=title+' · 昇腾 A5 图解';$('#lab-name').textContent=title;$('#lab-lead').textContent=sub;
 const next=labs[labs.indexOf(key)+1];
 $('#lab-forward').href=next?'#'+next:'#labs';$('#lab-forward').textContent=next?'下一站　'+pages[next][0]+' →':'返回全部实验 →';
 const root=document.createElement('div');root.className='lab-root';slots[key].append(root);setLevel();
 modules[key]?.(root,ui);window.scrollTo(0,0);
 if(key==='engines'&&['18','ccu','aicpu'].includes(launch))requestAnimationFrame(()=>root.isConnected&&root.querySelector('.er-card')?.scrollIntoView({block:'start'}))
}
window.appendLabResults=(q,res)=>{
 for(const [k,[title,summary]] of Object.entries(pages)){
   if(q&&![title,summary,k,({engines:'MTE MTE1 MTE2 MTE3 SDMA UDMA AICPU AIV CCU URMA UBMem Jetty 复制 DataCopy Fixpipe LoadData HBM DDR 硬件通路矩阵 aclrtMemcpyAsync',mapping:'IPC VA PA aclrtMemMapNoAccess aclrtMemSetAccess',jetty:'JFC JFS JFR SQ RQ CQ WR WQE CQE 门铃 Doorbell',performance:'双缓冲 带宽 流水线 延时 实测 延迟 测速 传输 基准 URMA UBMem HIXL AIV P50 P95 DDR HBM CSV',source:'PyTorch AllReduce torch.add HCCL',compute:'MatMul Add ReLU Cube',explore:'AIV AIC CPU AI Core'})[k]||''].join(' ').toLowerCase().includes(q))continue;
   const a=document.createElement('a');a.href='#'+k;a.innerHTML=`<b>实验室　${title}</b><small>${summary}</small>`;a.onclick=()=>$('#find').close();res.append(a)
 }
};


// —— hub ——
// 每张小图使用与实验相同的端口、内存叠层和箭头。
function emblem(k){
 const blue='#2467cc',teal='#067d6d',amber='#c16316',violet='#7356ba',ink='#29445f',edge='#91a8bc';
 const box=(x,y,w,h,c,f,r=7)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" stroke="${c}" fill="${f}" stroke-width="1.5"/>`;
 const text=(x,y,s,c=ink,b=13)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${c}" font-size="${b}" font-weight="600">${s}</text>`;
 const line=(d,c=edge,w=2)=>`<path d="${d}" stroke="${c}" fill="none" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
 const loop=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const chip=(x,y,s,c=teal)=>loop(6,i=>line(`M${x-5} ${y+7+i*6}h76M${x+13+i*8} ${y-4}v52`,edge,2.4))+box(x,y,66,44,c,c===teal?'#def7f2':'#eef3fc')+box(x+6,y+6,54,32,c,'white',5)+text(x+33,y+27,s,c,14);
 const mem=(x,y,s)=>loop(3,i=>box(x,y+8-i*4,74,32,'#efa65e',i===2?'#fff2de':'white',5))+loop(4,i=>line(`M${x+7+i*3} ${y+8}v16`,amber,1.4))+text(x+46,y+21,s,amber,14);
 const arrow=(x,y,w,c=blue)=>line(`M${x} ${y}h${w}m-6 -5l6 5-6 5`,c,2.7);
 const queue=(x,y,c)=>loop(4,i=>box(x+i*23,y,19,21,c,i<2?c:'#fff',4));
 const pic={
  explore:line('M120 41v23M43 80V64H197V80M120 64V80',blue)+chip(87,9,'CPU',ink)+loop(3,i=>chip(i*77+10,78,'NPU')),
  compute:mem(14,10,'HBM')+line('M51 54V76H120V54',amber)+chip(88,11,'AIV')+line('M120 77H193V53',teal)+mem(155,10,'HBM')+text(120,111,'[  −2,  3  ]   +   [  1,  4  ]',teal,18),
  transfer:mem(9,44,'DDR')+mem(157,44,'HBM')+arrow(91,54,54)+line('M145 71H91l6 -5m-6 5l6 5',amber,2.7)+text(119,32,'UB',blue)+loop(3,i=>box(102+i*14,65,9,10,'#fff',amber,2)),
  engines:mem(5,73,'HBM')+chip(87,12,'MTE')+mem(161,73,'HBM')+line('M42 71V34H81l-5 -5m5 5-5 5M158 34H198V68l-5 -5m5 5 5 -5',teal,2.5)+arrow(78,95,11,blue)+box(90,79,58,32,blue,'#e9f3ff')+text(119,100,'UDMA',blue,13)+arrow(149,95,10,blue),
  compare:queue(15,22,blue)+arrow(118,33,40)+chip(166,11,'UDMA',blue)+line('M15 65H229','#d2d2d7',1)+mem(24,78,'UB')+arrow(118,96,40,amber)+chip(166,75,'MTE'),
  mapping:loop(3,i=>box(17,17+i*35,70,27,i===1?violet:edge,i===1?'#f3edff':'white',5)+text(52,35+i*35,'0x'+(i+7)+'000',i===1?violet:ink,12)+box(163,17+i*35,60,27,amber,i===2?'#ffead5':'white',5)+text(193,35+i*35,'HBM',amber,12))+line('M88 65C135 65 115 100 159 100l-6 -6m6 6l-6 6',violet,2.6),
  jetty:queue(9,21,blue)+text(52,16,'SQ',blue)+line('M106 31H200V94H111l6 -5m-6 5l6 5',edge)+chip(132,42,'执行')+queue(9,83,teal)+text(52,121,'CQ',teal),
  source:box(20,11,200,110,edge,'#f8fafc',10)+loop(3,i=>box(32+i*11,20,5,5,edge,edge,3))+text(118,53,'torch.add(a, b)',ink,17)+line('M120 61v16l-5 -5m5 5l5 -5',blue,2.3)+text(120,101,'aclnnAdd',blue,17),
  performance:loop(4,i=>text(32,32+25*i,['读入','计算','写出','通信'][i],ink,12)+loop(4,j=>box(55+i*24+j*25,18+25*i,20,16,'none',[blue,teal,'#df8738',violet][i],4)))+line('M55 119H227l-6 -4',edge,1.5)
 };
 return `<svg viewBox="0 0 240 132" aria-hidden="true">${pic[k]}</svg>`
}
register('labs',root=>{
 root.innerHTML=`${labGroups.map(([title,keys])=>`<div class="hub-set"><h2>${title}</h2><div class="lab-hub">${keys.map(k=>`<a href="#${k}">${emblem(k)}<h2>${pages[k][0]}<span>→</span></h2><p>${pages[k][1]}</p></a>`).join('')}</div></div>`).join('')}
 <div class="hub-proof">${[['实机验证','在指定机器上执行过对应检查'],['源码确认','能在给出的代码位置找到实现'],['架构推演','用简化模型解释硬件动作'],['待验证','还需要实际跟踪或测试']].map(([key,t])=>`<div>${evidence(key)}<small>${t}</small></div>`).join('')}</div>`
});



// —— explore ——
register('explore', (root, ui) => {
  // 每层分别表达一个问题。封装与功能分组使用独立视图，避免把逻辑部件当成裸片位置。
  let scene = 'system', focus = 'machine', card = 0;
  const ops = 'https://gitcode.com/cann/ops-nn/blob/d5ac5e23329489964019b0a99ba50bd7057a5af9/';
  const cubeRef = n => ops + 'rnn/single_layer_lstm/op_kernel/arch35/cube_helper.h#L'+n;
  const fixRef = ops + 'matmul/weight_quant_batch_matmul_v2/op_kernel/arch35/weight_quant_batch_matmul_v2_adaptive_sliding_window.h#L626';
  const labNames = {system:'整机', host:'主机', chip:'NPU', core:'AI Core', aic:'AIC', aiv:'AIV', comm:'跨卡访存'};
  const paths = {system:['system'],host:['system','host'],chip:['system','chip'],core:['system','chip','core'],
    aic:['system','chip','core','aic'],aiv:['system','chip','core','aiv'],comm:['system','chip','comm']};
  const home = {system:'machine',host:'cpu',chip:'device',core:'core',aic:'aic',aiv:'aiv',comm:'comm'};
  const feature = {cpu:'host',device:'chip',core:'core',aic:'aic',aiv:'aiv',comm:'comm'};
  const desc = {};
  function note(key, name, place, job, user, memory, api, code, extra, page, source) {
    const chapter = {machine:1,cpu:1,cache:1,ddr:4,runtime:2,bus:10,device:3,die:3,io:3,hbm:4,l2:4,stars:2,aicpu:3,dvpp:3,sdma:14,core:5,aic:8,l1:8,l0a:8,l0b:8,cube:8,l0c:8,aiv:5,ub:4,vector:7,scalar:5,mte2:6,mte3:6,comm:11,udma:23,decoder:13,ummu:13,ccu:18};
    desc[key] = {name,place,job,user,memory,api,code,extra,page:chapter[key]||page,source};
  }
  note('machine','一台 A5 服务器','主机和 8 张昇腾 950DT',
    'CPU 负责安排任务，每张 NPU 都能独立计算。点一张卡，打开它的芯片图。',
    '应用从 CPU 启动，通过 CANN 选卡。',
    '主机用 DDR，设备用各自的 HBM。跨设备访问需要相应的通信资源或映射。',
    '先查询程序能看到几张卡。','aclrtGetDeviceCount(&count);',
    '本机可见 8 张卡，28 对不同设备都报告 UB。连线只表示可达性，实际交换跳数未知。',16);
  note('cpu','CPU · 主机处理器','主机上的两颗鲲鹏 950',
    '运行 Python 或 C++ 程序，申请内存、提交任务并检查结果。',
    '操作系统把应用线程安排到 CPU 核执行。',
    '能直接使用本进程的主机地址。读设备结果通常要先拷回 DDR。',
    '为当前线程选择要操作的设备。','aclrtSetDevice(id);',
    '本机每颗 CPU 有 96 个物理核，每核两个硬件线程。系统共报告 384 个逻辑 CPU 和 4 个 NUMA 节点。',16);
  note('cache','CPU Cache · 高速缓存','主机 CPU 内部',
    '把近期使用的数据留在处理器附近，减少反复访问 DDR 的次数。',
    'CPU 读写内存时，硬件自动处理缓存命中和替换。',
    '这里画的是主机缓存。NPU 还有自己的缓存层次。',
    '普通数组访问可能命中缓存。','float x = host[i];',
    '缓存行、亲和性和访问模式都会影响主机访存代价。图中将多级缓存合画，未标注容量。',16);
  note('ddr','DDR · 主机内存','主机的内存控制器一侧',
    '存放 CPU 正在处理的数据，也可以作为与 NPU 交换数据的起点或终点。',
    '应用分配缓冲区，CPU 读写，受支持的设备也能按权限访问。',
    '注册映射后，AIV 可通过设备别名访问同一份主机数据。',
    '给 CPU 申请一块主机内存。','aclrtMallocHost(&h, bytes);',
    '本机约有 2.2 TiB 主存。8 张卡均通过了 1 MiB 的 AIV 映射读写校验。注册本身不复制数据。',17);
  note('runtime','CANN Runtime · 运行时','运行在 CPU 的主机软件',
    '管理设备上下文、内存和任务流，把应用的请求交给底层驱动。',
    '应用和算子库通过 Runtime API 提交任务。',
    '管理主机和设备两类地址。设备指针要交给匹配的接口。',
    '创建一条有顺序的任务流。','aclrtCreateStream(&stream);',
    '同一条流上的任务按约定有序推进。多条流之间的数据依赖通常要靠事件或同步建立。',4);
  note('bus','UnifiedBus · 灵衢互联','主机和设备之间，以及设备之间',
    '传递访问请求和实际数据。URMA 和 UBMem 都能利用这套互联。',
    '主机通信硬件、NPU 通信单元或设备上的访存单元发起操作。',
    '端口传递请求。对端内存能否被访问，取决于注册、地址和权限。',
    '查主机到当前设备的连接类型。','aclrtGetDeviceInfo(id,\n  ACL_DEV_ATTR_HD_CONNECT_TYPE, &v);',
    '本机 8 张卡的查询结果都是 2，对应 UB。可能经过 UB Switch，拓扑表无法给出确切布线。',16);
  note('device','NPU · 昇腾 950DT','主机程序可见的一个设备',
    '算子在这里执行。上方是 2 颗 AI 裸片、2 颗 I/O 裸片和 4 块高速内存，下方按任务拆开。',
    'CPU 提交任务，设备调度器分给不同的执行单元。',
    '两颗 AI 裸片共享整个封装的内存地址空间。',
    '为所选设备创建上下文。','aclrtCreateContext(&ctx, id);',
    '本机每卡可见 28 个矩阵核 AIC、56 个向量核 AIV、7 个 AI CPU。可见数量不能直接推出裸片上实际制造的核数。',2);
  note('die','AI Die · 计算裸片','950DT 封装内部，共两颗',
    '承载计算、缓存和调度等功能。两颗裸片能够通过封装内互联交换数据。',
    '任务由设备侧调度，应用用用户设备 ID 选卡。',
    '两颗裸片均可访问卡上内存，跨裸片访问也可能有不同的局部性。',
    '查整卡可见的矩阵核数。','aclrtGetDeviceInfo(id,\n  ACL_DEV_ATTR_CUBE_CORE_NUM, &v);',
    'D2D 在封装图中指 Die 到 Die。Runtime 拷贝方向里的 D2D 常指 Device 到 Device。',2);
  note('io','I/O Die · 连接裸片','950DT 封装两侧的接口部分',
    '为芯片与外部节点交换信息提供连接能力。',
    '片上的互联和传输逻辑使用这些接口。',
    '数据经过端口传递，目标内存由地址和访问权限决定。',
    '查看整机逻辑连接。','npu-smi info -t topo',
    '本图按职责画出封装内外的边界，示意线条不代表实际 SerDes 数、物理端口或布线位置。',2);
  note('hbm','HBM · 设备内存','NPU 封装内的高速内存',
    '存放输入、权重和计算结果。算子通常分块把数据取进计算核。',
    '主机请求分配。设备侧的计算核和搬运引擎按权限读写。',
    '本卡张量通常在这里。另一张卡访问它需要建立通信或映射。',
    '分配一段设备内存。','aclrtMalloc(&d, bytes,\n  ACL_MEM_MALLOC_HUGE_FIRST);',
    '管理工具报告每卡 HBM 容量 98,304 MB。图中沿用工具字段名。核函数中的 GM 描述可见的全局地址空间。',2);
  note('l2','L2 Cache · 二级缓存','两颗 AI 裸片的共享缓存层',
    '临时保留计算核可能再次使用的数据。读到缓存中的值就能少一次访问高速内存。',
    '访存硬件自动查找缓存，也有软件策略影响缓存行为。',
    '在 AI Core 与设备全局内存访问路径上。程序不能像申请 HBM 那样直接分配一块 L2。',
    '查设备报告的 L2 容量。','aclrtGetDeviceInfo(id,\n  ACL_DEV_ATTR_L2_CACHE_SIZE, &v);',
    '本机报告每卡 128 MiB。两颗裸片间的 L2 一致性由硬件维护，访问仍可能有局部性差异。',17);
  note('stars','STARS · 任务调度器','NPU 的控制路径',
    '读取待执行的任务，处理依赖，在时机合适时交给计算核或搬运引擎。',
    '主机 Runtime 和驱动提交任务，STARS 在设备侧调度。',
    '调度涉及任务描述和同步状态，图中的控制线不传输整份输入数组。',
    '在指定流上提交核函数。','mapped_copy<<<1, nullptr, stream>>>(src, dst);',
    'STARS 2.0 可调度 AIC、AIV、SDMA、CCU 等。提交返回时设备可能还在执行，必要时等待流完成。',4);
  note('aicpu','AI CPU · 片上通用核','NPU 内部的 CPU 子系统',
    '执行设备侧的通用控制工作，也能运行部分 CPU 类算子。',
    '设备系统软件和任务调度器安排工作。',
    '可访问片上全局内存，有自己的 CPU 缓存层次。',
    '查询当前设备对软件可见的 AI CPU 核数。','aclrtGetDeviceInfo(id,\n  ACL_DEV_ATTR_AICPU_CORE_NUM, &v);',
    '本机每卡可见 7 个 AI CPU。它们与跑 Python 进程的主机 CPU 是两组不同的处理器。',2);
  note('dvpp','DVPP · 媒体处理','NPU 内的图像处理子系统',
    '处理图像缩放、裁剪、格式转换和受支持的编解码任务。',
    '主机应用或上层库提交媒体任务，设备调度器安排执行。',
    '按接口约定使用支持的图像缓冲区。不要假设它能读取任意主机指针。',
    '下面查询 DVPP 对注册主机内存的访问能力。','aclrtHostMemMapCapabilities(id,\n  ACL_RT_HAC_TYPE_DVPP, &cap);',
    '本机 0 号卡查询这类 Host 注册映射时，DVPP 返回不支持。其他内存分配方式的支持范围需要单独确认。',2);
  note('sdma','SDMA · 系统搬运','NPU 的系统级数据搬运单元',
    '按任务描述在受支持的内存区域之间搬数据，计算核可以同时处理其他任务。',
    'Runtime 和驱动选择实现，调度器可以下发 SDMA 任务。',
    '具体范围取决于设备、地址类型和访问能力。',
    '应用传入源、目标和长度，底层选择引擎。','aclrtMemcpy(dst, n, src, n, kind);',
    '这行调用不能证明选中了 SDMA。它也不同于向量核的 MTE，以及处理通信请求的 UDMA。',4);
  note('core','AI Core · 计算子系统','一组 AI 子系统，含 1 个 AIC 和 2 个 AIV',
    '一个 AIC 擅长矩阵乘加，两个 AIV 擅长逐元素计算。点任意一侧继续拆开。',
    '核函数协调计算，设备调度器分配工作。',
    '数据从全局内存分块进入局部缓冲，部分融合算子还能直接在核间交换数据。',
    '查询每张卡报告的向量核数。','aclrtGetDeviceInfo(id,\n  ACL_DEV_ATTR_VECTOR_CORE_NUM, &v);',
    '图按白皮书的一组 AI 子系统绘制。两个 AIV 各有工作空间，不等于每次核函数都会同时启用三个核。',3);
  note('aic','AIC · 矩阵核','每组 AI 子系统中的 Cube Core',
    '把输入矩阵分块，先放在 L1，再分别送入 L0A、L0B。Cube 做乘加，L0C 保存结果。',
    '算子的矩阵核程序组织搬运和计算。',
    '从全局内存取输入，在局部缓冲中周转，结果可写回或交给向量侧。',
    '对已装入的两块矩阵做乘加。','AscendC::Mmad(c, a, b, params);',
    '以 arch35 示例为线索。真实代码还需要处理布局、对齐、分块与流水线同步。',3,cubeRef(293));
  note('l1','L1 Buffer · 输入暂存','AIC 内部，位于全局内存与 L0 之间',
    '先保存即将参与运算的一批矩阵块，后续多次使用同一块时可以减少重复取数。',
    '矩阵核程序显式安排数据搬入和复用。',
    '这里从全局内存读入，再装载到 L0A 或 L0B。',
    '把全局张量的一块搬入 L1。','AscendC::DataCopy(l1, gm, params);',
    '白皮书表 4-2 按每个 AI Core 列出 512 KB L1 Buffer。这里是可编程缓冲，和 CPU L1 Cache 不同。',3,cubeRef(98));
  for(const [key, letter, side] of [['l0a','A','左'],['l0b','B','右']]){
    note(key,'L0'+letter+' · '+side+'矩阵输入','AIC 中靠近 Cube 的输入缓冲',
      '暂存本次矩阵乘法需要的'+side+'矩阵片段。两个输入到齐后才能完成这次乘加。',
      '矩阵核程序装载数据，Cube 读取输入。',
      '示例从 L1 装载到 L0'+letter+'，由矩阵指令使用。',
      '把对应片段按所需布局装入输入缓冲。','AscendC::LoadData('+key+', l1, params);',
      '白皮书表 4-2 为 L0A 和 L0B 各列出 64 KB。具体搬运参数取决于数据类型和布局。',3,cubeRef(key==='l0a'?128:181));
  }
  note('cube','Cube · 矩阵乘加单元','AIC 内部，在两个输入缓冲之后',
    '把一行和一列逐项相乘再相加。例如 [1, 2] 与 [10, 20] 得到 50。',
    'AIC 里的矩阵乘加指令驱动它。',
    '读取 L0A、L0B，结果累加到 L0C。',
    '目标参数在最前面。','AscendC::Mmad(l0c, l0a, l0b, params);',
    '要得到整个矩阵，需要处理多个输出块。每块还可能沿归约维分多次累加。',3,cubeRef(293));
  note('l0c','L0C · 结果缓冲','AIC 内部，紧邻 Cube 输出端',
    '保留乘加产生的中间和，直到相应分块算完。',
    'Cube 写入，输出通路继续处理结果。',
    '可写回全局内存。受支持的融合路径可把结果交给向量侧 UB。',
    '示例将局部结果写回全局内存。','AscendC::Fixpipe(gm, l0c, params);',
    '白皮书按每个 AI Core 列出 256 KB L0C。实际写出时还可能进行精度或布局转换。',3,fixRef);
  note('aiv','AIV · 向量核','每组 AI 子系统中有两颗',
    '读入一小块数据，执行逐元素运算，再写出结果。只搬运时也可以跳过向量运算。',
    '设备调度器派发核函数，核内程序协调搬运与计算。',
    '可用本核的 Unified Buffer 暂存数据，通过 MTE 访问全局内存。',
    '给这一块输入留一块核内空间。','pipe.InitBuffer(tmp, tileBytes);',
    'SIMD 可并行处理多个数据项，950 也支持 SIMT。此图以一颗 AIV 上的逐块运算为例。',3);
  note('ub','Unified Buffer · 核内 UB','AIV 的本地工作空间',
    '临时保存当前块的输入、输出和中间值。算完这一块，就能复用同一处空间。',
    '核函数管理空间，向量运算和 MTE 使用其中的数据。',
    '属于本核的局部内存。外部访问另一张卡时说的 UB 是 UnifiedBus。',
    '从已初始化的 TBuf 取得局部张量。','auto buf = tmp.Get<uint8_t>();',
    '这台机器每个 Vector Core 报告 216 KiB 最大可用空间。白皮书按 AI Core 统计，两种数字的口径不同。',17);
  note('vector','Vector · 向量运算','AIV 的数值计算部分',
    '把两组数按位置相加。例如 [1, 2] 加 [10, 20] 得到 [11, 22]。',
    'AIV 核函数发出向量计算指令。',
    '示例使用核内张量，具体指令可能将数据装入向量寄存器再运算。',
    '对 n 个元素执行加法。','AscendC::Add(z, x, y, n);',
    '图中省略寄存器与掩码细节。Arch35 的实际算子也可能使用寄存器级的向量接口。',5);
  note('scalar','Scalar · 标量控制','计算核内部，这里展示 AIV 一侧',
    '控制循环、计算当前块偏移、判断下一步处理哪一块。',
    '核函数中的标量表达式和控制逻辑。',
    '使用索引和局部变量，从而给后面的搬运和计算指令提供参数。',
    '算出这一块从哪里开始。','uint32_t off = block * tile;',
    '示例以元素为单位求偏移。若使用字节地址，需要再结合每个元素的大小。',4);
  for(const read of [true,false]){
    note(read?'mte2':'mte3',read?'MTE2 · 读入':'MTE3 · 写出','当前向量核内的搬运单元',
      read?'把输入数据搬到核内缓冲，供后续向量运算或写出使用。':'把计算或搬运得到的数据从局部缓冲写到全局内存。',
      'AIV 核函数发出搬运指令。',
      read?'从全局内存读，写入核内 UB。本机还能读已映射的主机 DDR。':'从核内 UB 读，写到设备内存或已授权的有效映射。',
      'DataCopy 的第一个参数是目的地。',read?'AscendC::DataCopy(buf, in[off], n);':'AscendC::DataCopy(out[off], buf, n);',
      read?'纯搬运样例用 MTE2_MTE3 事件，确保 MTE3 在读入完成后才开始写出。':'下一次读入前要确认写出已完成。主机还要等待流结束，再读取结果或释放资源。',17);
  }


  note('comm','跨卡访存 · 从哪里出发','NPU 的互联子系统',
    '这里画两条访问路径，图中包含的单元分布在发起卡和目标卡。上路使用通信队列，下路访问已建立的映射。',
    '图中由 AI Core 发起，其他路径也可以由 AI CPU 或调度器参与。',
    '例子访问另一张卡的 HBM。先登记可访问的内存范围或建立映射。',
    '先检查当前卡能否访问对端。','aclrtDeviceCanAccessPeer(&ok, id, peer);',
    '可达性不等于使用许可。两条路线均需配置资源，本图合并端口、链路与部分地址翻译细节。',7);
  note('udma','UDMA · 通信引擎','URMA 的设备侧执行路径',
    '根据队列里的地址和长度搬走实际数据，再按配置报告完成。',
    '示例由 AIV 写工作描述，再敲门铃。通信引擎处理请求。',
    '通过具有访问权限的本地段和目标段访问两端的 HBM。',
    'SHMEM 在设备上提交一次非阻塞写入。','aclshmemx_udma_put_nbi(dst, src,\n  scratch, n, peer, eventId);',
    '示例里 scratch 保存工作描述。调用返回只表示已经提交，仍需等待完成并按协议通知对端。',13);
  note('decoder','地址译码器 · UBMem','发起方的 UB 访存路径',
    '根据映射地址找到访问目标。目标若在另一张卡，请求就要经过 UB 端口。',
    'AI Core 或 AI CPU 对有效地址发出读写，硬件负责译码。',
    '示例中本卡地址窗口对应另一张卡的 HBM。',
    '先取得有效的对端地址，再执行访问。','auto ptr = aclshmem_ptr(dst, peer);',
    '这里只展示 SHMEM 求地址的接口。真正发出写入的可以是后续 MTE3 指令，求地址本身不搬数据。',9);
  note('ummu','UMMU · 地址与权限','互联访存路径，图中展开对端一侧',
    '翻译地址并检查访问许可。没有权限的请求不能只靠知道一个地址就写进内存。',
    '相关通信和访存硬件在处理请求时调用它。',
    '把授权的访问定位到实际存储，地址空间与权限由系统管理。',
    '例如 IPC 导入可取得设备地址，后续访问才涉及硬件检查。','aclrtIpcMemImportByKey(&p, key, flags);',
    'IPC 导入是准备工作，不是直接操作 UMMU 的 API。导入前还涉及共享标识、授权和访问关系。',14);
  note('ccu','CCU · 集合通信引擎','NPU 上负责集合通信加速的单元',
    '可组织数据交换、同步和归约，减少计算核参与通信的工作。',
    '软件准备算法和任务，STARS 下发符合条件的工作。',
    '使用已配置的本地和对端通信资源。',
    '应用声明集合通信目标，后端再选算法和引擎。','HcclAllReduce(send, recv, count,\n  dtype, op, comm, stream);',
    '调用 HcclAllReduce 并不能证明用了 CCU。具体选择还取决于环境、拓扑、算法和运行配置。',6);

  const withTerms = text => {
    const seen = new Set();
    return text.replace(/\b(AI Core|CPU|NPU|UDMA|MTE2?|MTE3|AIC|AIV|DDR|HBM|UMMU|UBMem|UB|URMA|IPC|SHMEM)\b/g,term=>{
      if(seen.has(term))return term;
      seen.add(term);return ui.tip(term);
    });
  };
  const css = `<style>
  .ex-map {container-type:inline-size}
  .ex-top,.ex-bottom{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;justify-content:space-between}
  .ex-top{margin:-5px 0 14px}
  .ex-breadcrumb{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-size:15px}
  .ex-breadcrumb b{color:var(--ink);font-size:17px}
  .ex-breadcrumb span{color:#949499}
  .ex-map .ex-breadcrumb button,.ex-card .ex-trail{border:0;background:none;padding:4px 2px;min-height:35px;color:var(--blue)}
  .ex-map .ex-chooser{padding:5px 8px;font-size:14px;min-height:36px}
  .ex-art{display:block;width:100%;height:auto;overflow:visible;margin:0 auto;color:#213248}
  .ex-art text{font-family:var(--sans);pointer-events:none}
  .ex-node{cursor:pointer;outline:none}
  .ex-node .ex-ring{fill:none;stroke-width:3;stroke:var(--blue);opacity:0;transition:opacity .16s}
  .ex-node[aria-pressed=true] .ex-ring,.ex-node:focus-visible .ex-ring,.ex-node.ex-preview .ex-ring{opacity:1}
  .ex-node:hover:not([aria-pressed=true]):not(:focus-visible) .ex-ring{opacity:.58}
  .ex-node:focus-visible .ex-ring{stroke-dasharray:6 2}
  .ex-drill{fill:#0066cc}
  .ex-bottom{margin-top:14px;padding-top:12px;border-top:1px solid var(--rule)}
  .ex-map .ex-guide{flex:1;min-width:min(180px,100%);font-size:14px;margin:0;line-height:1.5;color:var(--muted)}
  .ex-map .ex-next{padding:9px 14px;font-size:14px}
  .ex-card h2.ex-name{margin:9px 0}
  .ex-card .ex-job{margin-bottom:14px}
  .ex-card .ex-facts{padding:12px 0;border-block:1px solid var(--rule);margin:0;display:grid;grid-template-columns:auto 1fr;gap:8px 14px;font-size:15px;line-height:1.52}
  .ex-facts dt{color:var(--muted)}
  .ex-facts dd{margin:0}
  .ex-card .lab-code{margin:9px 0}
  .ex-card .ex-refs{display:flex;align-items:center;flex-wrap:wrap;gap:8px 14px;margin-top:10px;font-size:14px}
  .ex-card .ex-refs a{padding:5px 0;color:var(--blue)}
  .ex-card .ex-cap{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .ex-card .ex-cap small{font-size:13px}
  .ex-card .ex-subtle{font-size:14px;color:var(--muted);margin:8px 0 0}
  .ex-card .ex-advice{margin-top:12px;padding:12px 14px;background:var(--soft);border-radius:12px;font-size:14px}
  @container (max-width:490px){
    .ex-art .ex-name-svg{font-size:25px}
    .ex-art .ex-small-svg{font-size:21px}
    .ex-art .ex-smallest{font-size:19px}
    .ex-art .ex-detail{display:none}
    .ex-art .ex-center{transform:translateY(10px)}
    .ex-art .ex-ring{stroke-width:4px}
    .ex-map .ex-top{margin-bottom:8px}
    .ex-breadcrumb{gap:3px}
    .ex-breadcrumb :is(b,button){font-size:14px}
  }
  </style>`;
  const palette = {
    ink:['#f7f8fa','#bac5d1','#22344c'],chip:['#dcf6ef','#7ccabd','#006d60'],ram:['#fff2e1','#f6ae63','#a54c0a'],
    net:['#eaf2ff','#9ebff7','#155dc7'],ctl:['#f0edff','#b9a7ee','#6345a4']
  };
  const idle = '#afbfce', data = '#cc5b13', control = '#4478cd';
  function draw() {
    let svg = '';
    const add = html => {svg+=html};
    const box = (x,y,w,h,bg,stroke='none',r=9,cls='') =>
      add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${bg}" stroke="${stroke}" stroke-width="1.6" class="${cls}"/>`);
    const label = (x,y,label,color='#20344e',size=19,cls='',weight=610) =>
      add(`<text x="${x}" y="${y}" dy=".35em" text-anchor="middle" fill="${color}" font-size="${size}" class="${cls}" font-weight="${weight}">${label}</text>`);
    const wire = (d,c=idle,end=false,width=2.5) => {
      add(`<path fill="none" stroke="${c}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" d="M${d}"${end?' marker-end="url(#ex-'+(c===data?'orange':'blue')+')"':''}/>`);
    };
    const rail = (x,y,w,h) => {
      for(let j=-4;j<=4;j+=4)wire([x+(w?0:j),y+(h?0:j),'l',w,h].join(' '),'#79a8e9',false,1.8);
    };
    const group = (key,x,y,w,h,name='',go=false) => {
      const active = key===focus;
      add(`<g class="ex-node" role="button" tabindex="0" aria-pressed="${active}" data-ex-part="${key}" aria-label="${name||desc[key].name}${go?'，进入下一层':''}"><title>${name||desc[key].name}${go?' · 打开内部':' · 查看说明'}</title>`);
      box(x-4,y-4,w+8,h+8,'transparent','none',12,'ex-ring');
      box(x-2,y-2,w+4,h+4,'transparent','none',12);
    };
    const end = () => add('</g>');
    const pins = (x,y,w,h,col) => {
      for(let a=8;a<h-5;a+=9)for(const b of [x-6,x+w])box(b,y+a,6,4,col,'none',1);
    };
    function block(key,x,y,w,h,name,sub='',kind='ink',opts={}){
      const [bg,stroke,fg] = palette[kind],cx=x+w/2,cy=y+h/2;
      group(key,x,y,w,h,opts.aria||'',opts.go);
      if((kind==='chip'||opts.pins)&&!opts.flat)pins(x,y,w,h,stroke);
      if(kind==='ram')for(const k of [6,3])box(x,y+k,w,h-5,'#fff',stroke,7);
      box(x,y,w,h-(kind==='ram'?5:0),bg,stroke,kind==='ram'?7:10);
      const offset=kind==='ram'&&w>=165?12:0;
      if(offset)for(let i=0;i<4;i++)box(x+12+5*i,y+11,2.8,h-27,i%2?stroke:fg,'none',1);
      if(opts.go)label(x+w-14,y+15,'›','#0066cc',24,'ex-drill');
      label(cx+offset,cy-(sub?11:0)-(kind==='ram'?2:0),name,fg,opts.size||20,(opts.cls||'ex-name-svg')+(sub?' ex-center':''));
      if(sub)label(cx+offset,cy+14,sub,'#46596f',16.5,'ex-detail',480);
      end();
    }
    function plane(y,h){box(8,y,724,h,'#f5f7fa','#d9e0e7',16)}
    function junction(x,y){box(x-4,y-4,8,8,'#377ed3','none',2)}
    function glyph(x,y,w,h,chip=false) {
      box(x,y,w,h,chip?'#dcf6ef':'#e8f0fc',chip?'#6dc7b7':'#96b7e7',6);
      for(let i=0;i<3;i++)for(let j=0;j<3;j++)
        box(x+5+i*(w-9)/3,y+5+j*(h-9)/3,(w-15)/3,(h-15)/3,(i===j)?'#008477':'#7dcebd','none',1.5);
    }
    add(`<svg class="ex-art" viewBox="0 0 740 472" role="group" aria-label="${labNames[scene]}结构，点部件查看"><defs>`);
    for(const [c,name] of [[control,'blue'],[data,'orange']])add(`<marker id="ex-${name}" markerWidth="5" markerHeight="5" refX="4.3" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5Z" fill="${c}"/></marker>`);
    add('</defs>');
    if(scene==='system'){
      plane(6,95);
      wire('267 53 H474');
      label(370,37,'内存控制器','#51647c',16,'ex-smallest',490);
      block('cpu',35,22,231,63,'CPU × 2','主机处理器','ink',{pins:true,go:true});
      block('ddr',473,22,231,63,'DDR','主机内存','ram');
      rail(370,57,0,88);junction(370,57);
      rail(185,145,370,0);
      for(const x of [185,555]){
        rail(x,145,0,257);
        for(const y of [260,398]){rail(x-30,y,60,0);junction(x,y)}
      }
      block('bus',232,118,276,55,'UB 互联','主机与 8 张卡','net');
      for(let id=0;id<8;id++){
        const x=10+185*(id%4),y=id<4?202:340;
        group('card'+id,x,y,165,117,'NPU '+id,true);
        box(x,y,165,117,'#f7f9fc','#b7c8dc',13);
        label(x+82,y+23,'NPU '+id,'#193d65',20,'ex-name-svg');
        label(x+145,y+22,'›','#0066cc',25,'ex-drill');
        const edge=id%2?x:x+165;
        box(edge-4,y+45,8,26,'#fff','#639bdf',2);
        for(const dx of [35,87]){glyph(x+dx,y+45,42,36,true)}
        for(const dx of [35,87])for(const dy of [36,85])box(x+dx,y+dy,42,6,'#ffca8a','none',2);
        label(x+82,y+104,'950DT','#526581',15,'ex-smallest',520);end();
      }
    } else if(scene==='host'){
      plane(8,196);
      wire('232 90 H290');wire('445 90 H521');
      group('cpu',35,32,197,143);
      pins(35,32,197,143,'#adbdcf');box(35,32,197,143,'#fff','#a7b9cd');
      label(133,56,'CPU × 2','#193d65',22,'ex-name-svg');
      for(let i=0;i<12;i++)for(let j=0;j<8;j++)
        box(51+14*i,79+8*j,11,5.6,i%3===0?'#4277ab':'#92b5dc','none',1);
      label(133,157,'每颗 96 核','#51647c',16,'ex-smallest');end();
      block('cache',290,50,155,81,'Cache','主机缓存');
      block('ddr',520,50,182,81,'DDR','主机内存','ram');
      label(426,164,'内存控制器管理 DDR 访问','#51647c',17,'ex-smallest',500);
      wire('133 179 V297',control,true);
      wire('615 135 V246 H373 V297',data,true);
      wire('243 347 H276',control,true);
      rail(460,347,66,0);
      block('runtime',20,303,223,90,'Runtime','主机软件','ctl');
      block('bus',285,303,175,90,'UB 端口','主机侧','net');
      block('device',525,303,193,90,'NPU '+card,'设备侧','chip',{go:true});
      label(261,432,'主机调用 Runtime 下发任务','#526581',18,'ex-small-svg',500);
      label(620,432,'设备执行任务','#526581',18,'ex-small-svg',500);
    } else if(scene==='chip'){
      plane(7,232);
      rail(70,121,602,0);
      for(const x of [239,501]){
        for(const dx of [-22,0,22])wire((x+dx)+' 58 V188','#ebb36e',false,3);
        for(const y of [22,186])block('hbm',x-100,y,200,39,'HBM','','ram',{size:17});
        group('die',x-100,81,200,83,'AI Die '+(x===239?0:1));
        pins(x-100,81,200,83,'#75cabc');box(x-100,81,200,83,'#dcf6ef','#7ccabd');
        glyph(x-86,102,42,42,true);label(x+24,122,'AI Die '+(x===239?0:1),'#006d60',21,'ex-name-svg');end();
      }
      label(370,99,'D2D','#155dc7',16,'ex-smallest');
      for(const x of [23,623])block('io',x,76,94,94,'I/O','连接','net');
      label(370,264,'按职责展开这张卡','#526581',18,'ex-small-svg',500);
      const cells=[['stars','STARS','任务调度','ctl'],['core','AI Core','矩阵与向量','chip'],['aicpu','AI CPU','通用计算','ink'],['dvpp','DVPP','媒体处理','ink'],
        ['sdma','SDMA','系统搬运','net'],['l2','L2 Cache','二级缓存','ram'],['ccu','CCU','集合通信','net'],['comm','跨卡访存','队列或映射','net']];
      cells.forEach(([key,title,sub,kind],i)=>block(key,16+182*(i%4),290+91*Math.floor(i/4),162,75,title,sub,kind,{go:!!feature[key],pins:key==='aicpu'}));
    } else if(scene==='core'){
      plane(8,107);plane(177,285);
      wire('275 60 H458',data,true);wire('580 102 V141 H126 V228',data,true);wire('580 141 H614 V228',data,true);wire('370 141 V228',data,true);
      block('hbm',39,25,235,72,'HBM','设备内存','ram');
      block('l2',466,25,232,72,'L2 Cache','缓存命中可复用','ram');
      label(199,204,'矩阵核 × 1','#455c77',17,'ex-smallest');label(492,204,'向量核 × 2','#455c77',17,'ex-smallest');
      for(const [i,key] of ['aic','aiv','aiv'].entries()){
        const x=26+i*244;
        group(key,x,241,200,188,i===0?'AIC 矩阵核':'AIV 向量核 '+(i-1),true);
        pins(x,241,200,188,'#75cabc');box(x,241,200,188,'#dcf6ef','#7ccabd');
        label(x+100,268,i===0?'AIC':'AIV '+(i-1),'#006d60',23,'ex-name-svg');
        label(x+182,265,'›','#0066cc',26,'ex-drill');
        if(!i){
          for(let a=0;a<5;a++)for(let b=0;b<5;b++)box(x+54+19*a,295+14*b,16,11,a===b?'#016e63':'#6bbdaf','none',2);
        }else for(let a=0;a<4;a++)box(x+37,295+18*a,126,12,a%2?'#6bbdaf':'#05897b','none',3);
        label(x+100,399,i===0?'矩阵乘加':'向量运算','#006d60',19,'ex-small-svg');end();
      }
    } else if(scene==='aic'){
      plane(8,456);
      wire('184 67 H245',data,true);wire('362 110 V145 H186 V171',data,true);wire('362 145 H545 V171',data,true);
      wire('186 254 V301 H300 V330',data,true);wire('545 254 V301 H430 V330',data,true);
      wire('479 382 H520',data,true);wire('663 381 H697 V68 H661',data,true);
      block('hbm',30,33,155,71,'HBM','输入','ram');
      block('l1',254,33,216,71,'L1','暂存矩阵块','ram');
      block('hbm',509,33,145,71,'HBM','输出','ram');
      for(const [x,k,name,sub] of [[75,'l0a','L0A','左矩阵'],[438,'l0b','L0B','右矩阵']])
        block(k,x,180,218,74,name,sub,'ram');
      block('cube',252,339,225,85,'Cube','矩阵乘加','chip');
      block('l0c',529,339,139,85,'L0C','部分和','ram');
      label(370,283,'Mmad','#a54c0a',17,'ex-smallest');
      label(113,368,'1 × 10 + 2 × 20','#006d60',20,'ex-small-svg');
      label(113,400,'= 50','#006d60',24,'ex-name-svg');
    } else if(scene==='aiv'){
      plane(9,453);
      wire('194 226 H265',data,true);wire('469 226 H542',data,true);
      wire('625 186 V64 H468',data,true);wire('264 64 H106 V179',data,true);
      wire('335 269 V349',data,true);wire('398 356 V277',data,true);
      wire('201 402 H260',control,true);
      block('hbm',270,30,190,70,'HBM','设备内存','ram');
      block('mte2',27,187,168,79,'MTE2','读入','net');
      block('ub',273,181,195,90,'核内 UB','暂存数据','ram');
      block('mte3',550,187,160,79,'MTE3','写出','net');
      block('scalar',27,358,173,83,'Scalar','控制循环','ctl');
      block('vector',271,358,197,83,'Vector','逐元素运算','chip');
      label(580,372,'[1, 2] + [10, 20]','#006d60',18,'ex-small-svg');
      label(580,408,'= [11, 22]','#006d60',22,'ex-name-svg');

    } else if(scene==='comm'){
      plane(9,265);plane(350,112);
      wire('165 143 H207 V77 H249',control,true);wire('207 143 V210 H249',control,true);
      for(const y of [77,210])wire('463 '+y+' H507 V142 H548',control,true);
      rail(630,188,0,179);wire('548 406 H475',control,true);wire('262 406 H189',control,true);
      block('core',27,101,138,83,'AI Core','发起','chip',{go:true,cls:'ex-small-svg'});
      block('udma',258,34,206,84,'UDMA','URMA 队列','net');
      block('decoder',258,169,206,84,'地址译码','UBMem 映射','ctl');
      block('bus',556,100,150,85,'UB 端口','本卡','net');
      block('bus',556,370,150,75,'UB 端口','对端','net');
      block('ummu',262,370,206,75,'UMMU','翻译与鉴权','ctl');
      block('hbm',30,370,152,75,'HBM','对端内存','ram');
      label(306,311,'请求经 UB 互联发往对端','#405879',18,'ex-small-svg');
    }
    return svg+'</svg>';
  }


  const guides = {
    system:['点 CPU 或任一 NPU。','device','打开 NPU'],
    host:['蓝线是控制，橙线是数据。','device','进入 NPU'],
    chip:['先看封装，再选功能单元。','core','拆开 AI Core'],
    core:['点矩阵核或向量核。','aiv','走进向量核'],
    aic:['沿橙色箭头，从左上角输入走到右上角输出。','aiv','换看向量核'],
    aiv:['读入、运算、写出。点任一部件查看代码。','aic','换看矩阵核'],
    comm:['蓝线表示请求。读取数据时，返回值走反方向。','core','回看计算核']
  };
  const examples = {
    system:['cpu','ddr','device','bus'],host:['cpu','cache','runtime','ddr'],chip:['core','aicpu','l2','hbm'],
    core:['l2','aic','aiv','hbm'],aic:['l1','l0a','l0b','cube','l0c'],aiv:['scalar','mte2','vector','mte3'],
    comm:['udma','decoder','ummu']
  };
  const isCard = key => /^card[0-7]$/.test(key);
  const isDevice = () => !['system','host'].includes(scene);
  const normalized = key => isCard(key)?'device':key;
  const selectedName = () => focus==='device'||isCard(focus)?'NPU '+card+' · 昇腾 950DT':desc[focus].name;
  const title = s => labNames[s]+(s==='chip'?' '+card:'');
  function render(){
    const current = normalized(focus), d=desc[current], [help,path,btn]=guides[scene];
    const steps = paths[scene].map(l=>l===scene?`<b aria-current="page">${title(l)}</b>`:`<button data-ex-scene="${l}">${title(l)}</button>`).join('<span aria-hidden="true">›</span>');
    const pick = isDevice()?`<select class="ex-chooser" aria-label="切换查看的设备">${Array.from({length:8},(_,i)=>`<option value="${i}" ${card===i?'selected':''}>NPU ${i}</option>`).join('')}</select>`:'<small>昇腾 950DT</small>';
    const other = examples[scene].filter(k=>k!==current);
    const keys = examples[scene].includes(current)?[...examples[scene]]:[current,...other.slice(0,2)];
    const code = keys.map(key=>({part:key,label:desc[key].code.replace(/\bid\b/g,card)}));
    const fact = ['cpu','machine','bus','ddr','hbm','l2','aicpu','ub'].includes(current);
    const evidence = fact?'实机验证':(d.source||['udma','decoder','vector','mte2','mte3','runtime'].includes(current))?'源码确认':'架构推演';
    const more = ['aic','aiv','core','device'].includes(current)?['compute','演示计算']:(['comm','udma','decoder','ummu'].includes(current)?['compare','对比两条路径']:['transfer','演示搬运']);
    const currentStep=feature[current];
    const open=currentStep&&currentStep!==scene?current:path;
    const nextText=open===path?btn+(path==='device'?' '+card:''):'进入 '+title(currentStep);
    const refs=ui.advanced&&d.source?`<a href="${d.source}" target="_blank" rel="noopener">核函数源码 ↗</a>`:'';
    const idFor=key=>scene==='system'&&key==='device'?'card'+card:key;
    root.innerHTML=css+`<div class="lab-grid">
      <div class="lab-card ex-map">
        <div class="ex-top"><div class="ex-breadcrumb" aria-label="当前位置">${steps}</div>${pick}</div>
        ${draw()}
        <div class="ex-bottom">
          <p class="ex-guide">${focus===home[scene]?help:`<b>${selectedName()}</b>`}</p>
          <button class="lab-primary ex-next" data-ex-scene="${feature[open]}">${nextText} →</button>
        </div>
      </div>
      <div class="lab-card ex-card">
        <div class="ex-cap"><small>${isDevice()?'NPU '+card:'Host'}　/　部件说明</small>${ui.evidence(evidence)}</div>
        <h2 class="ex-name" aria-live="polite">${selectedName()}</h2>
        <p class="ex-job">${withTerms(d.job)}</p>
        <dl class="ex-facts"><dt>位置</dt><dd>${d.place}</dd><dt>谁调动</dt><dd>${d.user}</dd><dt>能访问</dt><dd>${d.memory}</dd></dl>
        <h3>对应的接口</h3>
        <p class="ex-subtle">${d.api} 点代码定位部件。</p>
        ${ui.code(code.map(row=>({...row,part:idFor(row.part)})),idFor(current))}
        <p class="ex-subtle">独立片段，省略声明与错误处理。</p>
        ${ui.advanced?`<p class="ex-advice">${withTerms(d.extra)}</p>`:''}
        <div class="ex-refs"><a href="#lesson-${String(d.page).padStart(2,'0')}">读第 ${d.page} 章 ↗</a>${refs}<a href="#${more[0]}">${more[1]} →</a></div>
      </div>
    </div>`;
    root.querySelectorAll('[data-ex-part]').forEach(el=>{
      const id=el.dataset.exPart;
      if(id===idFor(current))el.setAttribute('aria-pressed','true');
    });
  }
  function enter(name){
    scene=name;focus=home[name];
  }
  function choose(key,drill){
    if(isCard(key))card=Number(key.slice(-1));
    const next = feature[normalized(key)];
    if(drill&&next&&next!==scene)enter(next);
    else focus=key;
  }
  function handle(e){
    const dest=e.target.closest('a')?.hash;
    if(e.type==='click'&&(dest==='#transfer'||dest==='#compare')){
      const host=scene==='host'||focus==='ddr'||focus==='cpu';
      window.a5Transfer.prepare({from:host?-1:card,to:host?card:card===0?1:0,mode:focus==='decoder'?'ubmem':'urma'});
      return
    }
    const node=e.target.closest('[data-ex-scene],[data-ex-part],[data-code-part]');
    if(!node||!root.contains(node))return;
    if(e.type==='keydown'&&(!node.hasAttribute('data-ex-part')||![' ','Enter'].includes(e.key)))return;
    e.preventDefault();
    const old=scene,{exScene,exPart,codePart}=node.dataset;
    if(exScene)enter(exScene);
    else choose(exPart||codePart,!!exPart);
    render();
    const locator = codePart?'[data-code-part][aria-pressed="true"]':(old===scene?'[data-ex-part="'+exPart+'"]':'.ex-breadcrumb button:last-of-type');
    if(e.type==='keydown'||e.detail===0)root.querySelector(locator)?.focus({preventScroll:true});
    if(root.getBoundingClientRect().top < -30 && (old!==scene||codePart))root.scrollIntoView({block:'start'});
  }
  root.addEventListener('click',handle);
  root.addEventListener('keydown',handle);
  root.addEventListener('change',e=>{
    if(!e.target.matches('.ex-chooser'))return;
    card=Number(e.target.value);render();root.querySelector('.ex-chooser').focus({preventScroll:true});
  });
  for(const type of ['pointerover','pointerout','focusin','focusout']){
    root.addEventListener(type,e=>{
      const line=e.target.closest('[data-code-part]');
      if(!line)return;
      root.querySelectorAll('[data-ex-part="'+line.dataset.codePart+'"]').forEach(el=>el.classList.toggle('ex-preview',type==='pointerover'||type==='focusin'));
    });
  }
  ui.refresh(render);
  render();
});



// —— compute ——
// 计算实验室。浏览器只演算逻辑元素，内存位置与接口依照各层资料分步示意。
register('compute', (root, ui) => {
  const style = `<style>
  .cp-shell{--cp-tint:#eaf4ff;--cp-dark:#0556aa;--cp-line:#d8dce2;--cp-green:#087461}
  .cp-bar,.cp-play,.cp-hint,.cp-name,.cp-formula,.cp-equation,.cp-stepnums{display:flex;align-items:center}
  .cp-shell .cp-bar{justify-content:space-between;gap:10px;margin-bottom:12px;flex-wrap:wrap}
  .cp-shell .cp-pick{font-size:14px;color:var(--muted)}
  .cp-shell .cp-chart{padding:16px 18px 12px;min-width:0}
  .cp-shell .cp-name{justify-content:space-between;gap:6px;flex-wrap:wrap;font-size:14px;line-height:1.4;margin:0 2px 6px}
  .cp-shell .cp-name b{font-weight:600;font-size:16px}
  .cp-shell .cp-map{display:block;width:100%;margin:auto;max-height:clamp(285px,36vh,425px);font-family:var(--sans)}
  .cp-map [data-cp-part]{outline:none;cursor:pointer}
  .cp-map [data-cp-part]:is(:hover,:focus-visible) .cp-plate{stroke:#0066cc;stroke-width:3}
  .cp-map text{pointer-events:none}
  .cp-flow{animation:cp-run 1.05s linear infinite}
  @keyframes cp-run{to{stroke-dashoffset:-38}}
  @media(prefers-reduced-motion:reduce){.cp-flow{animation:none}}
  .cp-shell .cp-pad{margin:12px 0 8px;border:1px solid var(--rule);border-radius:13px;overflow:hidden}
  .cp-shell .cp-equation{justify-content:center;gap:clamp(6px,1.4vw,24px);padding:10px;font-size:20px;line-height:1.4;color:var(--muted)}
  .cp-shell .cp-side{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;text-align:center}
  .cp-side>label,.cp-side>div{grid-column:1/-1;font-size:12px;font-weight:500;color:var(--muted)}
  .cp-shell .cp-side :is(input,button){background:var(--soft);padding:0;margin:0;border:1px solid var(--cp-line);width:clamp(34px,3vw,47px);height:36px;text-align:center;font:500 16px/1.3 var(--sans);color:var(--ink);border-radius:8px;appearance:textfield;min-height:0;min-width:0;box-shadow:none;font-variant-numeric:tabular-nums}
  .cp-shell .cp-side input{background:#fff}
  .cp-shell .cp-side button.cp-long{font-size:clamp(11px,3vw,15px);white-space:nowrap;min-width:34px;letter-spacing:-.04em}
  .cp-shell .cp-trail a{white-space:nowrap}
  .cp-side input::-webkit-inner-spin-button,.cp-side input::-webkit-outer-spin-button{appearance:none;margin:0}
  .cp-shell .cp-side :is(input.cp-sel,button[aria-pressed=true]){border-color:#78b1e6;color:var(--cp-dark);background:var(--cp-tint)}
  .cp-shell .cp-side :is(input,button):is(:hover,:focus-visible){box-shadow:0 0 0 1px var(--blue)}
  .cp-shell .cp-side button.cp-finished{border-color:#6db5a9;background:#e4f6ef;color:var(--cp-green)}
  .cp-shell .cp-formula{gap:12px;justify-content:center;text-align:center;padding:8px 10px;font:500 15px/1.45 var(--sans);color:var(--ink);background:var(--soft);font-variant-numeric:tabular-nums;min-height:38px}
  .cp-shell .cp-formula b{color:var(--cp-dark)}
  .cp-shell .cp-play{gap:8px;justify-content:space-between;flex-wrap:wrap;margin:10px 0 0}
  .cp-shell .cp-play button{font-size:14px;min-height:40px;padding:7px 15px;white-space:nowrap}
  .cp-play>div{display:flex;gap:7px}
  .cp-shell .cp-play button:disabled{opacity:.42;cursor:default}
  .cp-shell .cp-stepnums{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;margin-bottom:12px;gap:4px}
  .cp-shell .cp-stepnums button{border:0;border-radius:8px;background:transparent;min-width:0;display:grid;place-items:center;gap:5px;font-size:13px;color:var(--muted);padding:4px 0 3px;position:relative;z-index:0;line-height:1.35}
  .cp-stepnums button::before{content:'';position:absolute;width:calc(100% - 34px);top:17px;left:calc(50% + 19px);height:1px;background:var(--cp-line)}
  .cp-stepnums button:last-child::before{display:none}
  .cp-stepnums button span{font:500 13px/25px var(--sans);width:26px;height:26px;border:1px solid var(--cp-line);border-radius:50%}
  .cp-shell .cp-stepnums button:is(:hover,[aria-current=step]){color:var(--blue);background:transparent}
  .cp-stepnums button.cp-past span{color:var(--blue);border-color:var(--blue)}
  .cp-stepnums button.cp-past::before,.cp-stepnums button[aria-current=step] span{background:var(--blue);color:white;border-color:var(--blue)}
  .cp-shell .cp-explain{min-width:0;overflow-wrap:anywhere}
  .cp-shell .cp-hint{font-size:14px;color:var(--muted);justify-content:space-between;gap:8px;flex-wrap:wrap}
  .cp-shell .cp-explain h2{font-size:24px;margin:13px 0 8px;line-height:1.3}
  .cp-shell .cp-explain h3{font-size:15px;margin:16px 0 6px}
  .cp-shell .cp-explain p{margin:8px 0;font-size:16px;line-height:1.6}
  .cp-shell .cp-explain .cp-detail{font-size:14px;color:var(--muted);margin:10px 0 0}
  .cp-shell .cp-explain .cp-loc{display:flex;justify-content:space-between;align-items:center;margin:12px 0 4px;color:var(--muted);font-size:14px;gap:8px}
  .cp-shell .cp-explain .cp-note{border-top:1px solid var(--rule);padding-top:10px;margin-top:14px}
  .cp-shell .cp-explain pre{margin:6px 0 12px}
  .cp-shell .cp-explain a{color:var(--blue)}
  .cp-shell .cp-invalid{color:#b0401f}
  .cp-shell .cp-trail{font-size:14px;color:var(--muted);margin:12px 0}
  .cp-shell .cp-trail a{color:var(--blue)}
  @media(min-width:961px) and (max-height:820px){
    .cp-shell .cp-bar{margin-bottom:6px}
    .cp-shell .cp-stepnums{margin-bottom:8px}
    .cp-shell .cp-chart{padding:12px 14px 10px}
    .cp-shell .cp-pad{margin:7px 0 6px}
    .cp-shell .cp-equation{padding:6px}
    .cp-shell .cp-play{margin-top:6px}
    .cp-shell .cp-map{max-height:clamp(223px,calc(100dvh - 530px),302px)}
  }
  @media(max-width:960px){
    .cp-shell .cp-bar{gap:9px}.cp-shell .cp-chart{padding-inline:12px}
    .cp-shell .cp-map{max-height:355px}
    .cp-shell .cp-equation{gap:clamp(5px,2vw,18px)}
  }
  @media(max-width:620px){
    .cp-shell .cp-chart{padding:11px 9px 10px}
    .cp-shell .cp-map{max-height:none}
    .cp-shell .cp-name,.cp-shell .cp-name b{font-size:12px}
    .cp-shell .cp-stepnums{gap:0;margin-bottom:8px}
    .cp-shell .cp-stepnums button{font-size:11px}
    .cp-stepnums button span{width:21px;height:21px;font-size:12px;line-height:19px}
    .cp-stepnums button::before{display:none}
    .cp-map .cp-sub{display:none}
    .cp-map .cp-main{font-size:25px;transform:translateY(10px)}
    .cp-map .cp-small{font-size:22px}
    .cp-map .cp-frame{font-size:24px}
    .cp-shell .cp-bar{margin-bottom:6px}
    .cp-shell .cp-bar .lab-seg button{font-size:13px;padding-inline:9px}
    .cp-shell .cp-pick{font-size:12px}
    .cp-shell .cp-equation{gap:5px;font-size:15px;padding:8px 3px}
    .cp-shell .cp-side{gap:2px}
    .cp-shell .cp-side :is(input,button){width:clamp(28px,8.6vw,47px);height:34px}
    .cp-shell .cp-formula{font-size:14px;min-height:36px;padding:6px 4px;gap:5px}
    .cp-shell .cp-play button{padding:7px 11px;font-size:14px}
    .cp-shell .cp-play,.cp-shell .cp-play>div{gap:5px}
    .cp-shell .cp-explain h2{font-size:21px}
    .cp-shell .cp-pad{margin:8px 0}
  }
  @media(max-width:370px){
    .cp-shell .cp-play button{padding:7px 8px;font-size:13px}
    .cp-shell .cp-name>span{display:none}
    .cp-shell .cp-stepnums button{font-size:10px}
  }
  </style>`;
  const defaults={vec:[[-2,3],[1,4]],mat:[[1,2,3,4],[2,0,1,2]]};
  let mode=['08','mat','aic','cube'].includes(launch)?'mat':'vec',path='urma',step=0,chosen=0,focus='',interval=null;
  let inputs=defaults[mode].map(xs=>xs.slice());
  const $=s=>root.querySelector(s);
  const vector=()=>mode==='vec';
  const stop=()=>{clearInterval(interval);interval=null};
  const math='https://gitcode.com/cann/ops-math/blob/30e83887638d88056b6a4162c71292bcd699a348/';
  const add=math+'examples/add_example/op_kernel/add_example.h#L';
  const cube=math+'math/cholesky/op_kernel/arch35/cholesky_arch35.h#L';
  const relu='https://gitcode.com/cann/ops-nn/blob/d19f966190ff0954ac050439e65361e81a375639/matmul/common/cmct/epilogue/block_epilogue_fixpipe.h#L98';
  const shm='https://gitcode.com/cann/shmem/blob/21f679339e8f940a7bd662eaddcc59c5101969b0/';
  const sample='https://github.com/MrMC-Sqz/ascend-a5-guide/blob/839814f4cd0431ef5ad277c4fc1bd045286b6267/host_transfer.asc#L';
  function calc(){
    const [a,b]=inputs;
    const sum=a.map((x,i)=>x+b[i]), c=vector()?sum:a.map((_,i)=>a[i&2]*b[i%2]+a[(i&2)+1]*b[2+i%2]);
    const returned=vector()?sum.map(x=>Math.max(0,x)):c.slice();
    const expected=vector()?a.map((x,i)=>x+b[i]>0?x+b[i]:0):[0,1].flatMap(i=>[0,1].map(j=>[0,1].reduce((v,k)=>v+a[2*i+k]*b[2*k+j],0)));
    const pass=returned.every((x,i)=>x===expected[i]);
    return {c,returned,pass};
  }
  const show=xs=>'['+xs.join(', ')+']';
  function plan(){
    const u=path==='urma',v=vector(),{c,returned,pass}=calc();
    const entry=(tab,title,summary,actor,part,route,lines,detail,ref)=>({tab,title,summary,actor,part,route,lines:lines.map(([part,label])=>({label,part})),detail,ref});
    return [
      entry('输入','先在 CPU 准备两个输入',v?'把两个数组对应位置的数相加，再把负数变成 0。加法交给 NPU 0，去掉负数的 ReLU 交给 NPU 1。':'算一遍 2 × 2 矩阵乘法。取 A 的一行和 B 的一列，对应相乘再求和，就得到 C 中的一格。','CPU · DDR','cpu','start',
        [['cpu','// CPU 填入主机内存'],['ddr','A = '+show(inputs[0])],['ddr','B = '+show(inputs[1])]],
        v?'两张卡分工仅用于展示通信。前提是双方已建立运行上下文、任务流和通信资源，源卡知道目的卡的参与者编号。':'这里按行展示逻辑元素。实际矩阵核以更大的分块和规定布局工作，需要处理对齐和尾块。', v?'#lesson-07':'#lesson-08'),
      entry('H2D','先把输入送进设备','CPU 依次拷贝 A 和 B。主机 DDR 仍有原数组，NPU 0 的 HBM 多了两份可供计算的输入。','CPU → NPU 0','h0','in',
        [['ddr','// src 是主机指针'],['h0','aclrtMemcpy(dev, bytes, src, bytes,'],['h0','    ACL_MEMCPY_HOST_TO_DEVICE);']],
        '这是两个输入分别调用的同步拷贝。在此版本接口中，源与目标地址决定复制方向。设备侧数据就绪后，再在 NPU 0 的流上启动核函数。',sample+81),
      ...(v?[
        entry('读入','把两组数读进核内','MTE2 从 HBM 对应的全局地址读入 A 和 B，放进向量核的 Unified Buffer。这里先搬数据，下一步才计算。','NPU 0 · MTE2','ub0','read0',
          [['h0','// aGM、bGM 在设备全局内存'],['ub0','DataCopyPad(aUB, aGM, copy, pad);'],['ub0','DataCopyPad(bUB, bGM, copy, pad);']],
          '示意 Ascend C 的输入阶段。示例用队列传递就绪状态，DataCopyPad 按实际长度和填充规则处理尾块。',add+82),
        entry('相加','AIV 把对应位置相加','A 和 B 的同一列配成一对。向量单元同时处理多个位置，得到 '+show(c)+'。结果还留在核内。','NPU 0 · Vector','v0','add',
          [['ub0','// aUB、bUB 为局部张量'],['v0','AscendC::Add(zUB, aUB, bUB, n);']],
          'n 是参与加法的元素数。这里展示手写内核的运算语义，省略分块、队列和内部指令。不要把核内 UB 和卡间互联 UB 混用。',add+107),
        entry('写回','把和写回本卡 HBM','MTE3 将 '+show(c)+' 从核内缓冲区写回 NPU 0 的设备内存。写完以后，通信任务就能取到这份结果。','NPU 0 · MTE3','h0','out0',
          [['ub0','// zUB 已计算完成'],['h0','DataCopyPad(zGM, zUB, copy);']],
          '示例通过输出队列协调计算与写回。这里假设计算核和通信核在同一流上依次执行，跨流时需显式建立依赖。',add+97),
        entry('跨卡',u?'UDMA 按队列描述搬运':'通过映射地址分块写入',u?'NPU 0 提交工作请求。它的 UDMA 按描述从 HBM 读取结果，经 UB 互联写进 NPU 1 的 HBM。':'NPU 0 的 MTE2 把和读进核内 UB，MTE3 通过映射地址将它写入 NPU 1 的 HBM。MTE 位于发起卡的向量核内。',u?'NPU 0 · UDMA':'NPU 0 · MTE','link','send',
          u?[['h0','// src 为 NPU 0 的结果'],['link','aclshmemx_udma_put_nbi('],['h1','  dst, src, scratch, n, peer, id);']]:[['h0','// src 为 NPU 0 的结果'],['link','aclshmemx_mte_put_nbi('],['h1','  dst, src, buf, size, n, peer, id);']],
          '参照 SHMEM 单边 put，假设已分配对称内存并满足对齐要求。'+(u?'scratch 暂存工作描述。提交成功并不保证已完成。':'buf 暂存实际数据。目标位置由本地对应的对称地址和 peer 决定。'),shm+(u?'examples/udma_demo/udma_demo_kernel.cpp#L54':'examples/shmem_perftest/mte_perftest/mte_perftest_kernel.cpp#L72')),
        entry('同步','对端何时可以使用结果？','先确认源卡发起的写入已经完成。两边再按约定同步，NPU 1 才开始读这份数据。绿色箭头表示完成信号。','两卡 · 等待完成','h1','wait',
          [['link',u?'aclshmemx_udma_quiet(peer);':'// 在核内等最后一次 MTE3 完成'],['cpu','// 以下由双方主机进程调用'],['cpu','aclrtSynchronizeStream(stream);'],['h1','aclshmem_barrier_all();']],
          '主机侧屏障要求所有参与进程按同样顺序到达。本例假设每卡各一个进程，设备侧完成等待发生在相应通信核函数内部。','#lesson-23'),
        entry('激活','NPU 1 把负数改成 0','MTE2 读入 '+show(c)+'。Vector 对每个数执行 max(0, x)，MTE3 把 '+show(returned)+' 写回这张卡的 HBM。','NPU 1 · AIV','v1','relu',
          [['ub1','DataCopyPad(inUB, dst, copy, pad);'],['v1','AscendC::Relu(outUB, inUB, n);'],['h1','DataCopyPad(outGM, outUB, copy);']],
          '这里把第二张卡的读、算、写合并成一个步骤。参考实现展示带 ReLU 的向量尾处理，实际核代码需要处理搬运和计算的同步。',relu),
      ]:[
        entry('L1','先把矩阵块放入 L1','NPU 0 先将两个输入块从全局内存搬到 AIC 的 L1。下一步可以按矩阵核要求的布局分别取用。','NPU 0 · MTE2','l1','l1',
          [['h0','// 从设备全局地址读入'],['l1','DataCopy(aL1, aGM, paramsA);'],['l1','DataCopy(bL1, bGM, paramsB);']],
          '这里展示一条经 L1 的路径。AIC 可按分块重复使用输入。二维矩阵的排布、补齐和转换由具体算子决定。',cube+2199),
        entry('L0','分成两组乘法输入','MTE1 把 A 从 L1 送到 L0A，B 送到 L0B。后面的 Cube 单元从这两块局部存储中读取操作数。','NPU 0 · MTE1','l0a','load',
          [['l1','// 等 MTE2 写完 L1'],['l0a','LoadData(aL0, aL1, paramsA);'],['l0b','LoadData(bL0, bL1, paramsB);']],
          '参考源码中 MTE2_MTE1 事件协调输入读写，MTE1_M 事件协调加载与矩阵乘加。',cube+2221),
        entry('乘加','一行乘一列，累加到 L0C','点 C 的任意一格。蓝色高亮 A 的一行和 B 的一列，下面展示这一格的乘加过程。硬件可以并行处理多个格子。','NPU 0 · Cube','cube','mm',
          [['l0a','// aL0 提供左矩阵'],['l0b','// bL0 提供右矩阵'],['cube','Mmad(cL0, aL0, bL0, params);'],['l0c','// cL0 中保留累加结果']],
          '此处按零初值展示一次矩阵乘法。大规模计算可沿 K 维拆块，累加结果保存在 L0C。参考源码中的尺寸与本例不同。',cube+2281),
        entry('写回','把 L0C 的结果写回 HBM','Fixpipe 按输出布局把乘积矩阵写回设备全局内存。CPU 还不能通过自己的指针直接读到这份结果。','NPU 0 · Fixpipe','h0','fix',
          [['l0c','// 等 Cube 完成累加'],['h0','Fixpipe(cGM, cL0, params);']],
          '参考源码把矩阵乘加用于更大算子的局部更新，另设了原子累加。此处只讲 L0C 的输出路径。',cube+2289)
      ]),
      entry('D2H','把结果带回主机','CPU 等待 '+(v?'NPU 1':'NPU 0')+' 完成，再从设备内存读回结果。现在 DDR 里有一份输出 '+show(returned)+'。','设备 → CPU','ddr','back',
        [['cpu','aclrtSynchronizeStream(stream);'],[v?'h1':'h0','aclrtMemcpy(out, bytes, outGM, bytes,'],['ddr','    ACL_MEMCPY_DEVICE_TO_HOST);']],
        '等待的是执行最后一个计算核的设备流。这里使用同步 D2H，返回成功后主机缓冲区才供校验使用。',sample+99),
      entry('校验',pass?'每个位置都和预期一致':'发现不同的值','主机按照相同的数学规则独立计算，再把每一项与回读结果比较。'+(pass?(v?'两个元素都对上了。':'四个矩阵元素都对上了。'):'请再确认输入和输出。'),'CPU · 逐项比对','check','check',
        [['ddr','// 回读 '+show(returned)],['check','std::equal(out, out+n, expected);']],
        '这里的比较在浏览器中完成。为便于手算只取小整数，不模拟硬件精度、溢出、带宽或真实的核函数调度。',v?'#lesson-07':'#lesson-08')
    ];
  }

  function diagram(page){
    const v=vector(),r=page.route,active=focus||page.part;
    const ink='#1d3244',muted='#506477',blue='#135bb8',green='#087461',orange='#c05a0c';
    const palette={cpu:['white','#adbfd1',ink],mem:['#fff2df','#ffa858','#a54b09'],core:['#dff6f0','#78c8b7',green],net:['#eaf2ff','#a0bdf4',blue],on:['#f1ecff','#c1afe8','#6747a5']};
    let shapes='',links='',nodes='';
    const box=(x,y,w,h,c,stroke='none',radius=9,t=1.4,cls='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${c}" stroke="${stroke}" stroke-width="${t}" class="${cls}"/>`;
    const label=(x,y,s,c=ink,n=18,cls='cp-frame',weight=600)=>`<text x="${x}" y="${y}" fill="${c}" font-size="${n}" text-anchor="middle" class="${cls}" font-weight="${weight}">${s}</text>`;
    function chip(key,x,y,w,title,sub,kind,at){
      const [fill,edge,fg]=palette[kind],h=64,id=key===active,on=page.lines.some(a=>a.part===key);
      nodes+=`<g tabindex="0" role="button" aria-label="${title}，${sub}，${on?'对应代码':'查看相关步骤'}" data-cp-part="${key}" data-cp-at="${at}">`;
      if(kind==='cpu'||kind==='core')for(let n=10;n<60;n+=9)for(const px of [x-6,x+w])nodes+=box(px,y+n,6,3,edge,'none',1);
      if(id)nodes+=box(x-5,y-5,w+10,h+10,'#e5f1ff','#0066cc',13,2.7);
      if(kind==='mem')for(const k of [6,3])nodes+=box(x,y+k,w,h-6,'white',edge,7);
      nodes+=box(x,y,w,kind==='mem'?58:h,fill,edge,8,1.6,'cp-plate');
      if(kind==='mem')for(let k=0;k<4;k++)nodes+=box(x+10+k*4,y+10,2,37,k%2?'#ffa858':orange,'none',.7);
      const offset=kind==='mem'?10:0;
      nodes+=label(x+w/2+offset,y+26,title,fg,20,'cp-main'+(w<115||title.length>6?' cp-small':''),650)+label(x+w/2+offset,y+48,sub,muted,15,'cp-sub',480)+'</g>';
    }
    function wire(d,route,kind='data'){
      const live=route.split(' ').includes(r),col=kind==='ctrl'?blue:kind==='done'?green:orange;
      const path=`<path d="${d}" fill="none" stroke-linejoin="round" stroke-linecap="round"`;
      if(live)links+=path+` stroke="white" stroke-width="8"/>`+path+` stroke="${col}" stroke-width="4" marker-end="url(#cp-${kind})"/>`+path+' class="cp-flow" stroke="#fff" stroke-width="2" stroke-dasharray="3 16"/>';
      else shapes+=path+' stroke="#b9c8d6" stroke-width="2.2"/>';
    }
    shapes+=box(5,7,730,96,'#f0f5f9','#c2d4e5',14);
    chip('cpu',40,23,150,'CPU','主机处理器','cpu',0);
    chip('ddr',275,23,190,'DDR',r==='back'||r==='check'?'结果已回读':'主机输入','mem',0);
    chip('check',551,23,150,'校验',r==='check'?'数据一致 ✓':'等待结果',r==='check'?'core':'cpu',v?9:7);
    wire('M202 55 H266','start','ctrl');wire('M475 55 H540','check','done');
    if(v){
      for(const [x,w] of [[5,422],[465,270]])shapes+=box(x,142,w,198,'#f0f5f9','#c2d4e5',14);
      chip('h0',72,161,167,'HBM',step<1?'等待输入':step<4?'两个输入':'相加结果','mem',4);
      chip('h1',501,161,167,'HBM',step<5?'等待写入':step===5?'传输中':step===6?'数据就绪':'激活结果','mem',6);
      const u=path==='urma';
      chip('link',311,161,103,u?'UDMA':'MTE',path==='urma'?'队列写':'映射写','net',5);
      for(const [x,k] of [[26,0],[473,1]]){
        chip('ub'+k,x,256,107,'核内 UB',step===(k?7:2)?'读入':!k&&r==='send'&&!u?'跨卡暂存':'局部缓冲','on',k?7:2);
        chip('v'+k,x+149,256,107,'AIV',k?'Vector · ReLU':'Vector · Add','core',k?7:3);
      }
      shapes+=label(130,132,'NPU 0')+label(600,132,'NPU 1')+label(365,290,'UB 互联',blue,18);
      shapes+=label(365,264,'经由',blue,16);

      wire('M313 93 V112 H228 V153','in');
      wire('M527 153 V112 H427 V93','back');
      wire('M100 233 V248',u?'read0':'read0 send');wire('M115 248 V233','out0');
      wire('M141 288 H163','add');if(u)wire('M244 193 H302','send');else wire('M141 265 H158 V243 H364 V232','send');wire('M421 193 H492','send wait',r==='wait'?'done':'data');
      wire('M524 233 V248','relu');wire('M587 288 H612','relu');wire('M563 248 V233','relu');
    }else{
      shapes+=box(5,141,730,199,'#f0f5f9','#c2d4e5',14);
      shapes+=label(115,130,'NPU 0')+label(584,130,'矩阵核 AIC');
      chip('h0',26,161,144,'HBM',step<1?'等待输入':step<5?'矩阵 A、B':'矩阵 C','mem',5);
      chip('l1',211,161,110,'L1','暂存输入','on',2);
      chip('l0a',370,161,98,'L0A','矩阵 A','on',3);
      chip('l0b',370,256,98,'L0B','矩阵 B','on',3);
      chip('cube',544,161,139,'Cube','矩阵乘加','core',4);
      chip('l0c',544,256,139,'L0C','累加结果','on',4);
      wire('M314 95 V125 H100 V153','in');wire('M100 153 V125 H314 V95','back');
      wire('M177 193 H202','l1');wire('M330 193 H361','load');wire('M266 233 V288 H361','load');
      wire('M477 193 H533','mm');wire('M477 288 H506 V213 H533','mm');wire('M613 233 V248','mm');
      wire('M536 309 V332 H96 V233','fix');
    }
    const defs=['data','ctrl','done'].map((k,i)=>`<marker id="cp-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="3" markerHeight="3" orient="auto"><path fill="${[orange,blue,green][i]}" d="M0,0 L10,5 L0,10 L2,5Z"/></marker>`).join('');
    return `<svg class="cp-map" viewBox="0 0 740 347" role="group" aria-label="${page.actor}，${page.title}"><defs>${defs}</defs>${shapes}${nodes}${links}</svg>`;
  }
  function equation(){
    const v=vector(),[a,b]=inputs,{c,returned}=calc(),done=step===(v?9:7),after=v&&step>=7,ready=step>=(v?3:4);
    const result=after?returned:c,where=after?'ReLU':v?'和':'矩阵 C';
    const values=(arr,side)=>`<div class="cp-side"><div>${side===2?where:side?'B':'A'}</div>`+arr.map((val,i)=>{
      const sel=v?i===chosen:side===0?(i&2)===(chosen&2):side===1?i%2===chosen%2:i===chosen;
      if(side===2)return `<button data-cp-cell="${i}" aria-pressed="${sel}" class="${done?'cp-finished':''} ${String(val).length>=4?'cp-long':''}" aria-label="选中${where}第 ${i+1} 格${ready?'，值 '+val:''}">${ready?val:'?'}</button>`;
      return `<input type="number" step="1" min="-9" max="9" required data-cp-x="${side}" data-cp-y="${i}" aria-label="输入 ${side?'B':'A'} 第 ${i+1} 格，整数负九到九" value="${val}" class="${sel?'cp-sel':''}">`;
    }).join('')+'</div>';
    const n=x=>x<0?'('+x+')':x;
    const formula=v?a[chosen]+' + '+n(b[chosen]):[0,1].map(k=>n(a[(chosen&2)+k])+' × '+n(b[k*2+chosen%2])).join(' + ');
    const text=after?`max(0, ${c[chosen]}) = <b>${returned[chosen]}</b>`:formula+' = <b>'+(ready?c[chosen]:'?')+'</b>';
    return `<div class="cp-equation">${values(a,0)}<span>${v?'+':'×'}</span>${values(b,1)}<span>${after?'→':'='}</span>${values(result,2)}</div><div class="cp-formula">${text}</div>`;
  }

  function exam(page){
    const extra=page.ref.startsWith('#')?'相关章节 →':'参考代码 ↗';
    return `<div class="cp-hint"><span>${page.actor}</span>${ui.evidence('架构推演')}</div>
      <div aria-live="polite"><h2>${page.title}</h2><p>${page.summary.replace(/\b(AIV|UDMA|MTE2|MTE3|AIC|HBM|DDR|UB|CPU|NPU)\b/g,t=>ui.tip(t))}</p></div>
      <div class="cp-loc"><span>接口示意 · 点击代码定位</span><a href="${page.ref}"${page.ref.startsWith('#')?'':' target="_blank" rel="noopener"'}>${extra}</a></div>
      ${ui.code(page.lines,focus||page.part)}
      ${ui.advanced?'<p class="cp-detail">'+page.detail+'</p>':''}
      <div class="cp-note"><b>${vector()?'试试换一个数':'试试选另一格'}</b><p class="cp-detail">${vector()?'输入 −9 到 9 的整数，点右边的格子跟踪同一位置。加法后看看哪些数会被 ReLU 清零。':'在 A、B 中填入 −9 到 9 的整数。点击 C 的任意格，看参与乘法的那一行和那一列。'} 修改输入会从第一步重新开始。</p></div>`;
  }
  function render(preserve){
    const pages=plan(),page=pages[step],last=step===pages.length-1,v=vector();
    const selected=(act,value,title,yes)=>`<button data-cp-${act}="${value}" aria-pressed="${yes}">${title}</button>`;
    root.innerHTML=style+`<div class="cp-shell">
      <div class="cp-bar"><div class="lab-seg" role="group" aria-label="计算任务">${selected('mode','vec','双卡 Add + ReLU',v)}${selected('mode','mat','矩阵乘法 2 × 2',!v)}</div>
        ${v?`<div class="lab-bar"><span class="cp-pick">跨卡方式</span><div class="lab-seg" role="group" aria-label="选择传输方式">${selected('path','urma','URMA',path==='urma')}${selected('path','ubmem','UBMem',path==='ubmem')}</div></div>`:'<span class="cp-pick">单卡 · 矩阵核 AIC</span>'}
      </div>
      <div class="cp-stepnums" role="group" aria-label="跳到任意一步">${pages.map((p,i)=>`<button data-cp-jump="${i}" aria-label="第 ${i+1} 步，${p.title}" class="${i<step?'cp-past':''}"${step===i?' aria-current="step"':''}><span>${i+1}</span>${p.tab}</button>`).join('')}</div>
      <div class="lab-grid">
        <div class="lab-card cp-chart">
          <div class="cp-name"><b>${step+1} / ${pages.length}　${page.title}</b><span class="lab-muted">点部件查看对应代码</span></div>
          ${diagram(page)}
          <div class="cp-pad">${equation()}</div>
          <div class="cp-play">
            <div><button data-cp-act="reset" title="恢复示例输入">重置</button><button data-cp-act="play">${interval?'暂停':'自动演示'}</button></div>
            <div><button data-cp-act="prev" ${step?'':'disabled'}>上一步</button><button class="lab-primary" data-cp-act="next">${last?'重播':'下一步 →'}</button></div>
          </div>
        </div>
        <div class="lab-card cp-explain">${exam(page)}</div>
      </div>
      <div class="cp-trail">在浏览器中演算，图示逻辑通路。${v?'AIV 框突出向量计算。核内 UB、Vector 和 MTE 均属于 AIV。':'HBM 位于矩阵核外。'}代码省略对齐、初始化与部分同步，不可直接运行。　${v?'<a href="#compare">比较跨卡方式 →</a>':'<a href="#lesson-05">认识核内存储 →</a>'}</div>
    </div>`;
    if(preserve)$(preserve)?.focus({preventScroll:true});
  }
  function setStep(n,keep){
    stop();focus='';step=n;render(keep);
  }
  function toggle(){
    if(interval)stop();
    else {
      const end=plan().length-1;
      if(step===end)step=0;
      interval=setInterval(()=>{focus='';step++;if(step>=end)stop();render()},3600);
    }
    render('[data-cp-act="play"]');
  }
  function clicked(e){
    if(e.target.closest('a')?.hash==='#compare'){
      window.a5Transfer.prepare({from:0,to:1,mode:path,index:step===5?4:0});return
    }
    const node=e.target.closest('button,[data-cp-part],[data-code-part]');
    if(!node)return;
    const d=node.dataset;if(!Object.keys(d).some(k=>k.startsWith('cp')||k==='codePart'))return;
    const keep=node.hasAttribute('data-code-part')?'[data-code-part="'+d.codePart+'"]':node.hasAttribute('data-cp-part')?'[data-cp-part="'+d.cpPart+'"]':Array.from(node.attributes).filter(a=>a.name.startsWith('data-cp-')).map(a=>'['+a.name+'="'+a.value+'"]').join('');
    if(d.cpAct==='play'){toggle();return}
    if(d.cpMode===mode||d.cpPath===path)return;
    stop();
    if(d.cpAct==='reset'||d.cpMode){
      mode=d.cpMode||mode;
      inputs=defaults[mode].map(xs=>xs.slice());
      step=0;chosen=0;focus='';
    }else if(d.cpPath){path=d.cpPath;focus=''}
    else if(d.cpJump!=null){setStep(+d.cpJump,keep);return}
    else if(d.cpCell!=null)chosen=+d.cpCell;
    else if(d.cpAct==='next'){setStep((step+1)%plan().length,keep);return}
    else if(d.cpAct==='prev'){setStep(Math.max(step-1,0),keep);return}
    else if(d.cpPart||d.codePart){
      focus=d.cpPart||d.codePart;
      if(d.cpPart&&!plan()[step].lines.some(l=>l.part===focus))step=+d.cpAt;
    }
    render(keep);
  }
  function edits(e){
    const input=e.target;if(!input.matches('[data-cp-x]'))return;
    stop();const i=+input.dataset.cpX,j=+input.dataset.cpY;
    if(!input.validity.valid){
      $('.cp-formula').innerHTML='<span class="cp-invalid">请输入 −9 到 9 的整数</span>';
      $('[data-cp-act="play"]').textContent='自动演示';return;
    }
    inputs[i][j]=input.valueAsNumber;
    if(vector())chosen=j;
    else chosen=i===0?(j&2)+chosen%2:(chosen&2)+j%2;
    if(step)step=0;
    focus='';render('[data-cp-x="'+i+'"][data-cp-y="'+j+'"]');
  }
  function keys(e){
    if(e.target.matches('[data-cp-x]')&&e.key==='Enter'){e.target.blur();return}
    if(e.target.matches('[data-cp-part]')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();clicked(e)}
  }
  function blur(e){
    if(e.target.matches('[data-cp-x]')&&!e.target.validity.valid){
      e.target.value=inputs[+e.target.dataset.cpX][+e.target.dataset.cpY];
      $('.cp-formula').innerHTML='已保留原值，请输入 −9 到 9 的整数';
    }
  }
  function hidden(){if(document.hidden&&interval){stop();render()}}
  root.addEventListener('click',clicked);
  root.addEventListener('keydown',keys);
  root.addEventListener('input',edits);
  root.addEventListener('focusout',blur);
  document.addEventListener('visibilitychange',hidden);
  ui.cleanup(()=>{stop();root.removeEventListener('click',clicked);root.removeEventListener('keydown',keys);root.removeEventListener('input',edits);root.removeEventListener('focusout',blur);document.removeEventListener('visibilitychange',hidden)});
  ui.refresh(()=>render());
  if(typeof useKeys==='function')useKeys(root,by=>{
    const index=Math.min(plan().length-1,Math.max(0,step+by));
    setStep(index,'[data-cp-jump="'+index+'"]');
  });
  render();
});





// —— compare ——
register('compare',(root,ui)=>{
 const model=window.a5Transfer;
 let {from,to,index,block}=model.current(),timer=null,selected=null;
 if(['11','14','17','23','28'].includes(arrival)){from=0;to=1;index=0;block=1} let original=[from,to];
 const routes=[['d2d','HBM → HBM'],['h2d','DDR → HBM'],['d2h','HBM → DDR']];
 const dir=()=>from<0?'h2d':to<0?'d2h':'d2d';
 const seq=['准备','入口','地址','提交/读','传输/写','等待','结束'];
 const contrasts=[
 '先分清三件事。数据在哪、谁发起访问、谁实际搬运。两条路线使用同一份 1 MiB 输入。',
 '两边的接口负责启动工作。接口返回与数据可用需要分开判断。',
 'URMA 准备带权限的通信请求，UBMem 用可访问的地址定位内存。',
 'URMA 提交的是描述数据的工作项，UBMem 已经把第一块实际数据读进核内。',
 '看橙色箭头。URMA 由通信硬件执行请求，UBMem 由 MTE3 写出核内的这一块数据。',
 'URMA 检查通信请求的完成，UBMem 要等最后一块数据写出，两边的等待对象不同。',
 '目标数据相同。两条路线对通信资源、地址权限和核内暂存空间的要求不同。'
 ];
 const hostNotes=['普通往返和映射搬运均在八张卡上验证。0、1 卡还单独验证了主机侧 URMA 提交。UBMem 展示 AIV 怎样访问映射。','同步复制的源、目标地址决定方向。UBMem 先向 Runtime 申请设备可以用的 DDR 地址。','URMA 注册通信段，UBMem 已经用 DDR 的别名启动向量核。',()=>from<0?'URMA 主机提交 WRITE。UBMem 路径中 NPU 已向上发读请求，数据向下进入向量核。':'URMA 主机提交 READ。UBMem 路径中 NPU 先读取本地 HBM。',()=>from<0?'URMA 数据从主机发往设备。UBMem 数据已经在芯片内，只剩写入 HBM。':'两边数据都向上。URMA 由主机请求读回，UBMem 由向量核主动写出。','主机通过 JFC 查询完成记录。AIV 侧用事件保证写完，随后主机等流同步返回。','两种校验都通过。比较速度时，需要固定方向和数据量，再看性能实验室里的实测耗时。'];
 const stop=()=>{clearInterval(timer);timer=null};
 function render(){
  const host=dir()!=='d2d',subtitle=(host?hostNotes:contrasts)[index];
  root.innerHTML=`<div class="lab-controls">${pills(routes,dir(),'direction')}<div class="lab-bar"><button data-cmp="flip">⇄　换向</button><a class="lab-link" href="#transfer" data-expand="pick">重新选点 →</a></div></div>
  <div class="duo-step">${seq.map((label,i)=>`<button data-halt="${i}" aria-current="${i===index?'step':'false'}"><span>${i+1}</span>${label}</button>`).join('')}</div>
  <div class="duo-grid ${host?'duo-host':''}">${['urma','ubmem'].map((mode,i)=>{
    const a=model.snapshot({mode,index,block,from,to},mode);
    const part=selected?.i===i?selected:null;
    const extra=part?.name?model.hardware[part.name]:null;
    const ind=part?.line;
    const codelines=a.code.map((l,n)=>({part:String(n),label:l}));
    return `<div class="lab-card duo-side" data-side="${i}">
     <div class="lab-boxhead"><h2>${i?'UBMem':'URMA'}</h2>${evidence(host&&i?'实机验证':'源码确认')}</div>
     <small>${i?'通过映射地址访问':host?'主机驱动的同步分支':'设备侧队列请求'} · ${a.actor}</small>
     <div class="duo-graph">${a.svg}</div>
     <h3>${extra?extra[0]:a.title}</h3>
     <p>${extra?extra[1]:a.text}</p>
     <div class="lab-boxhead"><small>${a.layer}</small>${external(a.href,'源码 L'+a.ref[1])}</div>
     ${code(codelines,ind??String(a.mark[0]))}
     ${ui.advanced?`<p class="lab-muted">${a.detail}</p><p class="lab-muted">核内 UB　${a.scratch}　·　目标　${a.result}</p>`:''}
     <button class="lab-plain" data-expand="${mode}">在搬运演示中展开 ↗</button>
    </div>`
   }).join('')}</div>
   <div class="duo-nav"><div class="duo-message">${typeof subtitle==='function'?subtitle():subtitle}</div>
   <div class="lab-bar"><button data-cmp="reset" aria-label="重置">↺</button><button data-cmp="play">${timer?'暂停':'自动播放'}</button><button data-cmp="prev" ${!index?'disabled':''}>上一步</button><button class="lab-primary" data-cmp="next">${index===6?'再看一遍':'下一步 →'}</button></div></div>
   ${host?`<p class="lab-muted">${evidence('实机验证')} 0、1 卡的独立诊断中，主机双向拷贝均观察到 URMA 请求提交。</p>`:''}
   <p class="lab-muted">两栏按教学阶段对齐。<a href="#performance">查看 0、1 卡的实测耗时 →</a>　点部件看作用，点代码看本步活跃的硬件。点内存可换向。蓝色为请求，橙色为数据，紫色为地址，绿色为完成。</p>`;
  root.querySelectorAll('.duo-side').forEach((s,i)=>{
    const marker=selected?.i===i?selected:null;
    if(marker)s.querySelectorAll('[data-part],.mem-hit').forEach(p=>{
      if(marker.name?p.dataset.part===marker.name:p.querySelector('[data-active]'))p.classList.add('lab-picked')
    })
  });
 }
 function jump(n,auto=false){if(!auto||n===6)stop();selected=null;index=Math.min(6,Math.max(0,n));block=1;render()}
 function handle(e){
  const b=e.target.closest('button,a[data-expand],[data-part],[data-card]');if(!b)return;
  const {direction,cmp,halt,expand,codePart,part,card}=b.dataset;
  if(expand){e.preventDefault();model.open({from,to,mode:expand==='pick'?model.current().mode:expand,index,block},expand==='pick');return}
  if(direction){
    if(direction===dir())return;
    if(dir()==='d2d')original=[from,to];
    const n=dir()==='d2d'?from:Math.max(from,to);
    [from,to]=direction==='h2d'?[-1,n]:direction==='d2h'?[n,-1]:original.every(x=>x>=0)?original:[n,n===0?1:0];jump(0);return
  }
  if(halt!=null)return jump(+halt);
  if(cmp==='flip'||card!=null){[from,to]=[to,from];stop();selected=null;render();return}
  if(part||codePart!=null){
   stop();const i=Number(b.closest('[data-side]').dataset.side);
   selected=selected?.i===i&&selected?.name===part&&selected?.line===codePart?null:{name:part,line:codePart,i};render();
   const node=root.querySelectorAll('.duo-side')[i].querySelector(part?'[data-part="'+part+'"]':'[data-code-part="'+codePart+'"]');
   node?.focus({preventScroll:true});return
  }
  if(cmp==='play'){
   if(timer)stop();else{if(index===6)index=0;timer=setInterval(()=>jump(index+1,true),5300)}
   render();return
  }
  if(cmp)jump(cmp==='prev'?index-1:cmp==='next'?(index+1)%7:0)
 }
 root.onclick=handle;root.onkeydown=e=>{if(e.target.closest('svg [role=button]')&&['Enter',' '].includes(e.key)){e.preventDefault();handle(e)}};
 ui.cleanup(stop);ui.refresh(render);useKeys(root,d=>jump(index+d));render()
});



// —— mapping ——
register('mapping',(root,ui)=>{
 const path='https://gitcode.com/cann/runtime/blob/e80f8ed0fc2d25908e315835d591f6e83fbeed41/docs/zh/';
 const stages=[
 ['分配','进程 B · NPU 1','在卡 1 上申请一块 HBM','进程 B 取得物理内存句柄，自己先映射并填入四个示例值。进程 A 现在看不到这块内存。',['// 按查询到的最小分配粒度对齐 size','aclrtMallocPhysical(&phys, size, &prop, 0);','// B 另行预留、映射并初始化数据'],69],
 ['导出','进程 B · 主机','导出共享句柄','把 B 的物理内存句柄转换成可跨进程传递的标识。A 先用 aclrtDeviceGetBareTgid 查询进程标识并告知 B。B 启用默认白名单，把 A 的标识加入。没有复制 HBM 数据。',['aclrtMemExportToShareableHandle(','  phys, ACL_MEM_HANDLE_TYPE_NONE,','  ACL_RT_VMM_EXPORT_FLAG_DEFAULT, &share);','aclrtMemSetPidToShareableHandle(','  share, &pidA, 1);'],660],
 ['交换','两个主机进程','把句柄交给进程 A','用已建立的进程间通道交换句柄和长度等元数据。发过去的是识别信息，原始数据留在 NPU 1。',['// 由应用完成，示意伪代码','send_to_A(share, size);'],715],
 ['导入','进程 A · NPU 0','在 A 中取得本地句柄','先在 A 的当前设备 0 上确认并开启对端访问。B 的分配保持有效。A 导入句柄，再预留本进程的虚拟地址。',['aclrtDeviceCanAccessPeer(&can, deviceA, deviceB);','// 调用成功且 can 为 1 时才继续','aclrtDeviceEnablePeerAccess(deviceB, 0);','aclrtMemImportFromShareableHandle(','  share, deviceA, &imported);','aclrtReserveMemAddress(&base, size,','  0, nullptr, 0);'],825],
 ['映射','进程 A · 地址空间','建立映射，暂时不授权','选用明确延迟建立可访问页表的接口。地址与物理分配已有对应关系，网页会拦住提前读取的操作。实际设备上应避免向无权限地址提交访问。',['aclrtMemMapNoAccess(base, size,','  0, imported, 0);'],519],
 ['授权','进程 A · NPU 0','允许设备读写','指定访问设备和读写权限，建立可访问的页表。现在可以通过 A 的地址访问 B 的那一份数据。',['aclrtMemAccessDesc desc{};','desc.location.type = ACL_MEM_LOCATION_TYPE_DEVICE;','desc.location.id = deviceA;','desc.flags = ACL_RT_MEM_ACCESS_FLAGS_READWRITE;','aclrtMemSetAccess(base, size, &desc, 1);'],1159],
 ['读取','NPU 0 · 设备核','从映射地址读取','设备读出选中的值，放进自己的核内缓冲。右边的 HBM 没有消失，也没有自动变成左边的本地 HBM。',['// 核函数示意，按硬件粒度搬入','AscendC::DataCopy(buf, remote[off], n);'],557],
 ['写入','NPU 0 · 设备核','观察右侧的值改变','设备把准备好的值写到对应偏移。等写入完成、两端同步后，B 从自己的地址就能看到新值。',['// 核函数示意，按硬件粒度写出','AscendC::DataCopy(remote[off], buf, n);','// 随后完成核内与跨端同步'],557],
 ['解除','进程 A · 回收映射','解除映射并释放本地引用','停止新访问，确认已有任务完成后，A 解除映射并释放虚拟地址和导入的句柄。B 还持有原始分配，右侧数值仍然保留。',['aclrtSynchronizeStream(stream);','aclrtUnmapMem(base);','aclrtFreePhysical(imported);','aclrtReleaseMemAddress(base);','// 本例独占这次开启的访问关系','aclrtDeviceDisablePeerAccess(deviceB);'],600]
 ];
 let step=0,active=0,offset=0,val=42,data=[12,24,36,48],result='等待读取',message='',err=false,mode='',access=0;
 const hex=n=>'0x'+n.toString(16).toUpperCase();
 const constraints=['先在 NPU 1 分配物理内存。','还没有导出共享句柄。','A 尚未收到共享句柄。','请先导入句柄并预留地址。','只有地址，没有建立映射。','映射已建立，但还没有读写权限。请先点「授权」。'];
 const reset=()=>{step=active=offset=access=0;val=42;data=[12,24,36,48];result='等待读取';message=mode='';err=false};
 function act(i){
  active=i;message='';err=false;mode='';
  if(i<0)reset();
  else if(step===9){err=true;message='地址已解除，无法继续使用。重置后可重新走一遍。'}
  else if(i<6&&i<step){message='这一步已完成。可以查看代码，不会重复申请资源。'}
  else if((i<6&&i!==step)||(i>=6&&i<=7&&step<6)||(i===8&&step<5)){
   err=true;message=constraints[step]+' 状态没有改变。'
  }else if(i===6){
   mode='read';result=String(data[offset]);access=offset;message='读取完成。'+hex(0x8000+offset*4)+' 读到 '+result+'。';step=Math.max(7,step)
  }else if(i===7){
   mode='write';const old=data[offset];data[offset]=val;message='写入完成。物理块的第 '+(offset+1)+' 个值从 '+old+' 变成 '+val+'。';step=Math.max(8,step)
  }else{step=i+1;message=i===8?'A 的地址失效，B 的数据仍存在。':stages[i][0]+'完成。'}
  render();
  if(err&&innerWidth<=960)root.querySelector('.va-note').scrollIntoView({block:'nearest'})
 }
 function draw(){
  const va=step>=4&&step<9,map=step>=5&&step<9,accessOK=step>=6&&step<9;
  const row=(a,i)=>`<button class="va-cell ${a?'virtual':'physical'}" data-offset="${i}" aria-pressed="${i===offset}">${a?(va?hex(0x8000+4*i):'—'):(step?data[i]:'—')}<small>${a?'偏移 +'+4*i:'B · '+(step?hex(0x3000+4*i):'—')}</small></button>`;
  return `<div class="va-head"><div>进程 A<small>NPU 0 · 虚拟地址</small></div><div>进程 B<small>NPU 1 · HBM</small></div></div>
   <div class="va-token"><span>${step===9?'引用已释放':step>=4?'本地句柄':step>=3?'收到 H1':'等待句柄'}</span><span>${step>=3?'←　IPC　←':'···　IPC　···'}</span><span>${step>=2?'共享句柄 H1':step?'物理句柄':'尚未分配'}</span></div>
   <div class="va-rows">${data.map((v,i)=>row(true,i)+`<div class="va-wire ${map?'linked':''} ${i===offset?(mode||'active'):''}"><span>${i===offset?(mode==='read'?'读回 '+v:mode==='write'?'写入 '+v:accessOK?'可读写':map?'未授权':step===9?'已解除':'未映射'):''}</span><i></i></div>`+row(false,i)).join('')}</div>
   <div class="va-status"><div><small>核内上次读回${result==='等待读取'?'':' · +'+4*access}</small><b>${result}</b></div><div><small>当前访问权限</small><b>${accessOK?'读写':map?'尚无权限':'无映射'}</b></div><div><small>物理分配</small><b>${step?'仅 1 份':'无'}</b></div></div>`
 }
 function render(){
  const [name,owner,title,desc,lines,n]=stages[active];
  const next=stages[step];
  root.innerHTML=`<style>
 .va-steps{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:15px}
 .va-steps button{flex:1;min-width:78px;border-radius:12px;font-size:14px;padding:8px;white-space:nowrap}
 .va-steps button span{font:500 13px var(--sans);margin-right:6px;color:var(--muted)}
 .va-steps .past span{color:#087861}.va-steps button[aria-current=step]{background:#e7f1ff;border-color:var(--blue);color:var(--blue)}
 .va-head,.va-token,.va-status{display:flex;justify-content:space-between;align-items:center;gap:6px}
 .va-head{font-size:19px;font-weight:600}.va-head>div:last-child{text-align:right}
 .va-head small,.va-status small,.va-status b{display:block;font-weight:400}
 .va-token{color:#6642aa;background:#f5f2fd;border-radius:12px;margin:15px 0;padding:10px 14px;font-size:14px}
 .va-rows{display:grid;grid-template-columns:1fr .82fr 1fr;row-gap:10px;align-items:center}
 .va-cell{border-radius:10px;font:600 17px var(--code);padding:8px 3px;background:#f9f8ff;border:1px solid #d9c9f2;color:#6241a5}
 .va-cell small{display:block;font:400 13px/1.5 var(--sans);margin-top:2px}
 .va-cell.physical{color:#a14a0a;border-color:#edb681;background:#fff5e8;box-shadow:0 3px white,0 4px #edb681}
 .va-cell[aria-pressed=true]{outline:2px solid var(--blue);outline-offset:1px}
 .va-wire{position:relative;height:42px;text-align:center;display:flex;align-items:center;color:#63429e;pointer-events:none}
 .va-wire span{font-size:13px;position:absolute;inset:0 0 auto}
 .va-wire i{border-top:2px dashed #d0d0d7;width:100%;position:relative;margin-top:12px}
 .va-wire.linked i{border-top:2px solid #cfc0ea}.va-wire.linked.active i{border-color:#8755ca}
 .va-wire:is(.read,.write) i{border-width:3px;border-color:#df741e}
 .va-wire.read i{transform:rotate(180deg)}.va-wire:is(.write,.read) i:after{content:"";position:absolute;right:0;top:-8px;border:7px solid transparent;border-left:12px solid #d96415;border-right:0}
 .va-wire:is(.read,.write) i:before{content:"";position:absolute;top:-6px;width:10px;height:10px;border-radius:50%;background:#d15d08;animation:va-fly 1.3s ease-in-out infinite}
 @keyframes va-fly{from{left:0}to{left:90%}}
 .va-status{margin:22px 0 12px;padding:14px 0;border-block:1px solid var(--rule)}
 .va-status b{font-weight:600;font-size:17px}.va-status>div{flex:1}.va-status>div:last-child{text-align:right}
 .va-test label{font-size:14px;color:var(--muted)}.va-test input{width:70px;margin-left:8px}
 .va-layout .va-note{margin:0}.va-layout{grid-template-rows:auto 1fr;row-gap:12px}.va-layout .lab-card:nth-child(2){grid-row:1 / span 2}.va-layout .va-note{grid-column:2;grid-row:1}@media(max-width:960px){.va-layout.lab-grid .lab-card:nth-child(2),.va-layout.lab-grid .va-note{grid-row:auto;grid-column:1}}.va-note{font-size:15px;padding:12px 14px;border-radius:12px;background:#e9f6f0;color:#0a624e;margin-bottom:15px}
 .va-note.error{background:#fff1ea;color:#a53215}
 .va-next{margin-top:15px}
 @media(max-width:640px){.va-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}.va-steps button{min-width:0;padding:6px 2px;min-height:36px}
 .va-token{font-size:12px;padding-inline:8px}.va-status small,.va-head small,.va-cell small{font-size:12px}.va-status b{font-size:14px}.va-wire span{font-size:12px}.va-cell{font-size:15px}
 .va-test{gap:6px}.va-test button{padding-inline:12px}.va-test input{width:66px}.va-status{margin:15px 0}}
 </style>
 <div class="va-steps">${stages.map((s,i)=>`<button data-op="${i}" class="${i<step&&i<6?'past':''}" aria-current="${i===active?'step':'false'}"><span>${i<step&&i<6?'✓':i+1}</span>${s[0]}</button>`).join('')}</div>
 <div class="va-layout lab-grid"><div aria-live="polite" class="va-note ${err?'error':''}">${message||'按顺序执行，或直接点「读取」试试跳步。'}</div><div class="lab-card"><div id="va-board">${draw()}</div><div class="lab-bar va-test"><label>写入值<input id="va-val" type="number" min="0" max="255" value="${val}"></label><button data-op="6">读取</button><button data-op="7">写入</button><button data-op="-1" class="lab-plain">↺ 重置</button></div>
 <p class="lab-muted">点选任意一行改变偏移量。右侧小字是 B 的虚拟地址。四个数代表分配中的一小段。示例假设两张卡通过 UB 互联且支持对端访问。</p>
 <div class="lab-boxhead va-next">${evidence('架构推演')}<button data-op="${next?step:-1}" class="lab-primary">${next?'下一步 · '+next[0]+' →':'重新开始 ↺'}</button></div></div>
 <div class="lab-card">
 <div class="lab-boxhead"><small>${owner}</small>${evidence(active===2||active===6||active===7?'架构推演':'接口示意')}</div>
 <h2 style="margin-top:12px">${title}</h2><p>${desc}</p>
 ${code(lines.map(label=>({label,part:String(active)})),String(active))}
 <p class="lab-muted">点代码定位对应关系。${external(path+'api_ref/11-04_virtual_memory_management.md#L'+n,'Runtime 接口')}　${external(path+'dev_guide/07_inter_process_communication.md#L198','跨进程示例')}　${external(path+'api_ref/11-04_virtual_memory_management.md#L751','跨卡前提')}</p>
 <h3>为什么有两个地址？</h3>
 <p class="lab-muted">这里用虚拟内存管理接口共享物理分配。第 22 章还展示了按 IPC key 导入的另一种办法。两个进程可用不同的 ${tip('VA')} 指向同一块物理内存。${tip('PA')} 没有展示。权限决定 A 能不能读写。</p>
 ${ui.advanced?`<p>选中第 ${offset+1} 个 32 位值，偏移为 ${offset} × 4 字节。A 的 ${hex(0x8000+offset*4)} 与 B 的 ${hex(0x3000+offset*4)} 在映射生效时指向同一位置。真实分配大小需要按设备粒度对齐。</p><p class="lab-muted">这里用 Runtime 虚拟内存接口解释映射关系。跨卡另需平台支持、进程授权，并按设备要求通过 aclrtDeviceEnablePeerAccess 等开启对端访问。SHMEM 的对称分配还要求各参与者遵守分配顺序，用对象偏移定位远端。示例省略错误检查，单个数字仅代表批量访存中的一个元素。</p>`:''}
 <a href="#lesson-22">了解地址共享 ↗</a></div></div>`
 }
 root.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const {op,offset:choice,codePart}=b.dataset;
  if(choice!=null){offset=+choice;mode='';message='已选第 '+(offset+1)+' 个值，字节偏移为 '+offset*4+'。';err=false;render()}
  if(op!=null){
   const input=root.querySelector('#va-val');
   if(+op===7&&(!input.value||!input.checkValidity())){input.required=true;input.reportValidity();return}
   if(input.value&&input.checkValidity())val=+input.value;
   act(+op)
  }
  if(codePart!=null){const target=root.querySelector(active<4?'.va-token':active===5?'.va-status':'.va-rows');target.style.outline='2px solid var(--blue)';target.style.outlineOffset='4px';target.scrollIntoView({block:'nearest'})}
 };
 root.oninput=e=>{if(e.target.id==='va-val'&&e.target.value&&e.target.checkValidity())val=+e.target.value};
 ui.refresh(render);render()
});



// —— jetty ——
register('jetty',(root,ui)=>{
 const ref='https://gitcode.com/openeuler/umdk/blob/42fb4ca693e2c30d3b183292f549bfcf96eadf8a/src/urma/examples/urma_sample.c#L';
 const init=()=>({jetty:false,reg:false,recv:0,a:17,b:63,inbox:null,op:'WRITE',sq:[],cq:[],id:1,rw:true,last:'',sel:'create',picked:null,error:false,events:[],focus:''});
 let s=init();
 const ops=['WRITE','READ','SEND'];
 const spec={
  create:['创建端点','两端各建一个标准 Jetty。本例将发送配置与已创建的 JFR 交给同一个端点，收发共用 JFC。已省略上下文初始化、部分配置、错误处理和端点信息交换。',237,['jfc = urma_create_jfc(ctx, &jfc_cfg);','jfr_cfg.jfc = jfs_cfg.jfc = jfc;','jfr = urma_create_jfr(ctx, &jfr_cfg);','cfg.flag.bs.share_jfr = 1;','cfg.jfs_cfg = jfs_cfg;','cfg.shared.jfr = jfr;','local = urma_create_jetty(ctx, &cfg);','peer = urma_import_jetty(ctx, &remote, token);'],'endpoint'],
  reg:['注册内存段','把 A、B 的数据缓冲和 B 的收件缓冲注册为可用的段。A 导入 B 的目标段信息后，才可以指定 B 的地址进行单边操作。',301,['seg = urma_register_seg(ctx, &cfg);','// 交换段信息，再导入对端段','remote = urma_import_seg(ctx, &info,','    token, 0, flags);'],'buffers'],
  recv:['为 SEND 准备接收位置','B 先提交接收请求，提供缓冲区。SEND 由接收端决定落点。单边 READ 与 WRITE 不需要消耗这个接收请求。',636,['urma_post_jetty_recv_wr(','    jettyB, &recv_wr, &bad_recv);'],'recv'],
  post:['提交工作请求','发送端提交 WR。库把请求转为队列里的 WQE，并通知硬件。蓝格是描述符，数据仍在缓冲区。',865,[],'sq'],
  ring:['通知硬件','这里慢放提交接口内部的动作。门铃告诉设备有几条新工作可取，真正的软件可能合并通知。',875,['// 驱动或用户态提供者内部示意','publish_work_entries();','ring_doorbell(new_tail);'],'door'],
  run:['执行队头任务','硬件根据操作码和缓冲区描述搬运数据。本例每个请求都启用完成通知。执行结束时，A 的完成队列 CQ 里会增加一条完成记录。',875,['// 硬件按已提交的工作项执行','// 应用不需要调用第二个拷贝接口'],'data'],
  poll:['取走完成记录','通过 A 的 JFC 从 CQ 最多取一条完成记录，核对关联标识和状态。返回 0 表示当前没有记录。',396,['int n = urma_poll_jfc(jfc, 1, &cr);','if (n == 1) {','  // 检查 cr.status 和 cr.user_ctx','}'],'cq']
 };
 const desc={WRITE:'A 指定 B 的目标段和地址，把本地值写过去。',READ:'A 发读请求，B 的数据返回 A。源和目标地址与 WRITE 相反。',SEND:'A 只指定消息，B 从预先投递的接收缓冲中取出位置。'};
 const what={endpoint:'本例使用 URMA 的标准 Jetty。图中展示 A 的发送队列 SQ、B 的接收队列 RQ，以及 A 的完成对象 JFC 关联的完成队列 CQ。',buffers:'SGE 指向已注册的缓冲区，包含地址、长度和内存段信息。本例每条消息为一个 4 字节整数。',sq:'SQ 保存尚未执行的工作项。深色项已通知硬件，浅蓝色项仍在等门铃。点击带编号的小格可检查它的请求。',cq:'JFC 关联完成队列。绿色 CQE 报告完成状态等信息，不包含被搬运的 4 字节数据。',door:'门铃只发布新工作。敲完门铃不代表数据已经到达。',data:'橙色箭头表示数据方向。READ 的请求从 A 到 B，数据从 B 到 A。',recv:'JFR 管理 B 的接收请求，每个 SEND 会用掉一个可用的接收位置。这里仅画一个位置，B 的接收完成记录单独处理。'};
 function put(key,text,error=false){
  s.sel=key;s.focus=spec[key][4];s.last=text;s.error=error;s.picked=null;
  s.events.unshift(text);s.events=s.events.slice(0,6);
 }
 function apply(key){
  const fail=msg=>put(key,msg,true);
  if(key==='create'){if(s.jetty)return fail('端点已经存在。');s.jetty=true;return put(key,'A 和 B 的端点都已就绪。')}
  if(!s.jetty)return fail('还没有端点。请先创建 Jetty。');
  if(key==='reg'){if(s.reg)return fail('本例的缓冲区已注册。');s.reg=true;return put(key,'内存已注册，B 的目标段已导入。')}
  if(key==='poll'){
   const req=s.cq.shift();return req?put(key,'取到 #'+req.id+' 的完成记录，状态为成功。'):put(key,'返回 0。此刻队列里没有完成记录。')
  }
  if(!s.reg)return fail('本例禁止内联。请先注册段，提供有效缓冲区。');
  if(key==='recv'){if(s.recv)return fail(s.sq.some(r=>r.op==='SEND')?'接收位置已被占用。先执行排队的 SEND，再投递新的接收位置。':'唯一的接收位置已就绪，无需重复投递。');s.recv=1;return put(key,'B 已投递一个空闲的接收缓冲。')}
  if(key==='post'){
   if(s.sq.length>=4)return fail('SQ 已满。请通知硬件并执行队头任务，腾出位置。');
   if(s.op==='WRITE'&&!s.rw)return fail('权限预检未通过。请恢复 B 的远端写权限，或改用 READ。');
   if(s.op==='SEND'&&!s.recv)return fail('缺少接收位置。先让 B 投递接收缓冲，再发 SEND。');
   if(s.op==='SEND'&&s.sq.some(r=>r.op==='SEND'))return fail('接收位置已被占用。先执行队列中的 SEND，再投递新的接收位置。');
   const req={id:s.id++,op:s.op,rung:false};
   s.sq.push(req);put(key,'#'+req.id+' 已排入 SQ。点「敲门铃」继续展开提交动作。');s.picked=req;return
  }
  if(key==='ring'){
   const n=s.sq.filter(r=>!r.rung).length;if(!n)return fail('没有尚未通知的工作项。');
   s.sq.forEach(r=>r.rung=true);return put(key,'已通知 '+n+' 条新工作。数据还没有移动。')
  }
  if(key==='run'){
   const req=s.sq[0];if(!req)return fail('发送队列为空。请先提交请求。');
   if(!req.rung)return fail('工作项尚未对硬件发布。先敲门铃。');
   if(s.cq.length>=4)return fail('教学模型暂停执行，避免覆盖未取的记录。先 Poll 一条完成。');
   if(req.op==='WRITE')s.b=s.a;
   if(req.op==='READ')s.a=s.b;
   if(req.op==='SEND'){s.inbox=s.a;s.recv--}
   s.sq.shift();s.cq.push(req);
   put(key,'#'+req.id+' '+req.op+' 已执行。'+(req.op==='READ'?'A 读回 '+s.a:req.op==='WRITE'?'B 写入 '+s.b:'B 收件缓冲收到 '+s.inbox)+'。本端新增一条完成记录。');
   s.picked=req
  }
 }
 function next(){
  if(!s.jetty)return 'create';if(!s.reg)return 'reg';
  if(s.cq.length)return 'poll';
  if(s.sq.length)return s.sq[0].rung?'run':'ring';
  if(s.op==='SEND'&&!s.recv)return 'recv';
  return 'post'
 }
 function drawQueue(kind,label){
  const q=s[kind];
  return `<div class="jq-line" data-zone="${kind}"><button class="jq-label" data-explain="${kind}">${label}<small>${q.length} / 4</small></button>${Array.from({length:4},(_,i)=>{
    const row=q[i];return row?`<button data-item="${kind},${i}" class="jq-item ${kind==='cq'?'record':row.rung?'sent':'prepared'}" aria-pressed="${s.picked?.id===row.id}">#${row.id}<span>${kind==='cq'?'✓ OK':row.op}</span></button>`:'<div class="jq-empty">·</div>'
  }).join('')}</div>`
 }
 function render(){
  const n=next(),action=s.sel,focus=s.focus||spec[action][4],req=s.picked,op=req?.op||s.op;
  const [label,help,loc,src,zone]=spec[action],line=action==='post'?({WRITE:865,READ:895,SEND:949})[op]:loc;
  const lines=action==='post'?['urma_jfs_wr_t wr = {0};','wr.tjetty = peer;','wr.opcode = URMA_OPC_'+op+';','wr.flag.bs.complete_enable = 1;','wr.user_ctx = id;',op==='SEND'?'wr.send.src = src_sg;':'wr.rw = rw;','urma_post_jetty_send_wr(','    jettyA, &wr, &bad_wr);']:src;
  const exec=action==='run'&&!s.error&&req&&focus==='data',button=(k,t)=>`<button data-jq="${k}" ${(k==='create'&&s.jetty||k==='reg'&&s.reg)?'disabled':''}>${t}</button>`;
  root.innerHTML=`<style>
 .jq-box{padding:16px 18px;background:#f3f7fc;border:1px solid #c9d9eb;border-radius:17px;margin-top:14px}
 .jq-box button,.jq-box .jq-empty{border-radius:10px;min-width:0;padding:7px}
 .jq-endpoints,.jq-line,.jq-lane{display:grid;align-items:stretch;gap:9px}
 .jq-endpoints,.jq-lane{grid-template-columns:1fr 1.28fr 1fr;align-items:center}
 .jq-endpoints button,.jq-lane button{font-size:15px;line-height:1.4;font-weight:600}
 .jq-endpoints span,.jq-lane span{font-size:13px;display:block;text-align:center;color:var(--muted)}
 .jq-endpoints button{color:#2058ac;border:1px solid #afc6ee}
 .jq-lane{margin:18px 0}
 .jq-lane button{background:#fff3df;color:#a65008;box-shadow:0 3px white,0 4px #eda04b;border:1px solid #eebe83}
 .jq-lane button b{display:block;font:600 26px var(--code);color:inherit;margin:4px 0}
 .jq-cross{position:relative;text-align:center;padding:4px;display:grid;gap:4px}
 .jq-cross i{position:relative;border-top:2px solid #a9bcd3;margin:4px 1px}
 .jq-cross .going{border-color:#2467cc}
 .jq-cross .moving{border-color:#d26514}
 .jq-cross .back{transform:rotate(180deg)}
 .jq-cross :is(.going,.moving):after{content:"";position:absolute;top:-6px;right:-2px;border:5px solid transparent;border-right:0;border-left:9px solid #2467cc}
 .jq-cross .moving:after{border-left-color:#d26514}
 .jq-cross .moving:before{content:"";position:absolute;border-radius:4px;top:-5px;width:12px;height:8px;background:#d26514;animation:jq-slide 1.15s linear infinite}
 @keyframes jq-slide{from{left:0}to{left:90%}}
 .jq-line{grid-template-columns:1.5fr repeat(4,minmax(0,1fr));margin-block:12px;min-height:58px}
 .jq-line span,.jq-line small{display:block;font-size:12px;line-height:1.5}
 .jq-line .jq-label{background:transparent;border:0;font-weight:600;font-size:14px}
 .jq-empty{display:grid;place-items:center;border:1px dashed #b8c6d6;color:#61748c}
 .jq-item{font-weight:600}
 .jq-line .record{color:#056355;background:#d9f6ee;border-color:#69c2a8}
 .jq-line .sent,.jq-line .sent:hover{background:#165cc0;color:white}
 .jq-line .prepared{background:#dfedff;color:#1852a0;border-color:#87b3e5}
 .jq-line .jq-item[aria-pressed=true],.jq-box .jq-hit{outline:2px solid #0066cc;outline-offset:2px;border-radius:10px}
 .jq-sub{display:flex;justify-content:space-between;gap:12px}
 .jq-sub button{flex:1;color:var(--muted);font-size:14px;min-height:40px}
 .jq-controls{margin-top:15px;gap:7px}
 .jq-controls button{font-size:14px;padding-inline:12px}
 .jq-msg{padding:12px;border-radius:10px;background:#e9f5f2;font-size:15px;color:#0b6454;margin-top:12px}
 .jq-msg.err{background:#fff1ea;color:#a53115}
 .jq-readout{font-size:14px;padding:10px 0;border-top:1px solid var(--rule);color:var(--muted)}
 .jq-panel label{font-size:14px;display:inline-flex;align-items:center;gap:6px}
 .jq-panel input[type=number]{width:62px}
 @media(max-width:580px){
 .jq-box{padding:10px}.jq-line,.jq-endpoints,.jq-lane{gap:5px}
 .jq-endpoints button,.jq-lane button,.jq-line .jq-label,.jq-line .jq-item,.jq-sub button{font-size:12px;padding:6px 0}
 .jq-endpoints span,.jq-lane span,.jq-line .jq-item span{font-size:11px}
 .jq-line{grid-template-columns:1.3fr repeat(4,minmax(0,1fr))}
 .jq-sub{gap:6px}.jq-controls button{font-size:13px;padding:7px 9px}
 }</style>
 <div class="lab-controls">${pills(ops.map(o=>[o,o]),s.op,'opcode')}<div class="lab-bar"><button data-jq="reset">↺ 重置</button><button class="lab-primary" data-jq="${n}">下一步 · ${({create:'创建 Jetty',reg:'注册段',recv:'投递接收',post:'提交 '+s.op,ring:'敲门铃',run:'执行',poll:'Poll 完成'})[n]} →</button></div></div>
 <div class="lab-grid"><div class="lab-card jq-panel">
 <div class="lab-boxhead"><h2>${op}　<span style="font-size:15px;font-weight:400">${op==='READ'?'B → A':op==='SEND'?'A → 收件缓冲':'A → B'}</span></h2>${evidence('架构推演')}</div>
 <p>${desc[op]}${op!==s.op?' 下次提交为 '+s.op+'。':''}</p>
 <div class="jq-box">
  <div class="jq-endpoints" data-zone="endpoint"><button data-explain="endpoint">A · Jetty</button><span>${s.jetty?'端点已就绪':'尚未创建'}</span><button data-explain="endpoint">B · Jetty</button></div>
  <div class="jq-lane" data-zone="buffers">
   <button data-explain="buffers">A 缓冲<b id="jq-value-a">${s.a}</b><span>${s.reg?'已注册':'未注册'}</span></button>
   <div class="jq-cross" data-zone="data"><span>${exec?op+' 请求':'UB 互联'}</span><i class="${exec?'going':''}"></i><i class="${exec?'moving'+(op==='READ'?' back':''):''}"></i><span>${exec?op==='SEND'?'消息到收件缓冲':'数据 · 4 B':'等待传输'}</span></div>
   <button data-explain="buffers">${op==='SEND'?'B 收件缓冲':'B 缓冲'}<b id="jq-value-b">${op==='SEND'?s.inbox??'—':s.b}</b><span>${op==='SEND'?(s.recv?s.sq.some(r=>r.op==='SEND')?'已预留':'已投递':'无接收项'):!s.reg?'未注册':s.rw?'允许写入':'禁止远端写'}</span></button>
  </div>
  ${drawQueue('sq','A · SQ')}
  <div class="jq-sub"><button data-zone="door" data-explain="door">门铃 · ${s.sq.filter(r=>r.rung).length} 条可执行</button><button data-zone="recv" data-explain="recv">B · RQ　${s.recv} / 1</button></div>
  ${drawQueue('cq','A · CQ')}
 </div>
 <div class="jq-msg ${s.error?'err':''}" aria-live="polite">${s.last||'跟着「下一步」走一遍，或在下方自由操作。'}</div>
 <div class="lab-bar jq-controls">
 ${button('create','创建 Jetty')+button('reg','注册段')+button('recv','投递接收')+button('post','提交 '+s.op)+button('ring','敲门铃')+button('run','硬件执行')+button('poll','Poll 完成')}
 </div>
 <h3>试试异常情况</h3><div class="lab-bar">
 <label><input id="jq-perm" type="checkbox" ${s.rw?'checked':''} ${s.sq.length?'disabled':''}>B 允许远端写</label>
 <label>A 值<input type="number" min="0" max="255" id="jq-a" value="${s.a}" ${s.sq.length?'disabled':''}></label>
 <label>B 值<input type="number" min="0" max="255" id="jq-b" value="${s.b}" ${s.sq.length?'disabled':''}></label>
 </div><p class="lab-muted">连续提交 5 次 WRITE 试试队列满。队列中有在途请求时，禁止修改缓冲和权限。可重置后重新配置。</p>
 </div>
 <div class="lab-card">
  <div class="lab-boxhead">${evidence(['ring','run'].includes(action)?'架构推演':'源码确认')}${external(ref+line,'UMDK 示例 L'+line)}</div>
  <h2 style="margin-top:16px">${label}</h2><p>${help}</p>
  ${code(lines.map(label=>({part:zone,label})),focus)}
  <div class="jq-readout">${what[focus]}</div>
  ${req?`<h3>工作请求 #${req.id} · ${req.op}</h3><p class="lab-muted">${desc[req.op]} ${tip('SGE')} 长度 4 字节，user_ctx = ${req.id}。${req.rung?'已经通知硬件。':'尚未敲门铃。'}</p>`:''}
  <h3>一次提交里的两个动作</h3>
  <p class="lab-muted">${tip('WR')} 由软件提交，库生成 ${tip('WQE')} 并触发 ${tip('Doorbell')}。这里把提交暂停在中间，方便你观察。应用通常只调用一次发送接口。</p>
  ${ui.advanced?`<p class="lab-muted">示例采用深度 4、单个有序发送队列、非内联、每条请求都通知完成。左端是队头，空位在右侧。图里仅展示 A 的 ${tip('CQE')}。SEND 的接收侧还要处理自己的完成。权限和接收位置在提交前做教学预检，真实系统的报错时机取决于传输模式和实现。深度、预留与缓冲访问顺序均为教学简化，请按实际完成状态管理内存。</p><h3>最近的操作</h3>${s.events.map(t=>`<div class="jq-readout">${t}</div>`).join('')}`:''}
  <a href="#lesson-12">回到 Jetty 的组成 ↗</a>　<a href="#lesson-21">读 liburma 示例 ↗</a>
 </div></div>`;
 root.querySelector('[data-zone="'+focus+'"]')?.classList.add('jq-hit')
 }
 root.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const {jq,opcode,item,explain,codePart}=b.dataset;
  if(jq==='reset')s={...init(),op:s.op};
  else if(jq)apply(jq);
  else if(opcode){s.op=opcode;s.sel=next();s.last='已切换下一次提交的操作。已排队的请求不变。';s.error=false;s.picked=null;s.focus=''}
  else if(item){const [type,id]=item.split(',');s.focus=type;s.picked=s[type][id];s.sel=type==='cq'?'poll':'post'}
  else if(explain||codePart){s.focus=explain||codePart}
  else return;
  render()
 };
 root.onchange=e=>{
  const a=e.target;if(a.id==='jq-perm'){s.rw=a.checked;s.last='已调整模拟的 B 段远端写权限。';s.error=false}
  else if(a.id==='jq-a'||a.id==='jq-b'){const end=a.id.at(-1);s[end]=Math.max(0,Math.min(255,Math.round(+a.value)));a.value=s[end];
   if(end==='a'||(s.picked?.op||s.op)!=='SEND')root.querySelector('#jq-value-'+end).textContent=s[end];
   return}
  else return;
  render()
 };
 ui.refresh(render);render()
});



// —— source ——
// 按文件固定源码位置。每一行都是一个可单独查看的片段，不拼成可执行程序。
register('source', (root, ui) => {
  const repos={
    py:['PyTorch','github.com/pytorch/pytorch','449b1768410104d3ed79d3bcfe4ba1d65c7f22c0'],
    pta:['torch_npu','gitcode.com/Ascend/pytorch','3363ea59d49f3e08cfd8d4a1f532b756ccda0682'],
    plug:['op-plugin','gitcode.com/Ascend/op-plugin','79a42714ebf7662b5a3f7361f2b86ebb3dc4a1e3'],
    math:['ops-math','gitcode.com/cann/ops-math','30e83887638d88056b6a4162c71292bcd699a348'],
    rt:['Runtime','gitcode.com/cann/runtime','df0de8c038924dc320e74c938f6d5ea56ee731f0'],
    drv:['Driver','gitcode.com/cann/driver','44955dd9fd6c151f9ddf03613756b9387b7bc1fa'],
    coll:['HCCL','gitcode.com/cann/hccl','cd92b3145ea145919ec3df6ea3b8c45f413d7842'],
    comm:['HCOMM','gitcode.com/cann/hcomm','69d1749bc65143ef35a8385f28495501b015d6cb'],
    sh:['SHMEM','gitcode.com/cann/shmem','21f679339e8f940a7bd662eaddcc59c5101969b0']
  };
  const files={
    api:['py','torch/_torch_docs.py'],
    schema:['py','aten/src/ATen/native/native_functions.yaml'],
    config:['plug','op_plugin/config/op_plugin_functions.yaml'],
    key:['pta','torchnpugen/gen_backend_stubs.py'],
    reg:['pta','torch_npu/_init/registry/backend.py'],
    add:['plug','op_plugin/ops/opapi/AddKernelNpuOpApi.cpp'],
    macro:['plug','op_plugin/utils/op_api_common.h'],
    plan:['math','math/add/op_api/aclnn_add.cpp'],
    queue:['math','math/add/op_api/add.cpp'],
    launch:['rt','src/runtime/core/src/task/task_submit/v200/task_david.cc'],
    driver:['drv','src/ascend_hal/trs/core/trs_interface.c'],
    vec:['math','math/add/op_kernel/arch35/add_dag.h'],
    kern:['math','math/add/op_kernel/arch35/add.cpp'],
    dist:['py','torch/distributed/distributed_c10d.py'],
    pgApi:['py','torch/csrc/distributed/c10d/ProcessGroup.hpp'],
    group:['py','torch/csrc/distributed/c10d/Ops.cpp'],
    hcclReg:['pta','torch_npu/_init/registry/distributed.py'],
    pg:['pta','torch_npu/csrc/distributed/ProcessGroupHCCL.cpp'],
    func:['pta','torch_npu/csrc/distributed/HcclCompile.h'],
    coll:['coll','src/ops/all_reduce/all_reduce.cc'],
    choose:['coll','src/ops/all_reduce/selector/all_reduce_auto_selector.cc'],
    regAlgo:['coll','src/ops/all_reduce/algorithm/executor/ins_v2_all_reduce_sole_executor.cc'],
    channel:['coll','src/ops/op_common/op_common.cc'],
    hc:['comm','src/coll_communicator_mgr/api_c_adpt/coll_comm_res_c_adpt.cc'],
    aiv:['coll','src/ops/all_reduce/algorithm/template/aiv/kernel/aiv_all_reduce_mesh_1d_oneshot.h'],
    atomic:['coll','src/ops/op_common/algorithm/template/aiv/aiv_communication_base_v2.h'],
    main:['sh','examples/udma_demo/main.cpp'],
    demo:['sh','examples/udma_demo/udma_demo_kernel.cpp'],
    put:['sh','include/device/gm2gm/engine/shmem_device_udma.h'],
    ud:['sh','src/device/gm2gm/engine/shmem_device_udma.hpp'],
    addr:['sh','src/device/shmemi_device_common.hpp']
  };
  const courses=[
    {
      name:'张量加法',call:'torch.add(a, b)',link:'#compute',more:'动手算一次 Add',
      actors:['cpu','stream','mem','core'],
      preview:'NPU 0 上的两个 int32 张量，按相同位置相加。',
      steps:[
        ['入口','PyTorch','选中张量加法','两个张量怎样配对？',
          'a = [−2, 3]，b = [1, 4]。两个输入都已经在 NPU 0。CPU 运行 Python，先确定调用哪一种加法。',
          '用立即执行模式，选择无 out 参数的 Tensor 重载。torch.add 的 input 对应底层 self，另一个张量对应 other。这里仅对照接口与签名，省略自动生成的绑定。',
          [
            ['api',358,'add(input, other, *, alpha=1, out=None) -> Tensor','cpu','默认 alpha 为 1，每个结果都等于 a 的元素加上 b 的对应元素。'],
            ['schema',552,'add.Tensor(Tensor self, Tensor other, *, Scalar alpha=1) -> Tensor','cpu','在算子定义表里找到 add.Tensor。给 b 换成一个数，就需要重新核对重载。']
          ]],
        ['分派','torch_npu','识别 NPU 后端','框架怎样找到 NPU 版本？',
          'PyTorch 为扩展设备留出一个名叫 PrivateUse1 的位置。torch_npu 让它对应 NPU，按张量所在设备选择实现。',
          '注册代码在构建时生成，后端在初始化时装载。这里回看注册依据，调用一次 add 不会重新运行生成器。配置还列出 acl_op 和 dvm 等路径。',
          [
            ['reg',7,'torch.utils.rename_privateuse1_backend("npu")','cpu','导入和初始化阶段建立设备名称，程序里可以使用 npu。'],
            ['key',405,'true_backend = "PrivateUse1" if yaml_backend == "NPU" else yaml_backend','cpu','生成器将配置中的 NPU 转到 PyTorch 的扩展分派键。'],
            ['config',917,'op_api: all_version','cpu','向上看两行就是 add.Tensor。这个配置声明可用的实现分支。'],
            ['key',799,'TORCH_LIBRARY_IMPL(aten, $dispatch_key, m) {','cpu','生成器用注册模板把算子实现关联到分派键。只给设备改名还不能注册 add。']
          ]],
        ['适配','op-plugin','准备结果与接口','谁分配输出张量？',
          '插件根据输入形状和类型准备结果张量。两边都是 NPU 张量且兼容检查通过时，这一分支用宏调用 aclnnAdd。',
          'add 的兼容检查可能回退到 acl_op。输入如果是 CPU 上的标量，还会看到 aclnnAdds 等变体。这里的宏封装了提交过程。',
          [
            ['add',111,'at::Tensor result = npu_preparation::apply_tensor_without_format(…)','mem','为返回值准备设备存储。拿到输出张量对象时，还要继续安排计算。'],
            ['add',114,'add_out_npu_nocheck(self, other, alpha, result);','cpu','把输入、系数和输出放入同一个调用，继续读这个辅助函数。'],
            ['add',70,'EXEC_NPU_CMD(aclnnAdd, self, other, alpha, result);','cpu','找到宏的第一个参数 aclnnAdd，下一步从这个名字找到配套的工作区查询。']
          ]],
        ['计划','ACLNN','组装执行计划','加法为什么还要查询空间？',
          '主机先取得当前流，再在回调里查询临时空间和执行计划。这里选任务队列选项为 2 且没有命中缓存的分支。',
          '对本例的同类型输入，alpha = 1。第一阶段经 l0op::Add 选择实现。满足 AI Core 条件时，将 Add 加到执行计划。这里的 l0op 是软件分层名称。',
          [
            ['macro',412,'GetOpApiFuncAddr(#aclnn_api "GetWorkspaceSize")','cpu','把名称拼起来得到 aclnnAddGetWorkspaceSize，查询阶段还会返回 executor。'],
            ['macro',428,'auto acl_stream = c10_npu::getCurrentNPUStream().stream(false);','stream','先取当前流，后面的回调会用到它。'],
            ['macro',460,'auto workspace_status = call(getWorkspaceSizeFunc, converted_params);','cpu','首次查询可得到临时空间字节数和执行计划。计划描述要执行的工作。'],
            ['plan',405,'l0op::Add(selfWithStride, otherWithStride, uniqueExecutor.get())','cpu','在同类型、系数为 1 且支持带步长输入时，进入 l0op::Add。'],
            ['queue',105,'ADD_TO_LAUNCHER_LIST_AICORE(Add, OP_INPUT(self, other), OP_OUTPUT(addOut))','cpu','将 AI Core 任务加入计划。其他类型和平台也可能有 AI CPU 分支。'],
            ['plan',514,'*workspaceSize = uniqueExecutor->GetWorkspaceSize();','mem','得到额外工作区的字节数。数值为零时，插件可以跳过临时工作区分配。']
          ]],
        ['提交','ACLNN','交给当前流','计划要在哪条流上执行？',
          '主机把工作区、计划和当前流交给执行接口。流用来安排相关任务的先后顺序。代码返回时，设备的运算可能还在进行。',
          '示例沿 EXEC_NPU_CMD_V2 的常规路径读到 CommonOpExecutorRun。计划怎样转成特定版本的底层任务，单凭这个入口无法还原。',
          [
            ['macro',465,'workspace_tensor = at_npu::native::OpPreparation::unsafe_empty_workspace(workspace_size, acl_stream);','mem','只有查询结果非零时才分配工作区。它与返回给调用者的结果张量是两块不同用途的空间。'],
            ['macro',469,'api_ret = opApiFunc(workspace_addr, workspace_size, executor, acl_stream);','stream','这里的函数指针指向执行阶段的 aclnnAdd。'],
            ['plan',718,'return CommonOpExecutorRun(workspace, workspaceSize, executor, stream);','stream','在 CANN 的 aclnnAdd 实现中，执行计划和流一起传给公共执行器。']
          ]],
        ['队列','Runtime 与驱动','对照任务下发示例','任务怎样到达设备？',
          '单独看 Runtime 中一种发送任务的实现。主机生成队列项，驱动根据队列信息找到目标。这里发送的是任务描述，输入张量仍在设备端。',
          '这是独立源码对照，不能据此认定上一步必经 DavidSendTask。该实现还区分软件队列和自动拆分队列。即使驱动用 URMA 下发任务，也不能由此推断加法在做跨卡通信。',
          [
            ['launch',564,'ToConstructDavidSqe(taskInfo, sqeAddr, sqeInfo);','cpu','Runtime 组织任务描述。这个队列属于任务调度，与 SHMEM 中的通信发送队列用途不同。'],
            ['launch',612,'drvError_t drvRet = halSqTaskSend(devId, &sendInfo);','stream','普通提交分支把任务队列信息传入驱动接口。'],
            ['driver',1055,'sq_info = trs_get_sq_info(devId, info->tsId, info->type, info->sqId);','stream','驱动用设备编号、调度器编号等信息查找正确的队列。'],
            ['driver',1076,'ret = trs_sq_task_send_urma(devId, info, sq_info);','stream','若连接类型为 UB，这个普通任务分支用 URMA 发送任务描述。相加的两个数组仍在同一张卡上。']
          ]],
        ['计算','设备核函数','向量单元逐项相加','在哪里真正做加法？',
          '回到 Add 的 arch35 设备实现。看本例 int32 的无转换分支，两个输入按位置读入，向量加法得到 [−1, 7]，再写到输出。',
          'AddWithoutCastCompute 通过模板描述数据依赖，由 BroadcastSch 处理调度。这里展示的是设备源码，最终指令和每个核的分块需要另查编译结果或运行轨迹。',
          [
            ['kern',53,'using OpDag = AddOp::AddWithoutCastCompute<DTYPE_X1>::OpDag;','core','这条分支选择无需类型转换的计算图。不同数据类型可能选中其他模板。'],
            ['vec',34,'using OpAddRes = Bind<Vec::Add<T>, OpInputX1, OpInputX2>;','core','向量加法同时描述两组元素。−2 + 1 得到 −1，3 + 4 得到 7。'],
            ['vec',36,'using OpCopyOut = Bind<Vec::CopyOut<T>, Placeholder::Out0<T>, OpAddRes>;','mem','核函数把本次 Add 的结果写到设备输出。计划还可能处理视图或类型转换，最终才交给用户张量。']
          ]]
      ]
    },
    {
      name:'集合通信',call:'torch.distributed.all_reduce(x)',link:'#compare',more:'比较两种搬运方式',
      actors:['cpu','stream','link','core'],
      preview:'两个进程各用一张卡，已经建立 HCCL 进程组。',
      steps:[
        ['入口','PyTorch','提出求和请求','谁应该得到相加的结果？',
          '0 号进程有 [1, 2]，1 号进程有 [3, 4]。两边都调用 all_reduce，默认求和。完成后两张卡的原张量都应变成 [4, 6]。',
          '以两个 FP32 张量、非合并提交为例。默认 async_op 为 False，若返回 Work，Python 会调用 work.wait()。这一版本的 HCCL 后端通常把等待放到当前流，开启阻塞等待还会让 CPU 轮询。',
          [
            ['dist',2918,'def all_reduce(tensor, op=ReduceOp.SUM, group=None, async_op: bool = False):','cpu','每个参与进程都在自己的主机线程里执行这行 Python。'],
            ['dist',3007,'work = group.allreduce([tensor], opts)','cpu','把本进程的张量和选项交给进程组。别的进程也必须按约定顺序参加。']
          ]],
        ['分派','c10d','定位通信后端','为什么走到 HCCL？',
          '进程组保存了设备对应的通信后端。这里假设建组时选择了 hccl。PyTorch 分布式组件 c10d 用设备类型找到对应实现。',
          '初始化期间，torch_npu 为 npu 注册 hccl。PrivateUse1 是 NPU 使用的扩展设备分派键。使用其他后端时，后面的实现也会改变。',
          [
            ['hcclReg',37,'torch.distributed.Backend.register_backend(…)','cpu','注册的是通信后端工厂。后面传入 hccl 和 npu，与张量算子的注册分开进行。'],
            ['hcclReg',18,'return torch_npu._C._distributed_c10d.ProcessGroupHCCL(…)','cpu','回看建组阶段，辅助函数创建 NPU 的 HCCL 进程组对象。'],
            ['pgApi',244,'.findSchemaOrThrow("c10d::allreduce_", "")','cpu','进程组入口按名称找到集合操作，再分派到扩展设备的实现。'],
            ['group',181,'process_group->getBackend(c10::DeviceType::DEV)->allreduce(…)','cpu','这里的 DEV 由宏展开确定。张量所在设备决定了向哪个后端发请求。'],
            ['group',194,'IMPL_ALLREDUCE(PrivateUse1)','cpu','PyTorch 为扩展设备生成对应的 AllReduce 分派实现。']
          ]],
        ['适配','torch_npu','取地址与通信流','张量怎样传给通信库？',
          'NPU 后端取得输入输出地址、元素个数、类型和求和方式，连同通信域和流一起传给包装接口。',
          'ProcessGroupHCCL::allreduce 把 tensors_cp 同时作为输入与输出列表交给 collective。包装函数 hcclAllReduce 动态查找首字母大写的 HcclAllReduce。',
          [
            ['pg',327,'hcclEvent.block(hcclStream);','stream','计算流先记录输入就绪事件。让通信流等待该事件，防止过早读取输入。'],
            ['pg',5290,'auto inputDataPtr = input.data_ptr();','cpu','这里只取设备地址，CPU 无需逐项读出张量。'],
            ['pg',5303,'auto hccl_result = hcclAllReduce(…);','stream','通过回调提交到通信流。参数中还能看到 comm 和 stream.stream(false)。'],
            ['func',153,'func = (HcclAllReduceFunc)TORCH_NPU_GET_FUNC(HcclAllReduce)','cpu','首次使用时解析 HCCL 库里的函数地址。']
          ]],
        ['选择','HCCL','读取拓扑和选项','所有机器都用同一套算法吗？',
          '这里展开 HCCL 的一条常规选择路径。它读取通信配置、拓扑和数据特征，选出算法，然后安排执行。',
          '只展开 AllReduceOutPlaceCommon 中进入通用 Selector 的多卡路径。版本、硬件、缓存命中、快速下发和回退都会改变后续流程。OutPlace 是内部路径名，Python 仍然原地更新张量。',
          [
            ['coll',47,'AllReduceOutPlace(sendBuf, recvBuf, count, dataType, op, comm, stream, param)','cpu','在满足版本、设备等条件时，HcclAllReduce 进入该实现，否则可能走 HcclAllReduceInner。'],
            ['coll',198,'CHK_RET(HcclGetOpExpansionMode(comm, param));','cpu','先确定可选的执行方式，再看算法。'],
            ['coll',234,'CHK_RET(Selector(comm, param, topoInfo, algName));','cpu','选择器将算法名写入 algName。看实际执行时应找这次选中的算法名。'],
            ['coll',262,'CHK_RET(HcclExecOp(comm, param, topoInfo, algName, resPack));','stream','执行入口拿到算法名、拓扑信息和参数。下一步展开其中一种候选方案。']
          ]],
        ['分支','HCCL · 条件分支','展开一种 AIV 算法','小数据能怎样做？',
          '假设先满足向量核算法的限制，再满足一维网状拓扑、组内规模和小数据条件。此时能在源码里找到 Mesh OneShot 分支。',
          'AIV 是向量核。这里只展示选择器和注册表如何对应。TwoShot 是另一种算法。CCU、AI CPU 则是其他执行资源。输入小并不能单独确定走哪一条。',
          [
            ['choose',680,'if (dataSize < AR_AIV_SMALL_DATA_SIZE_IN_BOARD) {','cpu','选择器还会检查前面的条件，这里只截取数据大小这一项。'],
            ['choose',681,'selectAlgName = "AivAllReduceSoleMeshOneShot";','cpu','记下算法名，再找同名的执行器注册项。'],
            ['regAlgo',449,'HcclCMDType::HCCL_CMD_ALLREDUCE, AivAllReduceSoleMeshOneShot, …','cpu','该注册项关联执行器和 AivTempAllReduceMesh1DOneShot 模板。']
          ]],
        ['通道','HCCL 与 HCOMM','获取对端缓冲区','向量核从哪里找对方的数据？',
          '在需要新建通道的 AIV 资源准备路径中，HCCL 描述需要的通信资源，HCOMM 提供取得通道的接口。随后 HCCL 记录对端缓冲区地址。',
          'HcclChannelAcquire 的调用在 HCCL，接口实现在 HCOMM。仅看到这个函数不能推断底层一定使用 URMA 或 UBMem。这里也没有要求调用 SHMEM。',
          [
            ['channel',3273,'CHK_RET(HcclChannelAcquire(…));','cpu','HCCL 把引擎、通道描述和数量交给资源接口。这一刻准备通道，尚未演算求和。'],
            ['hc',785,'CHK_RET(CheckChannelResParams(comm, channelDescs, channels, channelNum));','link','进入 HCOMM 的 HcclChannelAcquire，先检查通道参数。此处高亮的是所配置的资源。'],
            ['channel',3290,'buffersIn[channelDesc.remoteRank] = remoteBufferAddr;','link','回到 HCCL，按对端编号记录缓冲区地址，供后续设备代码使用。']
          ]],
        ['归约','AIV · OneShot','就绪后归约','怎样让两端都拿到 [4, 6]？',
          '这个候选核函数把本卡输入写到各目标的缓冲区。接收方逐份等就绪标记，先复制第一份，再用原子加写回后续数据。第 24 章的教学图另用接收方主动读取。',
          'Consumer 先复制第一份，再等待并结合其余输入。这里选择 SUM。真实算法还按切片、核数和标签同步。演示没有采集这台机器的 HCCL 运行轨迹。',
          [
            ['aiv',28,'CpGM2GM((__gm__ T*)outputOffset, (__gm__ T*)input_, len_);','link','Producer 把这一片输入送到目标缓冲区，随后记录就绪标记。'],
            ['aiv',44,'WaitFlag(rank_, waitRank, curTag_);','core','Consumer 按轮次检查来源，不能提前读取未就绪的输入。'],
            ['aiv',45,'CpGM2GM((__gm__ T*)output_, (__gm__ T*)inputOffset, len_, reduceOp_);','core','传入归约操作。等齐并求和后，每一张卡都得到 [4, 6]。'],
            ['atomic',631,'SetAtomicOp<T>(atomicOp);','core','FP32 求和走这个分支。进入 SetAtomicOp 可见 SUM 选择 SetAtomicAdd。'],
            ['atomic',645,'DataCopyUB2GM(outputGT[curOffset], localOut, curCount);','core','写回时做原子加，循环结束后关闭原子模式。'],
            ['pg',1133,'(*hcclEndEvents_)[i].block(currentStream);','stream','回到主机侧看 wait 的效果。当前流后续任务要等通信完成，主机可能早已提交了这次等待。']
          ]]
      ]
    },
    {
      name:'单边写入',call:'aclshmemx_udma_put_nbi(…)',link:'#jetty',more:'动手操作发送队列',
      actors:['cpu','core','queue','dma'],
      preview:'取 SHMEM 的 AllGather 样例，跟踪其中一次 64 B 写入。',
      steps:[
        ['准备','SHMEM · 主机','建立对称内存','先给数据安排位置',
          '把两个参与者称为 PE 0 和 PE 1，各自使用一张 NPU。程序选择 UDMA 引擎，按相同顺序申请对称内存，让两边都能定位对应的数据段。',
          '采用 examples/udma_demo 的默认 AllGather 测试，假设直连且关闭 Jetty 共享。AllGather 收齐每个人的原数据，AllReduce 则要归约。两条样例相互独立。',
          [
            ['main',65,'attributes.option_attr.data_op_engine_type = ACLSHMEM_DATA_OP_UDMA;','cpu','主机声明要使用 UDMA 引擎。'],
            ['main',70,'status = aclshmemx_init_attr(ACLSHMEMX_INIT_WITH_DEFAULT, &attributes);','cpu','所有参与者都要执行初始化。'],
            ['main',79,'ptr = static_cast<uint8_t*>(aclshmem_malloc(1024));','cpu','每边申请 1,024 字节。接下来每个参与者只发自己负责的 64 字节。']
          ]],
        ['启动','主机到 AIV','准备 64 字节','每张卡手里有什么？',
          '样例每个进程填入 16 个 int32，每个占 4 字节。PE 0 的第一段全是 10，PE 1 的第二段全是 11。随后各自启动向量核。',
          'trans_size = 16，message_length = 16 × sizeof(int32_t) = 64。样例中的 gva 以 uint8_t 为单位。这里的载荷大小与搬运演示的 1 MiB 不同。',
          [
            ['main',111,'input[i] = (pe_id + num10);','cpu','主机准备内容，再用 H2D 拷贝到本卡负责的区间。'],
            ['main',182,'launch_udma_all_gather(1, stream, (uint8_t*)ptr, dump, trans_size * sizeof(int32_t));','cpu','主机启动函数传入字节数，样例中 block_dim 为 1。'],
            ['demo',63,'udma_all_gather_kernel<<<block_dim, nullptr, stream>>>(gva, dump, elements);','core','核函数声明使用向量核。下面只跟踪 PE 0 发给 PE 1 的写入。']
          ]],
        ['发起','SHMEM · 设备','发起非阻塞写','为什么两侧地址看起来相同？',
          'PE 0 跳过自己，把第一段写到 PE 1 的第一段。调用时用本地对应位置表达目标，再通过参数 i 指定目标参与者。',
          'nbi 是非阻塞接口。两个地址表达式相同，但目标属于另一个 PE。默认 WQE_PIPE 是 PIPE_MTE3。模板还提供 PIPE_S 选择。',
          [
            ['demo',45,'init_udma_wqe_scratch(wqe_scratch, UDMA_WQE_SCRATCH_BYTES);','core','为工作项初始化核内暂存区。这里放描述符，与 HBM 中要发的 64 字节内容分开。'],
            ['demo',54,'aclshmemx_udma_put_nbi(…)','core','当前核发出请求，函数返回本身还不能代替完成等待。'],
            ['demo',55,'gva + message_length * my_pe, gva + message_length * my_pe, wqe_scratch, message_length, i, SYNC_ID','core','my_pe 为 0，i 为 1。前两个参数分别描述目标和源，第三个参数是临时缓冲区。'],
            ['put',253,'typename T, pipe_t WQE_PIPE = PIPE_MTE3,','core','声明给出了默认提交方式，具体看下一步的实现分支。']
          ]],
        ['寻址','设备 · UDMA 接口','换算对端地址','发给哪块远端内存？',
          '以本地目标地址减去本地对称堆的起点，得到偏移。再把这段偏移加到对端注册内存的起点，就能填出远端地址。',
          '本例中第一段的段内起始位移为 0，整块分配对象相对于对称堆仍可能有偏移。这个地址填进通信描述符，不代表 CPU 可以直接解引用。',
          [
            ['ud',1593,'aclshmemi_udma_write_mte3<T, CONFIG>(…)','core','选择用核内缓冲区准备工作请求，再通过 MTE3 提交。'],
            ['addr',116,'const uint64_t offset = local_ptr - heap_base;','core','假设本地对应地址为 0x1200，堆起点为 0x1000，偏移就是 0x200。'],
            ['addr',117,'return reinterpret_cast<__gm__ uint8_t*>(remote_mr_base + offset);','core','若对端注册段起点是 0x8000，得到 0x8200。这三个地址只作算例。']
          ]],
        ['填单','AIV · 核内 UB','组装工作描述','核内暂存的是什么？',
          '向量核在自己的 Unified Buffer 中组装工作描述符 WQE。它指明对端地址、本地源地址和长度等信息。待发送的 64 字节原数据还在 HBM。',
          '此处追踪普通 WRITE。SQE 描述操作，SGE 描述本地数据段。不能把另一种内联写入的处理直接套到这个示例上。',
          [
            ['ud',1312,'aclshmemi_udma_fill_sqe_ctx<T, OP_CODE, …>(…)','core','填写操作与目标端信息。'],
            ['ud',650,'sqe64[5] = reinterpret_cast<uint64_t>(aclshmemi_remote_mr_addr(…));','core','上一步换算的对端地址最终写进这个字段。'],
            ['ud',1321,'aclshmemi_fill_sge_header_ctx(sge_ub, message_len, reinterpret_cast<uint64_t>(local_addr));','core','本地地址和 64 字节长度告诉通信硬件去哪里取数据。']
          ]],
        ['提交','MTE3 与 UDMA','入队并通知硬件','谁搬描述符，谁搬数据？',
          'MTE3 把工作描述送到发送队列。确认入队后再写门铃，通知 UDMA。按架构语义，通信硬件随后把 PE 0 的数据写入 PE 1。',
          '门铃发布新的队列位置。数据传输由硬件异步推进，源码里看不到一个逐字节搬运的主机循环。这里没有测量真实包数和时延。',
          [
            ['ud',1331,'aclshmemi_udma_copy_wqe_from_ub_to_sq_async<WQE_BB_CNT>(…);','queue','MTE3 正在把工作描述从核内 UB 写到发送队列 SQ。'],
            ['ud',1333,'aclshmemi_udma_wait_wqe_copy_from_ub_to_sq<WQE_BB_CNT>(…);','queue','等描述写完，避免硬件取到不完整的请求。'],
            ['ud',1334,'aclshmemi_udma_ring_sq_doorbell(cur_head, qp_ctx_entry);','dma','通知 UDMA 有新任务。本例的载荷从源 HBM 到目标 HBM。']
          ]],
        ['完成','SHMEM · 同步','等完成并校验','两边最终各有什么？',
          '每个参与者都把自己那段写给对端。等写入完成并完成组内同步后，两张卡都应有 16 个 10 和 16 个 11。样例最后还会把数据取回主机比对。',
          'quiet 等待相关请求完成，组内同步另有接口。共享 Jetty 时等待范围可能扩展。源码里的校验逻辑说明了预期结果，此处没有运行该测试。',
          [
            ['demo',56,'aclshmemx_udma_quiet(i);','core','在向量核中等待这一批请求。'],
            ['ud',1447,'aclshmemi_udma_poll_cq(actual_pe, 0, state->cqe_cnt);','queue','直达分支轮询完成队列。回到样例后还会调用 aclshmemx_sync_vec_all。'],
            ['demo',58,'aclshmemx_sync_vec_all();','core','各自的 quiet 等本端请求。随后双方都参加同步，才进入下一阶段。'],
            ['main',193,'if (validate_result(ptr, n_pes, trans_size)) {','cpu','主机先等待流完成，再调用校验函数检查各段的 16 个元素。']
          ]]
      ]
    }
  ];

  const actorNames={cpu:'主机 CPU',stream:'流与任务队列',mem:'设备 HBM',core:'向量核 AIV',link:'通信通道',queue:'通信队列',dma:'UDMA'};
  const art={
    cpu:'<rect x="19" y="8" width="40" height="33" rx="5"/><rect fill="#e5ecf5" x="26" y="15" width="26" height="19" rx="2.5"/><path d="M13 15h6m-6 6h6m-6 6h6m-6 6h6M59 15h6m-6 6h6m-6 6h6m-6 6h6M27 3v5m8-5v5m8-5v5m8-5v5M27 41v5m8-5v5m8-5v5m8-5v5"/>',
    mem:'<g fill="#fff0dc"><rect x="16" y="21" width="46" height="20" rx="3"/><rect x="16" y="15" width="46" height="20" rx="3"/><rect x="16" y="9" width="46" height="20" rx="3"/></g><path d="M23 14v10m4-10v10m4-10v10m4-10v10m10-5h10"/>',
    core:'<rect x="14" y="9" width="50" height="31" rx="5"/><g fill="#c4f2e9"><rect x="20" y="15" width="8" height="19" rx="2"/><rect x="31" y="15" width="8" height="19" rx="2"/><rect x="42" y="15" width="8" height="19" rx="2"/><rect x="53" y="15" width="5" height="19" rx="2"/></g><path d="M8 15h6m-6 6h6m-6 6h6m-6 6h6M64 15h6m-6 6h6m-6 6h6m-6 6h6"/>',
    link:'<path d="M21 18h36M21 24h36M21 30h36"/><rect x="8" y="10" width="13" height="28" rx="3" fill="#dceaff"/><rect x="57" y="10" width="13" height="28" rx="3" fill="#dceaff"/><path stroke-width="3" d="M35 18h6M29 30h6M40 24h6"/>',
    dma:'<rect x="15" y="8" width="48" height="33" rx="5"/><path d="M23 19h31l-6-6m6 6-6 6M55 30H24l6 6m-6-6 6-6M8 15h7m-7 6h7m-7 6h7m-7 6h7M63 15h7m-7 6h7m-7 6h7m-7 6h7"/>',
    stream:'<rect x="9" y="17" width="60" height="20" rx="4"/><g fill="#dceaff"><rect x="14" y="21" width="9" height="12" rx="2"/><rect x="28" y="21" width="9" height="12" rx="2"/><rect x="42" y="21" width="9" height="12" rx="2"/></g><path d="M19 10h38l-5-5"/>',
    queue:'<rect x="11" y="8" width="56" height="13" rx="3"/><rect x="11" y="28" width="56" height="13" rx="3" fill="#d9f5ef"/><path d="M25 8v13M39 8v13M53 8v13M25 28v13M39 28v13M53 28v13M15 35l2 2 4-5"/>'
  };
  const paint={cpu:'#4b6787',stream:'#1461c1',mem:'#a74e06',core:'#077361',link:'#1461c1',queue:'#1461c1',dma:'#1461c1'};
  const css=`
  .sc-layout{display:grid;grid-template-columns:minmax(275px,29%) minmax(0,1fr);gap:18px;align-items:start}
  .sc-path{padding:12px;display:grid;gap:3px}
  .lab-shell .sc-step{position:relative;display:flex;align-items:center;gap:14px;padding:12px;text-align:left;background:none;border:1px solid transparent;border-radius:12px;font-size:16px}
  .lab-shell .sc-step:hover{background:var(--soft);border-color:transparent}
  .lab-shell .sc-step[aria-current=step]{color:#005cb9;border-color:transparent;background:#edf5ff}
  .sc-step b{font-weight:550;display:block;letter-spacing:-.02em}
  .sc-step small{display:block;font-size:13px}
  .sc-step[aria-current] small{color:inherit}
  .sc-step i{flex:none;background:#fff;border:1px solid #cdced4;display:grid;place-items:center;font:500 14px/1 var(--sans);color:#5c626a;width:29px;height:29px;border-radius:50%;font-variant-numeric:tabular-nums}
  .sc-step[aria-current] i{background:#0066cc;color:white;border-color:#0066cc}
  .sc-step.sc-past i{color:var(--blue);border-color:var(--blue)}
  .sc-step:not(:last-child) i:after{content:"";display:block;position:absolute;border-left:1px solid #d2d4d8;top:calc(50% + 19px);height:calc(50% - 14px)}
  .sc-step:not(:first-child) i:before{content:"";display:block;position:absolute;border-left:1px solid #d2d4d8;bottom:calc(50% + 19px);height:calc(50% - 15px)}
  .sc-step.sc-past i:after,.sc-step.sc-past i:before,.sc-step[aria-current] i:before{border-color:#73a6df}
  .sc-top{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:14px}
  .sc-box .sc-top h2{margin:0}
  .sc-kicker{color:var(--muted);font-weight:500;font-size:14px;display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-bottom:8px}
  .sc-code{position:relative;background:#f5f5f7;border-radius:12px;margin-top:16px;overflow:hidden}
  .sc-box .sc-code .lab-code{margin:0;padding:8px 0 10px;border-radius:0;font-size:13px}
  .sc-box .sc-code .lab-code button{position:relative;display:grid;grid-template-columns:42px minmax(0,1fr);padding:7px 12px;gap:5px;align-items:baseline;word-break:break-word}
  .sc-box .sc-code .lab-code button:before{content:attr(data-line);color:#64646d;font-size:12px;line-height:1.6;white-space:nowrap}
  .sc-code-head{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px;padding:9px 14px;border-bottom:1px solid var(--rule)}
  .sc-code-head span{font-family:var(--code);color:#55555d;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sc-code-head a{flex:none;white-space:nowrap}
  .sc-code-head span:before{content:"选中行  ·  ";font:500 13px var(--sans);color:#55555d}
  .sc-code-head a:before{content:"打开"}
  @media(min-width:1100px){
    .sc-box .sc-code .lab-code button{grid-template-columns:42px minmax(0,1fr) 82px}
    .sc-box .sc-code .lab-code button:after{content:attr(data-project);justify-self:end;color:#64646d;font:500 12px/1.5 var(--sans)}
  }
  @media(max-width:640px){.sc-code-head span:before{content:""} .sc-code-head a:before{content:""}}
  .sc-actors{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:16px}
  .lab-shell .sc-unit{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0;justify-content:center;padding:7px 0 8px;font-size:14px;font-weight:500;line-height:1.4;background:#fafafc;border:1.5px solid transparent;border-radius:12px;transition:color .18s,border-color .18s,background .18s}
  .sc-unit svg{display:block;width:72px;max-width:90%;height:43px;color:var(--part);transition:transform .16s}
  .sc-unit:hover svg{transform:translateY(-2px)}
  .lab-shell .sc-unit[aria-pressed=true]{border-color:var(--blue);color:#005cb9;background:#f1f7ff}
  .sc-box .sc-note{margin:12px 0 0;font-size:15px;line-height:1.5}
  .sc-note b{margin-right:8px;color:#005cb9}
  .sc-box .sc-extra{margin-top:12px;border-top:1px solid var(--rule);padding-top:10px;font-size:14px;color:var(--muted)}
  .sc-extra code{font-family:var(--code);font-size:12px;background:none;white-space:normal;padding:0}
  .sc-switch{display:flex;gap:16px;align-items:center;justify-content:space-between;margin:0 0 14px;flex-wrap:wrap}
  .sc-call{font:500 14px/1.45 var(--code);letter-spacing:-.02em}
  .sc-controls{margin:16px 0 0;display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap}
  .sc-controls .sc-count{font-size:14px;white-space:nowrap;color:var(--muted);font-variant-numeric:tabular-nums}
  .sc-guide{padding-bottom:2px}
  .sc-short{display:none}
  .sc-box{min-height:505px}
  @media(max-width:900px){
    .sc-layout{display:block}
    .sc-path{grid-template-columns:repeat(7,minmax(0,1fr));margin-bottom:12px;gap:0;padding:5px}
    .lab-shell .sc-step{flex-direction:column;gap:4px;padding:6px 0 4px}
    .sc-step i{font-size:13px;width:24px;height:24px}
    .sc-step i:before,.sc-step i:after{display:none!important}
    .sc-step .sc-long{display:none}
    .sc-step .sc-short{display:block;font-size:13px}
    .sc-box{min-height:0}
  }
  @media(max-width:640px){
    .sc-switch{gap:9px;margin-bottom:10px}
    .sc-switch .lab-seg{flex-basis:100%}
    .sc-box .sc-top{gap:8px;margin-bottom:8px}
    .sc-call{font-size:13px;text-align:center;width:100%}
    .sc-box .sc-code .lab-code button{grid-template-columns:33px minmax(0,1fr);padding:8px 6px;gap:4px;line-height:1.4;font-size:12px}
    .sc-box .sc-code .lab-code button:before{font-size:11px}
    .sc-code-head{padding:8px 10px}
    .sc-actors{gap:4px;margin-top:10px}
    .lab-shell .sc-unit{font-size:clamp(10px,3vw,13px);padding:6px 0;border-radius:9px}
    .sc-unit svg{height:32px}
    .sc-kicker{font-size:13px}
    .sc-box .sc-note{font-size:14px}
    .sc-controls{gap:4px;margin-top:10px}
    .sc-controls button{padding:7px 12px;font-size:14px}
    .sc-controls .sc-count{font-size:13px}
    .sc-foot{margin-top:12px;line-height:1.5}
  }`;
  let tab=['17','23','shmem','urma','put'].includes(launch)?2:['09','15','16','19','24','rank','hccl','hcomm','reduce','pytorch','vllm','ccu','cann'].includes(launch)?1:0,index=0,line=0;
  const fileInfo=([id,n])=>{
    const [key,path]=files[id], [repo,host,rev]=repos[key];
    return {repo,path,rev,n,url:`https://${host}/blob/${rev}/${path}#L${n}`};
  };
  const terms=s=>s.replace(/\b(AI Core|CPU|AIV|UBMem|URMA|UDMA|HCCL|SHMEM|WQE|SGE|SQ|MTE3|HBM|NPU|Jetty|UB)\b/g,w=>ui.tip(w));
  const num=n=>String(n+1).padStart(2,'0');
  const $=sel=>root.querySelector(sel);
  function target(actor){
    const pages=courses[tab].steps;
    const sequence=[index,...pages.map((_,i)=>i)];
    for(const pos of sequence){
      const row=pages[pos][6].findIndex(l=>l[3]===actor);
      if(row>=0)return [pos,row];
    }
    return [index,line];
  }
  function draw(){
    const cur=courses[tab], page=cur.steps[index];
    const [,layer,title,heading,desc,extra,rows]=page;
    const selected=rows[line],actor=selected[3],src=fileInfo(selected);
    const snippet=ui.code(rows.map((l,i)=>({label:l[2],part:'sc-'+i})),'sc-'+line);
    const steps=cur.steps.map(([s,group,t],i)=>`
      <button type="button" class="sc-step ${i<index?'sc-past':''}" data-sc-step="${i}" ${i===index?'aria-current="step"':''} aria-label="第 ${i+1} 步，${group}，${t}">
        <i>${i+1}</i><span class="sc-long"><small>${group}</small><b>${t}</b></span><span class="sc-short">${s}</span>
      </button>`).join('');
    const hardware=cur.actors.map(a=>{
      const [i]=target(a);
      return `<button type="button" data-sc-unit="${a}" style="--part:${paint[a]}" class="sc-unit" aria-pressed="${actor===a}" title="查看第 ${i+1} 步 · ${cur.steps[i][2]}">
        <svg aria-hidden="true" viewBox="0 0 78 49" stroke-width="1.9" stroke="currentColor" fill="#fff" stroke-linecap="round" stroke-linejoin="round">${art[a]}</svg>
        ${actorNames[a]}</button>`
    }).join('');
    root.innerHTML=`<style>${css}</style>
      <div class="sc-switch">
        <div class="lab-seg" role="group" aria-label="选择源码示例">
          ${courses.map((c,i)=>`<button type="button" data-sc-course="${i}" aria-pressed="${i===tab}">${c.name}</button>`).join('')}
        </div>
        <div class="sc-call">${cur.call}</div>
      </div>
      <div class="sc-layout">
        <div class="lab-card sc-path" role="group" aria-label="按阅读顺序选择步骤">${steps}</div>
        <div class="lab-card sc-box">
          <div class="sc-kicker">${ui.evidence('源码确认')} <span>${layer}</span> · <span>${title}</span></div>
          <div class="sc-top"><h2 aria-live="polite">${heading}</h2></div>
          <p>${terms(desc)}</p>
          <div class="sc-code">
            <div class="sc-code-head">
              <span title="${src.path}">${src.repo} / ${src.path.split('/').pop()}</span>
              <a target="_blank" rel="noopener" href="${src.url}">源码 L${src.n} ↗</a>
            </div>
            ${snippet}
          </div>
          <div class="sc-actors" role="group" aria-label="按代码涉及的硬件或资源定位步骤">${hardware}</div>
          <p class="sc-note" aria-live="polite"><b>${actorNames[actor]}</b>${terms(selected[4])}</p>
          ${ui.advanced?`<div class="sc-extra">${terms(extra)}<br><code>${src.repo} · ${src.rev.slice(0,8)} / ${src.path}#L${src.n}</code></div>`:''}
          <div class="sc-controls">
            <button type="button" data-sc-go="-1" ${index===0?'disabled':''}>← 上一步</button>
            <span class="sc-count">${num(index)} / 07</span>
            <button type="button" data-sc-go="1" class="lab-primary">${index===6?'重新走读 ↺':'下一步 →'}</button>
          </div>
        </div>
      </div>
      <div class="lab-foot sc-foot">
        <span class="sc-guide">点选代码切换文件与讲解，点图标定位代码。${index===0?cur.preview:''}</span>
        <a href="${cur.link}">${cur.more} →</a>
      </div>
      <details class="sc-details"><summary>源码版本与阅读范围</summary>
        <p class="lab-muted">本页摘取不同位置的关键语句，省略部分参数和换行。顺序用于讲解，包含配置、注册和条件分支，不代表一次实机调用栈。图标标出代码涉及的硬件或资源。流是软件层的执行顺序抽象，驱动中的 SQ 是硬件使用的任务队列。两者无需一一对应。</p>
        <p class="lab-muted">对照 PyTorch 2.10.0、torch_npu 26.2.0（PyTorch 2.10.0 版）及其指定的 op-plugin。Runtime、HCCL、HCOMM 对照 v9.2.1。ops-math、Driver、SHMEM 分别固定在 30e83887、44955dd9、21f67933。各仓库独立阅读，未验证这些版本的整套编译组合。</p>
      </details>`;
    root.querySelectorAll('[data-code-part]').forEach((b,i)=>{
      b.dataset.line=rows[i][1];
      const f=fileInfo(rows[i]);
      b.dataset.project=f.repo;
      b.setAttribute('aria-label',f.repo+' 第 '+f.n+' 行，'+rows[i][2]);
      b.title=`${f.repo} · ${f.path} · L${f.n}`;
    });
  }
  function select(i,l=0,focus=''){
    index=i;line=l;
    draw();
    if(focus)$(focus)?.focus({preventScroll:true});
  }
  function advance(delta,key=false){
    if((index===0&&delta<0)||(key&&index===6&&delta>0))return;
    const n=(index+delta)%7;
    select(n,0,delta<0&&n===0?'[data-sc-go="1"]':`[data-sc-go="${delta}"]`);
  }
  function action(e){
    if(e.target.closest('a')?.hash==='#compare')window.a5Transfer.prepare({from:0,to:1});
    const node=e.target.closest('[data-sc-course],[data-sc-unit],[data-sc-step],[data-code-part],[data-sc-go]');
    if(!node)return;
    const {scCourse,scStep,scUnit,codePart,scGo}=node.dataset;
    if(scCourse!=null){
      tab=Number(scCourse);
      select(0,0,`[data-sc-course="${tab}"]`);
    }else if(scStep!=null)select(Number(scStep),0,`[data-sc-step="${scStep}"]`);
    else if(codePart!=null)select(index,Number(codePart.slice(3)),`[data-code-part="${codePart}"]`);
    else if(scUnit!=null)select(...target(scUnit),`[data-sc-unit="${scUnit}"]`);
    else if(scGo!=null)advance(Number(scGo));
  }
  root.addEventListener('click',action);
  ui.cleanup(()=>root.removeEventListener('click',action));
  ui.refresh(draw);
  if(typeof useKeys==='function')useKeys(root,delta=>advance(delta,true));
  draw();
});


// —— performance ——
// 离散事件教学模型。全部时间为假设值，用于比较相同假设下的排程。
const simulationLab=(root,ui)=>{
 const defaults={size:1024,tile:64,cores:2,depth:4,parallel:2,double:true,overlap:true,rate:24,latency:3};
 let p={...defaults},chosen=0,zoom=1,playing=0,tick=0;
 const colors=['#2874ce','#0a8773','#d5762c','#8362bc'];
 const names=['读入','计算','写出','通信'],parts=['MTE2','Vector','MTE3','UB'];
 const fmt=v=>v.toFixed(2),us=v=>fmt(v)+' μs';
 // 每个块必须从输入缓冲读入，再计算、写出，最后通知通信硬件。
 function plan(cfg){
  const chunks=Math.ceil(cfg.size/cfg.tile),count=Math.min(cfg.cores,chunks),bufN=cfg.double?2:1;
  const workers=Array.from({length:count},()=>({units:[0,0,0],buf:Array(bufN).fill(0)}));
  const jobs=[],totals=[0,0,0,0];
  for(let i=0;i<chunks;i++){
    const core=i%count,worker=workers[core],slot=Math.floor(i/count)%bufN;
    const kb=Math.min(cfg.tile,cfg.size-i*cfg.tile),bytes=kb*1024;
    const times=[.3+bytes/80000,.4+bytes/40000,.3+bytes/80000];
    const stages=[];let ready=worker.buf[slot];
    for(let j=0;j<3;j++){
     const start=Math.max(ready,worker.units[j]);
     ready=worker.units[j]=start+times[j];totals[j]+=times[j];
     stages.push([start,ready])
    }
    worker.buf[slot]=ready;jobs.push({core,i,kb,slot,stages,ready})
  }
  const computeEnd=Math.max(...jobs.map(j=>j.ready));
  const slots=Array(Math.min(cfg.parallel,cfg.depth)).fill(0);
  let linkFree=0,idle=0;
  for(const job of [...jobs].sort((a,b)=>a.ready-b.ready||a.i-b.i)){
   const slot=slots.indexOf(Math.min(...slots));
   const issue=Math.max(job.ready,slots[slot],cfg.overlap?0:computeEnd);
   const start=Math.max(linkFree,issue+cfg.latency),duration=job.kb*1024/(cfg.rate*1000);
   idle+=start-linkFree;linkFree=start+duration;
   job.stages.push([start,linkFree]);job.issue=issue;slots[slot]=linkFree;totals[3]+=duration
  }
  return {jobs,count,totals,idle,time:linkFree,computeEnd}
 }
 const select=(key,name,arr,lab=x=>x)=>`<label>${name}<select aria-label="${name}" data-pf="${key}">${arr.map(v=>`<option value="${v}" ${v===p[key]?'selected':''}>${lab(v)}</option>`).join('')}</select></label>`;
 const toggle=(key,name)=>`<label class="pf-check">${name}<input type="checkbox" role="switch" data-pf="${key}" ${p[key]?'checked':''}></label>`;
 const stop=()=>{cancelAnimationFrame(playing);playing=0};
 function frameAt(t){
   const chart=root.querySelector('.pf-lines');if(!chart)return;
   chart.style.setProperty('--now',Math.min(100,t*100)+'%');
   root.querySelector('#pf-scrub').value=Math.round(1000*t);root.querySelector('#pf-stamp').textContent=us(t*Number(chart.dataset.total));
   for(const bar of chart.querySelectorAll('[data-start]'))bar.classList.toggle('is-future',t<+bar.dataset.start)
 }
 function animate(){
  if(playing){stop();root.querySelector('#pf-play').textContent='继续';return}
  const start=performance.now()-(tick>=1?0:tick)*7600;
  const loop=time=>{
    tick=Math.min(1,(time-start)/7600);frameAt(tick);
    if(tick<1)playing=requestAnimationFrame(loop);
    else{stop();root.querySelector('#pf-play').textContent='重播'}
  };
  root.querySelector('#pf-play').textContent='暂停';playing=requestAnimationFrame(loop)
 }
 function render(){
  stop();tick=1;
  const m=plan(p),base=plan({...p,double:false,overlap:false}),jobs=m.jobs,selected=jobs[chosen]||jobs[0],total=m.time;
  const bars=(j)=>jobs.filter(a=>j===3||a.core===selected.core).map(job=>{
   const [start,end]=job.stages[j],width=(end-start)/total*100;
   const label='块 '+(job.i+1)+' · '+names[j]+' '+us(start)+' – '+us(end);
   return `<button class="pf-job ${job.i===selected.i?'is-chosen':''} ${job.core!==selected.core?'other':''}" title="${label}" aria-label="${label}" data-job="${job.i}" data-start="${start/total}" style="left:${100*start/total}%;width:${width}%;background:${colors[j]}">${width*zoom>6?job.i+1:''}</button>`
  }).join('');
  const coreReady=m.computeEnd,usage=m.totals[3]/total,late=Math.max(0,(coreReady-jobs[0].ready));
  const speed=base.time/total;
  const advice=jobs.length===1?'只有 1 块，没有下一块可以重叠。试试增大总量。':!p.overlap?'通信等全部块写完才开始。打开「计算与通信重叠」，观察第一条紫色条带左移。':
   Math.min(p.depth,p.parallel)===1?'通信一次只能有 1 个在途请求。提高队列深度和并发上限中较小的一项，让下一次请求提前准备。':usage>.8?'链路大部分时间都在传数据。继续增加核数可能收效很小，试试提高假设的链路带宽。':
   !p.double&&jobs.length>m.count?'同一个核必须等前一块写完才能复用缓冲。打开双缓冲，对比蓝色和橙色条带的位置。':
   late>total*.6?'最后一批块较晚才准备好。试试增加核数，看看紫色条带的间隙是否缩小。':'通信前有一段等待时间。调节分块大小或请求准备时间，看看两者怎样影响总时长。';
  const metric=(label,value)=>`<div><small>${label}</small><b>${value}</b></div>`;
  root.innerHTML=`<style>
 .pf-grid{display:grid;grid-template-columns:minmax(0,1fr) 308px;gap:18px;align-items:start}
 .pf-params label{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:15px;min-height:51px;border-bottom:1px solid var(--rule)}
 .pf-params select{border:0;background:var(--soft);border-radius:10px;font-size:14px;min-width:104px;padding:8px 10px}
 .pf-params [role=switch]{appearance:none;width:42px;height:25px;border-radius:50px;padding:3px;background:#b3b4ba;cursor:pointer;transition:background .22s}
 .pf-params [role=switch]:checked{background:#087adc}
 .pf-params [role=switch]:before{content:"";display:block;width:19px;height:19px;border-radius:50%;background:white;transition:transform .2s}
 .pf-params [role=switch]:checked:before{transform:translateX(17px)}
 .pf-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:18px 0}
 .pf-stats div+div{padding-left:18px;border-left:1px solid var(--rule)}
 .pf-stats b{display:block;font:600 clamp(21px,2.3vw,34px)/1.3 var(--display);letter-spacing:-.035em;font-variant-numeric:tabular-nums}
 .pf-preview{background:var(--soft);padding:12px 16px;border-radius:12px;display:grid;gap:9px}
 .pf-preview div{display:grid;grid-template-columns:82px minmax(0,1fr) 94px;align-items:center;font-size:14px;gap:7px}
 .pf-preview i{height:14px;border-radius:4px;background:#b6bcc5}.pf-preview div+div i{background:#2270d0}
 .pf-preview b{text-align:right;font-size:14px;font-variant-numeric:tabular-nums}
 .pf-timeline{display:grid;grid-template-columns:74px 1fr;margin:18px 0 10px;align-items:end}
 .pf-timeline>div{min-width:0}
 .pf-legend span{height:50px;display:flex;flex-direction:column;justify-content:center;font-size:14px}
 .pf-legend span small{font-size:12px;color:var(--muted)}
 .pf-scroll{overflow-x:auto;overscroll-behavior:contain}
 .pf-lines{position:relative;padding-top:26px}
 .pf-lines:after{position:absolute;top:22px;bottom:0;width:1px;background:#172f4d;left:min(99.8%,var(--now));content:"";pointer-events:none}
 .pf-chartline{position:relative;height:50px;border-top:1px solid #e6e9ed;display:flex;justify-content:space-between}
 .pf-chartline i{height:100%;border-right:1px dashed #d3dbe2}
 .pf-scale{display:flex;justify-content:space-between;font-size:12px;color:var(--muted);position:absolute;inset:0 0 auto;font-variant-numeric:tabular-nums}
 .lab-shell .pf-job{position:absolute;top:8px;height:33px;border:1px solid white;min-height:0;border-radius:5px;padding:0;overflow:hidden;white-space:nowrap;color:white;font:600 12px var(--sans)}
 .lab-shell .pf-job.other{opacity:.44}
 .lab-shell .pf-job:hover,.lab-shell .pf-job.is-chosen{color:white;border-color:#15314d;box-shadow:inset 0 0 0 1px white;z-index:1}
 .lab-shell .pf-job.is-future{opacity:.1}
 .pf-play input{min-width:0;flex:1;height:36px}.pf-play span{width:94px;text-align:right;font-size:14px;font-variant-numeric:tabular-nums}
 .pf-play button{font-size:14px;min-height:38px}
 .pf-select{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:18px;padding-top:12px;border-top:1px solid var(--rule);flex-wrap:wrap}
 .pf-select select{min-height:36px;padding-block:4px;font-size:14px}
 .pf-times{display:grid;gap:8px;grid-template-columns:repeat(4,1fr);margin-top:12px}
 .pf-times div{font-size:14px;padding-left:10px;border-left:3px solid}
 .pf-times small{display:block;font-size:13px;font-variant-numeric:tabular-nums}
 .pf-assume details{margin-top:16px}
 @media(max-width:980px){.pf-grid{grid-template-columns:minmax(0,1fr)}.pf-params{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 18px}.pf-params label{flex-wrap:wrap;gap:6px}}
 @media(max-width:600px){
 .pf-stats{gap:6px}.pf-stats small{font-size:12px}.pf-stats b{font-size:clamp(14px,4.4vw,20px)}
 .pf-stats div+div{padding-left:6px}
 .pf-params label{font-size:13px;padding:8px 0}.pf-params select{font-size:13px;min-width:64px;padding-inline:6px}
 .pf-preview{padding:10px}.pf-preview div{grid-template-columns:64px 1fr 74px;font-size:12px;gap:4px}.pf-preview b{font-size:12px}
 .pf-timeline{grid-template-columns:48px 1fr}.pf-scale{font-size:10px}
 .pf-legend span{font-size:13px}.pf-legend span small{font-size:11px}
 .pf-times{grid-template-columns:repeat(2,1fr)}.pf-play span{width:78px;font-size:13px}
 .pf-play button{font-size:13px;padding-inline:10px}.pf-play{gap:6px}
 }</style>
 <div class="lab-controls"><div class="lab-bar">${evidence('架构推演')}<span class="lab-muted">以下为教学模型，所有速率均为假设值。</span></div><div class="lab-bar"><button data-config="serial">分阶段基线</button><button data-config="pipeline">开启流水线</button><button class="lab-plain" data-config="reset">↺ 重置</button></div></div>
 <div class="pf-grid"><div class="lab-card">
  <div class="lab-boxhead"><h2>${jobs.length} 块数据，${m.count} 个核</h2>${pills([[1,'1×'],[4,'4×'],[16,'16×']],zoom,'scale')}</div>
  <div class="pf-stats">${metric('模拟总耗时',us(total))}${metric('相对基线',fmt(speed)+'×')}${metric('链路忙碌占比',Math.round(usage*100)+'%')}</div>
  <div class="pf-preview"><div>分阶段基线<i style="width:100%"></i><b>${us(base.time)}</b></div><div>当前设置<i style="width:${100/speed}%"></i><b>${us(total)}</b></div></div>
  <div class="pf-timeline"><div class="pf-legend">${names.map((n,i)=>`<span>${n}<small>${parts[i]}</small></span>`).join('')}</div>
   <div class="pf-scroll"><div class="pf-lines" data-total="${total}" style="width:${zoom*100}%;--now:100%"><div class="pf-scale">${Array.from({length:5},(_,i)=>`<span>${+(total*i/4).toFixed(1)}${i===4?' μs':''}</span>`).join('')}</div>
    ${names.map((_,j)=>`<div class="pf-chartline">${'<i></i>'.repeat(5)}${bars(j)}</div>`).join('')}</div></div>
  </div>
  <div class="lab-bar pf-play"><button id="pf-play">播放</button><input id="pf-scrub" type="range" min="0" max="1000" value="1000" aria-label="查看模拟时间"><span id="pf-stamp">${us(total)}</span></div>
  <p class="lab-muted">前三行只看 AIV ${selected.core}。最后一行展示共享链路，浅色块来自其他核。点任意色块查看同一块数据的四个阶段。</p>
  <div class="pf-select"><label>查看 <select id="pf-chunk">${jobs.map(job=>`<option value="${job.i}" ${job.i===selected.i?'selected':''}>第 ${job.i+1} 块</option>`).join('')}</select></label><small>AIV ${selected.core} · ${selected.kb} KiB · 缓冲 ${selected.slot?'B':'A'}</small></div>
  <div class="pf-times">${selected.stages.map(([start,end],j)=>`<div style="border-color:${colors[j]}">${names[j]}<small>${fmt(start)} – ${fmt(end)} μs</small></div>`).join('')}</div>
  <p>${advice}</p>
 </div><div class="lab-card">
 <h2>调整参数</h2><div class="pf-params">
 ${select('size','数据大小',[64,256,512,1024,2048,4096],v=>v<1024?v+' KiB':v/1024+' MiB')}
 ${select('tile','每块大小',[16,32,64],v=>v+' KiB')}
 ${select('cores','AIV 核数',[1,2,4,8,16])}
 ${select('depth','队列深度',[1,2,4,8,16])}
 ${select('parallel','并发上限',[1,2,4,8,16])}
 ${toggle('double','核内双缓冲')}
 ${toggle('overlap','计算与通信重叠')}
 ${select('rate','链路带宽',[8,16,24,48,96],v=>v+' GB/s')}
 ${select('latency','请求准备时间',[0,1,3,6,10],v=>v+' μs')}
 </div>
 <p class="lab-muted">模型给每个核分配 ${p.double?2:1} 个暂存块，未计入共享内存带宽争用或真实核内空间限制。共享链路最多有 ${Math.min(p.depth,p.parallel)} 个在途请求。核数越多，分到每核的块越少，实际启用核数不超过块数。</p>
 <div class="pf-assume"><details ${ui.advanced?'open':''}><summary>时间是怎么算的？</summary>
 <p class="lab-muted">每个核轮流领取数据块。读入和写出各按 80 GB/s 加 0.3 μs 计算，向量阶段按 40 GB/s 加 0.4 μs 计算。各单元独占，同一缓冲需等写完才能复用。写出到独立的 HBM 后才能通信。</p>
 <p class="lab-muted">发送准备耗时 ${p.latency} μs，可与别的请求重叠。载荷串行占用一条 ${p.rate} GB/s 的链路。并发取并发上限和队列深度中的较小值。基线保留相同核数与通信参数，关闭双缓冲并等所有块写完再通信。它仍允许不同核并行。</p>
 <p class="lab-muted">第 ${selected.i+1} 块在 ${us(selected.issue)} 发起通信。传输时间为 ${selected.kb} × 1024 ÷ (${p.rate} × 1000) = ${us(selected.kb*1024/(p.rate*1000))}。链路忙碌时间合计 ${us(m.totals[3])}，空闲 ${us(m.idle)}。省略互联竞争、缓存和真实指令开销。</p></details></div></div></div>`;
  if(zoom>1){const pane=root.querySelector('.pf-scroll');pane.scrollLeft=Math.max(0,(selected.stages[0][0]/total*zoom-.1)*pane.clientWidth)}
 }
 root.onchange=e=>{
  const b=e.target,k=b.dataset.pf;
  if(k){p[k]=b.type==='checkbox'?b.checked:+b.value;chosen=0;render();root.querySelector('[data-pf="'+k+'"]').focus({preventScroll:true})}
  if(b.id==='pf-chunk'){chosen=+b.value;render()}
 };
 root.oninput=e=>{if(e.target.id==='pf-scrub'){stop();tick=+e.target.value/1000;frameAt(tick);root.querySelector('#pf-play').textContent='播放'}};
 root.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const {job,scale,config}=b.dataset;
  if(b.id==='pf-play')return animate();
  if(job!=null)chosen=+job;
  else if(scale)zoom=+scale;
  else if(config==='reset'){p={...defaults};chosen=0;zoom=1}
  else if(config)p.double=p.overlap=config==='pipeline';
  else return;
  render()
 };
 ui.pause(stop);ui.cleanup(stop);ui.refresh(render);render()
};

// 通过逐字节校验的实测数据。由 bench/aggregate.py --json bench/samples.csv 生成 points。
const dataset={"date":"2026-12-25","methods":{"hixl":{"name":"HIXL","description":"只配置设备端 ub_ctp。设备 HBM 使用 ACL_MEM_MALLOC_HUGE_ONLY。计时包含 HIXL TransferSync 的提交和等待。独立诊断逐档确认 UB_D2D 链路与同步操作完成。"},"svm":{"name":"aclrtMemcpy","description":"主机调用同步 aclrtMemcpy，DDR 用 aclrtMallocHost 分配。独立诊断逐档确认了驱动填充 JFS 工作请求和提交 URMA 通道。应用没有显式指定后端。"},"aiv16":{"name":"最多 16 AIV","description":"多颗向量核各搬一段，每段至少 32 B。64 B 用 2 颗，256 B 用 8 颗，1 KiB 起用 16 颗。"},"aiv1":{"name":"1 AIV","description":"只用一颗向量核。两种配置均按最多 64 KiB 一块读进核内 UB 再写出，计时包含启动核函数和等待流同步。"}},"sizes":[64,256,1024,4096,16384,65536,262144,1048576,4194304,16777216,67108864],"notes":["昇腾 950DT，CANN 9.2.1。同一台机器，单次只发起一笔传输，同步完成后再发下一笔。每个点预热 8 次、正式计时 101 次。两轮更换输入图案，分别在轮末逐字节核对目标。","主机单调时钟记录端到端耗时，分配、映射、建链和校验都在计时外。诊断与计时分开运行，计时关闭调试日志。","曲线反映这组程序与配置下的有效速率。队列深度、并发和软件开销都会影响数值，不能用来推断物理链路峰值。"],"points":[{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":64,"op":"WRITE","n":101,"p50":57.12,"p95":74.11,"bw":0.001120448179},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":64,"op":"READ","n":101,"p50":61.21,"p95":64.21,"bw":0.001045580787},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"npu1","bytes":64,"op":"WRITE","n":101,"p50":12.03,"p95":13.29,"bw":0.00532003325},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"npu1","bytes":64,"op":"WRITE","n":101,"p50":12.86,"p95":13.32,"bw":0.004976671851},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":256,"op":"WRITE","n":101,"p50":51.24,"p95":58.14,"bw":0.004996096799},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":256,"op":"READ","n":101,"p50":59.11,"p95":61.02,"bw":0.004330908476},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"npu1","bytes":256,"op":"WRITE","n":101,"p50":14.53,"p95":15.59,"bw":0.01761871989},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"npu1","bytes":256,"op":"WRITE","n":101,"p50":12.75,"p95":13.41,"bw":0.020078431373},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":1024,"op":"WRITE","n":101,"p50":51.67,"p95":57.27,"bw":0.019818076253},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":1024,"op":"READ","n":101,"p50":59.27,"p95":62.37,"bw":0.017276868568},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"npu1","bytes":1024,"op":"WRITE","n":101,"p50":12.2,"p95":13.32,"bw":0.08393442623},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"npu1","bytes":1024,"op":"WRITE","n":101,"p50":12.77,"p95":13.15,"bw":0.080187940486},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":4096,"op":"WRITE","n":101,"p50":51.21,"p95":54.26,"bw":0.079984378051},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":4096,"op":"READ","n":101,"p50":58.88,"p95":66.62,"bw":0.069565217391},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"npu1","bytes":4096,"op":"WRITE","n":101,"p50":11.07,"p95":11.95,"bw":0.370009033424},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"npu1","bytes":4096,"op":"WRITE","n":101,"p50":12.76,"p95":13.26,"bw":0.321003134796},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":16384,"op":"WRITE","n":101,"p50":51.02,"p95":54.08,"bw":0.321128969032},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":16384,"op":"READ","n":101,"p50":59.24,"p95":63.38,"bw":0.276569885213},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"npu1","bytes":16384,"op":"WRITE","n":101,"p50":11.61,"p95":14.36,"bw":1.411197243755},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"npu1","bytes":16384,"op":"WRITE","n":101,"p50":12.9,"p95":13.38,"bw":1.27007751938},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":65536,"op":"WRITE","n":101,"p50":53.0,"p95":56.15,"bw":1.236528301887},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":65536,"op":"READ","n":101,"p50":59.82,"p95":64.2,"bw":1.095553326647},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"npu1","bytes":65536,"op":"WRITE","n":101,"p50":14.05,"p95":15.7,"bw":4.664483985765},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"npu1","bytes":65536,"op":"WRITE","n":101,"p50":13.06,"p95":13.99,"bw":5.018070444104},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":262144,"op":"WRITE","n":101,"p50":55.96,"p95":58.98,"bw":4.684488920658},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":262144,"op":"READ","n":101,"p50":63.79,"p95":68.57,"bw":4.109484245179},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"npu1","bytes":262144,"op":"WRITE","n":101,"p50":20.22,"p95":22.12,"bw":12.964589515331},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"npu1","bytes":262144,"op":"WRITE","n":101,"p50":22.01,"p95":24.36,"bw":11.910222626079},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":1048576,"op":"WRITE","n":101,"p50":71.18,"p95":74.86,"bw":14.731329025007},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":1048576,"op":"READ","n":101,"p50":80.86,"p95":88.07,"bw":12.967796190947},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"npu1","bytes":1048576,"op":"WRITE","n":101,"p50":44.59,"p95":46.62,"bw":23.515945279211},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"npu1","bytes":1048576,"op":"WRITE","n":101,"p50":56.38,"p95":58.43,"bw":18.598368215679},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":4194304,"op":"WRITE","n":101,"p50":135.05,"p95":142.66,"bw":31.057415771936},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":4194304,"op":"READ","n":101,"p50":139.24,"p95":144.4,"bw":30.122838264866},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"npu1","bytes":4194304,"op":"WRITE","n":101,"p50":96.19,"p95":97.61,"bw":43.604366358249},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"npu1","bytes":4194304,"op":"WRITE","n":101,"p50":213.0,"p95":215.98,"bw":19.691568075117},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":16777216,"op":"WRITE","n":101,"p50":372.32,"p95":380.6,"bw":45.061280618823},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":16777216,"op":"READ","n":101,"p50":377.99,"p95":385.25,"bw":44.385343527607},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"npu1","bytes":16777216,"op":"WRITE","n":101,"p50":518.03,"p95":532.68,"bw":32.386572206243},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"npu1","bytes":16777216,"op":"WRITE","n":101,"p50":2274.19,"p95":2302.91,"bw":7.377227056666},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":67108864,"op":"WRITE","n":101,"p50":1326.9,"p95":1345.99,"bw":50.575675634939},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":67108864,"op":"READ","n":101,"p50":1328.34,"p95":1333.89,"bw":50.520848577924},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"npu1","bytes":67108864,"op":"WRITE","n":101,"p50":1753.9,"p95":1768.85,"bw":38.262651234392},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"npu1","bytes":67108864,"op":"WRITE","n":101,"p50":9433.83,"p95":9495.05,"bw":7.113639317223},{"mode":"urma","method":"svm","src":"npu0","dst":"ddr","bytes":64,"op":"READ","n":101,"p50":18.15,"p95":19.12,"bw":0.003526170799},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"ddr","bytes":64,"op":"WRITE","n":101,"p50":12.57,"p95":13.0,"bw":0.005091487669},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"ddr","bytes":64,"op":"WRITE","n":101,"p50":12.12,"p95":12.88,"bw":0.005280528053},{"mode":"urma","method":"svm","src":"npu0","dst":"ddr","bytes":256,"op":"READ","n":101,"p50":17.85,"p95":18.42,"bw":0.014341736695},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"ddr","bytes":256,"op":"WRITE","n":101,"p50":12.58,"p95":13.36,"bw":0.020349761526},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"ddr","bytes":256,"op":"WRITE","n":101,"p50":12.09,"p95":12.88,"bw":0.0211745244},{"mode":"urma","method":"svm","src":"npu0","dst":"ddr","bytes":1024,"op":"READ","n":101,"p50":17.95,"p95":19.0,"bw":0.05704735376},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"ddr","bytes":1024,"op":"WRITE","n":101,"p50":12.59,"p95":13.09,"bw":0.081334392375},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"ddr","bytes":1024,"op":"WRITE","n":101,"p50":12.22,"p95":12.91,"bw":0.08379705401},{"mode":"urma","method":"svm","src":"npu0","dst":"ddr","bytes":4096,"op":"READ","n":101,"p50":18.09,"p95":18.94,"bw":0.226423438364},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"ddr","bytes":4096,"op":"WRITE","n":101,"p50":12.38,"p95":12.94,"bw":0.330856219709},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"ddr","bytes":4096,"op":"WRITE","n":101,"p50":11.87,"p95":12.85,"bw":0.345071609099},{"mode":"urma","method":"svm","src":"npu0","dst":"ddr","bytes":16384,"op":"READ","n":101,"p50":18.48,"p95":19.23,"bw":0.88658008658},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"ddr","bytes":16384,"op":"WRITE","n":101,"p50":12.47,"p95":12.99,"bw":1.31387329591},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"ddr","bytes":16384,"op":"WRITE","n":101,"p50":12.01,"p95":12.87,"bw":1.364196502914},{"mode":"urma","method":"svm","src":"npu0","dst":"ddr","bytes":65536,"op":"READ","n":101,"p50":19.39,"p95":20.05,"bw":3.379886539453},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"ddr","bytes":65536,"op":"WRITE","n":101,"p50":12.51,"p95":13.04,"bw":5.238689048761},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"ddr","bytes":65536,"op":"WRITE","n":101,"p50":12.86,"p95":13.47,"bw":5.096111975117},{"mode":"urma","method":"svm","src":"npu0","dst":"ddr","bytes":262144,"op":"READ","n":101,"p50":23.26,"p95":24.19,"bw":11.270163370593},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"ddr","bytes":262144,"op":"WRITE","n":101,"p50":14.0,"p95":16.05,"bw":18.724571428571},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"ddr","bytes":262144,"op":"WRITE","n":101,"p50":15.61,"p95":17.53,"bw":16.7933376041},{"mode":"urma","method":"svm","src":"npu0","dst":"ddr","bytes":1048576,"op":"READ","n":101,"p50":38.89,"p95":39.69,"bw":26.962612496786},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"ddr","bytes":1048576,"op":"WRITE","n":101,"p50":32.02,"p95":33.7,"bw":32.747532792005},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"ddr","bytes":1048576,"op":"WRITE","n":101,"p50":32.05,"p95":33.61,"bw":32.716879875195},{"mode":"urma","method":"svm","src":"npu0","dst":"ddr","bytes":4194304,"op":"READ","n":101,"p50":101.36,"p95":102.76,"bw":41.380268350434},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"ddr","bytes":4194304,"op":"WRITE","n":101,"p50":97.79,"p95":99.56,"bw":42.890929542898},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"ddr","bytes":4194304,"op":"WRITE","n":101,"p50":97.5,"p95":98.92,"bw":43.018502564103},{"mode":"urma","method":"svm","src":"npu0","dst":"ddr","bytes":16777216,"op":"READ","n":101,"p50":351.01,"p95":352.43,"bw":47.796974445173},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"ddr","bytes":16777216,"op":"WRITE","n":101,"p50":363.45,"p95":366.03,"bw":46.161001513276},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"ddr","bytes":16777216,"op":"WRITE","n":101,"p50":362.91,"p95":365.99,"bw":46.229687801383},{"mode":"urma","method":"svm","src":"npu0","dst":"ddr","bytes":67108864,"op":"READ","n":101,"p50":1350.53,"p95":1355.13,"bw":49.690761404782},{"mode":"ubmem","method":"aiv16","src":"npu0","dst":"ddr","bytes":67108864,"op":"WRITE","n":101,"p50":1418.0,"p95":1421.22,"bw":47.326420310296},{"mode":"ubmem","method":"aiv1","src":"npu0","dst":"ddr","bytes":67108864,"op":"WRITE","n":101,"p50":1418.1,"p95":1420.94,"bw":47.323082998378},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":64,"op":"WRITE","n":101,"p50":63.22,"p95":69.53,"bw":0.001012337868},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":64,"op":"READ","n":101,"p50":54.16,"p95":75.39,"bw":0.0011816839},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"npu0","bytes":64,"op":"WRITE","n":101,"p50":12.87,"p95":14.67,"bw":0.004972804973},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"npu0","bytes":64,"op":"WRITE","n":101,"p50":12.3,"p95":12.89,"bw":0.005203252033},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":256,"op":"WRITE","n":101,"p50":57.93,"p95":65.34,"bw":0.004419126532},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":256,"op":"READ","n":101,"p50":53.16,"p95":57.87,"bw":0.004815650865},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"npu0","bytes":256,"op":"WRITE","n":101,"p50":15.55,"p95":16.5,"bw":0.016463022508},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"npu0","bytes":256,"op":"WRITE","n":101,"p50":12.56,"p95":13.3,"bw":0.020382165605},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":1024,"op":"WRITE","n":101,"p50":58.34,"p95":63.59,"bw":0.017552279739},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":1024,"op":"READ","n":101,"p50":52.12,"p95":56.94,"bw":0.019646968534},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"npu0","bytes":1024,"op":"WRITE","n":101,"p50":13.47,"p95":15.11,"bw":0.076020786934},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"npu0","bytes":1024,"op":"WRITE","n":101,"p50":12.19,"p95":13.26,"bw":0.084003281378},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":4096,"op":"WRITE","n":101,"p50":58.52,"p95":62.07,"bw":0.06999316473},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":4096,"op":"READ","n":101,"p50":51.7,"p95":55.98,"bw":0.079226305609},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"npu0","bytes":4096,"op":"WRITE","n":101,"p50":12.31,"p95":14.18,"bw":0.332737611698},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"npu0","bytes":4096,"op":"WRITE","n":101,"p50":12.43,"p95":13.58,"bw":0.329525341915},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":16384,"op":"WRITE","n":101,"p50":59.12,"p95":62.8,"bw":0.277131258457},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":16384,"op":"READ","n":101,"p50":52.42,"p95":55.86,"bw":0.312552460893},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"npu0","bytes":16384,"op":"WRITE","n":101,"p50":12.17,"p95":13.85,"bw":1.346261298274},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"npu0","bytes":16384,"op":"WRITE","n":101,"p50":12.34,"p95":13.4,"bw":1.327714748784},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":65536,"op":"WRITE","n":101,"p50":59.39,"p95":62.8,"bw":1.103485435258},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":65536,"op":"READ","n":101,"p50":52.47,"p95":55.09,"bw":1.249018486754},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"npu0","bytes":65536,"op":"WRITE","n":101,"p50":13.82,"p95":15.5,"bw":4.742112879884},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"npu0","bytes":65536,"op":"WRITE","n":101,"p50":13.28,"p95":14.88,"bw":4.934939759036},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":262144,"op":"WRITE","n":101,"p50":63.58,"p95":69.22,"bw":4.123057565272},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":262144,"op":"READ","n":101,"p50":54.6,"p95":72.64,"bw":4.801172161172},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"npu0","bytes":262144,"op":"WRITE","n":101,"p50":20.45,"p95":21.58,"bw":12.818777506112},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"npu0","bytes":262144,"op":"WRITE","n":101,"p50":22.0,"p95":23.97,"bw":11.915636363636},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":1048576,"op":"WRITE","n":101,"p50":78.57,"p95":83.04,"bw":13.34575537737},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":1048576,"op":"READ","n":101,"p50":66.73,"p95":72.57,"bw":15.713711973625},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"npu0","bytes":1048576,"op":"WRITE","n":101,"p50":35.03,"p95":36.63,"bw":29.933656865544},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"npu0","bytes":1048576,"op":"WRITE","n":101,"p50":54.35,"p95":56.16,"bw":19.293026678933},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":4194304,"op":"WRITE","n":101,"p50":141.6,"p95":151.47,"bw":29.620790960452},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":4194304,"op":"READ","n":101,"p50":130.9,"p95":134.89,"bw":32.0420473644},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"npu0","bytes":4194304,"op":"WRITE","n":101,"p50":96.03,"p95":97.94,"bw":43.677017598667},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"npu0","bytes":4194304,"op":"WRITE","n":101,"p50":214.11,"p95":217.84,"bw":19.589482041941},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":16777216,"op":"WRITE","n":101,"p50":379.02,"p95":385.81,"bw":44.264724816632},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":16777216,"op":"READ","n":101,"p50":368.0,"p95":377.5,"bw":45.590260869565},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"npu0","bytes":16777216,"op":"WRITE","n":101,"p50":513.96,"p95":940.92,"bw":32.643038368745},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"npu0","bytes":16777216,"op":"WRITE","n":101,"p50":2333.03,"p95":2343.18,"bw":7.191170280708},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":67108864,"op":"WRITE","n":101,"p50":1328.19,"p95":1335.94,"bw":50.52655418276},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":67108864,"op":"READ","n":101,"p50":1319.61,"p95":1330.59,"bw":50.855073847576},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"npu0","bytes":67108864,"op":"WRITE","n":101,"p50":1748.03,"p95":1773.31,"bw":38.391139740165},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"npu0","bytes":67108864,"op":"WRITE","n":101,"p50":9520.04,"p95":9570.37,"bw":7.049220801593},{"mode":"urma","method":"svm","src":"npu1","dst":"ddr","bytes":64,"op":"READ","n":101,"p50":9.23,"p95":12.58,"bw":0.006933911159},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"ddr","bytes":64,"op":"WRITE","n":101,"p50":11.33,"p95":12.79,"bw":0.005648720212},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"ddr","bytes":64,"op":"WRITE","n":101,"p50":11.96,"p95":12.66,"bw":0.005351170569},{"mode":"urma","method":"svm","src":"npu1","dst":"ddr","bytes":256,"op":"READ","n":101,"p50":8.61,"p95":9.07,"bw":0.029732868757},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"ddr","bytes":256,"op":"WRITE","n":101,"p50":13.03,"p95":13.95,"bw":0.019646968534},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"ddr","bytes":256,"op":"WRITE","n":101,"p50":11.86,"p95":12.7,"bw":0.021585160202},{"mode":"urma","method":"svm","src":"npu1","dst":"ddr","bytes":1024,"op":"READ","n":101,"p50":8.64,"p95":9.12,"bw":0.118518518519},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"ddr","bytes":1024,"op":"WRITE","n":101,"p50":11.88,"p95":12.67,"bw":0.086195286195},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"ddr","bytes":1024,"op":"WRITE","n":101,"p50":12.28,"p95":12.79,"bw":0.08338762215},{"mode":"urma","method":"svm","src":"npu1","dst":"ddr","bytes":4096,"op":"READ","n":101,"p50":8.86,"p95":10.96,"bw":0.46230248307},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"ddr","bytes":4096,"op":"WRITE","n":101,"p50":11.16,"p95":12.52,"bw":0.367025089606},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"ddr","bytes":4096,"op":"WRITE","n":101,"p50":12.33,"p95":12.84,"bw":0.332197891322},{"mode":"urma","method":"svm","src":"npu1","dst":"ddr","bytes":16384,"op":"READ","n":101,"p50":8.81,"p95":10.49,"bw":1.859704880817},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"ddr","bytes":16384,"op":"WRITE","n":101,"p50":12.64,"p95":13.0,"bw":1.296202531646},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"ddr","bytes":16384,"op":"WRITE","n":101,"p50":12.51,"p95":12.92,"bw":1.30967226219},{"mode":"urma","method":"svm","src":"npu1","dst":"ddr","bytes":65536,"op":"READ","n":101,"p50":9.73,"p95":9.94,"bw":6.735457348407},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"ddr","bytes":65536,"op":"WRITE","n":101,"p50":12.65,"p95":12.99,"bw":5.180711462451},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"ddr","bytes":65536,"op":"WRITE","n":101,"p50":12.52,"p95":12.94,"bw":5.234504792332},{"mode":"urma","method":"svm","src":"npu1","dst":"ddr","bytes":262144,"op":"READ","n":101,"p50":13.66,"p95":15.45,"bw":19.190629575403},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"ddr","bytes":262144,"op":"WRITE","n":101,"p50":14.53,"p95":16.51,"bw":18.04156916724},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"ddr","bytes":262144,"op":"WRITE","n":101,"p50":16.21,"p95":17.77,"bw":16.171745835904},{"mode":"urma","method":"svm","src":"npu1","dst":"ddr","bytes":1048576,"op":"READ","n":101,"p50":29.52,"p95":30.28,"bw":35.520867208672},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"ddr","bytes":1048576,"op":"WRITE","n":101,"p50":31.85,"p95":33.77,"bw":32.922323390895},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"ddr","bytes":1048576,"op":"WRITE","n":101,"p50":32.14,"p95":33.69,"bw":32.625264467953},{"mode":"urma","method":"svm","src":"npu1","dst":"ddr","bytes":4194304,"op":"READ","n":101,"p50":92.46,"p95":93.37,"bw":45.363443651309},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"ddr","bytes":4194304,"op":"WRITE","n":101,"p50":97.71,"p95":98.91,"bw":42.926046464026},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"ddr","bytes":4194304,"op":"WRITE","n":101,"p50":97.55,"p95":98.69,"bw":42.996453100974},{"mode":"urma","method":"svm","src":"npu1","dst":"ddr","bytes":16777216,"op":"READ","n":101,"p50":341.74,"p95":346.24,"bw":49.093509685726},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"ddr","bytes":16777216,"op":"WRITE","n":101,"p50":362.7,"p95":365.24,"bw":46.256454370003},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"ddr","bytes":16777216,"op":"WRITE","n":101,"p50":362.86,"p95":365.49,"bw":46.236057983795},{"mode":"urma","method":"svm","src":"npu1","dst":"ddr","bytes":67108864,"op":"READ","n":101,"p50":1343.27,"p95":1372.69,"bw":49.959326122075},{"mode":"ubmem","method":"aiv16","src":"npu1","dst":"ddr","bytes":67108864,"op":"WRITE","n":101,"p50":1418.51,"p95":1421.04,"bw":47.309404938985},{"mode":"ubmem","method":"aiv1","src":"npu1","dst":"ddr","bytes":67108864,"op":"WRITE","n":101,"p50":1417.81,"p95":1421.18,"bw":47.332762499912},{"mode":"urma","method":"svm","src":"ddr","dst":"npu0","bytes":64,"op":"WRITE","n":101,"p50":18.07,"p95":19.17,"bw":0.003541781959},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu0","bytes":64,"op":"READ","n":101,"p50":12.17,"p95":13.13,"bw":0.005258833196},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu0","bytes":64,"op":"READ","n":101,"p50":11.75,"p95":12.86,"bw":0.005446808511},{"mode":"urma","method":"svm","src":"ddr","dst":"npu0","bytes":256,"op":"WRITE","n":101,"p50":17.86,"p95":18.54,"bw":0.014333706607},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu0","bytes":256,"op":"READ","n":101,"p50":12.18,"p95":12.99,"bw":0.021018062397},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu0","bytes":256,"op":"READ","n":101,"p50":11.83,"p95":13.2,"bw":0.021639898563},{"mode":"urma","method":"svm","src":"ddr","dst":"npu0","bytes":1024,"op":"WRITE","n":101,"p50":18.01,"p95":18.81,"bw":0.056857301499},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu0","bytes":1024,"op":"READ","n":101,"p50":11.96,"p95":12.96,"bw":0.085618729097},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu0","bytes":1024,"op":"READ","n":101,"p50":11.71,"p95":12.96,"bw":0.087446626815},{"mode":"urma","method":"svm","src":"ddr","dst":"npu0","bytes":4096,"op":"WRITE","n":101,"p50":18.15,"p95":18.68,"bw":0.225674931129},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu0","bytes":4096,"op":"READ","n":101,"p50":11.98,"p95":13.07,"bw":0.341903171953},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu0","bytes":4096,"op":"READ","n":101,"p50":12.03,"p95":13.2,"bw":0.340482128013},{"mode":"urma","method":"svm","src":"ddr","dst":"npu0","bytes":16384,"op":"WRITE","n":101,"p50":18.33,"p95":19.31,"bw":0.893835242771},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu0","bytes":16384,"op":"READ","n":101,"p50":12.5,"p95":13.31,"bw":1.31072},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu0","bytes":16384,"op":"READ","n":101,"p50":12.25,"p95":13.91,"bw":1.337469387755},{"mode":"urma","method":"svm","src":"ddr","dst":"npu0","bytes":65536,"op":"WRITE","n":101,"p50":19.36,"p95":20.17,"bw":3.385123966942},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu0","bytes":65536,"op":"READ","n":101,"p50":12.91,"p95":14.93,"bw":5.076374903176},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu0","bytes":65536,"op":"READ","n":101,"p50":13.29,"p95":14.71,"bw":4.93122648608},{"mode":"urma","method":"svm","src":"ddr","dst":"npu0","bytes":262144,"op":"WRITE","n":101,"p50":23.32,"p95":24.01,"bw":11.241166380789},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu0","bytes":262144,"op":"READ","n":101,"p50":17.62,"p95":19.61,"bw":14.877639046538},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu0","bytes":262144,"op":"READ","n":101,"p50":21.61,"p95":23.46,"bw":12.130680240629},{"mode":"urma","method":"svm","src":"ddr","dst":"npu0","bytes":1048576,"op":"WRITE","n":101,"p50":38.88,"p95":39.74,"bw":26.969547325103},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu0","bytes":1048576,"op":"READ","n":101,"p50":34.49,"p95":37.01,"bw":30.402319512902},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu0","bytes":1048576,"op":"READ","n":101,"p50":53.72,"p95":55.48,"bw":19.519285182427},{"mode":"urma","method":"svm","src":"ddr","dst":"npu0","bytes":4194304,"op":"WRITE","n":101,"p50":102.53,"p95":103.83,"bw":40.908065931922},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu0","bytes":4194304,"op":"READ","n":101,"p50":100.46,"p95":101.6,"bw":41.750985466852},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu0","bytes":4194304,"op":"READ","n":101,"p50":187.42,"p95":190.21,"bw":22.379169779106},{"mode":"urma","method":"svm","src":"ddr","dst":"npu0","bytes":16777216,"op":"WRITE","n":101,"p50":363.57,"p95":371.66,"bw":46.145765602222},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu0","bytes":16777216,"op":"READ","n":101,"p50":366.25,"p95":370.19,"bw":45.808098293515},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu0","bytes":16777216,"op":"READ","n":101,"p50":709.99,"p95":719.08,"bw":23.630214510064},{"mode":"urma","method":"svm","src":"ddr","dst":"npu0","bytes":67108864,"op":"WRITE","n":101,"p50":1382.42,"p95":1395.62,"bw":48.544482863385},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu0","bytes":67108864,"op":"READ","n":101,"p50":1421.44,"p95":1425.15,"bw":47.211886537596},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu0","bytes":67108864,"op":"READ","n":101,"p50":2809.58,"p95":2821.5,"bw":23.885728115946},{"mode":"urma","method":"svm","src":"ddr","dst":"npu1","bytes":64,"op":"WRITE","n":101,"p50":17.76,"p95":18.88,"bw":0.003603603604},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu1","bytes":64,"op":"READ","n":101,"p50":11.64,"p95":13.79,"bw":0.005498281787},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu1","bytes":64,"op":"READ","n":101,"p50":12.55,"p95":18.79,"bw":0.005099601594},{"mode":"urma","method":"svm","src":"ddr","dst":"npu1","bytes":256,"op":"WRITE","n":101,"p50":17.72,"p95":18.42,"bw":0.014446952596},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu1","bytes":256,"op":"READ","n":101,"p50":11.94,"p95":14.14,"bw":0.021440536013},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu1","bytes":256,"op":"READ","n":101,"p50":12.53,"p95":13.21,"bw":0.020430965682},{"mode":"urma","method":"svm","src":"ddr","dst":"npu1","bytes":1024,"op":"WRITE","n":101,"p50":17.85,"p95":18.4,"bw":0.057366946779},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu1","bytes":1024,"op":"READ","n":101,"p50":11.88,"p95":14.02,"bw":0.086195286195},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu1","bytes":1024,"op":"READ","n":101,"p50":12.44,"p95":13.42,"bw":0.08231511254},{"mode":"urma","method":"svm","src":"ddr","dst":"npu1","bytes":4096,"op":"WRITE","n":101,"p50":17.98,"p95":18.5,"bw":0.227808676307},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu1","bytes":4096,"op":"READ","n":101,"p50":11.72,"p95":13.82,"bw":0.349488054608},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu1","bytes":4096,"op":"READ","n":101,"p50":12.75,"p95":13.2,"bw":0.321254901961},{"mode":"urma","method":"svm","src":"ddr","dst":"npu1","bytes":16384,"op":"WRITE","n":101,"p50":18.38,"p95":19.11,"bw":0.891403699674},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu1","bytes":16384,"op":"READ","n":101,"p50":11.8,"p95":13.94,"bw":1.388474576271},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu1","bytes":16384,"op":"READ","n":101,"p50":12.82,"p95":13.69,"bw":1.278003120125},{"mode":"urma","method":"svm","src":"ddr","dst":"npu1","bytes":65536,"op":"WRITE","n":101,"p50":19.42,"p95":20.21,"bw":3.374665293512},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu1","bytes":65536,"op":"READ","n":101,"p50":13.07,"p95":14.99,"bw":5.014231063504},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu1","bytes":65536,"op":"READ","n":101,"p50":13.24,"p95":15.27,"bw":4.949848942598},{"mode":"urma","method":"svm","src":"ddr","dst":"npu1","bytes":262144,"op":"WRITE","n":101,"p50":23.21,"p95":24.12,"bw":11.29444205084},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu1","bytes":262144,"op":"READ","n":101,"p50":17.43,"p95":20.47,"bw":15.039816408491},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu1","bytes":262144,"op":"READ","n":101,"p50":21.7,"p95":23.95,"bw":12.080368663594},{"mode":"urma","method":"svm","src":"ddr","dst":"npu1","bytes":1048576,"op":"WRITE","n":101,"p50":38.81,"p95":39.5,"bw":27.018191187838},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu1","bytes":1048576,"op":"READ","n":101,"p50":34.35,"p95":36.2,"bw":30.526229985444},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu1","bytes":1048576,"op":"READ","n":101,"p50":53.87,"p95":56.71,"bw":19.464934100613},{"mode":"urma","method":"svm","src":"ddr","dst":"npu1","bytes":4194304,"op":"WRITE","n":101,"p50":101.31,"p95":102.71,"bw":41.400690948574},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu1","bytes":4194304,"op":"READ","n":101,"p50":100.24,"p95":101.78,"bw":41.842617717478},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu1","bytes":4194304,"op":"READ","n":101,"p50":185.98,"p95":189.09,"bw":22.552446499624},{"mode":"urma","method":"svm","src":"ddr","dst":"npu1","bytes":16777216,"op":"WRITE","n":101,"p50":351.93,"p95":354.27,"bw":47.672025686926},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu1","bytes":16777216,"op":"READ","n":101,"p50":365.79,"p95":368.43,"bw":45.865704365893},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu1","bytes":16777216,"op":"READ","n":101,"p50":712.65,"p95":717.1,"bw":23.54201361117},{"mode":"urma","method":"svm","src":"ddr","dst":"npu1","bytes":67108864,"op":"WRITE","n":101,"p50":1354.0,"p95":1366.42,"bw":49.56341506647},{"mode":"ubmem","method":"aiv16","src":"ddr","dst":"npu1","bytes":67108864,"op":"READ","n":101,"p50":1422.24,"p95":1430.08,"bw":47.185330183373},{"mode":"ubmem","method":"aiv1","src":"ddr","dst":"npu1","bytes":67108864,"op":"READ","n":101,"p50":2838.84,"p95":2873.12,"bw":23.639537275789}]};
// 实测结果只读取校验通过的采样点。横坐标按传输字节数的对数排列，缺测处断开。
const officialDataset={"id":"hixl-official-ub","kind":"official","date":"2026-12-25","methods":{"hixl":{"name":"HIXL TransferSync（官方 UB）","description":"官方 HIXL comm_benchmark，transport=ub，device→device。每次 TransferSync 携带一批 TransferOpDesc。"}},"sizes":[16384,131072,524288,1048576,4194304,16777216,67108864,1073741824],"notes":["昇腾 950DT 实机，CANN 9.2.1，NPU0↔NPU1，memory=device，remote_memory=device，两方向均为 op=write（D2rD）。","官方口径固定 transfer_size=1 GiB、buffer_size=1 GiB、loops=5，block_sizes 与官方 950 性能表一致。每档运行完整 block ladder 5 次。平均耗时取官方 runner 每次 TransferSync 总耗时 ÷ descriptor 批量，表示单个 descriptor 的平均耗时；有效带宽取官方 runner 的 5 次带宽平均值。","descriptor 批量按 transfer_size ÷ block_size 计算，依次为 65536、8192、2048、1024、256、64、16、1。官方 runner 的 p99_us 是兼容字段，写入的仍是平均耗时，这里不把它当 P95。","官方结果中的 consistency 为 not_checked，页面不把它解释为逐字节校验通过。64 MiB 前向和 16 KiB 反向的第一次尝试分别遇到端口占用与设备资源初始化失败，均未纳入，已用新端口重跑成功。"],"points":[{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":16384,"op":"WRITE","n":5,"avg":0.586725,"p50":0.586725,"p95":0.586725,"bw":27.93276,"descriptorBatch":65536},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":131072,"op":"WRITE","n":5,"avg":2.60857,"p50":2.60857,"p95":2.60857,"bw":50.25798,"descriptorBatch":8192},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":524288,"op":"WRITE","n":5,"avg":10.1493,"p50":10.1493,"p95":10.1493,"bw":51.66586,"descriptorBatch":2048},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":1048576,"op":"WRITE","n":5,"avg":20.10996,"p50":20.10996,"p95":20.10996,"bw":52.14964,"descriptorBatch":1024},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":4194304,"op":"WRITE","n":5,"avg":80.26172,"p50":80.26172,"p95":80.26172,"bw":52.26682,"descriptorBatch":256},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":16777216,"op":"WRITE","n":5,"avg":320.6156,"p50":320.6156,"p95":320.6156,"bw":52.33666,"descriptorBatch":64},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":67108864,"op":"WRITE","n":5,"avg":1281.386,"p50":1281.386,"p95":1281.386,"bw":52.3798,"descriptorBatch":16},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":1073741824,"op":"WRITE","n":5,"avg":20492.6,"p50":20492.6,"p95":20492.6,"bw":52.4041,"descriptorBatch":1},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":16384,"op":"WRITE","n":5,"avg":0.6131712,"p50":0.6131712,"p95":0.6131712,"bw":26.72592,"descriptorBatch":65536},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":131072,"op":"WRITE","n":5,"avg":2.608766,"p50":2.608766,"p95":2.608766,"bw":50.25518,"descriptorBatch":8192},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":524288,"op":"WRITE","n":5,"avg":10.16662,"p50":10.16662,"p95":10.16662,"bw":51.58006,"descriptorBatch":2048},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":1048576,"op":"WRITE","n":5,"avg":20.14474,"p50":20.14474,"p95":20.14474,"bw":52.06158,"descriptorBatch":1024},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":4194304,"op":"WRITE","n":5,"avg":80.42266,"p50":80.42266,"p95":80.42266,"bw":52.16258,"descriptorBatch":256},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":16777216,"op":"WRITE","n":5,"avg":320.8846,"p50":320.8846,"p95":320.8846,"bw":52.29164,"descriptorBatch":64},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":67108864,"op":"WRITE","n":5,"avg":1282.464,"p50":1282.464,"p95":1282.464,"bw":52.3367,"descriptorBatch":16},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":1073741824,"op":"WRITE","n":5,"avg":20569.0,"p50":20569.0,"p95":20569.0,"bw":52.21012,"descriptorBatch":1}]};
const officialSingleDataset={"id":"hixl-official-single","kind":"official","profile":"single","date":"2026-12-26","methods":{"hixl":{"name":"HIXL TransferSync（单 descriptor 对照）","description":"官方 HIXL comm_benchmark，transport=ub，device→device。每个 TransferSync 只携带一个 TransferOpDesc。"}},"sizes":[16384,131072,524288,1048576,4194304,16777216,67108864,1073741824],"notes":["昇腾 950DT 实机，CANN 9.2.1，NPU0↔NPU1，memory=device，两方向均为 op=write（D2rD）。","同一官方 runner 配置，buffer_size=1 GiB、loops=5。每档令 transfer_size=block_size，所以每次 TransferSync 的 descriptor 批量固定为 1。","这里的 block_size 同时是单个 descriptor 的大小和一次 TransferSync 的总传输量。平均耗时取官方 runner 每次 TransferSync 的平均耗时字段，带宽取 5 次结果的平均值。","官方 runner 的 p99_us 是兼容字段，写入的仍是平均耗时，这里不把它当 P95。结果中的 consistency 为 not_checked。"],"points":[{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":16384,"op":"WRITE","n":5,"avg":242.8,"p50":242.8,"p95":242.8,"bw":0.143949,"descriptorBatch":1,"resultFile":"comm_result_1962333.jsonl"},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":131072,"op":"WRITE","n":5,"avg":262.6,"p50":262.6,"p95":262.6,"bw":1.214235,"descriptorBatch":1,"resultFile":"comm_result_1965980.jsonl"},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":524288,"op":"WRITE","n":5,"avg":283.6,"p50":283.6,"p95":283.6,"bw":3.658716,"descriptorBatch":1,"resultFile":"comm_result_1970263.jsonl"},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":1048576,"op":"WRITE","n":5,"avg":335.6,"p50":335.6,"p95":335.6,"bw":4.208686,"descriptorBatch":1,"resultFile":"comm_result_1974823.jsonl"},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":4194304,"op":"WRITE","n":5,"avg":389.4,"p50":389.4,"p95":389.4,"bw":14.01715,"descriptorBatch":1,"resultFile":"comm_result_1978667.jsonl"},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":16777216,"op":"WRITE","n":5,"avg":586.0,"p50":586.0,"p95":586.0,"bw":32.82352,"descriptorBatch":1,"resultFile":"comm_result_1985934.jsonl"},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":67108864,"op":"WRITE","n":5,"avg":1544.4,"p50":1544.4,"p95":1544.4,"bw":44.38756,"descriptorBatch":1,"resultFile":"comm_result_1993310.jsonl"},{"mode":"urma","method":"hixl","src":"npu0","dst":"npu1","bytes":1073741824,"op":"WRITE","n":5,"avg":20508.4,"p50":20508.4,"p95":20508.4,"bw":52.36326,"descriptorBatch":1,"resultFile":"comm_result_1997953.jsonl"},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":16384,"op":"WRITE","n":5,"avg":230.8,"p50":230.8,"p95":230.8,"bw":0.147367,"descriptorBatch":1,"resultFile":"comm_result_2001704.jsonl"},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":131072,"op":"WRITE","n":5,"avg":279.2,"p50":279.2,"p95":279.2,"bw":1.140826,"descriptorBatch":1,"resultFile":"comm_result_2004701.jsonl"},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":524288,"op":"WRITE","n":5,"avg":265.8,"p50":265.8,"p95":265.8,"bw":3.971556,"descriptorBatch":1,"resultFile":"comm_result_2008814.jsonl"},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":1048576,"op":"WRITE","n":5,"avg":286.0,"p50":286.0,"p95":286.0,"bw":6.923542,"descriptorBatch":1,"resultFile":"comm_result_2011980.jsonl"},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":4194304,"op":"WRITE","n":5,"avg":369.2,"p50":369.2,"p95":369.2,"bw":14.20167,"descriptorBatch":1,"resultFile":"comm_result_2015219.jsonl"},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":16777216,"op":"WRITE","n":5,"avg":609.4,"p50":609.4,"p95":609.4,"bw":30.76562,"descriptorBatch":1,"resultFile":"comm_result_2018911.jsonl"},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":67108864,"op":"WRITE","n":5,"avg":1524.2,"p50":1524.2,"p95":1524.2,"bw":44.91704,"descriptorBatch":1,"resultFile":"comm_result_2022245.jsonl"},{"mode":"urma","method":"hixl","src":"npu1","dst":"npu0","bytes":1073741824,"op":"WRITE","n":5,"avg":20577.2,"p50":20577.2,"p95":20577.2,"bw":52.1877,"descriptorBatch":1,"resultFile":"comm_result_2025668.jsonl"}]};
function measuredLab(root,ui,dataset){
 const q=selector=>root.querySelector(selector);
 const html=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const label=x=>({ddr:'CPU DDR',npu0:'NPU 0 HBM',npu1:'NPU 1 HBM'})[x]||x;
 const group=x=>({urma:'URMA',ubmem:'UBMem',baseline:'常规拷贝'})[x]||x;
 const method=k=>dataset.methods?.[k]||{name:k};
 const official=dataset.kind==='official';
 const officialSingle=official&&dataset.profile==='single';
 const officialLabel=officialSingle?'官方单 descriptor 对照':'官方批量口径';
 const value=(p,k)=>k==='bw'?p.bw:(official?(p.avg??p.p50):p[k]);
 const transferSizeFor=p=>official?(officialSingle?p.bytes:1073741824):p.bytes;
 const pathLabel=pair=>pair.split('>').map(label).join(' → ');
 const size=n=>{const [factor,unit]=n>=1048576?[1048576,'MiB']:n>=1024?[1024,'KiB']:[1,'B'];return +(n/factor).toFixed(4)+' '+unit};
 const num=v=>!Number.isFinite(v)?'—':v===0?'0':v<0.001?Number(v.toPrecision(3)).toString():v<1?v.toFixed(4):v.toFixed(2);
 const uniq=a=>[...new Set(a)],key=p=>[p.mode,p.method,p.op].join('|'),pairOf=p=>p.src+'>'+p.dst;
 const good=x=>Number.isFinite(x)&&x>0;
 const points=dataset.points.filter(p=>good(p.bytes)&&good(p.n)&&good(value(p,'p50'))&&good(value(p,'p95'))&&good(p.bw));
 const pairList=uniq(['npu0>npu1','npu1>npu0','ddr>npu0','npu0>ddr','ddr>npu1','npu1>ddr',...points.flatMap(p=>[pairOf(p),p.dst+'>'+p.src])]);
 const order=x=>({urma:0,ubmem:1,baseline:2})[x]??3;
 const rows=points.slice().sort((a,b)=>pairList.indexOf(pairOf(a))-pairList.indexOf(pairOf(b))||a.bytes-b.bytes||order(a.mode)-order(b.mode)||key(a).localeCompare(key(b)));
 const sizes=uniq([...(dataset.sizes||[]).filter(good),...rows.map(p=>p.bytes)]).sort((a,b)=>a-b);
 if(!rows.length){root.innerHTML='<div class="lab-card">尚无通过校验的采样点。</div>';return}
 const seriesKeys=uniq(rows.map(key)).sort((a,b)=>{
  const [ma,ka,oa]=a.split('|'),[mb,kb,ob]=b.split('|');
  return order(ma)-order(mb)||Number(kb==='aiv16')-Number(ka==='aiv16')||Number(ob==='WRITE')-Number(oa==='WRITE')||ka.localeCompare(kb)
 });
 const series=seriesKeys.map(id=>{
   const a=rows.find(p=>key(p)===id);
   return {id,mode:a.mode,tag:a.op,method:a.method,name:method(a.method).name||a.method,
    color:a.mode==='urma'?(a.op==='READ'&&a.method==='hixl'?'#8148b2':'#0066cc'):(a.method==='aiv16'?'#008369':'#b9520d'),type:a.mode==='urma'?(a.op==='READ'&&a.method==='hixl'?2:0):(a.method==='aiv16'?1:3)}
 });
 const pointIndex=new Map(rows.map(p=>[[pairOf(p),p.bytes,key(p)].join('/'),p]));
 const lookup=(s,bytes)=>pointIndex.get([pair,bytes,s.id].join('/'));
 const coverage=k=>uniq(rows.filter(p=>pairOf(p)===k&&p.mode!=='baseline').map(p=>p.mode)).length;
 let pair=pairList.slice().sort((a,b)=>coverage(b)-coverage(a)||Number(rows.some(p=>pairOf(p)===b))-Number(rows.some(p=>pairOf(p)===a)))[0],idx=Math.max(0,sizes.indexOf(1048576)),latency='p50',hide=new Set(),allRows=false;
 const officialBench='https://gitcode.com/cann/hixl/blob/1cdc56e1cc2cc477cd62ac114741ef2cd282dfed/benchmarks/README.md';
 const officialRunner='https://gitcode.com/cann/hixl/blob/1cdc56e1cc2cc477cd62ac114741ef2cd282dfed/benchmarks/comm_benchmark/common/client_runner.cc';
 const perfParams=['27','28'].includes(arrival)?new URLSearchParams('perfRoute=npu0-npu1&bytes=1048576'):new URL(location.href).searchParams;
 const wantPath=(perfParams.get('perfRoute')||'').replace('-', '>');
 const wantSize=Number(perfParams.get('bytes'));
 if(pairList.includes(wantPath)&&rows.some(p=>pairOf(p)===wantPath)){
  pair=wantPath;
  if(sizes.includes(wantSize))idx=sizes.indexOf(wantSize)
 }
 const current=()=>series.filter(s=>sizes.some(b=>lookup(s,b)));
 if(!current().some(s=>lookup(s,sizes[idx])))idx=sizes.indexOf(rows.find(p=>pairOf(p)===pair).bytes);
 const name=s=>group(s.mode)+(s.tag?' · '+s.tag:'');
 const dot=s=>`<i aria-hidden="true" class="am-dot d${s.type}" style="--am:${s.color}"></i>`;
 const title=s=>name(s)+' · '+s.name;
 const css=`<style>
 .am{font-variant-numeric:tabular-nums;--am-grid:#e4e7ee}
 .am .am-tools,.am .am-row,.am .am-switch,.am .am-legend,.am .am-v{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
 .am .am-tools,.am .am-row,.am .am-v{justify-content:space-between}
 .am .am-tools{margin:0 0 14px;scroll-margin-top:65px}
 .am .am-tools label{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--muted)}
 .am .am-tools select{font-size:15px;min-height:40px;padding-block:8px}
 .am .am-tools button.am-arrow{font:400 21px/1 var(--sans);height:40px;min-width:40px;padding:0 9px}
 .am #am-flip{background:#e4e4e8;border-color:transparent}
 .am .am-options{gap:4px}
 .am .am-options label{margin-right:4px}
 .am .am-switch button:disabled{opacity:.36}
 .am .am-info{color:var(--muted);font-size:14px}
 .am .am-info .lab-evidence{margin-right:5px}
 .am .am-headline{font:600 20px/1.35 var(--display);letter-spacing:-.025em}
 .am .am-legend{gap:6px 14px;margin-top:12px}
 .am .am-series{display:flex;align-items:center;gap:6px;font:500 14px/1.45 var(--sans);min-height:30px;max-width:100%}
 .am .am-series span{white-space:nowrap}
 .am .am-series input{margin:0 4px 0 0;width:16px;height:16px}
 .am .am-legend label{cursor:pointer}
 .am .am-legend label.off{opacity:.62}
 .am .am-dot{display:inline-block;flex:none;width:10px;height:10px;background:var(--am);border:1px solid white;outline:1px solid var(--am);border-radius:50%;margin:0 3px}
 .am .am-dot.d1,.am .am-dot.d3{border-radius:1px}
 .am .am-dot.d1{transform:rotate(45deg);width:9px;height:9px}
 .am .am-dot.d2{background:white;border:2px solid var(--am);outline:none;width:11px;height:11px}
 .am .am-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:14px 0}
 .am .am-chart{padding:18px 20px}
 .am .am-chart .am-row{min-height:38px;gap:6px}
 .am .am-chart h2{margin:0;font-size:19px}
 .am .am-chart h2 small{font-weight:400;letter-spacing:0}
 .am .am-chart .lab-seg button{padding:5px 13px;min-height:28px}
 .am .am-chart .lab-seg{border-radius:10px}
 .am .am-plot{position:relative;height:clamp(184px,24vh,258px);margin:27px 22px 43px 56px;isolation:isolate}
 .am .am-plot svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
 .am .am-gridline{position:absolute;inset-inline:0;height:0;border-top:1px dashed var(--am-grid);pointer-events:none}
 .am .am-gridline.zero{border-top:1px solid #cccfd8}
 .am .am-gridline span{position:absolute;right:calc(100% + 13px);top:-1px;transform:translateY(-50%);font-size:12px;color:var(--muted);white-space:nowrap}
 .am .am-x{position:absolute;top:calc(100% + 9px);font-size:11px;line-height:1.3;white-space:nowrap;color:var(--muted);transform:translateX(-50%)}
 .am .am-plot .am-dot{position:absolute;margin:-5px 0 0 -5px;pointer-events:none;width:9px;height:9px}
 .am .am-plot .am-dot.d1{width:8px;height:8px;margin:-4px 0 0 -4px}
 .am .am-plot .am-dot.pick{box-shadow:0 0 0 5px color-mix(in srgb,var(--am) 14%,transparent);z-index:1;scale:1.28}
 .am .am-cursor{position:absolute;top:-4px;bottom:-4px;border-left:1px dashed #68727d;pointer-events:none}
 .am .am-plot .am-pick{position:absolute;top:-8px;bottom:-22px;border:0;min-height:0;background:none;padding:0;z-index:2;border-radius:7px;transition:none}
 .am .am-plot .am-pick:hover{background:#0066cc0a}
 .am .am-plot .am-pick:active{transform:none}
 .am .am-v{font-size:14px;gap:6px;min-height:44px;border-top:1px solid var(--rule);padding:5px 0}
 .am .am-v strong{font:600 21px/1.2 var(--display);font-variant-numeric:tabular-nums;letter-spacing:-.024em;white-space:nowrap}
 .am .am-v strong small{font:400 13px var(--sans);color:var(--muted);letter-spacing:0}
 .am .am-v .am-series{flex:1;min-width:0}
 .am .am-v .am-series span{white-space:normal}
 .am .am-v .am-series small{font-size:13px}
 .am p.am-help{color:var(--muted);font-size:14px;margin:8px 0}
 .am .am-missing{padding:9px 13px;color:#795011;background:#fff3df;font-size:14px;line-height:1.5;border-radius:10px;margin-top:10px}
 .am .am-empty{font-size:16px;color:var(--muted);padding:65px 0;text-align:center}
 .am .am-source{margin:14px 0}
 .am .am-source li{line-height:1.55;font-size:15px;margin-block:6px}
 .am .am-source ul{margin:9px 0 0;padding-left:21px}
 .am .am-source details summary{font-size:15px;margin:0;padding-block:4px}
 .am .am-source details+details{margin-top:12px;padding-top:12px;border-top:1px solid var(--rule)}
 .am .am-table{overflow:auto;max-height:430px;scroll-padding-top:44px;border:1px solid var(--rule);border-radius:12px;margin-top:10px}
 .am .am-table table{width:100%;font-size:14px;border-collapse:separate;border-spacing:0;white-space:nowrap}
 .am .am-table :is(td,th){text-align:right;width:auto;color:var(--ink);font-weight:400;padding:9px 12px;line-height:1.45}
 .am .am-table th{font-weight:500;position:sticky;top:0;z-index:1;background:var(--soft)}
 .am .am-table :is(td,th):first-child,.am .am-table :is(td,th):nth-child(2){text-align:left}
 .am .am-table tr.now td{background:#eaf3ff}
 .am .am-table td button{color:var(--blue);border:0;padding:0;min-height:25px;background:none;border-radius:3px;font-size:14px}
 .am .am-table td button:hover{text-decoration:underline}
 .am .am-table .am-dot{margin-right:7px}
 .am .am-tabbar{margin-top:8px}
 .am .am-tabbar label{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:14px}
 .am .am-tabbar input{width:16px;height:16px}
 @media(max-width:990px){
  .am .am-chart{padding:16px}.am .am-grid{gap:12px}
  .am .am-tools{justify-content:flex-start}.am .am-tools .am-info{flex-basis:100%}
  .am .am-chart h2{font-size:17px}.am .am-chart .lab-seg button{padding-inline:10px}
  .am .am-chart .am-plot{margin-inline:52px 19px}.am .am-x{font-size:11px}
  .am .am-v strong{font-size:19px}
 }
 @media(max-width:790px){
  .am .am-grid{grid-template-columns:minmax(0,1fr)}.am .am-plot{height:184px}
 }
 @media(max-width:640px){
  .am .am-chart{padding:14px}.am .am-chart .am-plot{margin:20px 18px 38px 48px}
  .am .am-grid{gap:10px;margin:10px 0}
  .am .am-tools{margin-bottom:10px;gap:8px}.am .am-tools .am-switch{gap:5px;max-width:100%}
  .am .am-tools label{min-width:0;gap:4px;font-size:13px}
  .am .am-tools #am-pair{min-width:0;width:100%;padding-inline:7px;font-size:14px}
  .am .am-tools select{padding:7px 12px;font-size:14px}
  .am .am-route{width:100%}.am .am-route label{flex:1}
  .am .am-route label span{display:none}
  .am .am-headline{font-size:17px}
  .am .am-legend{gap:0 12px;margin-top:6px}
  .am .am-options{flex:1}.am .am-series{font-size:13px;gap:5px}.am .am-legend .am-series small{font-size:12px}
  .am .am-info,.am p.am-help,.am .am-source li{font-size:13px}
  .am .am-table :is(td,th){padding:7px 10px;font-size:13px}
 }
 @media(max-width:370px){
  .am .am-chart{padding:11px}.am .am-v strong{font-size:18px}
  .am .am-chart .lab-seg button{font-size:12px;padding-inline:8px}
  .am .am-xs{display:none}.am .am-chart h2 small{font-size:12px}
  .am .am-plot{height:165px}
 }
 </style>`;

 const x=i=>sizes.length<2?50:100*Math.log(sizes[i]/sizes[0])/Math.log(sizes.at(-1)/sizes[0]);
 const asPercentage=x=>x.toFixed(4)+'%';
 const keyColor=(s,meta=false)=>`<span class="am-series">${dot(s)}<span>${html(name(s))}${meta?`<small>　${html(s.name)}</small>`:''}</span></span>`;
 function autoShow(){
  hide=new Set();
  const available=current();
  for(const id of uniq(available.map(s=>s.mode+'|'+s.method))){
   const peers=available.filter(s=>s.mode+'|'+s.method===id);
   if(peers.length<2)continue;
   const score=s=>sizes.filter(b=>lookup(s,b)).length*2+(s.tag==='WRITE'?1:0);
   peers.sort((a,b)=>score(b)-score(a)).slice(1).forEach(s=>hide.add(s.id))
  }
 }
 autoShow();
 function scale(values,metric){
  if(!values.length)return null;
  const min=Math.min(...values),max=Math.max(...values);
  let bounds=[0],ratio;
  if(metric!=='bw'&&max/min>24){
   // 对数轴保留较短请求的可见性，标明非线性刻度。
   const lo=Math.floor(Math.log10(min)),hi=Math.ceil(Math.log10(max));
   const every=Math.ceil((hi-lo)/5);
   bounds=[10**lo];for(let i=lo+every;i<=hi;i+=every)bounds.push(10**i);
   if(bounds.at(-1)<max)bounds.push(10**hi);
   ratio=v=>Math.log10(v/bounds[0])/Math.log10(bounds.at(-1)/bounds[0]);
  }else{
   const unit=10**Math.floor(Math.log10(max/4));
   const step=unit*([1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*unit*4>=max)||10);
   bounds=[0,1,2,3,4].map(t=>t*step);ratio=v=>v/bounds.at(-1)
  }
  return {log:bounds[0]>0,bounds,y:v=>asPercentage(100*(1-ratio(v))),pos:v=>Number((210*(1-ratio(v))).toFixed(3))}
 }
 const visible=()=>current().filter(s=>!hide.has(s.id));
 const units=k=>k==='bw'?'GB/s':'μs';
 const metricName=k=>k==='bw'?'有效带宽':(official?'平均耗时':'单次 '+k.toUpperCase()+' 延迟');
 const chip=(p,k)=>p?`${num(value(p,k))} <small>${units(k)}</small>`:'<small>无实测点</small>';
 function chart(k,shown){
  const bw=k==='bw',title=bw?'有效带宽':(official?'平均耗时':'单次延迟');
  const axis=scale(shown.flatMap(s=>sizes.map(b=>{const p=lookup(s,b);return p?value(p,k):null})).filter(good),k);
  const tabbar=bw?(official?'<small>按官方平均耗时换算</small>':'<small>按 P50 耗时换算</small>'):(official?'<small>官方 runner 平均耗时</small>':`<div class="lab-seg" role="group" aria-label="延迟分位数">${['p50','p95'].map(v=>`<button data-am-lat="${v}" aria-pressed="${latency===v}">${v.toUpperCase()}</button>`).join('')}</div>`);
  const cap=`<div class="am-row"><h2>${title} <small>${units(k)}${axis?.log?' · 对数轴':''}</small></h2>${tabbar}</div>`;
  if(!axis)return `<div class="lab-card am-chart">${cap}<div class="am-empty">没有可绘制的采样点</div></div>`;
  const labels=axis.bounds.map(v=>`<div class="am-gridline ${v===axis.bounds[0]?'zero':''}" style="top:${axis.y(v)}"><span>${Number(v.toPrecision(4))}</span></div>`).join('');
  const n=sizes.length;
  const steps=uniq([0,...Array.from({length:4},(_,i)=>Math.round((i+1)*(n-1)/5)),n-1]);
  const mini=uniq([0,Math.round((n-1)/2),n-1]);
  const ticks=uniq([...steps,...mini]).map(j=>`<span class="am-x ${steps.includes(j)?'am-wide':''} ${mini.includes(j)?'am-narrow':''}" style="left:${asPercentage(x(j))}">${size(sizes[j])}</span>`).join('');
  let lines='',marks='';
  for(const s of shown){
   let path='',join=false;
   sizes.forEach((b,i)=>{
    const p=lookup(s,b);
    if(!p){join=false;return}
    path+=(join?' L':' M')+(10*x(i)).toFixed(3)+' '+axis.pos(value(p,k));join=true;
    marks+=`<i aria-hidden="true" class="am-dot d${s.type} ${idx===i?'pick':''}" data-am-dot="${i}" style="--am:${s.color};left:${asPercentage(x(i))};top:${axis.y(value(p,k))}"></i>`
   });
   lines+=`<path d="${path}" stroke="${s.color}" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`
  }
  const targets=sizes.map((b,i)=>{
   const left=i?(x(i-1)+x(i))/2:0,right=i===n-1?100:(x(i)+x(i+1))/2;
   const label=metricName(k)+' · '+size(b)+'　'+shown.map(s=>titleForPoint(s,b,k)).join('，');
   return `<button type="button" class="am-pick" data-am-idx="${i}" aria-pressed="${i===idx}" aria-label="${html(label)}" title="${html(label)}" tabindex="${i===idx?0:-1}" style="left:calc(${asPercentage(left)} - ${i===0?8:0}px);width:calc(${asPercentage(right-left)} + ${(i===0?8:0)+(i===n-1?8:0)}px)"></button>`
  }).join('');
  const values=shown.map((s,i)=>`<div class="am-v">${keyColor(s,true)}<strong data-am-val="${i}">${chip(lookup(s,sizes[idx]),k)}</strong></div>`).join('');
  return `<div class="lab-card am-chart" data-am-graph="${k}">${cap}<div class="am-plot" role="group" aria-label="${title}，用左右方向键切换数据量">${labels}${ticks}<span class="am-size-stamp" aria-hidden="true"></span><i class="am-cursor" style="left:${asPercentage(x(idx))}"></i><svg viewBox="0 0 1000 210" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${marks}${targets}</div>${values}</div>`
 }
 function titleForPoint(s,b,k){
  const p=lookup(s,b);return title(s)+' '+(p?num(value(p,k))+' '+units(k):'无实测点')
 }
 function renderTable(){
   const choose=rows.filter(p=>allRows||pairOf(p)===pair);
   const fields=official?['block_size','transfer_size','测量方式','操作','N','平均耗时 (μs)','descriptor 批量','有效带宽 (GB/s)']:['数据量','测量方式','操作','N','P50 (μs)','P95 (μs)','有效带宽 (GB/s)'];
   if(allRows)fields.unshift('数据通路');
   const body=choose.map((p,i)=>{
    const s=series.find(t=>t.id===key(p)),b=p.bytes;
    return `<tr data-am-row="${i}" class="${b===sizes[idx]&&pairOf(p)===pair?'now':''}">
    ${allRows?`<td>${html(pathLabel(pairOf(p)))}</td>`:''}
    <td><button data-am-view="${rows.indexOf(p)}" aria-label="查看${html(pathLabel(pairOf(p)))}，${size(b)}，${html(title(s))}">${size(b)}</button></td>
    ${official?`<td>${size(transferSizeFor(p))}</td>`:''}<td>${dot(s)}${html(group(p.mode))} · ${html(s.name)}</td><td>${html(p.op)}</td>
    <td>${p.n}</td>${official?`<td>${num(value(p,'p50'))}</td><td>${p.descriptorBatch??'—'}</td>`:`<td>${p.p50}</td><td>${p.p95}</td>`}<td>${Number(p.bw.toPrecision(6))}</td></tr>`
   }).join('');
   q('.am-data').innerHTML=`<div class="am-row am-tabbar"><label><input id="am-all" type="checkbox" ${allRows?'checked':''}>显示全部通路</label><button class="lab-plain" data-am-export="table">导出表格 CSV ↓</button></div>
    <p class="am-help">仅列出通过校验的点，包含图中未勾选的系列。点数据量可在图中定位。</p>
    ${choose.length?`<div class="am-table" role="region" aria-label="实测数据表，可横向滚动" tabindex="0"><table><thead><tr>${fields.map(f=>`<th scope="col">${f}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`:'<p>此方向暂无采样记录。</p>'}`
 }
 function exportCSV(fromTable){
  const select=rows.filter(p=>!fromTable||allRows||pairOf(p)===pair);
  const quote=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';
  const content=(official?[['date','profile','src','dst','block_size','transfer_size','mode','method','name','op','n','avg_latency_us','descriptor_batch','bandwidth_GB_s'],...select.map(p=>[dataset.date,dataset.profile||'batch',p.src,p.dst,p.bytes,transferSizeFor(p),p.mode,p.method,method(p.method).name||p.method,p.op,p.n,value(p,'p50'),p.descriptorBatch??'',p.bw])]:[['date','src','dst','bytes','mode','method','name','op','n','p50_us','p95_us','bandwidth_GB_s'],...select.map(p=>[dataset.date,p.src,p.dst,p.bytes,p.mode,p.method,method(p.method).name||p.method,p.op,p.n,p.p50,p.p95,p.bw])]).map(row=>row.map(quote).join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF'+content],{type:'text/csv;charset=utf-8'}));
  a.download='a5-'+(official?(officialSingle?'official-single-':'official-batch-'):'')+(fromTable&&!allRows?pair.replace('>','-'):'all')+'.csv';
  root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }

 function highlight(i){
  idx=Math.max(0,Math.min(sizes.length-1,i));
  const bytes=sizes[idx],shown=visible();
  q('#am-size').value=String(bytes);
  q('#am-prev').disabled=idx===0;q('#am-next').disabled=idx===sizes.length-1;
  q('.am-headline').textContent=pathLabel(pair)+'　·　'+size(bytes);
  root.querySelectorAll('[data-am-graph]').forEach(graph=>{
    const k=graph.dataset.amGraph;
    const xat=asPercentage(x(idx));
    graph.querySelector('.am-cursor').style.left=xat;
    const stamp=graph.querySelector('.am-size-stamp');
    stamp.style.left=xat;stamp.textContent=size(bytes);
    graph.querySelectorAll('.am-x').forEach(mark=>{
     const distance=Math.abs(parseFloat(mark.style.left)-x(idx));
     mark.style.visibility=distance*stamp.parentNode.clientWidth/100<53?'hidden':'visible'
    });
    graph.querySelectorAll('[data-am-idx]').forEach(btn=>{const active=+btn.dataset.amIdx===idx;btn.setAttribute('aria-pressed',String(active));btn.tabIndex=active?0:-1});
    graph.querySelectorAll('[data-am-dot]').forEach(n=>n.classList.toggle('pick',+n.dataset.amDot===idx));
    graph.querySelectorAll('[data-am-val]').forEach(node=>node.innerHTML=chip(lookup(shown[+node.dataset.amVal],bytes),k))
  });
  const records=shown.map(s=>lookup(s,bytes)).filter(Boolean);
  const counts=uniq(records.map(p=>p.n));
  const report=counts.length===1?'每点 '+counts[0]+' 次':records.map(p=>group(p.mode)+' · '+method(p.method).name+' '+p.n+' 次').join('，');
  q('.am-summary').textContent=shown.some(s=>s.method==='aiv16')?'多核配置实际使用 '+Math.min(16,bytes/32)+' 个 AIV':report;
  const missing=['urma','ubmem'].filter(m=>!current().some(s=>s.mode===m)).map(group);
  const status=missing.length?missing.join('、')+' 在此方向暂无可用的实测数据。':'';
  const unavailable=shown.filter(s=>!lookup(s,bytes));
  const notice=status+(unavailable.length?'当前数据量下，'+unavailable.map(title).join('、')+' 无实测点。':'');
  q('.am-missing').hidden=!notice;q('.am-missing').textContent=notice;
  const table=rows.filter(p=>allRows||pairOf(p)===pair);
  root.querySelectorAll('[data-am-row]').forEach(tr=>{const p=table[+tr.dataset.amRow];tr.classList.toggle('now',pairOf(p)===pair&&p.bytes===bytes)});
 }
 function render(){
  const available=current(),shown=visible();
  const tableOpen=q('.am-full')?.open||false;
  const detailsOpen=q('.am-method')?.open??ui.advanced;
  const legend=available.map(s=>`<label class="am-series ${hide.has(s.id)?'off':''}"><input type="checkbox" style="accent-color:${s.color}" data-am-line="${series.indexOf(s)}" ${hide.has(s.id)?'':'checked'} ${shown.length===1&&!hide.has(s.id)?'disabled':''}>${dot(s)}<span>${html(name(s))}</span><small>${html(s.name)}</small></label>`).join('');
  const desc=uniq((available.length?available:series).map(s=>s.method)).map(k=>{
   const def=method(k);return `<li><b>${html(def.name||k)}</b>　${html(def.description||'')}</li>`
  }).join('');
  const notes=dataset.notes||[];
  const [src,dst]=pair.split('>');
  const host=src==='ddr'||dst==='ddr';
  const start=x=>label(x).split(' HBM')[0];
  const flow=host?
   '主机发起 URMA '+(src==='ddr'?'写入':'读取')+'，'+start(src==='ddr'?dst:src)+' 上的 AIV 则通过映射'+(src==='ddr'?'读取':'写入')+'主机 DDR。':
   '同一份数据可以由 '+start(src)+' 主动写入（WRITE），也可以由 '+start(dst)+' 发起读取（READ）。';
  const bench='https://github.com/MrMC-Sqz/ascend-a5-guide/';
  root.innerHTML=css+`<style>
    .am .am-x:not(.am-wide){display:none}
    @media(max-width:1000px) and (min-width:791px),(max-width:450px){
      .am .am-x.am-wide{display:none}.am .am-x.am-narrow{display:block}
    }
    .am .am-options{flex-wrap:nowrap}
    .am .am-source a{font-size:14px}.am .am-source .am-bench{margin-top:10px}
    .am .am-source .am-bench a{display:inline-flex;align-items:center;min-height:34px}
    .am .am-tools button.am-download{font-size:14px;padding-inline:8px}
    .am .am-summary{color:var(--muted);font-size:14px}
    .am .am-terms{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 16px;padding:12px 14px;border:1px solid var(--rule);border-radius:13px;background:var(--soft)}
    .am .am-term{display:flex;flex-direction:column;gap:3px;min-width:0}
    .am .am-term b{font:600 12px var(--code);color:var(--ink)}
    .am .am-term span{font-size:13px;color:var(--muted);line-height:1.4}
    .am .am-term-note{grid-column:1/-1;margin:2px 0 0;color:var(--ink);font-size:13px;line-height:1.45}
    .am .am-chart .am-v small{font-size:13px}
    .am .am-size-stamp{position:absolute;top:calc(100% + 5px);line-height:20px;font-size:11px;border-radius:6px;background:#1d1d1f;padding:1px 5px;white-space:nowrap;color:#fff;transform:translateX(-50%);pointer-events:none}
    .am .am-series small{overflow-wrap:anywhere}
    .am .am-table td .am-dot{margin-left:1px}
    @media(max-width:620px){.am .am-terms{grid-template-columns:1fr;gap:8px}.am .am-term-note{grid-column:auto}}
    @media(max-width:420px){.am .am-chart .am-v .am-series small{font-size:12px;display:block;line-height:1.3;text-indent:-1em}.am .am-v .am-series span{line-height:1.4}.am .am-v{min-height:48px}.am .am-chart .am-v strong{font-size:18px}.am .am-chart .am-v strong small{font-size:12px}}
  </style><div class="am">
  <div class="am-tools">
   <div class="am-switch am-route"><label><span>数据通路</span><select id="am-pair" aria-label="选择实测数据通路">${pairList.map(k=>`<option value="${html(k)}" ${pair===k?'selected':''}>${html(pathLabel(k))}${rows.some(p=>pairOf(p)===k)?'':' · 暂无数据'}</option>`).join('')}</select></label><button id="am-flip" class="am-arrow" aria-label="交换数据方向" title="交换方向">⇄</button></div>
   <div class="am-switch am-options"><button class="am-arrow" id="am-prev" aria-label="上一档数据量">‹</button>
    <label><select id="am-size" aria-label="每次传输的数据量">${sizes.map(b=>`<option value="${b}" ${b===sizes[idx]?'selected':''}>${size(b)}</option>`).join('')}</select></label>
    <button class="am-arrow" id="am-next" aria-label="下一档数据量">›</button></div>
   <button class="lab-plain am-download" data-am-export="all">导出全部 CSV ↓</button>
   <div class="am-info">${ui.evidence('实机验证')} 昇腾 950DT · ${html(dataset.date)}${official?' · '+officialLabel:''}</div>
  </div>
  ${official?`<div class="am-terms" aria-label="官方 benchmark 三个尺寸概念"><div class="am-term"><b>block_size</b><span>单个 TransferOpDesc 搬运的字节数</span></div><div class="am-term"><b>transfer_size</b><span>${officialSingle?'每次 TransferSync 的总量等于 block_size':'每次 TransferSync 的总量固定为 1 GiB'}</span></div><div class="am-term"><b>descriptor 批量</b><span>${officialSingle?'固定为 1':'transfer_size ÷ block_size'}</span></div><p class="am-term-note">${officialSingle?'当前是单 descriptor 对照，每个 block_size 都单独发起一次 TransferSync。':'当前是批量官方口径，横轴是每个 descriptor 的 block_size，整次 TransferSync 会批量提交多个 descriptor。'}</p></div>`:''}
  <div class="am-row" aria-live="polite" aria-atomic="true"><div class="am-headline"></div><div class="am-summary"></div></div>
  ${available.length?`<div class="am-legend" role="group" aria-label="勾选要对比的测量方式">${legend}</div>`:''}
  <div class="am-missing" role="status" hidden></div>
  ${shown.length?`<div class="am-grid">${chart('bw',shown)}${chart(latency,shown)}</div>
  <p class="am-help"><b>谁在发起？</b>　${flow}${host||official?'':'UBMem 跨卡读在 64 KiB 校验失败，两方向均只展示已通过校验的跨卡写。'}</p>`:''}
  <p class="am-help">点曲线或用左右键选择数据量。${official?(officialSingle?'单 descriptor 对照每个 block_size 档位运行 5 次，transfer_size 与 block_size 相同，descriptor 批量固定为 1。':'批量官方口径每个 block_size 档位运行 5 次，transfer_size 固定为 1 GiB，descriptor 批量等于 transfer_size ÷ block_size。'): 'P50 是中位数，P95 反映较慢请求的耗时。'}${official?'有效带宽按该 profile 的一次 TransferSync 总量换算。':'有效带宽按传输字节数 ÷ P50 微秒数 ÷ 1,000 计算。'}单位为十进制 GB/s。不同实现的提交和等待开销会影响结果。</p>
  <div class="lab-card am-source">
    <details ${detailsOpen?'open':''} class="am-method"><summary>怎样测量 · 方法与边界</summary>
    <ul>${desc}${(Array.isArray(notes)?notes:[notes]).map(note=>`<li>${html(note)}</li>`).join('')}</ul>
    <p class="am-help">箭头表示数据流向。WRITE 由写入方发起，READ 由读取方发起。表中的 N 是单个数据点参与统计的次数。</p></details>
    <details ${tableOpen?'open':''} class="am-full"><summary>查看完整数据表 · 当前通路 ${rows.filter(p=>pairOf(p)===pair).length} 条</summary><div class="am-data"></div></details>
    <div class="lab-bar am-bench"><a target="_blank" rel="noopener" href="${bench}tree/main/bench">测试程序与复现说明 ↗</a><a target="_blank" rel="noopener" href="${bench}blob/main/bench/samples.csv">逐次采样 CSV ↗</a>${official?`<a target="_blank" rel="noopener" href="${officialBench}">官方 benchmark README ↗</a><a target="_blank" rel="noopener" href="${officialRunner}#L461">官方 descriptor / TransferSync ↗</a>`:''}</div>
  </div></div>`;
  renderTable();highlight(idx)
 }
 function setPair(k){pair=k;autoShow();render()}
 root.onchange=e=>{
  const b=e.target;
  if(b.id==='am-pair'){setPair(b.value);q('#am-pair').focus({preventScroll:true})}
  if(b.id==='am-size')highlight(sizes.indexOf(+b.value));
  if(b.id==='am-all'){allRows=b.checked;renderTable();highlight(idx);q('#am-all').focus({preventScroll:true})}
  if(b.dataset.amLine!=null){
   const id=series[+b.dataset.amLine].id;
   if(b.checked)hide.delete(id);else if(visible().length>1)hide.add(id);
   render();q('[data-am-line="'+b.dataset.amLine+'"]')?.focus({preventScroll:true})
  }
 };
 root.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const {amLat,amIdx,amView,amExport}=b.dataset;
  if(amExport)return exportCSV(amExport==='table');
  if(amLat){
   const details=q('.am-method')?.open;latency=amLat;render();
   q('.am-method').open=details;q('[data-am-lat="'+amLat+'"]').focus({preventScroll:true})
  }
  if(b.id==='am-flip'){setPair(pair.split('>').reverse().join('>'));q('#am-flip').focus({preventScroll:true})}
  if(b.id==='am-prev'||b.id==='am-next')highlight(idx+(b.id==='am-prev'?-1:1));
  if(amIdx!=null)highlight(+amIdx);
  if(amView!=null){
   const p=rows[+amView];if(pair!==pairOf(p)){pair=pairOf(p);autoShow()}
   hide.delete(key(p));idx=sizes.indexOf(p.bytes);render();
   q('.am-tools').scrollIntoView({block:'start'});q('[data-am-idx="'+idx+'"]')?.focus({preventScroll:true})
  }
 };
 root.onkeydown=e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||e.target.matches('input,select')||e.target.closest('.am-table'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();const graph=e.target.closest('.am-chart');
    highlight(idx+(e.key==='ArrowLeft'?-1:1));
    graph?.querySelector('[data-am-idx="'+idx+'"]')?.focus({preventScroll:true})
  }
 };
 // 缩放窗口后重新判定哪些刻度有足够空间，防止选中的标签遮挡相邻数值。
 if(typeof ResizeObserver!=='undefined'){
  const observer=new ResizeObserver(()=>{if(q('#am-size')&&root.isConnected)highlight(idx)});
  observer.observe(root);ui.cleanup?.(()=>observer.disconnect());
 }
 ui.refresh(()=>{q('.am-method').open=ui.advanced;highlight(idx)});render();

}



register('performance',(root,ui)=>{
 const url=new URL(location.href);
 const views={},modes=['real','official','single','sim'];
 let selected;
 root.innerHTML=`<style>
 #performance{scroll-margin-top:280px}
 .am .am-headline{scroll-margin-top:75px}
 @media(max-width:640px){
  #performance .am .am-legend{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px}
  .am .am-legend .am-series{display:grid;grid-template-columns:18px 12px 1fr;gap:0 4px;padding-block:2px}
  .am .am-legend .am-series input{grid-row:1/3}
  .am .am-legend .am-series small{grid-column:3}
  .am .am-legend .am-series:not(.off){color:var(--ink)}
  .am .am-legend .am-series span{white-space:normal}
  .am .am-headline{display:none}
  .am .am-summary{margin:-6px 0 0;font-size:13px}
  .am .am-tools .am-info{display:flex;align-items:center;gap:4px}
 }
 .pf-mode{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 16px;margin:0 0 16px;padding-bottom:14px;border-bottom:1px solid var(--rule)}
 .pf-mode .lab-seg button{padding:8px 22px;font-size:15px}
 .pf-mode span{color:var(--muted);font-size:14px;line-height:1.5}
 @media(max-width:680px){.pf-mode .lab-seg{width:100%}.pf-mode .lab-seg button{padding-inline:10px;font-size:13px}.pf-mode span{font-size:13px}.pf-mode{margin-bottom:12px;padding-bottom:10px}}
 </style><div class="pf-mode"><div class="lab-seg" role="group" aria-label="性能数据来源"><button data-perf-view="real">实测数据</button><button data-perf-view="official">官方批量</button><button data-perf-view="single">单 descriptor 对照</button><button data-perf-view="sim">模拟数据</button></div><span aria-live="polite"></span></div>`;
 function change(mode){
   if(mode===selected)return;
   if(selected){
     const prev=views[selected];
     prev.pause?.();prev.node.remove();
   }
   selected=mode;
   const real=mode==='real',official=mode==='official',single=mode==='single';
   root.querySelectorAll('[data-perf-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.perfView===mode)));
   root.querySelector('.pf-mode span').textContent=real?'6 个方向 · 11 档数据量 · 每档预热 8 次，计时 101 次':official?'官方 HIXL UB 批量 · block_size 是 descriptor 大小 · transfer_size=1 GiB · batch=transfer_size/block_size · loops=5':single?'官方 HIXL UB 单 descriptor · transfer_size=block_size · descriptor_batch=1 · loops=5':'教学模型 · 用假设的速率和延迟模拟任务重叠';
   $('#lab-lead').textContent=real?'对比 URMA 和 UBMem 搬运同一份数据的耗时。':official?'官方 HIXL 批量口径。横轴是 block_size，整次 TransferSync 搬运 1 GiB。':single?'官方 HIXL 单 descriptor 对照。横轴同时是 block_size 和 transfer_size，每次 TransferSync 只有 1 个 descriptor。':'调整分块、核数和队列深度，观察计算、搬运和通信能否重叠。';
   if(!views[mode]){
     const view=views[mode]={node:document.createElement('div')};
     root.append(view.node);
     const ctx={...ui,get advanced(){return ui.advanced},refresh:fn=>{view.refresh=fn},pause:fn=>{view.pause=fn}};
     if(real||official||single)measuredLab(view.node,ctx,official?officialDataset:single?officialSingleDataset:dataset);
     else simulationLab(view.node,ctx);
   }else{
     root.append(views[mode].node);
     views[mode].refresh?.()
   }
 }
 root.querySelector('.pf-mode').onclick=e=>{
   const mode=e.target.closest('button')?.dataset.perfView;
   if(!modes.includes(mode))return;
   change(mode);
   if(location.protocol!=='file:'){
     const link=new URL(location.href);
     if(mode==='sim')link.searchParams.set('view','sim');else if(mode==='official')link.searchParams.set('view','official');else if(mode==='single')link.searchParams.set('view','single');else link.searchParams.delete('view');
     history.replaceState(history.state,'',link)
   }
 };
 ui.refresh(()=>views[selected].refresh?.());
 change(!arrival&&url.searchParams.get('view')==='sim'?'sim':!arrival&&url.searchParams.get('view')==='official'?'official':!arrival&&url.searchParams.get('view')==='single'?'single':'real')
});


// 控制与执行分开看。每条演示取一个明确的接口或实现分支。
function engineRoles(root,ui){
 const cann=(repo,rev)=>'https://gitcode.com/cann/'+repo+'/blob/'+rev+'/';
 const comm=cann('hcomm','69d1749bc65143ef35a8385f28495501b015d6cb');
 const coll=cann('hccl','cd92b3145ea145919ec3df6ea3b8c45f413d7842')+'src/ops/all_reduce/';
 const driver=cann('driver','44955dd9fd6c151f9ddf03613756b9387b7bc1fa')+'src/ascend_hal/svm/v3/';
 const udma=cann('shmem','21f679339e8f940a7bd662eaddcc59c5101969b0')+'src/device/gm2gm/engine/shmem_device_udma.hpp';
 const bench='https://github.com/MrMC-Sqz/ascend-a5-guide/blob/839814f4cd0431ef5ad277c4fc1bd045286b6267/bench/mapped_bench.asc';
 const aicpu=comm+'docs/zh/comm_op_dev_guide/aicpu_comm_op_dev/';
 const ub=comm+'src/legacy/ascend950/unified_platform/resource/';
 const jetty=driver+'urma_adapt/urma_jetty/svm_urma_jetty.c';
 const ccu=coll+'algorithm/template/ccu/';
 const ref=(url,n,label)=>external(url+'#L'+n,label+' L'+n);
 const roles={host:'Host CPU',aicpu:'AICPU',aiv:'AIV',ccu:'CCU'};
 const examples={
  host:{
   title:'主机把 DDR 数据写到 NPU',
   intro:'CPU 调用同步拷贝。这里看驱动选择 URMA 的分支，通信硬件搬数据，无需启动 AIV。',
   steps:[
    ['cpu','Host CPU','调用拷贝','CPU 指明源和目标','目标是设备内存，源是主机内存。同步接口根据地址判断复制方向，选择哪个后端还要看驱动和环境。',
     'aclrtMemcpy(dst, capacity, src, n,\n    ACL_MEMCPY_HOST_TO_DEVICE);',
     ref(bench,151,'基准程序'),ref(driver+'op/ub_adapt/svm_ub_memcpy.c',43,'方向判断')],
    ['queue','JFS','提交写请求','驱动填写工作请求','这条路径用 WRITE。驱动填好地址和长度，通过发送对象 JFS 提交描述，硬件据此从 DDR 取数。',
     'svm_urma_chan_submit(devid, chan_id,\n    &submit_para, &out_wr_num);',
     ref(driver+'op/ub_adapt/svm_ub_memcpy.c',104,'通道提交'),ref(jetty,342,'发送队列')],
    ['done','JFC','等待完成','主机等到拷贝完成才返回','驱动通过 JFC 轮询完成队列 CQ，检查结果。底层 URMA 用异步队列，外层仍能向调用者提供同步拷贝。',
     'cnt = urma_poll_jfc(jetty->jfc, 1, jetty->crs);',
     ref(jetty,390,'完成队列'),ref(driver+'op/ub_adapt/svm_ub_memcpy.c',260,'等待函数')]
   ]},
  aicpu:{
   title:'让接收卡主动读取数据',
   intro:'AICPU 是 NPU 内的通用处理器。这里它编排收发和同步，SDMA 搬本卡数据，UDMA 执行跨卡读，全程无需 AIV。',
   steps:[
    ['cpu','Host CPU','启动 AICPU','主机准备，设备编排','主机先申请通信资源，在两张卡上分别启动发送与接收程序。这里选用 AICPU_TS 引擎和 UB_CTP 通道。',
     'aclrtLaunchKernelWithConfig(funcHandle,\n    blockDim, stream, &cfg, argsHandle, nullptr);',
     ref(aicpu+'op_dispatch.md',55,'下发接口'),ref(aicpu+'overall_flow.md',3,'执行流程')],
    ['copy','SDMA','本卡中转','发送卡先把数据放到中转区','发送卡的 AICPU 安排一次本地复制。SDMA 将输入搬到同卡 HBM 的通信缓冲区，随后发送卡发出就绪通知。',
     'HcommLocalCopyOnThread(threadHandle,\n    localAddr, inputPtr, size);',
     ref(aicpu+'task_sched.md',31,'发送端'),ref(comm+'src/base_comm/resources/comm_engine_res/threads/aicpu_ts_thread.cc',371,'SDMA 分支')],
    ['wire','UDMA','跨卡读回','请求和数据走相反方向','接收卡等到就绪通知，再通过 URMA 队列发出 READ。请求指向发送卡，数据从发送卡中转区流回接收卡。接收方还要通知对方已读完。',
     'HcommReadOnThread(threadHandle, channelHandle,\n    outputPtr, remoteAddr, size);',
     ref(aicpu+'task_sched.md',44,'接收端'),ref(ub+'connection/aicpu/ub_conn_lite.cc',348,'UDMA 读'),ref(ub+'transport/aicpu/ub_transport_lite_impl.cc',655,'门铃')]
   ]},
  aiv:{
   title:'向量核把本卡数据写到对端',
   intro:'UBMem 路径中，AIV 控制 MTE 分块读写正文，搬运期间会占用向量核。这里用已开启双向 Peer Access 的跨卡写示例。',
   steps:[
    ['cpu','AIV','划分任务','先让向量核能访问对端地址','主机检查并启用对端访问，准备好本地和远端指针，再启动核函数。每个 AIV 只处理自己负责的一段。',
     'bench_copy<<<workers, nullptr, stream>>>(\n    src, dst, n, workers);',
     ref(bench,153,'启动内核'),ref(bench,63,'对端访问')],
    ['in','MTE2','读入正文','数据先进入向量核','MTE2 把本卡 HBM 的一块数据读入核内 Unified Buffer。事件让 MTE3 等待读入结束，避免取到未写完的数据。',
     'AscendC::DataCopy(buf, in[off], count);',
     ref(bench,33,'读入与同步')],
    ['out','MTE3','跨卡写出','映射地址决定写到哪里','目标地址对应对端 HBM，MTE3 把正文写出。下一块复用缓冲区前要等写完，最后还要等核函数所在的流完成。',
     'AscendC::DataCopy(out[off], buf, count);',
     ref(bench,36,'写出与同步'),ref(bench,154,'主机等待')]
   ]},
  request:{
   title:'向量核把本卡数据写到对端',
   intro:'URMA 路径中，AIV 也能发起通信。这个 SHMEM 示例用 MTE3 写工作描述，由 UDMA 搬正文。提交和等待仍会使用向量核。',
   steps:[
    ['cpu','AIV','发起写入','向量核组织一笔写请求','非阻塞写给出源、目标、元素数和对端编号。这里选带缓冲区的 PIPE_MTE3 分支，暂存的是工作描述。',
     'aclshmemx_udma_put_nbi(dst, src, buf,\n    elem_size, pe, sync_id);',
     ref(udma,1585,'SHMEM 接口')],
    ['queue','MTE3','写工作描述','队列收的是搬运指令','MTE3 把工作描述写入发送队列。等描述写完，再写门铃通知通信硬件。此时用户数据还不能视为已送达。',
     'aclshmemi_udma_ring_sq_doorbell(\n    cur_head, qp_ctx_entry);',
     ref(udma,1331,'写队列和门铃')],
    ['wire','UDMA','搬运正文','通信硬件执行请求','UDMA 依据描述从本地 HBM 取数据并写到对端。向量核调用 quiet 等待相应操作完成，接收方使用数据前还需约定同步。',
     'aclshmemx_udma_quiet(pe);',
     ref(udma,1414,'等待完成')]
   ]},
  ccu:{
   title:'让两张卡各拿到相加后的结果',
   intro:'当 AllReduce 选中 CCU 算法，集合通信单元执行预置程序。它能安排 URMA 搬运，使用内部归约单元做加法，无需 AIV 逐块处理。',
   steps:[
    ['cpu','Host CPU','声明目标','每张卡都参与求和','各端按相同约定调用 AllReduce。通信库会根据拓扑、数据等条件选择算法，仅凭入口函数还无法断定用了 CCU。',
     'HcclAllReduce(send, recv, count, dtype,\n    HCCL_REDUCE_SUM, comm, stream);',
     ref(coll+'all_reduce.cc',23,'HCCL 入口'),ref(coll+'all_reduce.cc',234,'选择算法')],
    ['queue','CCU','接收任务','把预先准备的程序交给 CCU','在本例的单轮归约算法中，通信库传入本次任务参数并启动 CCU。参与方先互相交换输入地址与访问凭据。',
     'HcommCcuKernelLaunch(templateResource.threads[0],\n    templateResource.ccuKernels[0], taskArgs.data(), argSize);',
     ref(ccu+'ccu_temp_all_reduce_mesh_1D_one_shot.cc',127,'任务下发'),ref(ccu+'kernel/ccu_kernel_all_reduce_mesh1d_one_shot.cc',85,'前同步')],
    ['sum','归约单元','合并结果','既要搬运，也要计算','CCU 通过 URMA 取得远端数据，使用内部暂存区 MemorySlice 和归约单元合并各方输入，完成后再同步。两张卡输入 2 和 3，最后都得到 5。',
     'PreSync(ctx);\nCCU_CHK_RET(DoGroupReduce(ctx));\nPostSync(ctx);',
     ref(ccu+'kernel/ccu_kernel_all_reduce_mesh1d_one_shot.cc',170,'执行顺序'),external('https://public-download.obs.cn-east-2.myhuaweicloud.com/ascend/%E6%98%87%E8%85%BE950%20NPU%E6%9E%B6%E6%9E%84%E7%99%BD%E7%9A%AE%E4%B9%A6.pdf#page=33','白皮书 第 4.6.4 节')]
   ]}
 };
 const art={
  cpu:'<rect x="6" y="6" width="20" height="20" rx="4"/><rect x="11" y="11" width="10" height="10" rx="2"/><path d="M11 3v3m5-3v3m5-3v3M11 26v3m5-3v3m5-3v3M3 11h3m-3 5h3m-3 5h3m20-10h3m-3 5h3m-3 5h3"/>',
  queue:'<rect x="4" y="6" width="24" height="11" rx="3"/><path d="M12 6v11m8-11v11M5 24h21m-4-4 4 4-4 4"/>',
  done:'<circle cx="16" cy="16" r="12"/><path d="m10 16 4 4 8-9"/>',
  copy:'<rect x="4" y="4" width="18" height="8" rx="2"/><rect x="10" y="20" width="18" height="8" rx="2"/><path d="M22 8h2q3 0 3 4v4m-3-3 3 3 3-3M10 24H8q-3 0-3-4v-4m-3 3 3-3 3 3"/>',
  wire:'<rect x="2" y="7" width="7" height="18" rx="2"/><rect x="23" y="7" width="7" height="18" rx="2"/><path d="M9 16h14M9 12h14M9 20h14"/>',
  sum:'<path d="M24 9V5H8l10 11L8 27h16v-4"/>',
  in:'<path d="M5 19v6q0 2 3 2h16q3 0 3-2v-6M16 4v16m-6-6 6 6 6-6"/>',
  out:'<path d="M5 19v6q0 2 3 2h16q3 0 3-2v-6M16 20V4m-6 6 6-6 6 6"/>'
 };
 const icon=k=>`<svg width="31" height="31" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art[k]}</svg>`;
 const segment=(items,attr,label)=>`<div class="lab-seg er-${attr}" role="group" aria-label="${label}">${Object.entries(items).map(([k,v])=>`<button type="button" data-er-${attr}="${k}">${v}</button>`).join('')}</div>`;
 let role=launch==='ccu'?'ccu':'aicpu',path='aiv',step=1;
 root.innerHTML=`<style>
 .er-card .er-head,.er-card .er-caption,.er-card .er-refs{display:flex;align-items:center;justify-content:space-between;gap:9px;flex-wrap:wrap}
 .er-card .er-caption{margin:16px 0 4px}
 .er-card .er-head h2,.er-card h3{margin:0}
 .er-card .er-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:18px 34px;margin-top:16px}
 .er-card .er-text{margin:0;color:var(--muted);font-size:15px;text-wrap:pretty}
 .er-card .er-pair{display:grid;grid-template-columns:1fr 1.18fr 1fr;gap:6px;align-items:center;text-align:center;font-size:14px;padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid var(--rule)}
 .er-card .er-pair small{display:block;font-size:12px;font-weight:400}
 .er-card .er-pair span{display:block;color:#095eae;font-size:13px;font-weight:550}
 .er-card .er-pair span+span{color:#a84b07}
 .er-card .er-nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;margin-block:8px}
 .er-card .er-node{border-radius:14px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:3px;position:relative;padding:12px 3px;border:1px solid transparent;transition:background var(--motion)}
 .er-card .er-node[aria-pressed=true]{background:#eef6ff;color:#005ab6;border-color:#c7e1fa}
 .er-card .er-node:not(:last-child):after{content:"→";position:absolute;right:-25px;text-align:center;width:24px;top:50%;transform:translateY(-50%);font-size:20px;color:#8a8b90}
 .er-card .er-node b{font:600 16px/1.38 var(--display);margin-top:4px}
 .er-card .er-node span{font-size:14px}
 .er-card .er-navbox>small{display:block;text-align:center;font-size:13px}
 .er-card .er-detail{min-width:0;border-left:1px solid var(--rule);padding-left:28px}
 .er-card .er-detail p{font-size:15px;margin:5px 0 10px;text-wrap:pretty}
 .er-card .er-detail pre{white-space:pre-wrap;overflow-wrap:anywhere;color:var(--ink);background:var(--soft);padding:10px 13px;border-radius:11px;font:13px/1.52 var(--code)}
 .er-card .er-refs{justify-content:flex-start;gap:3px 16px;font-size:13px;margin-top:7px}
 .er-card .er-refs a{padding-block:3px}
 @media(max-width:960px){
  .er-card .er-body{grid-template-columns:minmax(0,1fr);gap:14px;margin-top:12px}
  .er-card .er-detail{border:0;border-top:1px solid var(--rule);padding:14px 0 0}
  .er-card .er-node{padding-block:8px}
  .er-card .er-nav{margin-top:0}
 }
 @media(max-width:650px){
  .er-card .er-role{display:grid;grid-template-columns:1.32fr 1fr .78fr .8fr;width:100%}
  .er-card .er-role button{padding-inline:3px;font-size:13px;min-width:0}
  .er-card .er-caption{margin-top:12px}
  .er-card .er-nav{gap:15px}
  .er-card .er-node:not(:last-child):after{right:-16px;width:15px;font-size:15px}
  .er-card .er-node{padding-inline:1px;border-radius:10px}
  .er-card .er-node svg{height:26px}
  .er-card .er-node b{font-size:14px}
  .er-card .er-node span{font-size:12px;letter-spacing:-.025em}
  .er-card .er-detail p,.er-card .er-text{font-size:14px}
  .er-card .er-detail pre{font-size:12px;padding:9px 10px}
 }
 </style><section class="lab-card er-card" aria-label="谁在指挥搬运">
  <div class="er-head"><h2>谁在指挥搬运？</h2>${segment(roles,'role','选择控制或执行单元')}</div>
  <div class="er-caption"><h3></h3>${segment({aiv:'UBMem',request:'URMA'},'path','选择向量核通信路径')}</div>
  <p class="er-text"></p>
  <div class="er-body">
   <div class="er-navbox"><div class="er-lane"></div><div class="er-nav" role="group" aria-label="按执行顺序选择一步"></div><small>点选步骤，查看对应的接口与源码。</small></div>
   <div class="er-detail" aria-live="polite"></div>
  </div>
 </section>`;
 const q=s=>root.querySelector(s);
 function render(reset){
  const scene=examples[role==='aiv'?path:role];
  if(reset){
   q('.er-caption h3').textContent=scene.title;
   q('.er-path').hidden=role!=='aiv';
   q('.er-text').textContent=scene.intro;
   q('.er-nav').innerHTML=scene.steps.map(([k,title,label],i)=>`<button type="button" class="er-node" data-er-step="${i}">${icon(k)}<b>${esc(title)}</b><span>${esc(label)}</span></button>`).join('');
  }
  for(const [attr,value] of [['role',role],['path',path],['step',String(step)]])root.querySelectorAll('[data-er-'+attr+']').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.getAttribute('data-er-'+attr)===value)));
  q('.er-lane').innerHTML=role==='aicpu'?`<div class="er-pair">
   <b>发送卡<small>HBM 中转区</small></b>
   <div><span>← 读请求</span><span>返回数据 →</span></div>
   <b>接收卡<small>HBM 输出区</small></b>
  </div>`:'';
  const [,,,title,body,sample,...refs]=scene.steps[step];
  q('.er-detail').innerHTML=`<h3>${step+1} / 3　${esc(title)}</h3><p>${esc(body)}</p><pre>${esc(sample)}</pre><div class="er-refs">${refs.join('')}</div>`;
 }
 root.onclick=e=>{
  const b=e.target.closest('[data-er-role],[data-er-path],[data-er-step]');if(!b)return;
  const {erRole,erPath,erStep}=b.dataset;
  if(erStep!=null){step=Number(erStep);render(false);return}
  if(erRole)role=erRole;
  if(erPath)path=erPath;
  step=1;render(true)
 };
 render(true)
}
function engineInsights(root,dataset,src,dst){
 const points=dataset.points.filter(p=>p.src===src&&p.dst===dst);
 const sizes=[64,256,65536,1048576,4194304,67108864].filter(n=>points.some(p=>p.bytes===n));
 if(!sizes.length)return;
 const label=n=>n>=1048576?n/1048576+' MiB':n>=1024?n/1024+' KiB':n+' B';
 const memory={ddr:'CPU DDR',npu0:'HBM 0',npu1:'HBM 1'};
 const path=memory[src]+' → '+memory[dst],host=src==='ddr'||dst==='ddr';
 const api=host?'aclrtMemcpy':'HIXL TransferSync';
 const selected=Number(root.dataset.eiBytes);
 const start=sizes.includes(selected)?selected:sizes.includes(1048576)?1048576:sizes[0];
 root.innerHTML=`<style>
 .ei-card{container-type:inline-size;font-variant-numeric:tabular-nums}
 .ei-title{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
 .ei-options button{min-width:68px;padding-inline:12px;white-space:nowrap}
 .ei-row{display:grid;grid-template-columns:minmax(250px,auto) 1fr 106px 118px;align-items:center;gap:18px;min-height:37px;font-size:15px}
 .ei-head{margin:16px 0 4px;min-height:32px;padding-bottom:7px;border-bottom:1px solid var(--rule);font-size:13px;color:var(--muted)}
 .ei-head strong{font-size:15px;color:var(--ink)}
 .ei-name{display:flex;align-items:baseline;justify-content:space-between;gap:6px}
 .ei-name b,.ei-result b{font-weight:600}
 .ei-name span,.ei-val span{font-size:13px;color:var(--muted)}
 .ei-track{background:var(--soft,#f5f5f7);height:9px;border-radius:5px}
 .ei-track i{display:block;height:100%;border-radius:inherit;background:var(--blue)}
 .ei-single i{background:#54bba8}
 .ei-multi i{background:#008573}
 .ei-val{white-space:nowrap;text-align:right}
 .ei-result{margin:12px 0;padding:12px 15px;border-radius:12px;background:var(--soft,#f5f5f7);font-size:15px;line-height:1.6}
 .ei-foot{display:flex;justify-content:space-between;align-items:center;gap:6px 18px;flex-wrap:wrap;color:var(--muted);font-size:13px;line-height:1.6}
 .ei-foot a{font-size:14px;white-space:nowrap}
 @container (max-width:735px){
  .ei-row{grid-template-columns:minmax(0,1fr) 91px 107px;gap:6px 9px;padding-block:9px}
  .ei-name{flex-wrap:wrap;gap:0 6px}
  .ei-track{grid-row:2;grid-column:1/-1;height:6px}
  .ei-head{margin:6px 0 0}
  .ei-head>span:first-of-type{display:none}
  .ei-options{width:100%}
  .ei-options button{min-width:0;padding-inline:5px}
 }
 @container (max-width:485px){
  .ei-options{display:grid;grid-template-columns:repeat(3,1fr)}
  .ei-row{grid-template-columns:minmax(0,1fr) 72px 78px;font-size:14px;column-gap:4px}
  .ei-head,.ei-val span,.ei-name span{font-size:12px}
  .ei-name,.ei-row:not(.ei-head) .ei-val{display:flex;flex-direction:column;line-height:1.4}
  .ei-result{font-size:14px;padding:10px 12px}
  .ei-head strong{font-size:13px}
 }
 @container (max-width:316px){
  .ei-row{grid-template-columns:minmax(0,1fr) 59px 61px;font-size:13px}
  .ei-head{font-size:12px}
  .ei-name b{font-size:12px}
 }
 </style><section class="lab-card ei-card" aria-label="搬运耗时对比">
 <div class="lab-boxhead">
  <div class="ei-title"><h2>性能数据已集中到性能实验室</h2><span class="lab-evidence" data-level="实机验证">实机验证</span></div>
  <div class="lab-seg ei-options" role="group" aria-label="单次搬运的数据量">${sizes.map(n=>`<button type="button" data-ei-size="${n}">${label(n)}</button>`).join('')}</div>
 </div>
 <div class="ei-body" aria-live="polite" aria-atomic="true"></div>
 <div class="ei-foot"><span>每组 ${Number(points[0].n)} 次，从主机发起调用计时，到同步完成为止，取中位数（P50）。<br>URMA 测的是 ${api}，UBMem 测的是 AIV 访问映射内存。${host?'主机驱动在独立诊断中验证。':'上图对照的是 SHMEM 源码，实测调用了不同接口。跨卡 UBMem 只收录通过校验的写入。'}</span></div>
 </section>`;
 function show(bytes){
  root.dataset.eiBytes=bytes;
  root.querySelectorAll('[data-ei-size]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.eiSize)===bytes));
  const group=points.filter(p=>p.bytes===bytes);
  const one=group.find(p=>p.method==='aiv1'),many=group.find(p=>p.method==='aiv16');
  const cores=Math.min(16,bytes/32); // 与 mapped_bench.asc 的最小分段一致
  const rows=[...group.filter(p=>p.mode==='urma'),one,many].filter(Boolean);
  const longest=Math.max(...rows.map(p=>p.p50));
  const row=p=>{
   const multi=p.method==='aiv16',urma=p.mode==='urma';
   const name=urma?'URMA · '+(host?'CPU':'HIXL'):'UBMem · '+(multi?cores:1)+' AIV';
   const from=p.op==='READ'?dst:src;
   const who=from==='ddr'?'CPU ':from==='npu0'?'0 卡':'1 卡';
   const action=p.op==='READ'?'读入':'写出';
   const rate=p.bw<1?p.bw.toPrecision(3):p.bw.toFixed(2);
   return `<div class="ei-row">
    <div class="ei-name"><b>${name}</b><span>${who}${action} · ${esc(p.op)}</span></div>
    <div class="ei-track ${urma?'':multi?'ei-multi':'ei-single'}" aria-hidden="true"><i style="width:${100*p.p50/longest}%"></i></div>
    <div class="ei-val">${p.p50.toFixed(2)} <span>µs</span></div>
    <div class="ei-val">${rate} <span>GB/s</span></div>
   </div>`;
  };
  let insight='';
  if(one&&many){
   const diff=many.p50-one.p50;
   const delta=Math.abs(diff)<0.005?'与单核用时相同':`比单核${diff<0?'少':'多'}用 ${Math.abs(diff).toFixed(2)} µs`;
   const why=bytes<=65536?'数据少时，启动核函数和等待同步的时间也算在内，多核分工未必划算。':'数据多时，多颗向量核可以各搬一段，启动开销也能分摊到更多字节上。';
   insight=`<div class="ei-result"><b>${label(bytes)} 分给 ${cores} 颗 AIV，每颗搬 ${label(bytes/cores)}。</b>这次 UBMem 多核${delta}。${why}</div>`;
  }
  root.querySelector('.ei-body').innerHTML=`<div class="ei-row ei-head"><strong>${esc(path)}</strong><span>耗时条越短，完成越快</span><span class="ei-val">耗时 P50</span><span class="ei-val">有效带宽</span></div>${rows.map(row).join('')}${insight}`;
 }
 root.onclick=e=>{
  const button=e.target.closest('button[data-ei-size]');
  if(button)show(Number(button.dataset.eiSize));
 };
 show(start);
}
// —— 搬运引擎实验室 ——
// 一条边代表一个教学示例。未列出的组合不推断为硬件禁用。
register('engines',(root,ui)=>{
 const q=s=>root.querySelector(s);
 const places={
  npu0:['NPU 0 · HBM','HBM 0'], npu1:['NPU 1 · HBM','HBM 1'], ddr:['CPU · DDR','DDR'],
  ub:['NPU 0 · 核内 UB','核内 UB'],l1:['NPU 0 · L1','L1'],l0:['NPU 0 · L0A/B','L0A/B'],acc:['NPU 0 · L0C','L0C']
 };
 const choices={
  peer:{urma:'URMA · UDMA',mem:'UBMem · MTE'},
  host:{urma:'URMA · 主机',mem:'UBMem · MTE'},
  local:{sdma:'SDMA',mte:'MTE2 + MTE3'},
  load:{load:'MTE2'},store:{store:'MTE3'},l1:{l1:'MTE2'},l0:{l0:'MTE1'},fix:{fix:'Fixpipe'}
 };
 const routes={
  npu0:{npu1:'peer',ddr:'host',npu0:'local',ub:'load',l1:'l1'},
  npu1:{npu0:'peer',ddr:'host',npu1:'local'},ddr:{npu0:'host',npu1:'host'},
  ub:{npu0:'store'},l1:{l0:'l0'},acc:{npu0:'fix'}
 };
 const descriptions={
  peer:'两张卡之间写入 1 MiB',host:'主机和设备间搬运 1 MiB',local:'同卡的两块 HBM 缓冲区',
  load:'向量核读入一块数据',store:'向量核写出一块数据',l1:'矩阵输入先到 L1',l0:'把输入送到 Cube 旁',fix:'矩阵计算结果写回 HBM'
 };
 const matrixText={peer:'U / M',host:'U / M',local:'S / M',load:'M2',store:'M3',l1:'M2',l0:'M1',fix:'Fix'};
 const sample='https://github.com/MrMC-Sqz/ascend-a5-guide/blob/839814f4cd0431ef5ad277c4fc1bd045286b6267/bench/mapped_bench.asc#L';
 const at=(repo,rev)=>'https://gitcode.com/cann/'+repo+'/blob/'+rev+'/';
 const sh=at('shmem','21f679339e8f940a7bd662eaddcc59c5101969b0');
 const lib=sh+'src/device/gm2gm/engine/shmem_device_',ud=lib+'udma.hpp#L',mt=lib+'mte.hpp#L';
 const uDemo=sh+'examples/udma_demo/udma_demo_kernel.cpp#L',mDemo=sh+'examples/shmem_perftest/mte_perftest/mte_perftest_kernel.cpp#L';
 const drv=at('driver','44955dd9fd6c151f9ddf03613756b9387b7bc1fa')+'src/ascend_hal/svm/v3/';
 const copy=drv+'op/ub_adapt/svm_ub_memcpy.c#L',jfs=drv+'urma_adapt/urma_jetty/svm_urma_jetty.c#L';
 const rt=at('runtime','df0de8c038924dc320e74c938f6d5ea56ee731f0');
 const asyncDemo=rt+'example/1_basic_features/memory/6_d2d_async_memory_copy/main.cpp#L',task=rt+'src/runtime/core/src/task/task_info/memory/';
 const cube=at('ops-math','30e83887638d88056b6a4162c71292bcd699a348')+'math/cholesky/op_kernel/arch35/cholesky_arch35.h#L';
 const codeLink=(ref,label='源码')=>external(ref,label+' L'+ref.split('#L').pop());
 let from='npu0',to='npu1',mode='urma',index=0,timer=null,compact=false;
 const group=()=>routes[from][to];
 const name=k=>places[k][0],card=k=>k==='ddr'?'主机':'NPU '+k.slice(-1);
 const peer=()=>group()==='peer',host=()=>group()==='host',local=()=>group()==='local';
 const activeCard=()=>card(from==='ddr'?to:from);

 const cases=()=>{
  const s=card(from),t=card(to),dev=activeCard(),h2d=from==='ddr';
  const op=h2d?'WRITE':'READ',dir=h2d?'HOST_TO_DEVICE':'DEVICE_TO_HOST';
  const devicePut='aclshmemx_udma_put_nbi(\n    dst, src, scratch, n, peer, id);';
  const mappedPut='aclshmemx_mte_put_nbi(\n    dst, src, buf, 65536, n, peer, id);';
  const post='aclrtMemcpy(dst, bytes, src, bytes,\n    ACL_MEMCPY_'+dir+');';
  const dma='aclrtMemcpyAsync(dst, bytes, src, bytes,\n    ACL_MEMCPY_DEVICE_TO_DEVICE, stream);';
  const read='AscendC::DataCopy(buf, in[off], count);',write='AscendC::DataCopy(out[off], buf, count);';
  const wait='SetFlag<HardEvent::MTE2_MTE3>(0);\nWaitFlag<HardEvent::MTE2_MTE3>(0);';
  const end='SetFlag<HardEvent::MTE3_S>(0);\nWaitFlag<HardEvent::MTE3_S>(0);';
  const data='MTE2 读入数据，MTE3 把数据写出。';
  // 每帧为短标题、执行者、讲解标题、讲解、代码、原文位置、进阶说明。
  if(peer()&&mode==='urma')return [
   ['全程','SHMEM · URMA','MTE3 写队列，UDMA 搬数据',s+' 的向量核 AIV 写一份工作描述，告诉通信引擎从哪里读、往哪里写。1 MiB 数据从 HBM 出发，跳过核内暂存区，直达 '+t+' 的 HBM。',devicePut,uDemo+54,'本例选择 SHMEM 的 UDMA 路径和默认 PIPE_MTE3 分支，假设两端已完成初始化。这里 n 表示 uint8_t 元素个数。'],
   ['填单',s+' · AIV','把地址和长度写进工作描述','程序调用 put。AIV 在核内 UB 暂存一份队列工作项 WQE，写入目标地址、源地址和长度。此时 1 MiB 原文还在 HBM。','aclshmemi_udma_fill_sqe_ctx<…>(…);\naclshmemi_fill_sge_header_ctx(…);',ud+1312,'核内 UB 是 Unified Buffer。SQE 表达操作与远端目标，SGE 指明本地数据的位置和大小。这里跟踪其中一项。'],
   ['入队',s+' · MTE3','把工作项放进发送队列','MTE3 把工作项从核内 UB 写进 Jetty 关联的发送队列 SQ。AIV 等它写好，再写门铃寄存器通知 UDMA。蓝线运送的是描述信息。','aclshmemi_udma_copy_wqe_from_ub_to_sq_async<…>(…);\naclshmemi_udma_wait_wqe_copy_from_ub_to_sq<…>(…);\naclshmemi_udma_ring_sq_doorbell(…);',ud+1331,'Jetty 是 URMA 的通信端点。此处的发送队列属于通信资源。模板也有其他提交分支，不能从出现 MTE3 就断定走了 UBMem。'],
   ['传输',s+' · UDMA','通信引擎取走真正的数据','UDMA 按队列描述，从 '+s+' 的 HBM 读取正文，沿 UnifiedBus 写到 '+t+' 的 HBM。此时不需要 AIV 再把正文搬进核内 UB。','// 写门铃是触发动作\nst_dev(cur_head, door_bell_addr, 0);\n// 后续由硬件执行',ud+1052,'这里画的是硬件语义。门铃指令不会把整份数据当参数传递。一次 put 可能拆成多项请求。'],
   ['完成',s+' · AIV','等到写入有完成记录','非阻塞 put 返回时，数据可能还在路上。源端用 quiet 等待相关操作完成。目标程序开始使用结果前，还需双方约定好通知或屏障。','aclshmemx_udma_quiet(peer);\n// 内部检查完成队列\naclshmemi_udma_poll_cq(…);',ud+1441,'完成队列里的 CQE 报告状态。quiet 等待本端相关请求，不替代跨进程的使用时序协调。']
  ];
  if(peer())return [
   ['全程','SHMEM · UBMem','MTE3 直接写出数据块','映射让 '+s+' 能用一个地址访问 '+t+' 的 HBM。AIV 用 MTE2 读入本地数据，再让 MTE3 写到这个地址。这里经过核内 UB 的是正文。',mappedPut,mt+187,'假定对端 HBM 已具备可写映射。UBMem 决定地址能否访问，选定的拷贝实现决定哪台引擎执行。这里 n 为 uint8_t 元素个数。'],
   ['寻址',s+' · AIV','先算出对端的地址','SHMEM 根据对称内存的偏移和对端映射基址找到目标指针。紫线表示地址关系。此时还没有数据流过互联。','auto ptr = aclshmem_ptr(dst, pe);\n// ptr 指向对端的目标区',mt+190,'需要初始化、访问权限和正确的 PE 编号。直接访问映射地址时，这段代码不必为每块数据构造 Jetty 工作项。'],
   ['读入',s+' · MTE2','把第一块读进核内 UB','MTE2 从源卡 HBM 读入 64 KiB。MTE3 必须等这次读入完成，才能取走同一块内容。现在数据仍在源卡内部。','aclshmemi_copy_gm2ub(buf, src, block_size);\nSetFlag<HardEvent::MTE2_MTE3>(id);\nWaitFlag<HardEvent::MTE2_MTE3>(id);',mt+201,'示例选择一个向量核和 64 KiB 暂存区。事件在核内不同执行流水之间建立顺序。'],
   ['写出',s+' · MTE3','向映射地址写入 64 KiB','MTE3 从核内 UB 取出数据，写到映射的远端地址。写请求经过 UB 互联，最终落到 '+t+' 的 HBM。AIV 参与了逐块搬运。','aclshmemi_copy_ub2gm(\n    remote_ptr + i * repeat_elem,\n    buf, block_size);',mt+204,'复用同一缓冲区前需要等待 MTE3 写出完成。MTE3_MTE2 事件阻止下一块数据提前覆盖缓冲区。'],
   ['完成',s+' · AIV','16 轮搬完，等最后一笔写出','1 MiB 分成 16 个 64 KiB 块。前 15 轮保护缓冲区复用，最后一轮由调用者发事件等待写出。目标端使用结果还要做双方同步。',end,mDemo+76,'此处 MTE3_S 让标量控制流水等待最后一次写。核内事件、主机等待流、进程间同步属于不同范围。']
  ];
  if(host()&&mode==='urma')return [
   ['全程','主机驱动 · URMA',h2d?'CPU 发起写入':'CPU 发起读回','主机调用同步拷贝。这个驱动分支把操作交给 URMA 通信通道，'+(h2d?'由主机发出数据，写入设备 HBM。':'主机向设备发出读请求，数据从 HBM 返回 DDR。')+'全程无需启动 AIV 搬运核。',post,sample+151,'这台 950DT 的独立驱动诊断观察到 URMA 提交。同步接口按源、目标地址判断，不能把所有 aclrtMemcpy 都归到同一后端。'],
   ['准备','主机 · 驱动','给两端内存准备通信权限','主机驱动申请通道、注册主机内存段，取得读写两端所需的段信息。设备端不需要先启动一个向量核去读写 DDR。','svm_urma_chan_alloc(devid, &chan_id);\nsvm_ub_copy_register_seg_in_context(…);',copy+280,'通信段描述可访问范围与权限。这里和给 AIV 建立设备可用的 DDR 地址是两条不同的准备流程。'],
   ['提交','主机 · 驱动','提交 '+op+' 工作请求','驱动通过单边 Jetty 中的发送端点 JFS 提交请求。'+(h2d?'WRITE 由拥有源数据的主机发起。':'READ 由需要数据的主机发起，请求和返回数据方向相反。'),'// URMA_OPC_'+op+'\nsvm_urma_chan_submit(devid, chan_id,\n    &submit_para, &out_wr_num);',copy+104,'诊断在正式计时外核对了 svm_urma_chan_submit 与 Svm_fill_jfs_info 两种日志。READ 和 WRITE 均按主机视角命名。'],
   ['传输','URMA · 通信通道',h2d?'从主机 DDR 写入设备':'把设备 HBM 读回主机','看橙色箭头。正文从 '+name(from)+' 经过 UB 互联进入 '+name(to)+'。图里标出主机驱动的通信路径，未细分设备内部的执行单元。','// 驱动按方向决定操作码\nreturn (dir == SVM_H2D_CPY)\n    ? URMA_OPC_WRITE : URMA_OPC_READ;',copy+43,'上一步已提交请求。本步回看操作码选择逻辑，无需再发起一次复制。不能从该主机日志推断使用了 AIV 或某个特定的设备 UDMA 队列。'],
   ['完成','主机 · 驱动','检查完成状态，返回应用','驱动等待完成通知，再通过 JFC 查询完成队列并检查状态。同步拷贝成功返回后，主机才继续下一步操作。','ascend_urma_wait_jfc(…);\ncnt = urma_poll_jfc(…);',jfs+381,'完成记录提供状态。真正的数据已写到目标缓冲区，主机不会从完成队列里取回传输正文。']
  ];
  if(host())return [
   ['全程',dev+' · UBMem','向量核通过映射访问 DDR',dev+' 上的 AIV 指挥两次搬运。'+(h2d?'MTE2 沿互联读主机 DDR，MTE3 写入本卡 HBM。':'MTE2 读本卡 HBM，MTE3 沿互联写回主机 DDR。')+'两次搬运之间，数据会停在核内 UB。','bench_copy<<<workers, nullptr, stream>>>(\n    src, dst, n, workers);',sample+153,'这里演示单个 AIV。DDR 先注册并映射。设备可用的指针和主机最初拿到的指针不必相同。'],
   ['映射','主机 · Runtime','让 AIV 能找到主机内存','CPU 查询 AIV 映射能力，注册 DDR，取得设备使用的别名地址。'+(h2d?'它是核函数的输入地址。':'它是核函数的输出地址。'),'aclrtHostRegisterV2(h, capacity,\n    ACL_HOST_REG_MAPPED);\naclrtHostGetDevicePointer(h, &alias, 0);',sample+110,'AIV 可以访问这种注册内存，并不保证设备侧 UDMA 也有相同能力。主机通过 URMA 注册通信段又是另一件事。'],
   ['读入',dev+' · MTE2',h2d?'从映射 DDR 读取':'从本卡 HBM 读取','MTE2 把一块数据读入向量核的暂存区。'+(h2d?'数据在这一步跨越主机与设备的互联。':'这一步只在设备内部进行。')+'读完后才允许 MTE3 使用该缓冲区。',read+'\n'+wait,sample+33,'DataCopy 的第一个参数是目标。输入张量使用全局地址，buf 是向量核的 LocalTensor。'],
   ['写出',dev+' · MTE3',h2d?'写到本卡 HBM':'写到主机 DDR','MTE3 把核内数据写到 '+name(to)+'。'+(h2d?'写出只用本地通路。':'这一步通过 UB 互联写到映射的主机内存。')+'写完才能复用缓冲区。',write,sample+36,'选择两个方向对比。主机侧 WRITE 对应设备侧读 DDR，主机侧 READ 对应设备侧写 DDR。数据方向没有变。'],
   ['完成','AIV 与主机 CPU','核内等写完，主机等流结束','核内标量单元通过事件等 MTE3 写完。CPU 等待流完成之后，才能安全地校验结果和解除映射。',end+'\n// Host\naclrtSynchronizeStream(stream);',sample+42,'性能实验同时计入核函数启动和主机等待流的开销。映射、内存注册与校验在计时之外。']
  ];


  if(mode==='sdma')return [
   ['全程','Runtime · SDMA','同一张卡，也能不经向量核复制','主机把复制任务排入流。这里两块普通 HBM 分配属于同一设备，驱动按地址选择 SDMA。系统搬运引擎读 A、写 B，无需远端映射或 URMA 请求。',dma,asyncDemo+45,'D2D 表示设备内存之间，Async 表示异步提交。两者都不能单独证明用了 SDMA。这里沿 CANN v9.2.1 的同卡常规分支讲解。'],
   ['提交','主机 · Runtime','向流提交复制任务','先在 '+dev+' 上分配互不重叠的 A、B 两块 HBM。参数中目标地址在前，源地址在后。提交成功时，不能马上复用缓冲区。',dma,asyncDemo+45,'这里两块缓冲区都在同一逻辑设备上。没有 CPU DDR 中转，也没有启动用户编写的 AIV 核函数。'],
   ['选路','Runtime 与驱动','用源和目标地址判断通路','在这个常规分支里，驱动检查地址属性，发现两个设备编号相同，返回 SDMA。Runtime 再准备对应的任务描述。','// 驱动检查设备编号\nif (src_devid == dst_devid) {\n    *trans_type = MEM_TRANS_TYPE_SDMA;\n    return 0;\n}',drv+'api/master/svm_get_transway.c#L22','跨卡时还会检查互联和地址能力。SDMA 本身也有片间用途。这个例子只说明同卡的选路。'],
   ['复制','设备 · SDMA','SDMA 读 A，再写 B','运行时填好 SDMA 任务的类型、长度和地址，设备调度系统下发任务。正文在卡内传输，不占用用户的向量搬运核。','sqe->header.type = RT_DAVID_SQE_TYPE_SDMA;',task+'memory_task_v200_base.cc#L71','SDMA 任务同样使用队列。出现 SQE 并不自动表示出现了 URMA Jetty。'],
   ['完成','主机 · Runtime','等待该流完成','主机在读取结果或释放两块缓冲区之前，等待流里的已提交任务执行完成，并检查返回状态。','aclrtSynchronizeStream(stream);',asyncDemo+49,'此例按公开源码说明，未给 SDMA 填入卡间或主机基准的数值。']
  ];
  if(local())return [
   ['全程',dev+' · AIV','也可以让向量核分块搬','两块 HBM 都在本卡。'+data+'这里使用本地地址，无需跨设备映射。与 SDMA 路径不同，用户的搬运核要占用 AIV。',read+'\n// 等待 MTE2 完成\n'+write,sample+33,'取实测程序的搬运核说明同卡用法，图上省略地址准备。实测程序覆盖主机和跨卡路径，本例没有同卡实测。两次 DataCopy 之间要加同步。'],
   ['启动','主机 · Runtime','让向量核执行拷贝','将同卡的两个设备地址作为输入和输出。这里沿用搬运核的分块结构，演示启动一个 AIV。','bench_copy<<<1, nullptr, stream>>>(\n    src, dst, bytes, 1);',sample+153,'以一个线程块处理整段，分块上限为 64 KiB。'],
   ['读入',dev+' · MTE2','读入输入区 A','AIV 的 MTE2 从本卡输入 HBM 读一块内容到核内 UB，再发事件通知写出流水。',read+'\n'+wait,sample+33,'尽管也经过核内 UB，这里没有访问对端映射。核内 UB 与 UBMem 属于不同概念。'],
   ['写出',dev+' · MTE3','写到输出区 B','MTE3 读取核内 UB，并将内容写到同一设备的另一块 HBM。下一轮读入要等这块缓冲区释放。',write,sample+36,'AIV 的标量单元负责循环，MTE 处理数据流。向量算术流水无需对数据做加法。'],
   ['完成','AIV 与主机 CPU','确认最后的写入完成','核内等待最后一次 MTE3 写出，随后主机等流完成。这里没有跨卡参与者，无需对端通知。',end+'\n// Host\naclrtSynchronizeStream(stream);',sample+42,'这里展示与 SDMA 相同的输入和输出。实际选择应考虑是否要把计算与拷贝合并进同一个核函数。']
  ];
  const inside={
   load:['MTE2','把数据送进向量核','MTE2 从设备全局地址读出一块数据，装入向量核自己的 Unified Buffer。向量计算或后续写出都可以使用它。',read,sample+33,'向量核 UB 要先分配。示例中 buf 是 LocalTensor，in 是 GlobalTensor。',wait,sample+34,'这里接着让 MTE3 取走这一块，写出流水等待 MTE2。若改由向量算术单元使用，须配套它自己的同步。'],
   store:['MTE3','把核内数据写回全局内存','MTE3 取出向量核 UB 里准备好的数据，写到本卡 HBM 的目标地址。调用同一个 DataCopy，输入和输出的存储位置决定了方向。',write,sample+36,'要保证生产者已经把 buf 写好，且写出的大小没有超出目标空间。',end,sample+42,'MTE3_S 让标量控制单元等待最后一次写完。需要复用同一缓冲区时，还要保护下一次读入。'],
   l1:['MTE2','从 HBM 取一个矩阵块','这一次 MTE2 属于矩阵核 AIC。它把全局内存中的一块输入读进 L1，供下一步重复使用。向量核的 MTE2 则可以把数据送到核内 UB。','DataCopy(l1Dst, src[offset], params);',cube+2199,'示意代码简化了分块下标和布局参数，实际矩阵可能需要排布转换。','SetFlag<HardEvent::MTE2_MTE1>(id);\nWaitFlag<HardEvent::MTE2_MTE1>(id);',cube+2270,'MTE1 等 L1 里的内容就绪，才可以继续把它送往 L0A 或 L0B。'],
   l0:['MTE1','把矩阵块送到 Cube 旁','MTE1 从 L1 把两个输入片段分别送入 L0A 和 L0B。Cube 矩阵计算单元接下来从这里取数。这个步骤完全在矩阵核内部。','LoadData(l0Dst, l1Src, param);',cube+2221,'这里跟踪 A 块。B 块还需要一次相应的加载。MTE1、MTE2 是流水名称，编号不代表执行顺序。','SetFlag<HardEvent::MTE1_M>(id);\nWaitFlag<HardEvent::MTE1_M>(id);\nMmad(l0C, l0A, l0B, params);',cube+2273,'Cube 等输入就绪才执行矩阵乘加，累加结果保存在 L0C。'],
   fix:['Fixpipe','把 Cube 结果送回 HBM','矩阵乘加结果先在 L0C 累加。这个算子用 Fixpipe 按输出布局写回全局内存。MTE3 负责的向量核写出是另一条路径。','Fixpipe(outGM[offset], l0C, params);',cube+2289,'使用前要先等待矩阵计算完成。示例源码还设置了原子加，这里只画输出的方向。','SetFlag<HardEvent::FIX_MTE2>(id);\nWaitFlag<HardEvent::FIX_MTE2>(id);',cube+2291,'这里的调用者协调 Fixpipe 和后续 MTE2。结果写回路径与 URMA 队列和跨设备地址映射无关。']
  }[mode];
  const [unit,title,body,snippet,ref,note,after,afterRef,sync]=inside;
  return [
   ['全程','核内搬运 · '+unit,title,body,snippet,ref,note],
   ['传输','NPU 0 · '+unit,places[from][1]+' → '+places[to][1],note+' 该步骤使用本地地址，不需要 URMA 或 UBMem。',snippet,ref,body],
   ['衔接',mode==='load'||mode==='store'?'AIV · 向量核':'AIC · 矩阵核','等数据就绪再继续',sync,after,afterRef,'硬件流水可以并行工作，所以要在存在数据依赖的位置显式建立顺序。这里展示的是该源码选择的一组事件。']
  ];
 };
 // 硬件示意按容器宽度重排，窄屏将对端移到下方，保持字和连线可读。
 function diagram(){
  const m=compact,W=m?350:700,H=peer()?(m?410:330):local()?354:m?326:330;
  const colors={cmd:'#1267c8',data:'#c55a0a',map:'#8054bd',done:'#00806b',faint:'#c6cfda'};
  const skins={
   blue:['#1267c8','#e9f3ff','#8fb7e5'],green:['#00796a','#e0f6f1','#88cdbf'],violet:['#7050a4','#f2ecfb','#c1abdf'],
   gold:['#a74e0a','#fff2de','#efa959'],grey:['#52657d','#fff','#c3cedd'],idle:['#8794a5','#f3f5f7','#d8dfe6']
  };
  let bg='',arrows='',nodes='';
  const ink='#20364f',muted='#506884';
  const box=(x,y,w,h,f,c='none',r=9,sw=1.2)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${c}" stroke-width="${sw}"/>`;
  const text=(x,y,t,c=ink,f=14,a='middle',v=550)=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" font-weight="${v}" font-size="${f}">${esc(t)}</text>`;
  const line=(d,c,w=1.5)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const loop=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const region=(x,y,w,h,t,sub='')=>{
    bg+=box(x,y,w,h,'#f5f8fb','#d4dee9',16)+box(x+15,y+16,8,8,ink,'none',2)+text(x+30,y+25,t,ink,m?14:16,'start',650)+text(x+w-16,y+24,sub,muted,m?12:13,'end',500);
  };
  const unit=(x,y,w,h,t,skin='green',sub='')=>{
    const [c,f,b]=skins[skin];
    bg+=box(x,y,w,h,f,b,12)+text(x+12,y+21,t,c,m?13:15,'start',620)+text(x+w-11,y+21,sub,c,12,'end',500)
  };
  const on=k=>k!=='-'&&(index===0||String(k).includes(index));
  function wire(k,d,type='data'){
    const live=on(k),key=live?type:'faint',c=colors[key],width=live?(type==='data'?3.6:2.6):1.8;
    arrows+=`<path d="${d}" stroke="${c}" stroke-width="${width}" stroke-linecap="round" fill="none" stroke-linejoin="round" ${type==='map'?'stroke-dasharray="3 5"':''} marker-end="url(#en-tail-${key})"/>`;
    if(live&&type!=='map')arrows+=`<path class="en-flow" d="${d}" fill="none" stroke="white" stroke-opacity=".88" stroke-width="${width-1}" stroke-linecap="round" stroke-dasharray="2 15"/>`
  }
  const label=(x,y,s,key='cmd')=>{
    const w=s.length*(m?10:12)+12;
    nodes+=box(x-w/2,y-14,w,20,'white','none',5)+text(x,y,s,colors[key],m?12:13)
  };
  function node(x,y,w,title,sub,kind,steps,style='chip',h=52,action){
   const hot=index&&on(steps),idle=steps==='-';
   const [c,f,b]=skins[idle?'idle':kind],l=x-w/2,t=y-h/2,mem=style==='mem',chip=style==='chip',queue=style==='queue';
   const jump=action||String(steps)[0],clickable=action||!idle;
   const desc=title+(sub?' · '+sub:'')+(action&&idle?'，切换到相关示例':'');
   const role=clickable?`role="button" tabindex="0" aria-label="${esc(desc)}，查看对应步骤" data-en-node="${jump}"`:'';
   let z='';
   if(hot)z+=box(l-4,t-4,w+8,h+8+(mem?5:0),'none',b,13,2);
   if(chip)z+=loop(5,i=>line(`M${l-4} ${t+8+i*(h-16)/4}h${w+8}`,b,2.7));
   if(mem)z+=box(l,t+7,w,h,'#fff',b,7)+box(l,t+3.5,w,h,'#fff',b,7);
   z+=box(l,t,w,h,f,hot?c:b,style==='pill'?h/2:8,hot?2:1.2);
   if(mem&&w>=95)z+=loop(4,i=>box(l+8+3*i,y-12,1.7,24,i%2?b:c,'none',.4));
   if(queue)z+=loop(5,i=>box(x-28+i*12,y+4,9,11,i<2?c:'white',b,2));
   const tx=x+(mem&&w>=95?7:0);
   z+=text(tx,y+(sub||queue?-3:5),title,c,m?13:15,'middle',640);
   if(sub&&!queue)z+=text(tx,y+15,sub,idle?c:muted,m?11.5:12.5,'middle',500);
   nodes+=`<g class="en-node" ${role}><title>${esc(desc)}</title>${z}</g>`
  }
  const ur=mode==='urma',s=activeCard();
  if(peer()){
   const R=m?348:469,Y=m?245:262,x=m?53:77,b=m?119:168,v=m?185:261,u=m?284:390;
   region(2,2,R-2,m?293:324,s,'源卡');
   if(m)region(2,331,346,77,card(to),'');
   else region(540,2,158,324,card(to),'目标卡');
   unit(14,46,m?213:301,119,'AIV · 向量核','green',ur?'准备请求':'搬运正文');
   node(x,115,m?54:70,'MTE2','读入','green',ur?'-':'2','box',52,ur?'mem':null);
   node(b,115,m?50:64,'UB',ur?'工作项':'数据块','green',ur?'12':'23','box');
   node(v,115,m?54:72,'MTE3','写出','green',ur?'2':'3','box');
   node(x,Y,m?88:128,'HBM','源数据','gold',ur?'3':'2','mem');
   const destX=m?u:619,destY=m?366:Y;
   node(destX,destY,m?102:126,'HBM','目标区','gold','34','mem');
   if(ur){
    node(u,115,m?98:112,'Jetty · SQ','','blue','2','queue');
    node(u,Y,m?97:116,'UDMA','搬运正文','blue','324');
    wire('12',`M${b+(m?26:33)} 115H${v-(m?29:38)}`,'cmd');
    wire(2,`M${v+(m?28:37)} 115H${u-(m?50:58)}`,'cmd');
    wire(2,`M${u} 142V${Y-31}`,'cmd');
    label(u,m?182:184,'门铃');
    wire(3,`M${x+(m?45:65)} ${Y}H${u-(m?53:63)}`);
    wire(3,m?`M${u} ${Y+29}V338`:`M453 ${Y}H504V115H554`);
    if(!m){
     node(619,115,126,'UB 端口','对端接收','blue','3','pill');
     wire(3,'M619 142V234');
    }
    if(index===4){wire(4,`M${u-(m?49:60)} ${Y-11}H${v}V144`,'done');label(v,190,'完成')}
    if(m)label(226,312,'UB 互联','data');else label(504,203,'UB','data');
   }else{
    node(u,115,m?98:116,'对端地址','已映射','violet','13','box');
    node(u,Y,m?95:112,'UDMA','未调用','grey','-','chip',52,'urma');
    wire(1,`M${u-(m?50:59)} 115H${v+(m?29:38)}`,'map');
    wire(2,`M${x} ${Y-27}V143`);
    wire(2,`M${x+(m?28:36)} 115H${b-(m?26:33)}`);
    wire(3,`M${b+(m?26:33)} 115H${v-(m?29:38)}`);
    if(m){
     wire(3,`M${v} 142V366H231`);label(123,312,'UB 互联','data');
    }else{
     node(619,115,118,'UMMU','检查地址','violet','3','box');
     wire(1,'M449 115H558','map');
     wire(3,`M${v} 142V194H619V234`);label(506,178,'UB','data');
    }
    if(index===4)wire(4,`M${v} 142V185H${b}V142`,'done');
   }
  }


  else if(host()){
   const a=m?58:108,b=W/2,c=W-a,w=m?88:142,h2d=from==='ddr';
   region(2,2,W-4,106,'Host 主机',h2d?'源端':'目标端');
   region(2,150,W-4,H-152,s,h2d?'目标端':'源端');
   node(a,65,w,'CPU',ur?'提交请求':'注册映射','grey',ur?'124':'14');
   node(b,65,w,ur?'JFS':'DDR 别名',ur?'工作请求':'设备地址',ur?'blue':'violet',ur?'12':'1','box');
   node(c,65,w,'DDR','主机内存','gold',ur?'3':h2d?'2':'3','mem');
   wire(1,`M${a+w/2+5} 65H${b-w/2-2}`,ur?'cmd':'map');
   const act=ur?'3':h2d?'2':'3';
   label(c-(m?44:59),134,'UB 互联','data');
   if(ur){
    node(a,236,w,'AIV','未启动','grey','-','chip',52,'mem');
    node(b,236,w,'HBM','设备内存','gold','3','mem');
    node(c,236,w,'UB 端口','通信通道','blue','23');
    wire(2,`M${b} 92V191H${c-14}V208`,'cmd');
    wire(3,h2d?`M${c} 99V208`:`M${c} 208V100`);
    wire(3,h2d?`M${c-w/2-6} 236H${b+w/2+2}`:`M${b+w/2+1} 236H${c-w/2-6}`);
    if(index===4){
     wire(4,`M${c-15} 208V160H${a}V93`,'done');
     label((a+b-38)/2,160,'JFC','done')
    }
    nodes+=text(b,302,'主机发起 '+(h2d?'WRITE':'READ')+' · 设备端不运行搬运核',muted,m?12:15)
   }else{
    unit(m?107:206,193,m?234:465,116,'AIV · 向量核','green','');
    const l=m?150:284,r=m?222:437,z=m?294:596,u=m?58:110;
    node(a,258,w,'HBM','设备内存','gold',h2d?'3':'2','mem');
    node(l,258,u,h2d?'MTE3':'MTE2',h2d?'写出':'读入','green',h2d?'3':'2','box');
    node(r,258,u-7,'UB','数据块','green','23','box');
    node(z,258,u,h2d?'MTE2':'MTE3',h2d?'读入':'写出','green',act,'box');
    wire(1,`M${b} 92V190`,'map');
    wire(act,h2d?`M${c} 99V191H${z}V230`:`M${z} 230V191H${c}V100`);
    const join=(x,y,k)=>wire(k,h2d?`M${y-1} 258H${x+1}`:`M${x+1} 258H${y-1}`);
    join(a+w/2,l-u/2,h2d?3:2);join(l+u/2,r-(u-7)/2,h2d?3:2);join(r+(u-7)/2,z-u/2,h2d?2:3);
    if(index===4)wire(4,`M${h2d?l:z} 230V186H${a}V94`,'done')
   }
  }
  else if(local()){
   const sd=mode==='sdma',a=m?61:106,b=W/2,c=W-a,w=m?84:136,h=m?74:122;
   region(2,2,W-4,254,s,'本地复制 · 两块独立分配');
   unit(16,45,W-32,106,'AIV · 向量核',sd?'idle':'green',sd?'无需启动':'暂存数据块');
   node(a,109,h,'MTE2','读入','green',sd?'-':'2','box',52,sd?'mte':null);
   node(b,109,h,'UB','暂存区','green',sd?'-':'23','box');
   node(c,109,h,'MTE3','写出','green',sd?'-':'3','box',52,sd?'mte':null);
   node(a,208,w,'HBM A','输入区','gold',sd?'3':'2','mem');
   node(c,208,w,'HBM B','输出区','gold','34','mem');
   node(b,208,w,'SDMA',sd?'复制任务':'未调用','blue',sd?'32':'-','chip',52,sd?null:'sdma');
   node(b,315,m?174:226,'主机 CPU',sd?'提交异步任务':'启动搬运核','grey','14','pill');
   if(sd){
    wire(12,`M${b} 288V236`,'cmd');
    wire(3,`M${a+w/2+1} 208H${b-w/2-5}`);
    wire(3,`M${b+w/2+5} 208H${c-w/2-1}`);
    if(index===4)wire(4,`M${b+18} 235V288`,'done')
   }else{
    wire(1,`M${b-(m?87:113)} 315H12V109H${a-h/2-1}`,'cmd');
    wire(2,`M${a} 181V136`);wire(2,`M${a+h/2+1} 109H${b-h/2-1}`);
    wire(3,`M${b+h/2+1} 109H${c-h/2-1}`);wire(3,`M${c} 136V181`);
    if(index===4)wire(4,`M${c+h/2+1} 109H${W-10}V315H${b+(m?88:114)}`,'done')
   }
  }
  else{
   const av=['load','store'].includes(mode),load=mode==='load',a=m?58:110,b=W/2,c=W-a,w=m?86:147;
   region(2,2,W-4,H-4,'NPU 0',av?'向量核 · AIV':'矩阵核 · AIC');
   if(av){

    unit(m?106:215,49,m?230:453,232,'AIV · 向量核','green','本地');
    node(a,170,w,'HBM','全局内存','gold','1','mem');
    node(c,170,w,'UB','核内暂存','green','12','mem');
    node(b,110,w,'MTE2','读入','green',load?'1':'-','box',52,'load');
    node(b,230,w,'MTE3','写出','green',load?'-':'1','box',52,'store');
    wire(load?1:'-',`M${a} 143V110H${b-w/2-1}`);
    wire(load?1:'-',`M${b+w/2+1} 110H${c}V143`);
    wire(load?'-':1,`M${c} 204V230H${b+w/2+1}`);
    wire(load?'-':1,`M${b-w/2-1} 230H${a}V204`);
    if(index===2)wire(2,`M${load?c-w/2:a+w/2} 170H${b}V${load?202:138}`,'done');
    nodes+=text(b,306,'点 MTE2 或 MTE3 切换读写方向',muted,m?12:14)
   }else{
    const l1=mode==='l1',l0=mode==='l0',fix=mode==='fix';
    bg+=`<path d="M${m?116:208} 44 H${W-25} Q${W-12} 44 ${W-12} 56 V277 Q${W-12} 290 ${W-25} 290 H${m?116:208} Q${m?107:195} 290 ${m?107:195} 278 V219 H22 Q10 219 10 207 V157 Q10 143 22 143 H${m?107:195} V56 Q${m?107:195} 44 ${m?116:208} 44Z" fill="#e0f6f1" stroke="#88cdbf"/>`+text(m?121:210,64,'AIC · 矩阵核','#00796a',14,'start');
    const n=(x,y,t,sub,kind,active,action,type='box')=>node(x,y,w,t,sub,kind,active?'12':'-',type,46,action);
    n(a,104,'HBM','输入','gold',l1,'l1','mem');
    n(b,104,'MTE2','读入','green',l1,'l1');
    n(c,104,'L1','矩阵块','gold',l1||l0,'l1','mem');
    n(c,179,'MTE1','加载','green',l0,'l0');
    n(b,179,'L0A/B','乘法输入','gold',l0,'l0','mem');
    n(b,255,'L0C','累加结果','gold',fix,'fix','mem');
    n(a,255,'HBM','输出','gold',fix,'fix','mem');
    n(a,179,'Fixpipe','写回','blue',fix,'fix');
    wire(l1?1:'-',`M${a+w/2+1} 104H${b-w/2-1}`);
    wire(l1?1:'-',`M${b+w/2+1} 104H${c-w/2-1}`);
    wire(l0?1:'-',`M${c} 135V155`);wire(l0?1:'-',`M${c-w/2-1} 179H${b+w/2+1}`);
    wire(fix?1:'-',`M${b-w/2-1} 250H${a+w/2+8}V179H${a+w/2+1}`);
    wire(fix?1:'-',`M${a} 203V231`);
    n(c,255,'Cube','矩阵乘加','green',l0&&index===2,'fix');
    wire(l0&&index===2?2:'-',`M${b+w/2} 190H${c-w/2-10}V246H${c-w/2-1}`,'cmd');
    wire('-',`M${c-w/2-1} 255H${b+w/2+1}`);
    nodes+=text(b,308,'点引擎看各段。Cube 执行计算，生成 L0C 的结果。',muted,m?11.8:14)
   }
  }
  const heads=Object.entries(colors).map(([k,c])=>`<marker id="en-tail-${k}" markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="9" orient="auto" refX="7.4" refY="4.5"><path d="M0 0L8 4.5 0 9Z" fill="${c}"/></marker>`).join('');
  return `<svg class="${m?'en-portrait':'en-wide'}" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(descriptions[group()])}，${esc(choices[group()][mode])}"><defs>${heads}</defs>${bg}${arrows}${nodes}</svg>`;
 }
 const presets={urma:['npu0','npu1','urma'],ubmem:['npu0','npu1','mem'],host:['ddr','npu0','urma'],mappedHost:['ddr','npu0','mem'],sdma:['npu0','npu0','sdma'],l1:['npu0','l1','l1'],mte1:['l1','l0','l0'],mte2:['npu0','ub','load'],mte3:['ub','npu0','store'],fix:['acc','npu0','fix']};
 const anchors={load:'mte2',store:'mte3',l0:'mte1',fix:'fix'};
 const intro={
  peer:[['urma','URMA','把工作描述交给队列','AIV 提交，UDMA 执行','暂存工作项','quiet 检查完成'],
        ['mem','UBMem','访问映射的对端地址','AIV 控制 MTE2、MTE3','暂存正文','核内事件与双方同步']],
  host:[['urma','URMA','主机驱动提交工作请求','主机发起，通信硬件执行','不经 AIV','驱动通过 JFC 查完成'],
        ['mem','UBMem','设备使用 DDR 映射','AIV 控制 MTE2、MTE3','暂存正文','事件与流同步']],
  local:[['sdma','SDMA','Runtime 下发复制任务','主机提交，SDMA 执行','不经 AIV','等待流完成'],
         ['mte','MTE','核函数访问本地地址','AIV 控制 MTE2、MTE3','暂存正文','事件与流同步']]
 };
 const tableInfo=[
  ['MTE2','HBM → 核内 UB','读入向量输入','DataCopy','mte2'],
  ['MTE3','核内 UB → HBM','写回向量结果','DataCopy','mte3'],
  ['MTE2','HBM → L1','读入矩阵块','DataCopy','l1'],
  ['MTE1','L1 → L0A/B','装入乘法输入','LoadData','mte1'],
  ['Fixpipe','L0C → HBM','写回矩阵结果','Fixpipe','fix'],
  ['SDMA','本卡 HBM → HBM','系统拷贝示例','aclrtMemcpyAsync','sdma',2],
  ['主机 URMA','DDR → HBM','驱动提交 WRITE','aclrtMemcpy','host',2],
  ['MTE3','核内 UB → 发送队列','URMA 递交工作项','aclshmemx_udma_put_nbi','urma',2],
  ['UDMA','本卡 HBM → 对端','URMA 传输正文','aclshmemx_udma_put_nbi','urma',3],
  ['MTE2 / 3','本卡 HBM → 对端','UBMem 分块读写','aclshmemx_mte_put_nbi','ubmem',3]
 ];
 const keys=Object.keys(places),srcKeys=Object.keys(routes),dstKeys=keys.filter(k=>srcKeys.some(a=>routes[a][k]));
 const opts=(list,selected)=>list.map(k=>`<option value="${k}" ${selected===k?'selected':''}>${esc(name(k))}</option>`).join('');
 const adr=(a,b)=>esc(name(a)+' → '+name(b));
 const grid=()=>`<div class="en-mx" role="group" aria-label="通路矩阵，行是起点，列是终点"><span>从 ＼ 到</span>${dstKeys.map(t=>`<span>${places[t][1]}</span>`).join('')}${srcKeys.map(s=>`<span>${places[s][1]}</span>${dstKeys.map(t=>{
   const kind=routes[s][t],desc=kind?adr(s,t)+'，'+Object.values(choices[kind]).join(' 或 '):'';
   return kind?`<button data-en-pair="${s}:${t}" aria-pressed="${s===from&&t===to}" title="${desc}" aria-label="${desc}">${matrixText[kind]}</button>`:'<i aria-hidden="true">·</i>'
  }).join('')}`).join('')}</div>`;
 root.innerHTML=`<div class="en">
  <div class="en-boundary" role="note"><b>本页看执行单元</b><span>把入口接口拆成 descriptor、payload、队列、门铃、MTE、UDMA、SDMA 和完成通知。</span><i>路径选择回到</i><a href="#transfer">搬运路径演示&nbsp;→</a></div>
  <div class="en-tools">
   <div class="en-pair">
    <label>起点<select id="en-from" aria-label="起点"></select></label><button id="en-swap" aria-label="交换起点和终点" title="交换方向">⇄</button>
    <label>终点<select id="en-to" aria-label="终点"></select></label>
   </div>
   <div class="en-mode" role="group" aria-label="选一种搬运方式"></div>
   <button id="en-matrix" class="lab-plain" aria-expanded="false" aria-controls="en-presets"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M1 1h14v14H1zM6 1v14M1 6h14M10.5 6v9M6 10.5h9" stroke="currentColor" stroke-width="1.25" fill="none"/></svg> 通路矩阵</button>
  </div>
  <div class="en-shortcuts" role="group" aria-label="切换示例"></div>
  <div class="lab-card en-matrix" id="en-presets" hidden>
   <div class="lab-boxhead"><h2>从哪读，往哪写？</h2><button data-en-close class="lab-plain">收起矩阵 ↑</button></div>
   <p>点交叉格，切到对应通路。HBM 0 和 HBM 1 分属两张卡，片上存储以 NPU 0 为例。同一张卡上的 HBM 复制使用两块不同的缓冲区。</p>
   <div class="en-matrix-content"></div>
   <p><b>U / M</b>　URMA 或 UBMem　 <b>S / M</b>　SDMA 或核内 MTE　 <b>M1–M3</b>　MTE1–3　 <b>Fix</b>　Fixpipe</p>
   <small>空格表示本实验未演示该组合。硬件实际能力还取决于型号、映射、权限和运行环境。</small>
  </div>
  <div class="en-main">
   <section class="lab-card en-visual">
    <div class="lab-boxhead"><h2 id="en-title"></h2><div class="en-legend"></div></div>
    <div class="en-graph"></div>
    <div class="en-steps" role="group" aria-label="点击查看步骤"></div>
    <div class="en-bar"><button id="en-play" class="lab-plain">自动播放</button><small class="en-count"></small><button id="en-prev">上一步</button><button id="en-next" class="lab-primary">下一步</button></div>
   </section>
   <section class="lab-card en-detail" aria-live="polite" aria-atomic="true"></section>
  </div>
  <section class="lab-card en-compare"></section>
  <div class="en-results"></div>
  <div class="en-control"></div>
  <section class="lab-card en-notes">
   <div class="lab-boxhead"><h2>从接口反查引擎</h2><a href="#compute">去计算实验室 →</a></div>
   <p>先看两端存储，再读指令。MTE 的编号区分硬件流水，矩阵输入可以先过 MTE2，再过 MTE1。点一行回到硬件图。下表列出本页示例选中的执行路径，同一个接口也可能走其他分支。</p>
   <div class="en-ref">${tableInfo.map(([engine,path,use,fn,k,i=0])=>`<button data-jump-step="${i}" data-en-example="${k}"><b>${engine}</b><span>${path}</span><span>${use}</span><code>${fn}</code><i>↗</i></button>`).join('')}</div>
   <div class="en-foot">${codeLink(cube+2221,'矩阵核示例')}　${codeLink(sample+33,'向量核示例')}　<a href="#lesson-23">两种 SHMEM put →</a></div>
  </section>
 </div>`;
 function controls(){
  q('#en-from').innerHTML=opts(srcKeys,from);q('#en-to').innerHTML=opts(Object.keys(routes[from]),to);
  const canSwap=from!==to&&!!routes[to]?.[from];
  q('#en-swap').disabled=!canSwap;q('#en-swap').title=canSwap?'交换方向':'此例无反向演示';
  const options=Object.entries(choices[group()]);
  q('.en-mode').innerHTML=options.length>1?pills(options,mode,'en-mode'):`<strong>${options[0][1]} · 本地通路</strong>`;
  q('.en-shortcuts').innerHTML=[['urma','跨卡写入','peer'],['host','主机与卡','host'],['sdma','同卡复制','local'],['mte2','向量核','load store'],['mte1','矩阵核','l1 l0 fix']].map(([k,name,tag])=>`<button data-en-example="${k}" aria-pressed="${tag.split(' ').includes(group())}">${name}</button>`).join('');
  q('.en-matrix-content').innerHTML=grid();
  q('#en-title').textContent=descriptions[group()];
 }
 function legendRow(){
  const legend=[['data','数据'],['cmd','请求 / 控制'],['map','地址映射'],['done','完成']];
  q('.en-legend').innerHTML=legend.filter(([k])=>(k!=='map'||mode==='mem')&&(k!=='done'||index===4||index===2&&!intro[group()])).map(([k,t])=>`<span class="en-${k}">${t}</span>`).join('');
 }
 function compare(){
  const rows=intro[group()],tip=ui.tip;
  const concept=peer()?'两条路径都用到了 MTE3。看它写到哪里，就能分清它送的是队列工作项还是原始数据。':
   host()?'同一份数据，主机可以主动'+(from==='ddr'?'写入 HBM，设备也能主动读 DDR。':'读取 HBM，设备也能主动写 DDR。')+'箭头表示数据方向，读写名称取决于发起方。':
   '这里是本地复制。两种方法都不需要跨设备权限。SDMA 能让向量核去做别的事，MTE 适合核函数边计算边搬运。';
  q('.en-compare').innerHTML=rows?`<div class="lab-boxhead"><h2>${local()?'要不要占用向量核？':'同一份数据，谁在搬？'}</h2><a href="${local()?'#ch04':'#compare'}">${local()?'认识核内搬运':'去双屏对比'} →</a></div>
   <p>${concept}</p>
   <div class="en-ways"><div><b>方式</b><b>如何发起</b><b>谁来执行</b><b>核内 UB</b><b>如何等完成</b></div>
   ${rows.map(([k,t,...cols])=>`<button data-en-mode="${k}" aria-pressed="${mode===k}"><b>${t}</b>${cols.map((c,i)=>`<span data-th="${['发起','执行','核内 UB','完成'][i]}">${c}</span>`).join('')}</button>`).join('')}</div>
   <p class="lab-muted">${local()?'接口中的 D2D 只说明方向。判断 SDMA 要继续看 Runtime 和驱动的选路。':`${tip('URMA')} 用请求描述操作，${tip('UBMem')} 让对端内存可以通过地址访问。核内 UB 是暂存区，芯片之间的 UB 是 UnifiedBus 互联。${peer()?'两种方式都需要双方约定目标数据的使用时机。':'图中主机 URMA 仅说明这次诊断覆盖的驱动分支。'}`}</p>`:
   `<div class="lab-boxhead"><h2>这一段需要 URMA 或 UBMem 吗？</h2><a href="#compute">看完整计算 →</a></div><p>本例只碰本地存储。${['load','store'].includes(mode)?'核内 UB 是向量核的暂存区。换成指向对端的映射地址，同一类读写指令也能参与跨卡通信。':'矩阵输入的搬运顺序是 HBM → L1 → L0A/B。Cube 计算后把结果留在 L0C，由 Fixpipe 写回。'}想看跨卡传输，可切回上面的“跨卡写入”。</p>`;
 }


 function status(){
  if(!intro[group()])return '';
  const descriptors=peer()&&mode==='urma';
  const useCore=mode==='mem'||mode==='mte';
  const carries=descriptors?'UDMA':useCore?'MTE2 与 MTE3':mode==='sdma'?'SDMA':'URMA 通信通道';
  const stage=descriptors?['工作描述 WQE','填写 WQE','工作项入队','正文不经过 UB','可复用']:['分块数据','等待读入','暂存一块数据','正在写出','可复用'];
  const where=index===4?'已完成写入':index===3?'写入目标区':index===2&&useCore?'核内缓冲区':index===0?carries:'仍在源端';
  return `<dl class="en-state"><div><dt>核内 UB</dt><dd>${useCore||descriptors?stage[index]:'无需使用'}</dd></div><div><dt>${index?'数据状态':'谁搬正文'}</dt><dd>${where}</dd></div></dl>`
 }
 function drawScene(){
  const frames=cases(),current=frames[index],end=index===frames.length-1;
  const [,who,title,explain,snippet,ref,note]=current;
  legendRow();q('.en-graph').innerHTML=diagram();
  q('.en-steps').innerHTML=frames.map(([label],i)=>`<button data-en-step="${i}" aria-current="${i===index?'step':'false'}">${i?'<small>'+i+'</small>':''}${label}</button>`).join('');
  q('#en-prev').disabled=!index;
  q('#en-next').textContent=end?'回到全程':'下一步';
  q('#en-play').textContent=timer?'暂停':'自动播放';
  q('.en-count').textContent=index?index+' / '+(frames.length-1):'可点图中部件';
  const badge=ui.evidence(local()&&mode==='mte'?'架构推演':'源码确认');
  const termsIn=t=>esc(t).replace(/\b(UBMem|URMA|MTE[123]?|UDMA|Jetty|SDMA|AIV|AIC|L0C|L1|Fixpipe|WQE|SQ|JFS|JFC|HBM|DDR|Cube|CQE)\b/g,k=>ui.tip(k));
  q('.en-detail').innerHTML=`<div class="lab-boxhead en-who"><b>${esc(who)}</b>${badge}</div><h2>${esc(title)}</h2><p>${termsIn(explain)}</p>
    <div class="en-snippet"><div class="lab-boxhead"><small>${index?'相关代码':'入口代码'} · 节选与简写</small>${codeLink(ref)}</div><pre>${esc(snippet)}</pre></div>
    ${status()}${ui.advanced?`<p class="en-advance">${termsIn(note)}</p>`:''}
    <div class="en-foot"><a href="#transfer">回到端到端路径 →</a>${peer()?'<a href="#lesson-23">对照两段 put 源码 →</a>':host()?'<a href="#lesson-26">查看设备能力与校验 →</a>':local()&&mode==='sdma'?codeLink(task+'memory_memcpy_async_task.cc#L414','Runtime 选路'):'<a href="#compute">查看核内计算 →</a>'}</div>`;
 }
 const stop=()=>{clearInterval(timer);timer=null;if(q('#en-play'))q('#en-play').textContent='自动播放'};
 function step(i){
  index=i;drawScene()
 }
 function setup(a,b,k,keepStep=false){
  stop();const before=from+'>'+to,kind=routes[a]?.[b];
  if(!kind)return;
  from=a;to=b;mode=choices[kind][k]?k:Object.keys(choices[kind])[0];
  if(!keepStep||index>=cases().length)index=0;
  controls();compare();drawScene();
  const panel=q('.en-results');
  if(before!==a+'>'+b||!panel.childElementCount){
    panel.hidden=!['peer','host'].includes(kind);
    if(!panel.hidden)engineInsights(panel,dataset,a,b);
    else panel.replaceChildren()
  }
 }
 function setMatrix(show){
  q('#en-matrix').setAttribute('aria-expanded',String(show));q('#en-presets').hidden=!show
 }
 const jumpToLab=()=>q('.en-tools').scrollIntoView({block:'start'});
 const tryExample=k=>{
  const [a,b,c]=presets[k];
  setup(a,b,c);
 };
 function clickDiagram(t){
  stop();
  if(/^\d+$/.test(t))step(+t);else if(t===mode)step(1);else if(choices[group()][t])setup(from,to,t);else tryExample(anchors[t]||t);
 }
 root.addEventListener('change',e=>{
  if(e.target.id==='en-from'){
   const k=e.target.value;
   setup(k,routes[k][to]?to:Object.keys(routes[k])[0],mode)
  }else if(e.target.id==='en-to')setup(from,e.target.value,mode)
 });
 root.addEventListener('click',e=>{
  const b=e.target.closest('button,[data-en-node]');if(!b)return;
  const {enPair,enMode,enNode,enStep,enExample,enClose}=b.dataset;
  const id=b.id,idx=Number(enStep);
  if(enNode!=null)return clickDiagram(enNode);
  if(enStep!=null){stop();step(idx);q('[data-en-step="'+idx+'"]').focus({preventScroll:true});return}
  if(enMode){
    const below=b.closest('.en-ways');
    setup(from,to,enMode,true);
    if(below)jumpToLab();
    q('.en-mode [data-en-mode="'+enMode+'"]').focus({preventScroll:true});return
  }
  if(enExample){
    const below=b.closest('.en-ref');
    tryExample(enExample);
    if(below){step(Number(b.dataset.jumpStep));jumpToLab()}return
  }
  if(enPair){setMatrix(false);const [a,c]=enPair.split(':');setup(a,c,mode);jumpToLab();q('#en-matrix').focus({preventScroll:true});return}
  if(enClose!=null||id==='en-matrix'){stop();setMatrix(enClose==null&&q('#en-presets').hidden);if(!q('#en-presets').hidden&&innerWidth<641)jumpToLab();if(enClose!=null)q('#en-matrix').focus();return}
  if(id==='en-swap'){setup(to,from,mode,true);return}
  if(id==='en-prev'){stop();step(Math.max(0,index-1));return}
  if(id==='en-next'){stop();step((index+1)%cases().length);return}
  if(id==='en-play'){
    if(timer)return stop();
    const last=cases().length-1;
    if(!index||index===last)index=1;
    timer=setInterval(()=>{if(++index>=last)stop();drawScene()},3600);
    drawScene()
  }
 });
 root.addEventListener('keydown',e=>{
  const node=e.target.closest('[data-en-node]');
  if(node&&(e.key==='Enter'||e.key===' ')){
   e.preventDefault();const t=node.dataset.enNode;clickDiagram(t);q('[data-en-node="'+t+'"]')?.focus({preventScroll:true})
  }
 });
 const shortcut=e=>{
  if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||e.target.closest('select,input,textarea,.en-results,.en-control'))return;
  if(e.key==='Escape'&&!q('#en-presets').hidden){setMatrix(false);q('#en-matrix').focus();return}
  if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
  const bounds=q('.en-main').getBoundingClientRect();if(bounds.bottom<80||bounds.top>innerHeight)return;
  e.preventDefault();stop();const n=cases().length;step((index+(e.key==='ArrowRight'?1:-1)+n)%n)
 };
 document.addEventListener('keydown',shortcut);
 const pause=()=>{if(document.hidden)stop()};
 document.addEventListener('visibilitychange',pause);
 const area=q('.en-graph');compact=area.clientWidth<545;
 const observer=new ResizeObserver(()=>{
   if(!area.isConnected)return;
   const next=area.clientWidth<545;
   if(next!==compact){compact=next;area.innerHTML=diagram()}
 });
 observer.observe(area);
 ui.cleanup(()=>{stop();observer.disconnect();document.removeEventListener('keydown',shortcut);document.removeEventListener('visibilitychange',pause)});
 ui.refresh(()=>{stop();drawScene()});
 const params=new URL(location.href).searchParams;
 const start=({'06':'mte2','08':'mte1','14':'urma','20':'host','23':'ubmem',sdma:'sdma',ubmem:'ubmem',mte:'mte2',mapped:'ubmem',mat:'mte1',ddr:'host',copy:'mappedHost',put:'urma'})[launch]||params.get('engine');
 const handoff=(params.get('engineRoute')||'').split('-');
 if(handoff.length===2&&routes[handoff[0]]?.[handoff[1]]){
   const kind=routes[handoff[0]][handoff[1]],requested=params.get('engineMode'),chosen=choices[kind][requested]?requested:Object.keys(choices[kind])[0];
   setup(handoff[0],handoff[1],chosen)
 }else setup(...(Object.hasOwn(presets,start)?presets[start]:presets.urma));
 engineRoles(q('.en-control'),ui);
});

// 学习路径与知识地图共用手册的章节、实验室和阅读状态。
const library=$('#library');
const paths=[
 'M5 4h22v17H5z M10 26h12 M16 21v5 M10 10h4v5h-4z M19 10h3m-3 5h3',
 'M6 6h20v20H6z M11 11h10v10H11z M11 2v4m5-4v4m5-4v4M11 26v4m5-4v4m5-4v4M2 11h4m-4 5h4m-4 5h4m20-10h4m-4 5h4m-4 5h4',
 'M3 5h8v8H3z M21 19h8v8h-8z M15 9h9v6l-3-3m3 3 3-3 M17 23H8v-6l-3 3m3-3 3 3',
 'M3 10 16 3 29 10 16 17Z M3 16l13 7 13-7 M3 22l13 7 13-7',
 'M10 9 3 16l7 7m12-14 7 7-7 7M19 5l-6 22',
 'M4 4v23h24M10 22v-4m8 4V12m8 10V5'
];
const homeIcon=i=>`<svg viewBox="0 0 32 32" aria-hidden="true" width="31" height="31"><path d="${paths[i]}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" fill="none"/></svg>`;
function chipArt(){
 const play=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
 const square=(r,fill,stroke,rx=12)=>`<rect x="-${r}" y="-${r}" width="${2*r}" height="${2*r}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="1.2"/>`;
 const lid=(r,y,base,top,border)=>`<g transform="translate(0 ${y}) scale(1 .58) rotate(45)">${play(11,i=>`<g transform="translate(${13-i*1.3} ${13-i*1.3})">${square(r,i===10?top:base,i===10?border:base)}</g>`)}</g>`;
 const rails=play(4,i=>`<g transform="rotate(${90*i})">${play(11,j=>`<path d="M${j*16-80} -103 v-16 l${(j-5)*7} -25 v-${9+Math.abs(5-j)*2}" stroke="${j%3?'#bed2e5':'#84b4df'}" stroke-width="1.6" fill="none"/><circle cx="${(j-5)*23}" cy="-${153+Math.abs(5-j)*2}" r="3.1" fill="${j%3?'#bdd1e7':'#468bd3'}"/>`)}</g>`);
 const pins=play(4,i=>`<g transform="rotate(${90*i})">${play(13,j=>`<rect x="${j*14-86}" y="-106" width="5" height="11" rx="1" fill="#709ec5"/>`)}</g>`);
 return `<svg class="silicon" aria-hidden="true" viewBox="0 0 472 274"><g transform="translate(236 145)">
 <g transform="scale(1 .58) rotate(45)">${rails}</g>
 ${lid(106,5,'#7d9ab5','#e5eef8','#92b1ce')}
 <g transform="translate(0 4) scale(1 .58) rotate(45)">${pins}${square(93,'#f9fcff','#a3bfd7')}
 ${play(2,i=>`<g transform="rotate(${180*i})">${play(4,j=>`<g transform="translate(72 ${j*40-60})"><rect x="-11" y="-14" width="22" height="29" rx="4" fill="#f8cd89" stroke="#d9943c"/>${play(3,k=>`<path d="M${k*5-5} -9v19" stroke="#c98736" stroke-width="2"/>`)}</g>`)}</g>`)}
 </g>
 ${lid(56,-8,'#528bc8','#bedbfc','#6198cc')}${lid(48,-16,'#2079d2','#0066cc','#096bd8')}
 <g transform="translate(0 -16) scale(1 .58) rotate(-45)">
   ${play(4,i=>`<g transform="rotate(${90*i})">
     <rect x="-35" y="-35" width="13" height="13" rx="2.5" fill="#78c4ff"/>
     <rect x="-19" y="-35" width="16" height="13" rx="2.5" fill="#358fe1"/>
     <rect x="0" y="-35" width="19" height="13" rx="2.5" fill="#4d9fee"/>
     <rect x="-35" y="-19" width="13" height="28" rx="2.5" fill="#3790e3"/>
     <rect x="-35" y="12" width="13" height="7" rx="1.5" fill="#6dbafa"/>
   </g>`)}
   <rect x="-19" y="-19" width="38" height="38" rx="4" fill="#5faef5"/>
   <rect x="-13" y="-13" width="26" height="26" rx="2.5" fill="#2384d9"/>
 </g>
 </g></svg>`
}
function home(){
 document.title='学习路径 · NPU 学习手册';
 const last=progress.last;
 const resume=last!==null;
 const goals=['找到主机、设备和数据各自的位置。','跟着两个算例，看核内怎样搬数和计算。','把接口、通信端点和搬运引擎分开看。','从一次通信的目标，找到负责执行的组件。','沿着代码看参数怎样变成硬件动作。','查拓扑，读曲线，判断证据能说明什么。'];
 library.innerHTML=`<div class="hero"><div class="hero-inner"><div>
  <div class="overline">昇腾 950DT　/　计算与通信</div>
  <h1>读懂一台 A5 服务器</h1>
  <p>从 CPU 发出任务，到 NPU 算出结果。跟着一份数据，看它怎样在主机、计算核和另一张卡之间移动。</p>
  <div class="hero-actions"><a class="action" href="${lesson(last??0)}">${resume?'继续学习 · 第 '+book[last].num+' 章':'从第一章开始'}　›</a><a href="#map">探索知识地图　›</a></div>
  ${resume?`<div class="resume-text">上次读到　${book[last].title}</div>`:''}
  </div><a class="hero-art" href="#explore" aria-label="进入整机探索">${chipArt()}</a></div></div>
  <div class="path-area"><div class="path-heading"><div><h2>学习路径</h2><span>6 篇　·　30 章　·　<a href="#labs">9 个交互实验 ›</a></span></div>
  <div class="path-meter"><span>已学完 ${progress.done.length} / 30 章</span><div><i style="width:${progress.done.length/30*100}%"></i></div></div></div>
  <div class="path-grid">${parts.map((title,i)=>{
   const group=book.filter(d=>d.part===i),url='#lesson-'+group[0].num;
   return `<div class="path-card"><a class="path-top" href="${url}">${homeIcon(i)}<span>第${'一二三四五六'[i]}篇</span></a><h3><a href="${url}">${title} <span>›</span></a></h3><p>${goals[i]}</p>
   <div>${group.map(d=>`<a href="#lesson-${d.num}" class="${progress.done.includes(+d.num-1)?'finished':''}"><span>${d.num}</span>${d.title}</a>`).join('')}</div></div>`
  }).join('')}</div>
  <div class="path-end"><span>阅读进度保存在当前浏览器中，章末可标记学完。</span><a href="#lesson-30">术语与资料来源 ›</a></div></div>`
}
// 地图按主题排版。归属、组成和示例用法由每个概念的具名关系给出，不用行号推断。
const ubSpec='https://www.unifiedbus.com/zh/docs/UB-Base-Specification-2.1.0/function-layer/';
const modelRef=[ubSpec+'overview.html','灵衢规范 §8.1'];
const jettyRef=[ubSpec+'basic-concepts/jetty/jetty-overview.html','灵衢规范 · Jetty'];
const memoryRef=['https://public-download.obs.cn-east-2.myhuaweicloud.com/ascend/%E6%98%87%E8%85%BE950%20NPU%E6%9E%B6%E6%9E%84%E7%99%BD%E7%9A%AE%E4%B9%A6.pdf#page=32','昇腾 950 白皮书 §4.6.3'];
function concept(name,kind,chapter,lab,example,description,relations,ref){
 return {name,kind,chapter,lab,example,description,relations,ref}
}
const nodes={
 adapter:concept('torch_npu','PyTorch 的昇腾后端适配',7,'source','PrivateUse1  /  ProcessGroupHCCL',
  'PyTorch 需要知道张量在哪种设备上。torch_npu 注册昇腾后端，普通算子与分布式通信分别有各自的分派入口。',{上层框架:'pytorch',算子示例:'aclnn',通信示例:'hccl'},['https://gitcode.com/Ascend/pytorch/blob/3363ea59d49f3e08cfd8d4a1f532b756ccda0682/torchnpugen/gen_backend_stubs.py#L799','torch_npu 注册模板']),
 aclnn:concept('aclnn','CANN · 单算子接口',7,'source','aclnnAddGetWorkspaceSize → aclnnAdd',
  '向量加法先根据输入等信息得到执行计划和所需临时空间，再将计划提交到流。一次算子调用可能下发多个设备任务。',{所属软件栈:'cann',使用:'stream',计算示例:'aiv'},['https://gitcode.com/cann/ops-math/blob/30e83887638d88056b6a4162c71292bcd699a348/math/add/op_api/aclnn_add.cpp#L349','Add 的执行计划']),
 context:concept('Context','Runtime · 设备上下文',2,'source','aclrtSetDevice  /  aclrtCreateContext',
  '当前线程通过上下文使用一台设备。选卡可建立默认上下文，也可以显式创建和切换。一个上下文可有多条流。',{接口:'acl',关联设备:'npu',任务排序:'stream'},['https://gitcode.com/cann/runtime/blob/df0de8c038924dc320e74c938f6d5ea56ee731f0/docs/zh/api_ref/05_context_management.md#L47','Runtime 设备上下文']),
 stream:concept('Stream','Runtime · 任务流',2,'source','aclrtCreateStream  /  aclrtSynchronizeStream',
  '同一条普通流中的任务按顺序执行。不同流可能并行。流里可以安排计算、复制或等待事件，并不独占某颗计算核。',{所属上下文:'context',跨流依赖:'event',设备调度:'stars'},['https://gitcode.com/cann/runtime/blob/df0de8c038924dc320e74c938f6d5ea56ee731f0/docs/zh/api_ref/06_stream_management.md#L535','Runtime 流管理']),
 event:concept('Event','Runtime · 同步事件',2,'source','aclrtRecordEvent → aclrtStreamWaitEvent',
  '把生产流中已经提交的工作记录在事件里，让消费流的后续任务等它完成。这个等待发生在流上，CPU 可以继续提交其他任务。',{配合使用:'stream',所属上下文:'context'},['https://gitcode.com/cann/runtime/blob/df0de8c038924dc320e74c938f6d5ea56ee731f0/docs/zh/api_ref/07_event_management.md#L377','Runtime 事件管理']),
 rank:concept('rank','通信域内的成员编号',9,'source','HcclGetRankId',
  '在一个通信域内按编号区分参与者。即使每个进程只看到一张编号为 0 的设备，两个进程在同一通信域内也能分别是 rank 0 和 1。',{通信库:'hccl',设备编号:'deviceid'},['https://gitcode.com/cann/hcomm/blob/69d1749bc65143ef35a8385f28495501b015d6cb/docs/zh/api_ref/comm_mgr_c/HcclGetRankId.md#L28','HCOMM 成员编号查询']),
 deviceid:concept('设备 ID','运行时选择设备的编号',25,'explore','aclrtGetLogicDevIdByUserDevId  /  aclrtGetPhyDevIdByUserDevId',
  '容器和可见设备设置会影响编号。程序中的 0 是当前可见列表的首个设备。对照运维记录时还要查物理设备号。',{选中设备:'npu',建立上下文:'context',组内编号:'rank'},['https://gitcode.com/cann/runtime/blob/df0de8c038924dc320e74c938f6d5ea56ee731f0/docs/zh/api_ref/04_device_management.md#L1701','Runtime 设备编号']),
 core:concept('AI Core','950 · AI 计算子系统',5,'compute','1 AIC + 2 AIV',
  '按这款芯片的分离架构，一组包含一个矩阵核和两个向量核。程序可单独用某类核，也能安排协作。这个配比没有规定每次算子必须占用几个核。',{位于:'npu',计算核:'aic aiv',核内存储:'buffer'},['https://public-download.obs.cn-east-2.myhuaweicloud.com/ascend/%E6%98%87%E8%85%BE950%20NPU%E6%9E%B6%E6%9E%84%E7%99%BD%E7%9A%AE%E4%B9%A6.pdf#page=13','950 白皮书 · 第 3 章']),
 stars:concept('STARS','950 · 硬件任务调度器',3,'explore','STARS 2.0',
  '主机提交任务后，设备调度器结合任务依赖和可用资源分派工作。矩阵乘法由计算单元执行，数据搬运由相应引擎执行。',{位于:'npu',调度示例:'aic aiv sdma ccu',任务顺序:'stream'},['https://public-download.obs.cn-east-2.myhuaweicloud.com/ascend/%E6%98%87%E8%85%BE950%20NPU%E6%9E%B6%E6%9E%84%E7%99%BD%E7%9A%AE%E4%B9%A6.pdf#page=27','950 白皮书 · 调度']),
 l2:concept('L2 Cache','950 · 主要服务 AI 计算的缓存',4,'explore','ACL_DEV_ATTR_L2_CACHE_SIZE',
  '计算核读取数据时可能命中 L2，减少访问设备内存的次数。它和矩阵核内显式管理的 L1 Buffer 用法不同。AI CPU 另有自己的缓存。',{位于:'npu',服务对象:'aic aiv',后端内存:'hbm'},['https://public-download.obs.cn-east-2.myhuaweicloud.com/ascend/%E6%98%87%E8%85%BE950%20NPU%E6%9E%B6%E6%9E%84%E7%99%BD%E7%9A%AE%E4%B9%A6.pdf#page=25','950 白皮书 · 存储层次']),
 gm:concept('GM','编程视角 · 全局内存',4,'mapping','GlobalTensor  /  SetGlobalBuffer',
  '同一段核函数接收全局地址。当传入本地设备指针时，它可以指向本卡 HBM。换成已映射的主机内存地址，原始字节仍在 DDR。',{可能指向:'hbm ddr',核内暂存:'buffer'},['https://github.com/MrMC-Sqz/ascend-a5-guide/blob/3026f6abeb8cc1aa94540ab60e400db55a95d1aa/bench/mapped_bench.asc#L24','核函数使用全局地址']),
 prof:concept('msprof','性能分析工具',27,'performance','op_summary · Task Type / Task Duration',
  '主机上的秒表给出应用等待时间。要看各任务何时执行、是否重叠，可以用性能分析工具对照设备时间线。手册实测曲线来自主机计时。',{查看任务流:'stream',设备示例:'npu'},['https://gitcode.com/Ascend/msprof/blob/a245aa7b17a5bbb60061daea404016f70ba43c30/docs/zh/user_guide/profile_data_file_references.md#L423','msprof 结果字段']),

 pytorch:concept('PyTorch','训练与推理框架',24,'source','torch.distributed.all_reduce',
  '程序通过集合通信接口表达多卡求和。选用 HCCL 后端时，进程组把请求交给昇腾通信库。',{昇腾适配:'adapter',通信后端:'hccl'}),
 vllm:concept('vLLM','推理框架',9,'source','tensor_parallel_size',
  '张量并行可以把一层的计算拆到多张卡。各卡得到同一输出的部分和时，可能需要集合通信。具体操作取决于模型和配置。',{计算框架:'pytorch',集合通信示例:'hccl'}),
 cann:concept('CANN','昇腾软件栈',15,'source','aclrtMemcpy  /  HcclAllGather',
  'CANN 提供运行时、算子和通信等能力。应用可用 AscendCL 管理设备，也可用 HCCL 发起集合通信。',{运行时接口:'acl',算子接口:'aclnn',通信组件示例:'hccl shmem hixl'}),
 acl:concept('AscendCL','应用编程接口',20,'transfer','aclrtMemcpy',
  '应用通过 AscendCL 的 aclrt 接口管理设备、内存和任务。同步拷贝要看源与目标地址，不能靠枚举选择硬件后端。',{所属软件栈:'cann',资源示例:'context stream event',同卡拷贝示例:'sdma'}),
 hccl:concept('HCCL','集合通信库',16,'source','HcclAllReduce',
  '每个参与者提出相同的求和目标，HCCL 选择算法并准备资源。这里用 HCCL 指对上提供集合操作的库。',{所属软件栈:'cann',通信基础库:'hcomm',成员编号:'rank',可选执行单元:'aiv ccu'}),
 hcomm:concept('HCOMM','通信基础库',16,'source','HcclChannelAcquire',
  'HCOMM 为 HCCL 等调用方提供通信域、通道等资源管理和数据搬运能力。通道使用哪种协议要看配置。',{调用方示例:'hccl',通道访问模型:'ubmem urma',执行单元示例:'aicpu aiv'}),
 shmem:concept('SHMEM','共享内存通信库',17,'source','aclshmemx_udma_put_nbi  /  aclshmemx_mte_put_nbi',
  '给出对端编号和对称内存中的位置，就能表达一次 put。设备端可以把请求放进队列，也可以按映射地址逐块写出。',{示例访问模型:'urma ubmem',示例搬运单元:'udma mte'}),
 hixl:concept('HIXL','数据传输库',17,'performance','TransferSync',
  '程序用本地地址和远端地址描述传输。性能实验中的卡间用例采用同步调用，后端取决于端点、内存类型和配置。',{调用方示例:'host',卡间实测通路:'urma'}),
 bus:concept('UB','互联体系 · UnifiedBus',10,'explore','npu-smi info -t topo',
  '这里的 UB 指灵衢。拓扑表中的 UB 表示设备之间通过灵衢互联。要知道程序怎样访问对端，还要看它用的编程模型。',{功能层模型:'urma ubmem',实机连接:'host npu'},modelRef),
 pcie:concept('PCIe','互联技术',10,'explore','ACL_DEV_ATTR_HD_CONNECT_TYPE',
  '主机可以通过 PCIe 接入加速设备。要确认一台服务器实际采用的接入方式，请查询主机到设备的连接属性。',{连接示例:'host npu'}),
 hccs:concept('HCCS','互联技术',10,'explore','npu-smi info -t topo',
  '部分昇腾平台使用 HCCS 互联设备。本手册的八卡实机上，卡间拓扑报告的是 UB。',{连接对象示例:'npu',本机卡间互联:'bus'}),
 urma:concept('URMA','UB 功能层 · 异步访问模型',11,'compare','urma_post_jetty_send_wr  /  urma_post_jfs_wr',
  '把读、写或发送消息描述成工作请求。Jetty 是这个模型里的基本通信单元。请求提交后，程序按约定检查完成状态。',{所在体系:'bus',通信单元:'jetty',完成通知:'jfc',另一种模型:'ubmem'},modelRef),
 jetty:concept('Jetty','URMA · 通信单元',12,'jetty','urma_create_jetty  /  urma_post_jetty_send_wr',
  '标准 Jetty 关联发送队列 SQ 和接收队列 RQ。单边 Jetty 只关联其中一条，JFS 用于发送，JFR 用于接收。UBMem 按地址访存时无需向 Jetty 提交请求。',{所属模型:'urma',完成通知:'jfc'},jettyRef),
 jfc:concept('JFC','URMA · 完成对象',12,'jetty','urma_create_jfc  /  urma_poll_jfc',
  'JFC 关联一条完成队列 CQ。硬件按需写入 CQE。软件通过 JFC 取得完成记录，库还可以用本地表还原请求标识。多个 Jetty 可以共享一个 JFC。',{所属模型:'urma',可关联:'jetty'},jettyRef),
 ubmem:concept('UBMem','UB 功能层 · 同步访存模型',13,'mapping','Load  /  Store  /  Atomic',
  '灵衢规范称之为 Load/Store 同步访问。昇腾 950 白皮书使用 UB Memory 这个名称。设备取得有权访问的映射地址后，可以按地址读写对端内存，也支持部分原子操作。建立映射本身不会搬走数据。',{所在体系:'bus',读写操作:'load store',另一种模型:'urma'},memoryRef),
 load:concept('Load','UBMem · 读操作',13,'mapping','value = mapped[2]',
  '假设对端数组已经就绪。设备从有效映射的第 3 个位置取值，读请求发往对端，数据沿相反方向返回。这里用伪代码表示地址语义。',{所属模型:'ubmem',对应写操作:'store'},memoryRef),
 store:concept('Store','UBMem · 写操作',13,'mapping','mapped[2] = value',
  '设备向有写权限的映射地址写值。对端读取前，双方还要按约定保证写入可见。这里用伪代码表示地址语义。',{所属模型:'ubmem',对应读操作:'load'},memoryRef),
 host:concept('Host CPU','主机处理器',2,'transfer','aclrtSynchronizeStream',
  '主机程序分配缓冲区、提交任务，按需要等待设备执行结束。任务提交和设备完成是两个不同的时刻。',{主机内存:'ddr',调度设备:'npu',接口示例:'acl'}),
 npu:concept('NPU','计算设备',3,'explore','aclrtGetDeviceInfo',
  '先从一台服务器中选一张卡。卡内的 AI Core 负责矩阵与向量计算，AI CPU 可执行控制程序，STARS 负责调度。数据可以保存在设备内存里。',{片上单元示例:'core aicpu stars ccu',存储与缓存:'hbm l2',选择设备:'deviceid'}),
 aicpu:concept('AICPU','NPU 内部 · 片上处理器',18,'engines','HcommLocalCopyOnThread',
  'AICPU 可以执行通信调度程序。它安排复制、等待与通知的次序。要知道哪个单元搬运数据，还要看它提交的任务。',{位于:'npu',可调度:'sdma udma'}),
 aiv:concept('AIV','AI Core · 向量核',5,'compute','DataCopy  /  Add',
  '向量核可以做逐元素运算，也能编排搬运。在映射写入的例子中，向量核用 MTE 分块读写数据。',{所属计算组:'core',核内搬运:'mte',局部缓冲:'buffer'}),
 aic:concept('AIC','AI Core · 矩阵核',8,'compute','LoadData  /  Mmad  /  Fixpipe',
  '矩阵核把输入块装入局部存储，交给 Cube 做乘加。累加结果从 L0C 经输出流水写回。',{所属计算组:'core',装载输入:'mte',局部存储:'buffer'}),
 ccu:concept('CCU','NPU 内部 · 集合通信引擎',18,'engines','HcclAllReduce',
  'CCU 按预先编排的任务组织搬运、归约和同步。上层的 AllReduce 调用只给出操作目标，确认是否选中 CCU 还需要实际记录。',{位于:'npu',上层库示例:'hccl',可发起:'urma'}),
 mte:concept('MTE','核内搬运单元',6,'engines','DataCopy  /  LoadData',
  '以向量核为例，MTE2 读入，MTE3 写出。写出的内容可以是用户数据，也可以是发给通信硬件的队列项。',{所在计算核:'aiv aic',读写示例:'buffer hbm'}),
 udma:concept('UDMA','通信搬运引擎',14,'engines','aclshmemx_udma_put_nbi',
  '在 SHMEM 示例中，核内的 MTE3 写出工作项。UDMA 按工作项中的地址和长度搬运用户数据。',{示例访问模型:'urma',提交工作项:'mte',数据所在内存:'hbm'}),
 sdma:concept('SDMA','系统级搬运引擎',14,'engines','aclrtMemcpyAsync',
  '同卡复制示例中，主机把任务交给流，SDMA 读写设备内存。只知道调用了异步接口，还无法确定是否走这一分支。',{接口示例:'acl',读写示例:'hbm'}),
 ddr:concept('DDR','主机内存',4,'transfer','aclrtMallocHost',
  '设备取得主机内存的映射地址后，原始数据仍然放在主机的 DDR 中。要在卡上保留一份副本，仍需实际搬运。',{主机处理器:'host',映射访问示例:'ubmem'}),
 hbm:concept('HBM','高带宽内存',4,'transfer','aclrtMalloc',
  '本机每张卡有自己的 HBM。先找出数据存在哪张卡上，再判断是同卡复制还是跨卡传输。',{所在设备:'npu',搬运示例:'mte udma sdma'}),
 buffer:concept('核内缓冲','计算核内的局部存储',4,'compute','LocalTensor  /  LoadData',
  '向量核的 Unified Buffer 也简称 UB，和灵衢 UnifiedBus 含义不同。矩阵计算还会使用 L1、L0A、L0B 和 L0C。',{使用它的核:'aiv aic',核内搬运:'mte'})
};
window.mapKey=k=>Object.keys(nodes).find(id=>nodes[id].name===k)||({CPU:'host',Cube:'aic',MTE2:'mte',MTE3:'mte',L1:'buffer',L0C:'buffer',JFS:'jetty',JFR:'jetty'})[k];

// 每个示例单独给出场景和代码，防止串接不同入口或不同版本的实现。
const routesMap={
 add:{title:'向量加法',lab:'source',intro:'对照源码实验室中的 int32 示例。从框架分派到算子计划，最后看一种可用的设备实现。',steps:[
  ['pytorch','两个张量都在 NPU 0，a = [−2, 3]，b = [1, 4]。选择两个张量逐项相加的重载。','torch.add(a, b)'],
  ['adapter','设备后端借助 PrivateUse1 注册实现。这里 op-plugin 适配代码通过兼容性检查后进入 aclnnAdd 路径。','add.Tensor → EXEC_NPU_CMD(aclnnAdd, …)'],
  ['aclnn','用输入和输出描述生成执行计划并查询工作区。需要临时空间时，提交前先分配。','aclnnAddGetWorkspaceSize'],
  ['stream','在执行阶段把计划和当前流交给执行器。主机成功提交时，结果可能还未就绪。','aclnnAdd → CommonOpExecutorRun'],
  ['stars','切到硬件视角。在 950 架构中，STARS 可调度向量核任务。这里未采集这一次调用的硬件轨迹。','架构示意 · STARS 2.0'],
  ['aiv','参考 arch35 同类型分支，向量单元按位置计算 −2 + 1 和 3 + 4，将结果写回输出。','[−1, 7]']
 ]},
 put:{title:'队列写入',lab:'engines',intro:'SHMEM 设备端写入。先提交描述符，再由 UDMA 搬运数据。',steps:[
  ['shmem','选择设备端 UDMA put。对称内存和对端编号确定这次传输的目标。','aclshmemx_udma_put_nbi'],
  ['urma','用 URMA 的异步写语义描述这次操作。设备核准备好地址、长度和操作码。','WQE · WRITE'],
  ['jetty','在这个设备端分支中，MTE3 把工作项放入 Jetty 关联的发送队列 SQ。等它写好，AIV 再敲门铃。这里不调用主机侧的 liburma 提交函数。','aclshmemi_udma_copy_wqe_from_ub_to_sq_async → aclshmemi_udma_ring_sq_doorbell'],
  ['udma','UDMA 取出描述符，读取源卡 HBM 中的数据。核内缓冲区装的是工作项。','SQ → UDMA'],
  ['bus','本例的载荷通过灵衢端口离开源卡。具体的交换路径还要看实机拓扑。','UB · NPU 0 → NPU 1'],
  ['hbm','数据写入目标卡 HBM。发起端用 quiet 等待相关操作完成，对端何时使用结果要另行约定。','aclshmemx_udma_quiet']
 ]},
 mapped:{title:'映射写入',lab:'engines',intro:'SHMEM 设备端写入。假设已建立对端映射，沿着地址看每一块数据。',steps:[
  ['shmem','还是把 0 号卡的输入写到 1 号卡。这次选用 SHMEM 的 MTE put。','aclshmemx_mte_put_nbi'],
  ['ubmem','假设通道通过 UB Memory 映射了对端内存。结合对端编号与偏移，得到本核可以访问的目标地址。','aclshmem_ptr(dst, pe)'],
  ['aiv','源卡 AIV 把一次大传输拆成若干块，安排读入、写出和缓冲区复用。','分块循环 · AIV'],
  ['mte','MTE2 从本卡 HBM 读入核内缓冲，MTE3 把数据写到指向目标卡的地址。这里搬的是用户数据。','DataCopy · MTE2 / MTE3'],
  ['bus','地址译码定位对端，写请求和数据通过 UB 端口发出，目标侧检查地址和权限。','UB · NPU 0 → NPU 1'],
  ['hbm','写入落到目标卡 HBM。核内的搬运依赖和两张卡之间的就绪通知要分别处理。','目标缓冲区 · NPU 1']
 ]},
 reduce:{title:'两卡求和',lab:'source',intro:'跟读 HCCL 的 AIV Mesh OneShot 候选分支。实际选路需结合运行记录。',steps:[
  ['pytorch','两个进程都发起求和操作。每一张卡都需要完整的结果。','torch.distributed.all_reduce(x)'],
  ['adapter','进程组把集合请求交给已注册的 HCCL 后端。计算流记录输入就绪事件，通信流等该事件后才能使用输入。','ProcessGroupHCCL / hcclEvent.block'],
  ['hccl','HCCL 后端收到集合操作，在满足条件时可以选用 AIV 算法。这里只跟读一种选择。','HcclAllReduce'],
  ['hcomm','需要新建通道时，HCCL 通过 HCOMM 取得通信资源，并记录对端缓冲区地址。','HcclChannelAcquire'],
  ['aiv','OneShot 示例中，发送方将输入片段写到目标缓冲区，再标记就绪。接收方等待对应标记后归约。','Producer / Record / Consumer / WaitFlag'],
  ['mte','FP32 求和先复制第一份，后续在写回时执行原子加。AIV 编排读写和同步，不必单独出现一条向量 Add 指令。','CpGM2GM · SetAtomicOp → DataCopy → SetAtomicNone'],
  ['hbm','两个参与者把各自的输入 [1, 2] 和 [3, 4] 按位置求和。完成后，两端的输出缓冲区都有 [4, 6]。','[4, 6]']
 ]},
 copy:{title:'主机输入',lab:'engines',intro:'主机 DDR → NPU 0 的 HBM。这里讲 AIV 读取已映射主机内存的实现。',steps:[
  ['host','主机程序在 NPU 0 的 HBM 中分配输出缓冲，在主机 DDR 中分配输入缓冲。','aclrtMalloc → aclrtMallocHost'],
  ['ddr','主机检查 AIV 能否访问注册的 DDR 内存。这里假设已确认主机和设备通过 UB 连接。','aclrtHostMemMapCapabilities'],
  ['ubmem','注册这块主机内存，并取得供设备访问的别名地址。此时数据仍然在 DDR 中。','aclrtHostRegisterV2 → aclrtHostGetDevicePointer'],
  ['aiv','CPU 把输入写入 DDR，再启动设备核。输入参数是主机内存的设备侧地址，输出参数指向本卡 HBM。','std::memcpy → bench_copy'],
  ['mte','MTE2 经互联从 DDR 读入核内缓冲，MTE3 写到本卡 HBM。两次搬运间需要等待输入就绪。','DataCopy · MTE2 / MTE3'],
  ['hbm','设备上已有一份副本。主机等待流中的工作完成，然后才能安全地校验结果和解除映射。','aclrtSynchronizeStream']
 ]},
 mat:{title:'矩阵乘法',lab:'compute',intro:'跟着两个输入块，看数据怎样从 HBM 送到矩阵核参加乘加。',steps:[
  ['hbm','两个输入矩阵放在设备内存中。这里关注其中各一块如何送入矩阵核。','A、B · 全局内存'],
  ['mte','矩阵核的 MTE2 先把输入块送入 L1，再由 MTE1 装入提供给 Cube 的局部存储。','DataCopy → LoadData'],
  ['buffer','将左右输入分别装入 L0A 和 L0B。核内暂存空间有限，大矩阵要分块处理。','L1 → L0A / L0B'],
  ['aic','Cube 执行矩阵乘加，累加结果在 L0C。输出流水可以把结果写回全局内存。','Mmad → Fixpipe']
 ]}
};
const mapNarrow=matchMedia('(max-width:880px)');
function mapIndex(){
 const link=id=>`<a data-node="${id}" href="#map-${id}"><span></span>${nodes[id].name}</a>`;
 const row=(title,ids)=>`<div class="layer"><div class="layer-name">${title}</div><div>${ids.split(' ').map(link).join('')}</div></div>`;
 // 两条分支各自容纳其对象或操作。顺序只用于阅读。
 const branch=(id,title,items)=>`<div class="model-branch" data-model="${id}" role="group" aria-label="${nodes[id].name} ${title}">
   <div class="model-top">${link(id)}<strong>${title}</strong></div>
   <div class="model-children">${items.map(([k,label])=>`<div>${link(k)}<small>${label}</small></div>`).join('')}</div>
 </div>`;
 return `<div class="atlas">
   <b class="topic-name">整机与计算</b>
   ${row('主机与设备','host npu')}
   ${row('调度与通信','aicpu stars ccu')}
   <div class="layer"><div class="layer-name">计算子系统</div><div class="hw-group">${link('core')}<span class="relation-word">每组含</span>
     <span class="hw-child">${link('aic')}<small>× 1</small></span><span class="hw-child">${link('aiv')}<small>× 2</small></span></div></div>
   ${row('核内资源','mte buffer')}
   ${row('系统与通信搬运','sdma udma')}
   ${row('内存与缓存','ddr hbm l2')}
   ${row('全局地址视图','gm')}
   <b class="topic-name">软件与任务</b>
   ${row('框架与推理','pytorch vllm')}
   ${row('框架适配','adapter')}
   <div class="layer"><div class="layer-name">软件栈</div><div>${link('cann')}<span class="relation-word">提供</span>${link('acl')}${link('aclnn')}</div></div>
   ${row('运行时资源','context stream event')}
   <div class="layer"><div class="layer-name">集合通信</div><div>${link('hccl')}<span class="relation-word">使用</span>${link('hcomm')}</div></div>
   ${row('其他通信库','shmem hixl')}
   <b class="topic-name">互联与访问</b>
   ${row('互联技术','bus pcie hccs')}
   <div class="layer model-tree" role="group" aria-label="UB 功能层的两种编程模型">
    <div class="layer-name">UB 功能层<small>两种编程模型</small></div>
    <div class="model-pair">
     ${branch('urma','异步访问',[['jetty','通信单元'],['jfc','完成对象']])}
     ${branch('ubmem','同步访存',[['load','读操作'],['store','写操作']])}
    </div>
   </div>
   <b class="topic-name">定位与测量</b>
   ${row('设备与组内编号','deviceid rank')}
   ${row('性能分析','prof')}
 </div>`
}
function drawMap(){
 const [,route,requested]=location.hash.match(/^#map-(?:route-([a-z]+)-)?([a-z0-9]+)$/)||[];
 const pick=Object.hasOwn(nodes,requested)?requested:'npu';
 const sample=Object.hasOwn(routesMap,route)&&routesMap[route].steps.some(([id])=>id===pick)?route:'';
 const guide=routesMap[sample],chain=guide?.steps.map(([id])=>id)||[];
 const stage=chain.indexOf(pick);
 const node=nodes[pick],{name,chapter,kind,relations,ref}=node;
 const [,description,example]=guide?.steps[stage]||[pick,node.description,node.example];
 const lab=guide?.lab||node.lab;
 const associated=new Set(Object.values(relations).flatMap(keys=>keys.split(' ')));
 const href=id=>'#map-'+(chain.includes(id)?'route-'+sample+'-':'')+id;
 document.title=(guide?.title||name)+' · 知识地图 · NPU 学习手册';
 const first=!$('.map-area');
 if(first){
 library.innerHTML=`<div class="map-area"><div class="map-heading"><div><h1>知识地图</h1><p>点选概念查看归属和用途，或跟随示例逐步查看接口和数据流。</p></div><a href="#lesson-30">查术语 ›</a></div>
 <div class="map-filters" role="navigation" aria-label="按例子探索"><a href="#map" data-route="">自由探索</a>${Object.entries(routesMap).map(([id,r])=>`<a data-route="${id}" href="#map-route-${id}-${r.steps[0][0]}">${r.title}</a>`).join('')}</div>
 <div class="trace-info"></div>
 <div class="map-layout">${mapIndex()}<div class="concept" aria-live="polite"></div></div>
 <div class="map-foot">蓝色表示当前概念，浅蓝表示关联项。各行按主题分组，示例数字表示讲解顺序。两条分支只列出常用对象和操作。</div></div>`;
 }
 for(const b of library.querySelectorAll('[data-route]')){
   if(sample===b.dataset.route)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')
 }
 for(const b of library.querySelectorAll('[data-node]')){
   const k=b.dataset.node,i=chain.indexOf(k);
   b.href=href(k);
   b.classList.toggle('linked',sample?i>=0:associated.has(k));
   if(k===pick)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');
   b.firstChild.textContent=i<0?'':i+1
 }
 const links=ids=>ids.map(id=>`<a href="${href(id)}">${nodes[id].name}</a>`);
 const trace=$('.trace-info');
 trace.hidden=!sample;
 trace.innerHTML=sample?`<div>${links(chain).join('<i>›</i>')}</div><small>${guide.intro}</small>`:'';
 if(sample)trace.querySelectorAll('a')[stage].setAttribute('aria-current','true');
 const stepNav=stage<0?'':`<div class="trace-nav">${stage?`<a rel="prev" href="${href(chain[stage-1])}">‹ 上一步</a>`:'<span></span>'}<span>${stage+1} / ${chain.length}</span>${stage<chain.length-1?`<a rel="next" href="${href(chain[stage+1])}">下一步 ›</a>`:`<a href="${href(chain[0])}">重新看 ›</a>`}</div>`;
 const panel=$('.concept');
 const related=Object.entries(relations).map(([role,keys])=>`<div class="adjacent"><b>${role}</b><div>${links(keys.split(' ')).join('')}</div></div>`).join('');
 panel.innerHTML=`<div class="overline">${kind}</div><h2>${name}</h2><p>${description}</p>
 <code>${esc(example)}</code>${stepNav}${related}
 ${ref?`<div class="map-ref">${external(...ref)}</div>`:''}
 <div class="map-study"><a href="${lesson(chapter-1)}">${book[chapter-1].num}　${book[chapter-1].title} ›</a><a class="action" href="#${lab}">${pages[lab][0]}　›</a></div>`;
 const row=library.querySelector('[data-node][aria-current]').closest('.layer');
 if(mapNarrow.matches){
   row.after(panel);
   if(requested){
    const top=row.getBoundingClientRect().top;
    if(top<45||panel.getBoundingClientRect().bottom>innerHeight)window.scrollBy(0,top-60)
   }else window.scrollTo(0,0)
 }else{
   $('.map-layout').append(panel);
   const area=$('.map-layout').getBoundingClientRect(),rect=row.getBoundingClientRect();
   const margin=64;
   if(!requested||first&&rect.bottom<innerHeight)window.scrollTo(0,0);
   else if(rect.bottom>innerHeight||rect.top<margin){
     const destination=first||rect.bottom>innerHeight?innerHeight*.39:Math.min(200,innerHeight*.3);
     window.scrollBy(0,Math.min(rect.top-margin,Math.max(area.top-margin,rect.top-destination)))
   }
 }
}

function showLibrary(){
 if(!inLibrary()){library.replaceChildren();return}
 if(location.hash.startsWith('#map'))drawMap();
 else{home();window.scrollTo(0,0)}
}
mapNarrow.addEventListener('change',()=>{if(location.hash.startsWith('#map'))drawMap()});
window.addEventListener('hashchange',showLibrary);showLibrary();

window.addEventListener('hashchange',routeLab);routeLab();
})();
