'use strict';
(()=>{
const {$,all,escape:esc,fmt,pad,ms,icon,csv,options,urlState,modes,items,bySlug,byMode,stats,mode,stage,link,title,unit,groups,isCampaign,result,modeType}=UI
const m=document.body.dataset.mode
const qs=new URL(location.href).searchParams,md=modes[m]
const sum=(a,k)=>a.reduce((s,x)=>s+(typeof k==='function'?k(x):x[k]),0)
const max=(a,k)=>a.reduce((best,x)=>!best||x[k]>best[k]?x:best,null)
const median=(a,key)=>{
 const n=a.length,mid=n>>1,values=a.map(v=>v[key]).sort((a,b)=>a-b)
 return n%2?values[mid]:(values[mid]+values[mid-1])/2
}
const percent=x=>Math.round(x*1000)/10+'%'
const number=(name,v,u='')=>`<div><dt>${name}</dt><dd>${v}${u?'<small>'+u+'</small>':''}</dd></div>`
const groupModes=g=>Object.keys(modes).filter(k=>modes[k].group===g)
const selectMenu=`<select id="category" aria-label="选择玩法"><option value="">全部玩法</option>${options(m)}</select>`
const browse=k=>'../index.html?mode='+k+'#browse'
const detail=i=>link(i,'../')
const footer=`<div class="foot"><a href="index.html">全部玩法</a><a href="../index.html#browse">关卡检索</a><a href="#top">回到顶部 ↑</a></div>`
const ratioLine=(a,k,v)=>`<span class="meter"><i style="width:${v?Math.max(1,100*a[k]/v):0}%"></i></span>`
$('brandIcon').innerHTML=icon
function bind(){
 $('category').onchange=e=>location.assign((e.target.value||'index')+'.html')
 document.documentElement.dataset.ready='true'
}
if(!m){
 const pane=k=>{
  const v=modes[k],group=byMode[k],peak=max(group,'p')
  return `<article class="panel entry">
  <div class="row"><h3><a href="${k}.html">${v.name} <span>↗</span></a></h3><a class="tone" href="${browse(k)}">${fmt(group.length)} 个入口</a></div>
  <b>${v.tag}</b><p>${v.logic}</p>
  <div class="row mini"><span>${fmt(sum(group,'w'))} 个配置段</span><a href="${detail(peak)}#design">在场峰值 ${peak.p} ↗</a></div>
  </article>`
 }
 const groupNo=g=>groups.indexOf(g)+1
 $('main').innerHTML=`<div class="intro"><div><div class="tag">关卡图鉴　/　玩法分析</div><h1>全部玩法</h1><p>按推进条件和胜负目标分组。查看一类玩法的关卡变化，或直接打开峰值所在关卡。</p></div>
 <dl class="numbers">${number('玩法分类',Object.keys(modes).length)}${number('关卡与地图',fmt(items.length))}${number('演算时长',fmt(Math.round(stats.frames/108000)),'小时')}</dl></div>
 <div id="jump" class="row"><div class="cluster">${groups.map(g=>`<a class="btn" href="#type${groupNo(g)}">${g} <small>${groupModes(g).length}</small></a>`).join('')}</div>${selectMenu}</div>
 ${groups.map(g=>`<section class="deck" id="type${groupNo(g)}"><div class="row"><h2><span class="tag">${pad(groupNo(g))}</span>　${g}</h2><span class="sub">${fmt(sum(groupModes(g),k=>byMode[k].length))} 个入口</span></div><div class="cards">${groupModes(g).map(pane).join('')}</div></section>`).join('')}
 <p class="hint sub">入口数包含多人对战的独立地图。每个关卡的统计来自一次本地演算，详情页列出操作、地图与配置来源。</p>${footer}`
 bind()
 if(/^#type[1-6]$/.test(location.hash))$(location.hash.slice(1)).scrollIntoView()
 return
}
const {facts,cells,counts}=Metrics
const tuning=window.Tuning
const scope=['SuggestPower','suggestScore','maxPower','seedHp','hpUpgrade','attackUp','waveGold','waveExp','bloodDropMinPower','BossMaxHp','chapterLevel'].filter(k=>tuning&&new Set(byMode[m].map(i=>tuning.profiles[i.s]?.values[k])).size>1&&byMode[m].every(i=>Number.isFinite(tuning.profiles[i.s]?.values[k])))
const data=byMode[m].map((item,idx)=>({...item,...facts[item.s],...(tuning?.profiles[item.s]?.values||{}),idx,seconds:+(item.f/30).toFixed(2),ratio:item.u?Math.round(1000*item.v/item.u)/10:0}))
const many=data.length>1
const first=data[0],last=data.at(-1)
const stageTag=i=>esc(stage(i))
const formatID=i=>m==='tower'?String(i.id-11000):m==='jungle'?String(i.id-22000):m==='pvp'?String(i.room):String(i.id)
const labels=Object.entries(counts).sort((a,b)=>b[1]-a[1])
const names=['左上','上方','右上','左侧','中央','右侧','左下','下方','右下']
const foeTotal=sum(data,'u'),moving=sum(data,'v'),actives=sum(data,'n'),spawnOverlap=sum(data,'over')
const obstacles=data.filter(i=>i.b>0),peak=max(data,'p'),shot=max(data,'sp'),duration=max(data,'f'),over=max(data,'maxover'),dense=max(data,'solid')
const types=[...new Set(data.map(modeType))],maps=new Set(data.flatMap(i=>i.maps))
const chapters=data.filter(i=>i.ok).length,draws=data.filter(i=>i.draw).length
const from=i=>`<a href="${detail(i)}">${stageTag(i)}</a>`
const frameLink=(i,shots=false)=>detail(i)+`?wave=${shots?i.sn:i.px}&amp;frame=${shots?i.st:i.pt}#inspect`
function observations(){
 const opening=types.map(t=>`${t} ${data.filter(i=>modeType(i)===t).length} 个`).join('、')
 let left=opening+'。'
 if(m==='gold')left+=`这 ${data.length} 个入口共用一套 ${first.w} 段流程。在当前输入下，各关用时和击杀数相同。推荐战力与奖励会随编号变化。`
 else if(m==='jungle')left+=`共用同一主地图，涉及 ${new Set(data.map(i=>tuning?.profiles[i.s]?.first)).size} 组首段编号。比较推荐评分和实际在场峰值，可观察成长数值与出场节奏如何分别变化。`
 else if(m==='normal'||m==='hard'){
  const firstRoom=data.find(i=>!i.kind),firstClock=data.find(i=>i.kind===2)
  if(firstRoom&&firstClock)left+=`从第 ${firstRoom.id} 关引入换房和地形，第 ${firstClock.id} 关开始出现计时增援。`
 }else if(md.group==='首领'){
  left+=`单次计伤中位数为 ${fmt(median(data,'h'))}。比较首领时还要看时限，遇到躲避阶段时可用伤害曲线找到输出中断的位置。`
 }else if(m==='pvp'){
  left+=`这里共有 ${new Set(data.map(i=>i.id)).size} 个规则编号和 ${data.length} 条地图记录。编号相同的地图可以单独对照出生点和遮挡。`
 }else if(m==='guard'){
  left+=`魔植位于地图中央。转入首领段时，要同时看魔植能量、剩余生命和外圈尚未清掉的敌人。`
 }else if(m==='endless'||m==='divine'){
  left+=`记录到达 ${first.seen} / ${first.w} 个编号。到达终段之前，玩家要连续处理普通目标并选择技能。`
 }else if(md.group==='对战'||m==='expedition'){
  left+=`共有 ${fmt(actives)} 段可播放的对抗。回放标注我方、队友和对手，重新出场会形成新轨迹。`
 }else if(m==='tower'){
  left+=`每层配置 ${Math.min(...data.map(i=>i.w))} 至 ${Math.max(...data.map(i=>i.w))} 段。先看位置池如何安排出生点，再检查同一张地图上不同阵容的区别。`
 }else if(m==='kungfu'||m==='ultimate'){
  left+=`实际记录中有 ${fmt(sum(data,'boss'))} 段出现首领。选择耗时较长的关卡，可结合该关的流派抗性解释单次交锋为何持续较久。`
 }else if(m==='raid'){
  left+=`${data.filter(i=>i.solo).length} 个节点按首领规则计伤。其余节点可以按批次观察地图内的站位变化。`
 }else{
  left+=`本组共记录 ${fmt(sum(data,'boss'))} 个有首领出场的战斗段，发生 ${fmt(sum(data,'picks'))} 次选择。`
 }
 let pressure=spawnOverlap?`有 ${fmt(spawnOverlap)} 段在增援到达时仍有此前的敌人。最多的一次发生在 ${from(over)}，当时还剩 ${over.maxover} 个。`:`在场峰值为 ${peak.p} 个目标，见 ${from(peak)}。`
 if(shot.sp)pressure+=`敌方弹道最密时有 ${shot.sp} 条同时在场。`
 if(many&&duration.f>median(data,'f')*1.4)pressure+=`最长记录为 ${ms(duration.f)}，超过本组用时中位数 ${ms(median(data,'f'))}。`
 if(scope.length){
  const key=scope[0]
  left+=`按目录首尾对照，${tuning.labels[key]}分别为 ${fmt(first[key])} 与 ${fmt(last[key])}。`
 }
 const world=obstacles.length?`${fmt(obstacles.length)} 个入口有内部阻挡。按每关采用的地图去重后，石块、水域和静态阻挡分别有 ${fmt(sum(data,'stone'))}、${fmt(sum(data,'water'))} 和 ${fmt(sum(data,'wall'))} 处。`:'当前记录的地图内没有石块、水域或静态阻挡。可利用空间主要受到四周边界、敌人站位与攻击范围影响。'
 return `<article><h3>如何推进</h3><p>${left}</p></article><article><h3>压力来自哪里</h3><p>${pressure}</p></article><article><h3>地形如何限制走位</h3><p>${world}</p></article>`
}
const axes={p:'在场峰值',sp:'敌方弹道峰值',seconds:'演算用时',u:'敌方轨迹',over:'增援叠加段数',k:'击杀',h:'伤害',ratio:'位移占比',b:'内部阻挡',n:'可播放段数'}
for(const key of scope)axes[key]=tuning.labels[key]
const show=(n,k)=>k==='seconds'?ms(Math.round(n*30)):k==='ratio'?fmt(n)+'%':fmt(+n.toFixed(1))
let active=data.find(i=>i.s===qs.get('stage'))||peak
let axis=Object.hasOwn(axes,qs.get('axis'))?qs.get('axis'):scope[0]&&['gold','jungle','guard','tower'].includes(m)?scope[0]:md.group==='首领'?'sp':'p'
let ranges=[],tick=0
function heatmap(){
 const high=Math.max(...cells,1)
 return `<section class="panel heat"><div class="row"><h2>敌方出场分布</h2><span class="mini">地图上方 ↑</span></div>
 <div class="grid9">${cells.map((v,i)=>`<div style="--n:${.05+.95*Math.sqrt(v/high)}" class="${v/high>.29?'dark':''}"><span>${names[i]}</span><b>${fmt(v)}</b><span>${percent(v/Math.max(foeTotal,1))}</span></div>`).join('')}</div>
 <p class="sub">把每张地图按地面边界等分为九块。数字是各区域的敌方轨迹起点数。边界外的起点计入相邻边缘。</p></section>`
}
function enemyList(){
 return `<section class="panel composition"><div class="row"><h2>常见目标</h2><span class="sub">${labels.length} 种</span></div>
 <p class="sub">共 ${fmt(foeTotal)} 条敌方轨迹，其中 ${fmt(moving)} 条有位移，占 ${percent(moving/Math.max(1,foeTotal))}。</p>
 <div class="foes">${labels.slice(0,7).map(([id,n])=>`<a href="../index.html?mode=${m}&amp;q=${id}#browse"><span>${esc(title(id))}<small>${id}</small></span>${ratioLine({n},'n',labels[0][1])}<b>${fmt(n)}</b></a>`).join('')}</div>
 <p class="mini">点目标名称查看相关关卡。记录包含召唤、分裂和重新出场，计数可能高于击杀数。</p></section>`
}

const spots=[['同时在场最多',peak,fmt(peak.p)+' 个目标',frameLink(peak)],...(shot.sp?[['敌方弹道最密',shot,fmt(shot.sp)+' 条弹道',frameLink(shot,true)]]:[]),...(spawnOverlap?[['增援留存最多',over,over.maxover+' 个留存',detail(over)+'#design']]:obstacles.length?[['阻挡格最多',dense,fmt(dense.solid)+' 格',detail(dense)+'#inspect']]:many?[['演算时间最长',duration,ms(duration.f),detail(duration)+'#playback']]:[])]
$('main').innerHTML=`<div class="intro">
 <div><div class="tag"><a href="index.html">全部玩法</a>　/　${md.group}</div><h1>${md.name}</h1><p>${md.tag}</p></div>
 <dl class="numbers">${number('关卡与地图',fmt(data.length))}${number('配置段数',fmt(sum(data,'w')))}${number('在场峰值',peak.p)}${number('用时中位数',ms(median(data,'f')))}</dl>
 </div>
 <div class="row modeNav"><div class="cluster"><a class="btn" href="index.html">‹ 全部玩法</a>${selectMenu}</div>
 <div class="cluster"><button id="download">导出指标 ↓</button><a class="btn primary" href="${browse(m)}">查看全部 ${fmt(data.length)} 个入口</a></div></div>
 <section class="panel read"><h2>这一玩法怎样安排战斗</h2><p class="lead">${md.logic}</p><div class="observations">${observations()}</div></section>
 <section class="panel progression" id="curve">
 <div class="row"><h2>${many?'关卡变化':'关卡记录'}</h2><div class="cluster">
 ${many?'按 <select id="axis" aria-label="比较指标">'+Object.entries(axes).map(([k,v])=>`<option value="${k}" ${axis===k?'selected':''}>${v}</option>`).join('')+'</select> 查看':''}</div></div>
 ${many?' <p class="sub" id="curveHelp"></p><div id="bars"></div><div class="row barSummary" id="barSummary"></div>':''}
 <div class="row chooser">
 <div class="cluster"><button id="before" aria-label="上一关">‹</button><select id="selectStage" aria-label="选择关卡">${data.map(i=>`<option value="${i.idx}">${stageTag(i)}${m==='pvp'?' · '+esc(i.geo):''}</option>`).join('')}</select><button id="after" aria-label="下一关">›</button></div>
 <div id="position" class="sub"></div></div>
 <div id="stage"></div></section>
 <div class="row picksTitle"><h2>值得回看的位置</h2><small>点击查看对应关卡</small></div>
 <div class="spots">${spots.map(([title,i,value,href])=>`<a href="${href}"><span>${title} ↗</span><b>${value}</b><small>${stageTag(i)}</small></a>`).join('')}</div>
 <div class="extras">${heatmap()}${enemyList()}</div>
 <details class="panel notes"><summary>统计方法与解读范围</summary>
 <p>本组包含 ${fmt(data.length)} 个入口，记录了 ${fmt(actives)} 段可播放的战斗。演算通过 ${fmt(chapters)} 次、战败 ${fmt(data.length-chapters-draws)} 次${draws?'、平局 '+draws+' 次':''}。不同地图或规则入口可能共用一部分配置。</p>
 <p>所有统计均来自工程内的固定操作及配置。目标数量按实际记录的轨迹计数，增援叠加统计第一批新目标出场时仍有此前敌人在场的段数。敌方弹道只计算每帧结束时仍在场的投射物，瞬间命中、范围和接触攻击不在此列。</p>
 <p>地图阻挡统计按单关内不同地形去重，各关之间独立计算。出生热区只记录轨迹起点，之后的位移请在关卡回放中查看。耗时会受到角色属性及输入影响。编号表示工程的目录顺序，不能单凭曲线高低推断难度。</p></details>
 ${footer}`
function paintChart(){
 if(!many)return
 const box=$('bars'),width=Math.floor(box.clientWidth)
 if(width<60)return
 const h=158,pad=34,usable=width-pad-5
 const blocks=Math.max(1,Math.min(data.length,Math.floor(usable/16)))
 const size=Math.ceil(data.length/blocks)
 ranges=[]
 for(let j=0;j<data.length;j+=size){
  const list=data.slice(j,j+size),best=max(list,axis)
  ranges.push({lo:j,hi:j+list.length-1,best,value:median(list,axis)})
 }
 const focus=ranges.findIndex(r=>r.lo<=active.idx&&r.hi>=active.idx)
 const floor=Math.min(0,...data.map(r=>r[axis])),ceiling=Math.max(1,...ranges.map(r=>r.best[axis])),dx=usable/ranges.length,bw=Math.min(55,dx*.6)
 const labelSpacing=Math.ceil((m==='pvp'||String(last.id).length>=6?54:39)/dx),maximum=max(data,axis)
 const numberLabel=n=>n>=1e10?+(n/1e8).toFixed(0)+'亿':n>=1e8?+(n/1e8).toFixed(1)+'亿':n>=1e4?+(n/1e4).toFixed(1)+'万':n>=1000?+(n/1e3).toFixed(1)+'k':fmt(+n.toFixed(1))
 let body=''
 for(let step=0;step<=2;step++){
  const y=129-step*54
  body+=`<path d="M${pad} ${y}H${width}" stroke="#d3e4e1" stroke-dasharray="${step?'3 4':'0'}"/><text x="${pad-6}" y="${y+4}" text-anchor="end">${numberLabel(floor+(ceiling-floor)*step/2)}</text>`
 }
 for(let k=0;k<ranges.length;k++){
  const r=ranges[k],chosen=k===focus,x=pad+dx*(k+.5)
  const y=129-108*(r.value-floor)/(ceiling-floor),top=129-108*(r.best[axis]-floor)/(ceiling-floor)
  const tone=chosen?'#c67923':'#158678'
  const label=formatID(data[r.lo])+(r.lo!==r.hi?' 至 '+formatID(data[r.hi]):'')
  const tip=label+'　'+axes[axis]+(size>1?'中位数 '+show(r.value,axis)+'，最高 ':' ')+show(r.best[axis],axis)
  body+=`<g role="button" data-col="${k}" aria-pressed="${chosen}" tabindex="0" aria-label="${tip}"><title>${tip}</title><rect width="${dx}" height="136" x="${x-dx*.5}" y="4" rx="4" fill="${chosen?'#fff1df':'transparent'}" class="capture"/><rect width="${bw}" height="${Math.max(1.8,129-y)}" x="${x-bw*.5}" y="${Math.min(127.2,y)}" rx="2.5" fill="${tone}"/>`
  if(r.best[axis]>r.value)body+=`<path d="M${x} ${y}V${top}" stroke="${tone}" stroke-width="1.5"/><circle cx="${x}" cy="${top}" r="2.3" fill="${tone}"/>`
  if(k===focus||k%labelSpacing===0&&Math.abs(k-focus)>=labelSpacing){
   const id=chosen?formatID(active):formatID(data[r.lo])
   body+=`<text x="${Math.max(pad,Math.min(width-id.length*3.6-3,x))}" y="152" text-anchor="middle" font-weight="${chosen?700:400}" fill="${chosen?'#955618':'#627e85'}">${id}</text>`
  }
  body+='</g>'
 }
 box.innerHTML=`<svg viewBox="0 0 ${width} ${h}" aria-label="${axes[axis]}变化图" font-size="11" fill="#4c6b72">${body}</svg>`
 $('curveHelp').textContent=(m==='tower'?'横轴为层数。':m==='jungle'?'横轴为关卡序号。':m==='pvp'?'横轴为地图编号。':'横轴为关卡编号。')+(size>1?`每 ${size} 个入口合为一组，柱高取中位数，顶部圆点标记组内最高值。点选后定位到该组最高的一关。`:'每根柱对应一个入口，点击可查看本关指标。')+(axis==='seconds'?'纵轴单位为秒。':scope.includes(axis)?'纵轴为关卡表原值。':'')
 $('barSummary').innerHTML=`<span>本组中位数 <b>${show(median(data,axis),axis)}</b></span><span>所选关卡 <b>${show(active[axis],axis)}</b></span><button class="link" id="high">最高 ${show(maximum[axis],axis)} · ${formatID(maximum)} ↗</button>`
 $('high').onclick=()=>select(maximum)
}
function select(i){
 if(!i)return
 active=i
 $('selectStage').value=String(i.idx)
 $('before').disabled=i.idx===0;$('after').disabled=i.idx===data.length-1
 $('position').textContent=(i.idx+1)+' / '+data.length+'　·　'+modeType(i)+'　·　'+result(i)
 const next=i.idx?data[i.idx-1]:data[1],basis=i.idx?'前一个入口':'后一个入口'
 const diff=(a,b)=>a===b?'相同':(a>b?'多 ':'少 ')+fmt(Math.abs(a-b))
 const extra=next?`<p class="sub">与${basis}「${stageTag(next)}」相比，在场峰值${diff(i.p,next.p)}，敌方弹道峰值${diff(i.sp,next.sp)}。 <a href="../index.html?compare=${next.s},${i.s}&amp;mode=${m}&amp;diff=1#browse">并排对比 ↗</a></p>`:''
 $('stage').innerHTML=`<div class="row selected"><div><h3>${stageTag(i)}</h3><p class="sub">${esc(i.geo)}　·　配置 ${i.w} 段　·　演算 ${ms(i.f)}</p></div><div class="cluster"><a class="btn" href="${detail(i)}#design">设计拆解</a><a class="btn primary" href="${frameLink(i)}">看峰值走位 ↗</a></div></div>
 <div class="measures">${[['在场峰值',i.p],['弹道峰值',i.sp],['增援叠加',i.over],['有位移轨迹',i.v],['内部阻挡',i.b],['总击杀',i.k]].map(([n,v])=>`<div><span>${n}</span><strong>${fmt(v)}</strong></div>`).join('')}</div>${extra}`
 urlState({stage:i.s,axis})
 paintChart()
}
if(many){
 $('bars').onclick=e=>{const b=e.target.closest('[data-col]');if(b)select(ranges[+b.dataset.col].best)}
 $('bars').onkeydown=e=>{
  if(e.key==='Enter'||e.key===' '){
   const b=e.target.closest('[data-col]')
   if(!b)return
   e.preventDefault();select(ranges[+b.dataset.col].best)
   $('bars').querySelector('[aria-pressed=true]')?.focus()
  }
 }
 $('axis').onchange=e=>{axis=e.target.value;select(max(data,axis))}
 new ResizeObserver(()=>{cancelAnimationFrame(tick);tick=requestAnimationFrame(paintChart)}).observe($('bars'))
}
$('selectStage').onchange=e=>select(data[+e.target.value])
$('before').onclick=()=>select(data[active.idx-1])
$('after').onclick=()=>select(data[active.idx+1])
$('download').onclick=()=>csv(md.name+'-玩法分析',[['关卡','配置编号','地图','可播放段','在场峰值','峰值所在段','峰值全关秒数','敌方弹道峰值','增援叠加段数','最多留存','敌方轨迹','有位移','石块','水域','静态阻挡','摆件','击杀','伤害','用时秒','结果',...scope.map(k=>tuning.labels[k])],...data.map(i=>[stage(i),i.id,i.geo,i.n,i.p,i.px,(i.pt/30).toFixed(2),i.sp,i.over,i.maxover,i.u,i.v,i.stone,i.water,i.wall,i.deco,i.k,i.h,i.seconds,result(i),...scope.map(k=>i[k])])])
select(active)
bind()
if(location.hash==='#curve')$('curve').scrollIntoView()
})()
