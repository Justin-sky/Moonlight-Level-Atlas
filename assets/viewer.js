'use strict';
(async()=>{
const {$,all,escape:esc,fmt,pad,ms,groups,icon,csv,options,urlState,modes,items,bySlug,byMode,stats,mode,stage,link,unit,title,isCampaign,result,modeType,describe}=UI
const {seconds,clock,alive,point,group,countBy,markers,actions,atTime,quadrants}=Engine
const spec=JSON.parse($('spec').textContent),item=bySlug.get(spec.slug)
const uri=new URL(location.href),root='../../'
async function loadRecord(){
 const node=$('pack'),str=node.textContent.trim()
 const decodeBase64=s=>typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),ch=>ch.charCodeAt(0))
 const binary=decodeBase64(window.SharedRecording||str)
 const response=new Response(new Blob([binary]).stream().pipeThrough(new DecompressionStream('gzip')))
 node.remove()
 if(typeof TraceCodec==='undefined')return response.json()
 const stream=new Uint8Array(await response.arrayBuffer())
 if(!window.SharedRecording)return TraceCodec.decode(stream)
 const prefix=decodeBase64(str),bytes=new Uint8Array(prefix.length+stream.length)
 bytes.set(prefix);bytes.set(stream,prefix.length)
 return TraceCodec.decode(bytes)
}
const configuration=new Promise(resolve=>{
 const tag=document.createElement('script')
 tag.src=root+'assets/rules/'+item.m+'.js'
 tag.onload=()=>resolve(window.Tuning)
 tag.onerror=()=>resolve(null)
 document.head.append(tag)
})
const [data,tuning]=await Promise.all([loadRecord(),configuration])
const P=Engine.prepare(data),I=P.info,W=P.segments,A=P.active
if(I.slug!==spec.slug||I.frames!==item.f||I.kills!==item.k)throw new Error('页面索引与数据不匹配')
W.forEach(Field.assign)
const category=modes[I.mode],same=byMode[item.m],stageIndex=same.indexOf(item)
const keyWord=I.football||I.brawl?'场':I.opponent?'局':I.rush?'段':I.chapterType===0?'房':I.timed?'段':'波'
const unitLabel=i=>i.role&&I.opponent?`角色 ${i.role}`:title(i.unit)
const wname=w=>`第 ${w.key} ${keyWord==='房'?'间':keyWord}`
const percent=n=>Math.round(n*100)+'%'
const sec=f=>seconds(f)+' 秒'
const href=i=>link(i,root)
const opponent=I.opponent||I.brawl||I.football
const match=P.match,clockedBall=I.football&&match
const holderName=slot=>slot<0?'自由球':slot===0?'主角色控球':slot<match.size?'我方控球':'对方控球'
const holdTime=clockedBall?P.ball.slice(0,I.frames).reduce(([us,them,loose],[,,slot])=>slot<0?[us,them,loose+1]:slot<match.size?[us+1,them,loose]:[us,them+1,loose],[0,0,0]):[]

const isFirst=I.mode==='normal'&&I.id===1
const introduction=I.chapterType===0?'每个房间有独立的地形和出场配置。选择不同房间，观察障碍与出生点怎样限制第一步走位。':I.timed&&isCampaign(item)?'战斗时钟触发增援。上批未清掉的目标可以进入下一时段，留意新怪出现前的可用空间。':describe(item)
const highest=P.top('peak'),most=P.top('appeared'),longest=P.top('duration')
const header=`<header id="top" class="mast"><div class="wrap">
<a class="brand" href="${root}index.html">${icon}关卡图鉴</a>
<nav><a href="${root}index.html?mode=${I.mode}#browse">${category.name}目录</a><a href="${root}modes/${I.mode}.html?stage=${item.s}">玩法分析</a><a href="#playback">战斗回放</a><a href="#design">设计拆解</a><a href="#ledger">逐段记录</a></nav>
<div class="right">${isFirst?'<a class="btn fullfirst" href="../../first/index.html">首关精读</a>':''}<button id="export">导出 CSV ↓</button></div></div></header>`
const stat=(name,value,unit='')=>`<div><dt>${name}</dt><dd>${value}${unit?'<small>'+unit+'</small>':''}</dd></div>`
const check=(id,label,on=true)=>`<label><input id="${id}" type="checkbox" ${on?'checked':''}>${label}</label>`
const jump=(w,label)=>w?`<button data-to="${w.idx}">${label}</button>`:''
const metrics=clockedBall?[['ours','我方控球秒数'],['theirs','对方控球秒数'],['free','自由球秒数'],['touch','接球次数']]:[['appeared','新出场'],['peak','在场峰值'],['damage','伤害'],['duration','用时']]
const groupOpt=()=>W.map(w=>`<option value="${w.idx}">${wname(w)} · ${w.kind}${w.blank&&w.kind!=='未到达'?'（跳过）':''}</option>`).join('')
const stagesOpt=list=>list.map(s=>`<option value="${s.s}" ${s.s===item.s?'selected':''}>${esc(stage(s))}</option>`).join('')
const dual=item.m==='normal'?'hard':item.m==='hard'?'normal':''
const counterpart=dual&&bySlug.get(dual+'-'+item.id)
const brief=I.timed?'计时增援':modeType(item)
const playerPanel=`<section id="playerPanel">
  <div class="mapTop row"><div class="mapModes"><button id="animate" aria-pressed="true">动态回放</button><button id="formation" aria-pressed="false">出生布阵</button></div>
  <div class="cluster"><a class="btn labOpen" id="labOpen" hidden>布阵对照 ↗</a><button id="expand" title="放大或还原回放地图">⛶ 放大</button></div></div>
  <div class="controlsTop">
   <div class="row times"><strong id="timer"></strong><span id="timelineHint"></span></div>
   <div class="scrubBox"><div id="ticks"></div><input type="range" id="scrub" step="1" min="0" max="1" aria-label="播放时间"></div>
   <div class="row playbackButtons">
   <div class="cluster"><button id="play" class="go">▶ 播放</button><button id="rewind" title="从头重播当前段">↺</button>
    <button id="minus" aria-label="上一帧" title="上一帧">‹</button><button id="plus" aria-label="下一帧" title="下一帧">›</button>
    <select id="speed" aria-label="播放速度">${[.25,.5,1,2,4,8,16].map(s=>`<option value="${s}" ${s===1?'selected':''}>${s}×</option>`).join('')}</select></div>
   ${check('auto','全关连播',false)}</div>
  </div>
  <div class="fieldWrap">
   <div class="canvasWrap"><canvas id="field" aria-label="当前关卡的俯视地图和战斗回放"></canvas><div id="tip" hidden></div></div>
   <aside id="side">
    <div class="counter"><small id="who"></small><div class="score"><strong id="alive"></strong><span id="kills"></span></div><span id="motion"></span><span id="objective"></span></div>
    <div id="key"></div>
    <div id="cues"></div>
   </aside>
  </div>
  <div class="land"><div class="row"><strong id="mapTitle"></strong><span id="mapSize"></span></div><div id="mapInfo"></div></div>
  <div class="cluster layers">${check('terrain','地形')}${check('decor','摆件')}${check('air','飞行范围')}${check('user','玩家路线')}${check('tails','怪物尾迹')}${check('enemyFire','敌方弹道')}${check('ownFire','我方弹道',false)}</div>
  <div class="tracker">
   <div class="cluster"><select id="actor" aria-label="追踪目标"></select><button id="track">看移动</button><button id="release" title="取消追踪" hidden>取消</button></div>
   <div class="row" id="actorMeta" hidden><strong id="actorState"></strong>${check('reach','攻击距离',false)}</div>
   <div id="actorHint"></div>
  </div>
</section>`
$('boot').outerHTML=header+`<main class="wrap">
 <div class="intro">
 <div class="headCopy"><div class="tag">${category.name}　/　${brief}　·　${esc(I.layout)}</div><h1>${esc(stage(item))}</h1><p id="shortRead"></p></div>
 <dl class="numbers">${stat('配置'+(keyWord==='房'?'房间':'段数'),I.waves)}${stat('总击杀',fmt(I.kills))}${stat('在场峰值',I.peak)}${stat('演算用时',clock(I.frames,false))}</dl>
 </div>
 <div class="stageNav row">
  <div class="cluster navSelectors"><a class="back" href="${root}index.html?mode=${I.mode}#browse">‹ 全部关卡</a><select id="modeSelect" aria-label="选择玩法">${options(I.mode)}</select><select aria-label="选择关卡" id="stageSelect">${stagesOpt(same)}</select></div>
  <div class="cluster minorNav"><a class="btn modeAnalysis" href="${root}modes/${I.mode}.html?stage=${item.s}">玩法总览</a>${counterpart?`<a href="${href(counterpart)}" class="btn">切换到${mode(counterpart)}</a>`:''}<button id="prevStage">上一关</button><button id="nextStage">下一关</button></div>
 </div>
 <section class="panel" id="playback">
  <div class="row topline"><h2>全关节奏 <small>${modeType(item)}</small></h2><div class="segment" id="metrics">${metrics.map(([k,v])=>`<button data-m="${k}" aria-pressed="${k==='appeared'}">${v}</button>`).join('')}</div></div>
  <div class="chart"><div id="plot" role="group" aria-label="全关节奏图，点选查看详情"></div><div id="plotTip" hidden></div><div class="row"><div id="chartKey"></div><span class="mini" id="plotInfo"></span></div></div>
  <div class="row chooseWave">
   <div class="cluster"><button id="prev" aria-label="上一段">‹</button><select id="wave" aria-label="选择回放段落">${groupOpt()}</select><button id="next" aria-label="下一段">›</button></div>
   <div class="cluster hot" id="hot"></div>
  </div>
  <div id="inspect"><div id="mapSlot">${playerPanel}</div>
  <section class="reading">
   <div class="row"><div class="tag" id="chapterTag"></div><span class="sub" id="entryClock"></span></div>
   <h2 id="waveTitle"></h2><p id="waveNote"></p>
   <dl class="numbers" id="measure"></dl><div id="composition"></div>
   <div id="behavior"></div><div id="choices"></div>
   <div id="parameters"></div><details id="coords"><summary></summary><div id="actorList"></div></details>
  </section></div>
 </section>
 <section id="design">
  <div class="row sectionTitle"><h2>关卡设计拆解</h2><span class="flag ${item.ok?'':'loss'}">本局${result(item)} · ${fmt(I.frames)} 帧</span></div>
  <div class="panel story"><div id="analysis"></div><div id="windows"></div><div id="configPanel" hidden></div></div>
  <div id="comparison" class="panel">
   <div class="row"><h2>两段对照</h2><div class="cluster" id="compareQuick"></div></div>
   <div class="compareSelectors"><select id="left" aria-label="左侧比较对象">${groupOpt()}</select><span>与</span><select id="right" aria-label="右侧比较对象">${groupOpt()}</select></div>
   <div class="compareGrid"><canvas id="mapA" aria-label="左侧地图"></canvas><div id="compareRows"></div><canvas id="mapB" aria-label="右侧地图"></canvas></div>
   <p id="compareNote"></p></div>
 </section>
 <section class="panel" id="ledger">
  <div class="row topline"><h2>逐段记录 <small id="total"></small></h2><div class="cluster filters">
    <input id="search" type="search" placeholder="搜编号、怪物、地图" aria-label="搜索本关">
    <select id="type" aria-label="记录类型"></select>
    <select id="sort" aria-label="排序"><option value="idx">按顺序</option><option value="appeared">出场多的在前</option><option value="peak">峰值高的在前</option><option value="duration">用时长的在前</option><option value="damage">伤害高的在前</option></select>
  </div></div>
  <div class="row hintRow"><span class="sub">点击编号回到地图。只统计本次演算实际发生的行动。</span>
  <div class="cluster"><button class="link" id="exportTargets">移动记录 CSV ↓</button><button class="link" id="exportLand">地形 CSV ↓</button></div></div>
  <div class="tablebox"><table><thead><tr><th>编号</th><th>事件与布阵</th><th>主要目标</th><th>起点 / 时长</th><th>出场 / 峰值</th><th>击杀 / 伤害</th><th>位置与行动</th></tr></thead><tbody id="rows"></tbody></table></div>
  <div id="empty" hidden>没有符合条件的记录。<button class="link" id="reset">清除筛选</button></div>
 </section>
 <details class="panel notes" id="methods"><summary>数据来源、验证结果与分析范围</summary><div id="sources"></div></details>
 <footer class="foot"><span>${esc(category.name)}　/　${esc(item.title)}　·　离线分析</span><div class="cluster"><a href="${root}index.html?mode=${I.mode}#browse">返回目录</a>　<a href="#top">回到顶部 ↑</a></div></footer>
</main><dialog id="zoom" aria-label="放大回放"></dialog>`
const arena=new Field.Arena($('field'))
const views=[new Field.Arena($('mapA'),true),new Field.Arena($('mapB'),true)]
const sw=(color,label)=>`<span><i class="dot" style="--c:${color}"></i>${label}</span>`
const playable=w=>w.exists
let metric='appeared',w=W[0],f=0,paused=true,selected=null,preview=true,spawn=false,tickId=0,start=0,float=0,charts=[],menu=[],autoFlag=false
const uidIndex=(w,a)=>w.foes.indexOf(a)+1
const value=(a,key)=>key==='duration'?a.duration/30:a[key]
const isEvent=e=>!e.exists&&e.kind!=='未到达'
function peakText(){
 if(clockedBall)return `比分 ${P.score.at(-1).slice(1).join(' ∶ ')}，${match.draw?'加时结束后平局。':'本局'+result(item)+'。'}我方控球 ${sec(holdTime[0])}，对方控球 ${sec(holdTime[1])}。`
 if(I.brawl&&match)return `${match.players} 人参战，每队 ${match.size} 人。${match.squad?'终场积分 '+match.state.at(-1).slice(9).join(' ∶ '):'本方终场第 '+match.state.at(-1)[1]+' 名'}。地图记录了 ${match.drops.length} 次${match.squad?'蛋糕':'礼物'}掉落。`
 if(opponent)return `本局${result(item)}，用时 ${sec(I.frames)}。参战者按敌我阵营标示。`
 if(I.bossOnly)return `本次计伤 ${fmt(I.damage)}，折合每秒 ${fmt(Math.round(I.damage*30/I.frames))} 点。`
 return highest?`${wname(highest)}同时在场的敌人最多，达到 ${highest.peak} 个。${item.ok?'':'本局止于'+wname(A.at(-1))+'。'}`:'查看本关的出场、走位与战斗记录。'
}
$('shortRead').textContent=peakText()
$('prevStage').disabled=stageIndex<=0
$('nextStage').disabled=stageIndex>=same.length-1
$('prevStage').onclick=()=>location.assign(href(same[stageIndex-1]))
$('nextStage').onclick=()=>location.assign(href(same[stageIndex+1]))
$('modeSelect').onchange=e=>{const next=byMode[e.target.value];if(next.length)location.assign(href(next[0]))}
$('stageSelect').onchange=e=>location.assign(href(bySlug.get(e.target.value)))
function picks(){
 const sel=new Map()
 for(const [a,t]of [[A[0],'开场'],[A.find(e=>e.boss),'首领'],[highest,'峰值'],[longest,'最长'],[A.at(-1),'收尾']])if(a&&!sel.has(a.idx))sel.set(a.idx,jump(a,`${a.key} ${t}`))
 $('hot').innerHTML=[...sel.values()].join('')
}
picks()

function spans(){
 const bins=Math.min(Math.max(4,Math.round(I.frames/150)),32)
 const list=[]
 for(let j=0;j<bins;j++){
  const at=Math.floor(j*I.frames/bins),until=Math.floor((j+1)*I.frames/bins)
  const births=P.enemies.filter(a=>a.at>=at&&a.at<until)
  const threats=P.guns.filter(a=>a.at>=at&&a.at<until)
  const len=Array.from({length:Math.max(1,until-at)},()=>0)
  for(const a of P.enemies)for(let f=Math.max(at,a.at);f<=Math.min(until-1,a.last);f++)if(alive(a,f))len[f-at]++
  const [,k1=0,d1=0]=atTime(P.results,at-1),[,k2=0,d2=0]=atTime(P.results,j===bins-1?until:until-1)
  const group={at,until,key:clock(at,false),kind:'时段',exists:true,duration:until-at,damage:d2-d1,kills:k2-k1,appeared:births.length,peak:Math.max(...len),hostile:threats.length}
  if(clockedBall){
   let own=0,opp=0,touch=0
   for(let f=at;f<until;f++){
    const s=P.ball[f][2]
    if(s<0)continue
    if(s<match.size)own++
    else opp++
    if(P.ball[f-1]?.[2]!==s)touch++
   }
   Object.assign(group,{ours:+seconds(own),theirs:+seconds(opp),free:+seconds(until-at-own-opp),touch})
  }
  list.push(group)
 }
 return list
}
const useTime=W.length===1
const rhythm=useTime?spans():W
if(clockedBall){
 metric='ours'
 const overtime=match.state.find(q=>q[4]),first=match.state.find(q=>q[6]>=0),controlled=match.state.find(q=>q[6]===0)
 $('hot').innerHTML=[[[0],'开场'],[first,'首次控球'],[controlled,'主角色接球'],[overtime,'加时']].filter(([r])=>r).map(([r,t])=>`<button data-focus-time="${r[0]}">${t}</button>`).join('')
}else if(useTime){
 metric='damage'
 const e=$('metrics').querySelector('[data-m="duration"]')
 e.dataset.m='hostile';e.textContent='敌方弹道'
 $('hot').innerHTML='<button data-focus-time="0">开场</button><button data-focus-time="'+P.top('damage',rhythm).at+'">伤害峰值</button><button data-focus-time="'+P.top('hostile',rhythm).at+'">弹道密集</button>'
}
const metricName={appeared:'新出场',damage:'伤害',duration:'用时',peak:'同时在场',hostile:'敌方弹道',ours:'我方控球秒数',theirs:'对方控球秒数',free:'自由球秒数',touch:'接球次数'}
const mValue=(e,k=metric)=>k==='duration'?sec(e.duration):fmt(e[k])
const barColor=e=>e.blank?'#d7e2e1':!e.exists?'#bd873e':e.kind==='首领'?'#ab4c66':e.kind==='房间'?'#5176a3':'#128575'
function plot(){
 const box=$('plot'),width=box.clientWidth
 if(width<20)return
 const high=P.top(metric,rhythm)
 const top=Math.max(1,Math.ceil(value(high,metric)))
 const raw=String(top).length,axis=raw>5?52:raw>3?40:30,dx=(width-axis-2)/rhythm.length,bw=Math.min(60,Math.max(1.7,dx*.64))
 const selectedBar=useTime?Math.min(rhythm.length-1,Math.floor(f*rhythm.length/I.frames)):w.idx
 const span=Math.max(1,Math.ceil((useTime?45:28)/dx))
 let html=''
 for(let n=0;n<=2;n++){
  const y=94-n*37,v=top*n*.5,num=v>=10000?(v/10000).toFixed(v>=1000000?0:1)+'万':+v.toFixed(1)
  html+=`<path d="M${axis} ${y}H${width}" stroke="#d9e5e5" stroke-dasharray="${n?'3 4':'0'}"/><text x="${axis-7}" y="${y+3.6}" text-anchor="end">${num}</text>`
 }
 rhythm.forEach((b,j)=>{
  const x=axis+(j+.5)*dx,active=selectedBar===j,h=Math.max(b.exists?2:4,74*value(b,metric)/top)
  let tag=useTime?b.key:pad(b.n)
  html+=`<g role="button" data-bar="${j}" tabindex="${active?0:-1}" aria-label="${useTime?b.key:wname(b)}，${b.kind}，${metricName[metric]} ${mValue(b)}" aria-pressed="${active}"><rect x="${x-dx*.5}" y="5" width="${dx}" height="110" rx="3" fill="${active?'#fceacb':'transparent'}" class="barFocus"/><rect x="${x-bw/2}" y="${94-h}" width="${bw}" height="${h}" rx="${Math.min(bw*.25,2)}" fill="${barColor(b)}"/>`
  if(!b.exists&&dx>10)html+=`<text x="${x}" y="84" fill="${b.blank?'#768b91':'#a46723'}" text-anchor="middle">${b.blank?'–':'◆'}</text>`
  if(active||j%span===0&&Math.abs(j-selectedBar)*dx>(useTime?34:17)){
   html+=`<text x="${x}" y="109" font-weight="${active?700:450}" fill="${active?'#844910':'#627e85'}" text-anchor="middle">${active&&!useTime?b.n:tag}</text>`
  }
  html+='</g>'
 })
 box.innerHTML=`<svg viewBox="0 0 ${width} 117" fill="#527079" font-size="11">${html}</svg>`
 $('chartKey').innerHTML=useTime?sw('#128575','按战斗时间等分，点柱子跳转'):sw('#128575','战斗')+(W.some(b=>b.kind==='房间')?sw('#5176a3','房间'):'')+(W.some(b=>b.kind==='首领')?sw('#ab4c66','首领'):'')+(W.some(isEvent)?sw('#bd873e','事件'):'')+(W.some(b=>b.blank)?sw('#d7e2e1','未记录'):'')
 $('plotInfo').textContent=`${metricName[metric]}最高　${useTime?high.key:wname(high)} · ${mValue(high)}`
 $('plotTip').hidden=true
 all('[data-m]').forEach(e=>e.setAttribute('aria-pressed',e.dataset.m===metric))
}
$('plot').onpointermove=e=>{
 const b=e.target.closest('[data-bar]'),el=$('plotTip')
 if(!b||e.pointerType==='touch'){el.hidden=true;return}
 const item=rhythm[+b.dataset.bar]
 el.textContent=`${useTime?item.key:wname(item)}　${item.kind}${item.exists?' · '+metricName[metric]+' '+mValue(item):''}`
 el.hidden=false
 const rect=el.parentNode.getBoundingClientRect(),width=el.offsetWidth
 el.style.left=Math.max(5,Math.min(rect.width-width-5,e.clientX-rect.x-width*.5))+'px'
}
$('plot').onpointerleave=()=>$('plotTip').hidden=true
$('metrics').onclick=e=>{if(e.target.dataset.m){metric=e.target.dataset.m;plot()}}
$('plot').onclick=e=>{
 const b=e.target.closest('[data-bar]')
 if(!b)return
 if(useTime)seek(rhythm[+b.dataset.bar].at)
 else go(+b.dataset.bar)
}
$('plot').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.target.closest('[data-bar]')?.dispatchEvent(new MouseEvent('click',{bubbles:true}))}}
const fmtMult=n=>Number((1+n/100).toFixed(3)).toLocaleString('zh-CN',{maximumFractionDigits:3})
function keysText(entries,n=3){
 const head=entries.slice(0,n).map(([k,v])=>title(k)+' × '+v.length)
 if(entries.length>n)head.push('另 '+(entries.length-n)+' 种')
 return head.join('、')
}
const planText=e=>(e.d.ids||[]).map(title).slice(0,4).join('、')
function wTitle(e){
 if(isFirst&&Library.first[e.n-1])return Library.first[e.n-1][0]
 if(e.blank)return e.kind==='未到达'?'后续配置':e.kind+'节点'
 if(I.football)return '控球与射门'
 if(I.brawl)return modeType(item)
 if(I.opponent)return '双方交锋'
 if(e.kind==='首领')return e.newborn.find(a=>a.boss)?title(e.newborn.find(a=>a.boss).unit):'首领登场'
 if(e.kind==='天使')return '天使的选择'
 if(e.kind==='宝箱')return '宝箱补给'
 if(!e.duration)return '选择节点'
 if(e.overlap)return '前后两批敌人同时在场'
 if(e.carried&&e.appeared)return '清掉余敌后迎接增援'
 if(e.carried&&!e.appeared)return '处理上一批目标'
 if(e.dashes.length)return '留出躲避冲锋的空间'
 if(e.geo.metrics.regions&&e.kind==='房间')return e.geo.metrics.channels>1?'障碍把通道分成多路':'留意通道宽度'
 if(!e.appeared)return e.kind+'阶段'
 if(!e.moved&&e.hostile)return '原地发射，远程封路'
 if(e.appeared>2&&e.moved/e.appeared>.7)return '来敌持续换位'
 if(e.batches.length>=3)return '分批进场'
 const source=quadrants(e.newborn,e.geo)
 return source.length>1?'多方向来敌':`${source[0]?.[0]||''}方来敌`.replace('中央方','中央')
}
function fact(e){
 if(e.blank)return e.kind==='未到达'?'此局没有进入这一段。下方保留配置与地形，没有套用其他波次的轨迹。':'本次输入跳过了这一选择节点，战斗时钟没有推进。'
 if(!e.exists)return '选择期间战斗时钟暂停。可以从图表跳到下一段，也可以展开下方的技能记录。'
 if(isFirst)return Library.first[e.n-1][1]
 if(I.football)return '白色圆点表示足球。上方图表按时间分段统计双方控球秒数。点击柱子可回到那一刻，观察持球人改变后，防守方怎样重新站位。'
 if(I.brawl&&match)return match.squad?'金色菱形为可拾取的蛋糕。拿到足够积分后还要保持优势。将时间轴拖至争夺倒计时开始，查看领先方如何拉开距离。':match.deposits.length?`金色菱形标记礼物，青色方框标记 ${match.deposits.length} 个存储点。对照暂存数量与积分，观察拾取后是继续搜集还是先交存。`:'金色菱形标记礼物。这张地图没有独立存储点。观察玩家是否在追击时错过了拾取位置。'
 if(opponent)return `本段持续 ${sec(e.duration)}。蓝色是队友，青色是本方主角色。先观察双方接触的方向，再定位人数发生变化的时刻。`
 if(I.bossOnly)return `这次在 ${sec(e.duration)} 内造成 ${fmt(e.damage)} 点伤害。计伤首领按累计伤害计算成绩，生命值可能保持不变。`
 const carry=e.carried?`段首留有 ${e.carried} 个目标。`+(e.appeared?(e.overlap?`增援出现时仍有 ${e.overlap} 个在场。`:'第一批增援出现前，原有目标已全部退场。'):''):''
 const intro=e.batches.length>1?`本段新增 ${e.appeared} 个目标，首批和末批相隔 ${sec(e.batches.at(-1)[0]-e.started)}。`:e.appeared?`${e.appeared} 个目标同时出场。`:'这一段没有新目标出场。'
 const area=e.geo.metrics,shapes=quadrants(e.newborn,e.geo)
 let place=''
 if(shapes.length){
  const [zone,count]=shapes[0],joints=shapes.filter(q=>q[1]===count).map(q=>q[0])
  if(shapes.length===1)place=`出生点${count===1?'':'都'}在地图${zone}${zone==='中央'?'':'侧'}。`
  else if(joints.length===shapes.length)place=joints.length<=4?`${joints.join('、')}各有 ${count} 个出生点。`:`目标均匀分布在 ${shapes.length} 个区域。`
  else if(joints.length>1)place=`${joints.join('、')}各有 ${count} 个目标，其余方向较少。`
  else place=`${e.appeared} 个目标中有 ${count} 个从${zone}区域出现。`
 }
 if(area.regions&&e.kind==='房间'){
  const zone=area.tightZ!=null?`在 Z = ${area.tightZ} 的一行，${area.w} 格宽的地面有 ${area.tight} 格可通行${area.channels>1?'，分为 '+area.channels+' 条通道':''}。`:''
  return `房间 ${e.map} 有 ${area.regions} 处内部阻挡。${zone}${place}`
 }
 const load=e.peak?`段内 ${sec(Math.max(0,e.peakAt-e.at))} 时在场达到峰值，共 ${e.peak} 个。`:''
 if(I.rush)return `本段有 ${e.batches.length} 批敌方目标入场。三路目标生命单独结算。${load}`
 if(e.kind==='首领'&&e.boss)return `${e.boss} 个首领目标进场${e.appeared>e.boss?'，另有 '+(e.appeared-e.boss)+' 个普通目标':''}。${carry}${load}`
 return carry+intro+(e.carried?'':place)+load
}
function movement(e){
 if(e.blank)return '本局无动作记录。'
 if(!e.exists)return '暂停战斗时钟。'
 if(opponent)return `对方轨迹 ${e.foes.length} 条，敌方弹道 ${e.hostile} 条。`
 const d=e.dashes.length,b=e.hostile
 if(!e.appeared)return e.carried?`延续 ${e.carried} 个目标，新增 ${b} 条敌方弹道。`:'本段没有新增敌人。'
 const extras=[]
 if(d)extras.push(`${d} 个目标首次冲锋`)
 if(b)extras.push(`新增 ${fmt(b)} 条敌方弹道`)
 return `新增目标中 ${e.moved} / ${e.appeared} 个在本段发生位移。${extras.length?extras.join('，')+'。':''}`
}
function behavior(e){
 const moving=e.newborn.filter(a=>a.first>=0&&a.first<=e.last).sort((a,b)=>a.first-b.first)
 if(!e.exists)return ''
 let copy=movement(e)
 if(e.dashes.length){
  const first=e.dashes.slice().sort((a,b)=>a.charge-b.charge)[0]
  copy+=`${title(first.unit)}在段内 ${sec(first.charge-e.at)} 率先冲锋。先看它蓄力，再看玩家怎样避开冲锋路线。`
 }else if(e.overlap)copy+='新一批进场时，之前的敌人仍在占用移动空间。可切换到出生布阵，只看本段新增的敌人。'
 else if(moving.length)copy+=`最先移动的是${title(moving[0].unit)}，距出场 ${sec(moving[0].first-moving[0].at)}。`
 else if(e.hostile)copy+='目标即使原地停留，也能用远程攻击限制路线。打开敌方弹道可以核对。'
 else if(e.appeared&&!e.moved){
  const before=e.newborn.filter(a=>a.last<=e.last&&a.seq.at(-1)===0)
  const far=e.newborn.filter(a=>a.unit===200018&&a.range>0&&Number.isFinite(a.closest)&&a.closest*100>a.range)
  if(far.length&&!I.party)copy+=`其中 ${far.length} 只紫藤球在存活时与玩家的距离始终大于 ${far[0].range/100} 格。`
  if(before.length)copy+=`有 ${before.length} 个目标在首次移动前生命归零。`
 }
 if(e.shotPeak>=2&&!I.football)copy+=`同时在场的敌方弹道最多有 ${e.shotPeak} 条。`
 if(clockedBall)copy=`开场到加时共计 ${sec(I.frames)}。移动时间轴可同时观察比分、倒计时与持球方。白色小球处于自由状态时，两队都可以重新争夺。`
 if(isFirst&&e.n===36)copy='5 只瓢虫、4 只大史莱姆和 8 只分裂体有位移。6 只紫藤球离玩家最近也有 17 格，超出了约 7.9 格的索敌范围。'
 if(isFirst&&e.n===8)copy='10 个目标里有 9 个发生位移。左下方一只小史莱姆在出场两帧后就被击杀。全关 01:02.67 已经清场。'
 return `<div class="note"><h4>本局行动</h4>${esc(copy)}</div>`
}

function ruleMarkup(e){
 if(!tuning)return ''
 const rows=tuning.timed[e.d.id]||[],fixed=tuning.fixed[e.d.id]
 if(rows.length&&I.timed){
  const groups=rows.map(([key,track,num,ids])=>{
   const [kind,period,extra]=tuning.refresh[key]
   const targets=ids.map(title).join('、')||'按事件指定'
   return `<li><span><strong>${esc(kind)}</strong>　${esc(targets)}</span>
    <span class="mini">刷新组 ${key}　数量参数 ${num}　${period>0?'刷新时间 '+period+' 秒':'刷新时间 0'}${track?'　路线 '+track:''}</span>${extra?`<code>${esc(extra)}</code>`:''}</li>`
  })
  return `<details class="patterns"><summary>配置刷新组 · ${rows.length} 组　${[...new Set(rows.map(row=>tuning.refresh[row[0]][0]))].join(' / ')}</summary><ul>${groups.join('')}</ul><small>计数、时间和路线为表中参数。实际出场会受触发条件、持续时间和在场上限影响。</small></details>`
 }
 if(fixed){
  const [positions,foes,bosses,groupId,first,delta]=fixed
  const breakdown=ids=>countBy(ids).map(([id,n])=>esc(title(id))+(n>1?' × '+n:'')).join('、')
  const lines=[]
  if(bosses.length)lines.push(`<li>首领池　${breakdown(bosses)}</li>`)
  if(foes.length)lines.push(`<li>怪物池　${breakdown(foes)}</li>`)
  if(positions.length)lines.push(`<li>位置池　${positions.join('、')}</li>`)
  if(first>=0||delta>=0)lines.push(`<li>${first>=0?'刷新时间 '+first+' 秒':''}　${delta>=0?'刷新间隔参数 '+delta+' 秒':''}</li>`)
  if(!lines.length)return ''
  return `<details class="patterns"><summary>配置布阵 · ${positions.length} 个位置条目　${foes.length+bosses.length} 个目标条目</summary><ul>${lines.join('')}</ul><small>位置数字为点位编号。池中重复条目已按数量合并，最终出场以本局记录为准。</small></details>`
 }
 return ''
}
function parameterPanel(){
 const own=tuning?.profiles[I.slug]
 if(!own)return
 const prev=same[stageIndex-1]||same[1]
 const sibling=prev?tuning.profiles[prev.s]:null
 const label=stageIndex>0?'上一关':'下一关'
 const value=v=>v==null?'—':Array.isArray(v)?v.map(fmt).join(' / '):fmt(v)
 const metadata=Object.keys(own.values)
 const changed=metadata.filter(k=>sibling&&JSON.stringify(own.values[k])!==JSON.stringify(sibling.values[k]))
 const order=[...changed,...metadata.filter(k=>!changed.includes(k))]
 const source=own.entry?`配置组 ${own.entry}　·　`:''
 const sameFlow=!!sibling&&sibling.first===own.first&&item.w===prev.w&&item.kind===prev.kind&&item.geo===prev.geo
 const line=[]
 if(prev){
  if(sameFlow)line.push(`与${label}共用主地图、首段编号和段数。`)
  else if(modeType(prev)!==modeType(item))line.push(`${label}采用${modeType(prev)}，本关采用${modeType(item)}。`)
  else if(prev.geo!==item.geo)line.push(`${label}的主地图是 ${prev.geo}，本关使用 ${item.geo}。`)
  else if(prev.w!==item.w)line.push(`${label}配置了 ${prev.w} 段，本关为 ${item.w} 段。`)
  if(changed.length){
   const k=changed.find(k=>typeof own.values[k]==='number'&&typeof sibling.values[k]==='number')
   if(k)line.push(`${tuning.labels[k]}从${label}的 ${value(sibling.values[k])} 变为本关的 ${value(own.values[k])}。`)
  }
  if(prev.k===item.k&&prev.f===item.f&&prev.h===item.h&&prev.ok===item.ok)line.push('两次本地演算的耗时、击杀、伤害和结算结果相同。')
  else if(prev.p!==item.p)line.push(`本关敌方在场峰值为 ${item.p}，比${label}${item.p>prev.p?'多':'少'} ${Math.abs(item.p-prev.p)} 个。`)
 }
 const rows=order.map(k=>`<tr><td>${esc(tuning.labels[k])}<small>${esc(k)}</small></td><td>${value(own.values[k])}</td>${prev?`<td>${value(sibling.values[k])}</td>`:''}</tr>`).join('')
 const body=rows?`<details><summary>关卡表中的参数 · ${order.length} 项${changed.length?'，其中 '+changed.length+' 项有变化':''}</summary>
 <div class="tablebox"><table><thead><tr><th>配置字段</th><th>本关</th>${prev?`<th>${label} · ${esc(stage(prev))}</th>`:''}</tr></thead><tbody>${rows}</tbody></table></div>
 <p class="mini">这里列出关卡表原值。属性增幅参数和波次参数分开显示，最终效果还取决于角色、战斗规则与本地演算采用的属性。</p></details>`:''
 if(!line.length&&!body)return
 const to=prev?`<a href="${root}index.html?mode=${item.m}&amp;compare=${prev.s},${item.s}&amp;diff=1#browse">与${label}对比 ↗</a>`:''
 $('configPanel').innerHTML=`<div class="row"><h3>${prev?'相邻关卡变化':'配置要点'}</h3>${to}</div>${line.length?`<p>${esc(line.join(''))}</p>`:''}<p class="mini">${source}首段编号 ${own.first}</p>${body}`
 $('configPanel').hidden=false
}
function readout(){
 $('chapterTag').textContent=wname(w)+'　/　'+w.kind+'　·　'+w.d.id
 $('entryClock').textContent=w.blank?'配置预览':`全关 ${clock(w.at)}`
 $('waveTitle').textContent=wTitle(w)
 $('waveNote').textContent=fact(w)
 $('measure').innerHTML=clockedBall?stat('我方控球',seconds(holdTime[0]),'秒')+stat('对方控球',seconds(holdTime[1]),'秒')+stat('自由球',seconds(holdTime[2]),'秒')+stat('接球',rhythm.reduce((s,t)=>s+t.touch,0),'次'):w.exists?stat('新出场',fmt(w.appeared))+stat('开始时留存',w.carried)+stat('在场峰值',w.peak)+stat('本段击杀',fmt(w.kills)):stat('配置编号',w.d.id)+stat('波次类型',w.d.type)+stat('战斗帧',0)
 const head=w.exists?(opponent?'对方及场上目标':'敌人组成'):w.blank?'配置目标':'事件'
 const members=group(w.foes,a=>a.unit)
 const row=([id,arr])=>{
  const incoming=arr.filter(a=>a.at>=w.at)
  const first=arr.reduce((p,q)=>p.at<q.at?p:q)
  const hp=[...new Set(arr.map(a=>a.max))].sort((a,b)=>a-b)
  const label=hp.length>1?fmt(hp[0])+'–'+fmt(hp.at(-1)):fmt(hp[0])
  const early=first.at<w.at?'前段留存':seconds(first.at-w.at)+' 秒'
  return `<button class="unitrow" data-a="${first.i}"><span>${sw(Field.color(w,id,first.boss),esc(unitLabel(first)))}<b>× ${arr.length}</b></span><span>生命 ${label}</span><span>${early} ↗</span></button>`
 }
 const list=members.length?members.map(row).join(''):`<p class="sub">${esc(w.blank?(planText(w)||'无独立目标配置'):!w.exists?'战斗时间暂停。':'没有记录到敌方单位。')}</p>`
 $('composition').innerHTML=`<div class="row"><h3>${head}</h3>${members.length?'<small>点选追踪 · 含留存目标</small>':''}</div><div class="unitrows">${list}</div>`
 $('behavior').innerHTML=behavior(w)
 const reward=spec.extra.rewards?.[w.n]||[]
 let prizes=reward.length?`<p class="rewards">里程碑　${esc(reward.join('、'))}</p>`:''
 if(w.choices.length){
  const picks=w.choices.map(c=>{
   const choice=c.options[c.k]
   const name=Library.skills[choice]||('选项 '+(c.k+1)+(choice?' · '+choice:''))
   return `<span class="tone blue" title="全关 ${clock(c.f)} · 技能 ${choice||'—'}">${esc(name)}</span>`
  }).join('')
  prizes+=`<div class="choiceBox"><h4>本段选择 · ${w.choices.length} 次</h4><div class="cluster">${picks}</div></div>`
 }
 $('choices').innerHTML=prizes
 const extra=w.d.clock>=0?`<p>定时配置　${w.d.clock} 秒　·　${w.d.clear===1?'清除上一批':'按事件规则衔接'}</p>`:''
 const adjusted=opponent||I.bossOnly||I.rush?'':`<p>配置生命 ×${fmtMult(w.d.hpUp)}　攻击 ×${fmtMult(w.d.atkUp)}</p>`
 const opts=w.d.pool||[]
 const lab=Library.labs?.[I.slug]?.includes(w.n)?root+'formations/'+I.slug+'.html?wave='+w.n:''
 $('labOpen').hidden=!lab
 $('labOpen').href=lab+'#compare'
 const outside=opts.length&&!opts.includes(w.layout)&&w.layout
 const actual=outside?`<p class="fallback">实际布阵 ${esc(w.layout)} 不在本段备选名称中。工程在备选名称缺失或本轮已经用尽时会使用地图的首个布阵。</p>`:''
 const layouts=opts.map(k=>{
  const cls=k===w.layout?'active':''
  return lab?`<a class="${cls}" href="${lab}&amp;b=${encodeURIComponent(k)}#compare">${esc(k)} ↗</a>`:`<span class="${cls}">${esc(k)}</span>`
 }).join('')
 $('parameters').innerHTML=`<div class="factline">地图 <b>${esc(w.map)}</b>${w.map!==w.layout&&w.layout?'　布阵 <b>'+esc(w.layout)+'</b>':''}${w.exists?'　用时 '+sec(w.duration):''}</div>${adjusted}${extra}${ruleMarkup(w)}${actual}${w.exists?'<p>累计新增生命 '+fmt(w.hp)+'　本段伤害 '+fmt(w.damage)+'</p>':''}${opts.length>1?`<details><summary>配置中的布阵池 · ${opts.length} 套</summary><div class="pools">${layouts}</div><small>${outside?'':w.blank?'高亮为配置预览的布阵。':'高亮为本次演算布阵。'}${lab?'点名称打开双侧布阵对照。':''}${isFirst?'<a href="../../first/index.html?wave='+w.n+'">比较其他布阵的试演 ↗</a>':'其他条目用于核对配置。'}</small></details>`:''}`
 $('coords').hidden=!w.foes.length
 $('coords').open=false
 $('coords').querySelector('summary').textContent='逐只坐标与行动 · '+w.foes.length+' 条'
 $('actorList').innerHTML=''
}
function listActors(){
 if(!$('coords').open||$('actorList').children.length)return
 $('actorList').innerHTML=w.foes.map((a,k)=>`<button data-a="${a.i}"><b>${pad(k+1)} · ${esc(unitLabel(a))}</b><span>${a.at<w.at?'前段留存':sec(a.at-w.at)}　X ${a.x/100}　Z ${a.z/100}</span><small>编号 ${a.unit}　全程 ${a.distance.toFixed(2)} 格</small></button>`).join('')
}
$('coords').ontoggle=listActors
function setMap(){
 const g=w.geo,b=g.metrics
 $('mapTitle').textContent='地图 '+w.map
 $('mapSize').textContent=`${b.w} × ${b.h} 格　·　阻挡 ${b.zero} 格`
 $('mapInfo').innerHTML=sw('#e1ca98','边界')+sw('#c4ab84','石块 '+g.stones.length)+sw('#499fc6','水域 '+g.water.length)+sw('#d18a69','静态阻挡 '+g.blocks.length)+sw('#b9d1b4','摆件 '+g.deco.length)
 $('air').parentNode.hidden=!g.air||g.sky.join(',')===g.bound.join(',')
 $('decor').parentNode.hidden=!(g.deco.length||g.items.length)
 $('actor').innerHTML='<option value="">追踪单只目标…</option>'+w.foes.map((a,j)=>`<option value="${a.i}">${pad(j+1)}　${esc(unitLabel(a))} · ${a.distance.toFixed(2)} 格</option>`).join('')
 $('actor').disabled=$('track').disabled=!w.foes.length
 const members=group(w.foes,a=>a.unit)
 const lines=members.map(([id,a])=>`<div>${sw(Field.color(w,id,a[0].boss),esc(unitLabel(a[0])))}<b></b></div>`)
 const allies=w.actors.some(a=>a.side===1)
 const standard=w.exists?'<div>'+sw(Field.teal,opponent?'我方主角色':'玩家')+'</div>'+(allies?'<div>'+sw(Field.friend,'队友')+'</div>':''):''
 const extras=I.brawl&&match?'<div>'+sw('#ffce69',match.squad?'掉落蛋糕':'掉落礼物')+'</div>'+(match.deposits.length?'<div>'+sw('#7ae9d5','存储点')+'</div>':''):I.football?'<div>'+sw('#fff','足球')+'</div>':I.mode==='guard'?'<div>'+sw('#b2d88d','魔植')+'</div>':''
 $('key').innerHTML=lines.join('')+standard+extras
 menu=members.map(([id,a],i)=>({code:id,a,b:$('key').children[i].querySelector('b')}))
 $('cues').innerHTML=markers(w).map(([f,n])=>`<button data-focus-time="${f}"><span>${n}</span><span>${seconds(f-w.at)}s</span></button>`).join('')
 $('cues').hidden=!w.exists
 $('who').textContent=wname(w)+' · 场上存活'
 $('zoom').setAttribute('aria-label',wname(w)+'放大回放')
}
function focusChoice(){
 const moving=w.foes.filter(a=>a.first>=w.at&&a.first<=w.last)
 return w.dashes[0]||moving.sort((a,b)=>b.distance-a.distance)[0]||w.foes[0]
}
function actionStart(a){
 if(!a)return {f:w.at,name:'看移动'}
 if(a.charge>=w.at&&a.charge<=w.last)return {f:a.charge,name:'看冲锋'}
 if(a.first>=w.at&&a.first<=w.last)return {f:a.first,name:'看移动'}
 const b=w.bullets.find(b=>b.owner===a.i&&b.at>=w.at)
 if(b)return {f:b.at,name:'看攻击'}
 if(a.at<w.at&&a.distance>0)return {f:w.at,name:'看移动'}
 return {f:Math.max(w.at,a.at),name:'看出场'}
}
function updateFocus(){
 $('actor').value=selected?String(selected.i):''
 $('release').hidden=$('actorMeta').hidden=!selected
 $('track').textContent=actionStart(selected||focusChoice()).name
 $('reach').parentNode.hidden=!selected||!selected.range
 if(!selected){
  $('actorHint').textContent=w.exists?'点选目标可暂停并查看整条路线。空心点为预警，实心点为存活目标。':'本段没有战斗帧，可以单独查看配置。'
  return
 }
 const a=selected
 const dead=a.seq.at(-1)<=0
 const last=dead?'归零':a.last>=I.frames?'结算':'离场'
 const begin=clock(a.at),stop=clock(a.last)
 const start=a.first<0?'无位移':clock(a.first)+' 起步'
 const id=unit(a.unit)
 $('actorHint').textContent=`编号 ${a.unit}${id.ai?' · AI '+id.ai:''}　全关 ${begin} 出场　${start}　${stop} ${last}　全程 ${a.distance.toFixed(2)} 格${a.aiSpeed?'　移速 '+a.aiSpeed/100:''}${a.range?'　攻击距离 '+a.range/100+' 格':''}`
}
function focusOn(a,reset=false){
 pause()
 selected=a||null;preview=false
 if(a){
  spawn=false
  if(reset||!alive(a,f))f=Math.max(a.at,w.at)
 }
 updateFocus();paint()
}
function flags(){
 return {spawn:spawn||!w.exists,focus:selected,...Object.fromEntries(['terrain','decor','air','user','tails','enemyFire','ownFire','reach'].map(k=>[k,$(k).checked]))}
}
function set(id,value){
 const node=$(id),txt=String(value)
 if(node.textContent!==txt)node.textContent=txt
}
function objectives(){
 if(match){
  const row=atTime(match.state,f)
  if(I.football){
   const [,us,them,remaining,extra,kick,slot]=row
   return `比分 ${us} ∶ ${them}\n${extra?'加时':'常规'}剩余 ${remaining} 秒\n${kick?'等待开球 '+kick+' 秒':holderName(slot)}`
  }
  if(I.brawl){
   const [,rank,carry,saved,kills,deaths,revive,leader,timer,...score]=row
   const first=match.squad?`积分 ${score.join(' ∶ ')}`:`本方第 ${rank} 名 · ${score[0]} 分`
   const next=match.squad?`本角色持有 ${carry} 块`:`携带 ${carry} · 已交存 ${saved}`
   const extra=revive?'复活倒计时 '+revive+' 秒':leader>=0?(leader===0?'本方':'对方')+'领先 '+timer+' 秒':''
   return [first,next,extra].filter(Boolean).join('\n')
  }
 }
 if(I.football||I.spectating){
  const [,a=0,b=0]=atTime(P.score,f)
  return `比分 ${a} ∶ ${b}`
 }
 const [,a,b,c,energy,goal]=atTime(P.objectives,f)
 if(I.mode==='guard'&&b)return '魔植 '+c+' 级 · 生命 '+percent(a/b)+(energy==null?'':'\n'+(goal?'能量 '+(energy/100)+' / '+(goal/100):'已升至最高等级'))
 if(I.rush&&a!=null)return '三路生命 '+[a,b,c].map(fmt).join(' / ')
 if(I.bossOnly)return '伤害 '+fmt(atTime(P.results,f)[2]||0)
 return ''
}
function paint(){
 const opt=flags(),staticView=opt.spawn
 arena.draw(P,w,f,opt)
 const still=w.foes.filter(a=>alive(a,f))
 let moving=0
 for(const a of still){
  const k=(f-a.at)*4
  if(k&&(a.seq[k]!==a.seq[k-4]||a.seq[k+1]!==a.seq[k-3]))moving++
 }
 const [,k=0]=atTime(P.results,f)
 set('who',wname(w)+' · '+(staticView?'出场位置':'场上存活'))
 set('alive',staticView?w.newborn.length||w.plan.length:still.length)
 set('kills',staticView?'个标记':(opponent?' 对手':' 只')+'　击杀 '+Math.max(0,k-w.from))
 set('motion',staticView?'出生点固定显示':`移动 ${moving}　预警 ${w.warn.filter(q=>q[2]<=f&&f<q[3]).length}`)
 set('objective',!staticView?objectives():'')
 $('objective').hidden=!$('objective').textContent
 for(const s of menu){
  const current=staticView?s.a.filter(a=>a.at>=w.at).length:s.a.filter(a=>alive(a,f)).length
  const value=staticView?'× '+current:current+' / '+s.a.length
  if(s.b.textContent!==value)s.b.textContent=value
 }
 $('animate').setAttribute('aria-pressed',!staticView)
 $('formation').setAttribute('aria-pressed',staticView)
 $('animate').disabled=!w.exists
 $('formation').disabled=!w.exists
 if(selected){
  const a=selected,t=point(a,Math.max(a.at,Math.min(f,a.last)))
  const label=f<a.at?'待出场':t.hp===0?'生命归零':f>a.last?'离场':actions[t.action]||'行动'
  set('actorState',`${label}　生命 ${fmt(t.hp)} / ${fmt(a.max)}　X ${(t.x/100).toFixed(2)}　Z ${(t.z/100).toFixed(2)}`)
 }
 const full=$('auto').checked
 $('scrub').value=full?f:f-w.at
 set('timer',full?clock(f)+' / '+clock(I.frames):w.exists?`${seconds(f-w.at)} / ${sec(w.duration)}`:'无战斗帧')
 set('timelineHint',!w.exists?w.kind:full?wname(w)+' · '+sec(f-w.at):'全关 '+clock(f))
 $('scrub').setAttribute('aria-valuetext',$('timer').textContent)
 $('minus').disabled=!w.exists&&!full||f<=(full?0:w.at)
 $('plus').disabled=!w.exists&&!full||f>=(full?I.frames:w.last)
 if(useTime){
  const idx=Math.min(rhythm.length-1,Math.floor(f*rhythm.length/I.frames))
  if(!$('plot').querySelector(`[data-bar="${idx}"][aria-pressed="true"]`))plot()
 }
}
function setupTime(){
 const full=$('auto').checked,enabled=full||w.exists
 $('scrub').max=full?I.frames:Math.max(1,w.last-w.at)
 $('play').disabled=$('speed').disabled=$('scrub').disabled=$('rewind').disabled=!enabled
 const marks=full?A.filter(e=>e.boss||e.kind==='首领').map(e=>e.at):markers(w).map(([n])=>n-w.at)
 $('ticks').innerHTML=marks.map(n=>`<i style="left:${100*n/+$('scrub').max}%"></i>`).join('')
 $('rewind').title=full?'从全关开头重播':'重播当前段'
}
function showBoard(){if(!$('zoom').open)$('inspect').scrollIntoView({block:'start'})}
function pause(){
 paused=true;cancelAnimationFrame(tickId);$('play').textContent='▶ 播放'
}
function go(index,at=null,keep=false,scroll=false){
 if(!W[index])return
 if(!keep)pause()
 w=W[index];selected=null;spawn=false;preview=at==null
 f=preview?w.preview:Math.max(w.at,Math.min(w.last,at))
 $('wave').value=String(index)
 $('prev').disabled=index===0;$('next').disabled=index===W.length-1
 all('#hot [data-to]').forEach(el=>el.classList.toggle('chosen',+el.dataset.to===index))
 all('#rows tr').forEach(el=>el.classList.toggle('current',+el.dataset.idx===index))
 $('tip').hidden=true
 setupTime();readout();setMap();updateFocus();paint();plot()
 urlState({wave:w.n,loop:w.loop||null,frame:at!=null&&!keep?f:null})
 if(scroll)$('playback').scrollIntoView({block:'start'})
}
function seek(frame,full=$('auto').checked,continuing=false){
 if(!continuing)pause()
 const next=Math.max(full?0:w.at,Math.min(full?I.frames:w.last,frame))
 const target=full?P.findTime(next):w
 if(target!==w)go(target.idx,next,continuing)
 else{f=next;spawn=false;preview=false;paint()}
}
function play(reset=false){
 pause()
 const full=$('auto').checked
 if(!A.length)return
 if(full&&(reset||f>=I.frames))go(A[0].idx,A[0].at)
 if(!w.exists){
  if(!full)return
  const next=A.find(e=>e.idx>w.idx)||A[0]
  go(next.idx,next.at)
 }
 if(reset||preview||(!full&&f>=w.last)){f=w.at;selected=null;updateFocus()}
 preview=false;spawn=false;paused=false;float=f;start=performance.now()
 $('play').textContent='Ⅱ 暂停'
 paint()
 function tick(now){
  if(paused)return
  float+=Math.max(0,Math.min(now-start,150))*.03*Number($('speed').value)
  start=now
  const auto=$('auto').checked,limit=auto?I.frames:w.last
  const next=Math.min(limit,Math.floor(float))
  if(next!==f)seek(next,auto,true)
  if(next>=limit){pause();return}
  tickId=requestAnimationFrame(tick)
 }
 tickId=requestAnimationFrame(tick)
}

$('play').onclick=()=>{
 if(!paused){pause();return}
 play()
 if(!$('zoom').open&&$('field').getBoundingClientRect().bottom>innerHeight)showBoard()
}
$('rewind').onclick=()=>play(true)
$('speed').onchange=()=>{start=performance.now()}
$('scrub').oninput=e=>seek(+$('scrub').value+($('auto').checked?0:w.at))
$('auto').onchange=()=>{setupTime();paint()}
$('minus').onclick=()=>seek(f-1)
$('plus').onclick=()=>seek(f+1)
$('animate').onclick=()=>{spawn=false;paint()}
$('formation').onclick=()=>{pause();spawn=true;selected=null;updateFocus();paint()}
$('prev').onclick=()=>go(w.idx-1)
$('next').onclick=()=>go(w.idx+1)
$('wave').onchange=e=>go(+e.target.value)
$('actor').onchange=e=>focusOn(e.target.value===''?null:P.units[+e.target.value],true)
$('release').onclick=()=>focusOn(null)
$('track').onclick=()=>{
 const a=selected||focusChoice()
 if(!a)return
 focusOn(a)
 f=Math.max(w.at,Math.min(w.last,actionStart(a).f-9))
 play()
}
for(const layer of ['terrain','decor','air','user','tails','enemyFire','ownFire','reach'])$(layer).onchange=paint
$('field').onpointermove=e=>{
 if(e.pointerType==='touch')return
 const hit=arena.nearest(e),t=$('tip'),r=$('field').getBoundingClientRect()
 t.textContent=hit?`${hit.a.side===0?'玩家':unitLabel(hit.a)}　${hit.a.unit}`:arena.ground(e)
 t.hidden=!t.textContent
 t.style.left=Math.max(0,Math.min(e.clientX-r.left+10,r.width-t.offsetWidth))+'px'
 t.style.top=Math.max(0,e.clientY-r.top-37)+'px'
 $('field').style.cursor=hit?'pointer':'crosshair'
}
$('field').onpointerleave=()=>$('tip').hidden=true
function pick(e){
 const hit=arena.nearest(e)
 if(!hit||hit.a.side!==2||hit.a.i==null)return
 $('tip').hidden=true
 focusOn(hit.a,spawn)
}
$('field').onpointerdown=e=>{if(e.button===0&&e.pointerType!=='touch')pick(e)}
$('field').onclick=e=>{if(e.pointerType==='touch'||!e.pointerType)pick(e)}
document.addEventListener('click',e=>{
 const dest=e.target.closest('[data-to]'),time=e.target.closest('[data-focus-time]'),a=e.target.closest('[data-a]')
 if(dest)go(+dest.dataset.to,null,false,!!dest.closest('#ledger,#design'))
 else if(time)seek(+time.dataset.focusTime)
 else if(a){
  focusOn(P.units[+a.dataset.a],true)
  if($('field').getBoundingClientRect().bottom<0||innerWidth<850)showBoard()
 }
})
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest('select,input,textarea,summary'))return
 if(!$('zoom').open&&$('playback').getBoundingClientRect().bottom<0)return
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
  e.preventDefault()
  const dir=e.key==='ArrowRight'?1:-1
  if(e.shiftKey)seek(f+dir)
  else go(w.idx+dir)
 }else if(e.code==='Space'&&!e.target.closest('button,a,[data-bar]')){
  e.preventDefault();$('play').click()
 }
})
const zoom=$('zoom')
$('expand').onclick=()=>{
 if(zoom.open){zoom.close();return}
 zoom.append($('playerPanel'));zoom.showModal()
 $('expand').textContent='⛶ 还原'
 requestAnimationFrame(paint)
}
zoom.onclose=()=>{
 $('mapSlot').append($('playerPanel'))
 $('expand').textContent='⛶ 放大'
 requestAnimationFrame(paint)
}
function design(){
 const shotHigh=P.top('shotPeak')
 const sumCarry=A.filter(a=>a.overlap)
 const bosses=A.filter(e=>e.boss)
 let tallies=[]
 if(I.mode==='guard'&&P.objectives.length){
  const end=P.objectives.at(-1),hurt=P.objectives.find((s,i,a)=>i&&s[1]<a[i-1][1])
  tallies.push(`${hurt?'魔植在 '+clock(hurt[0])+' 首次受损。':'这局魔植未受损。'}结算时为 ${end[3]} 级，剩余生命 ${percent(end[1]/end[2])}。`)
 }
 if(clockedBall)tallies.push(`${peakText()}球离开持球人的总时间为 ${sec(holdTime[2])}。白色球的位置和控球状态取自逐帧记录。`)
 if(I.brawl&&match)tallies.push(peakText())
 if(I.opponent&&!match&&P.score.length>1){
  const [,us,them]=P.score.at(-1)
  tallies.push(`本地演算记录到的终场比分为 ${us} ∶ ${them}。`)
 }
 if(I.bossOnly)tallies.push(`${fmt(I.damage)} 点伤害来自 ${sec(I.frames)} 的计时战斗，期间记录到 ${fmt(P.guns.length)} 条敌方弹道。`)
 if(sumCarry.length){
  const largest=P.top('overlap')
  tallies.push(`${sumCarry.length} 段发生增援叠加。${wname(largest)}首批增援到达时还留有 ${largest.overlap} 个目标。`)
 }
 if(!I.opponent&&!I.bossOnly&&most)tallies.push(`${wname(most)}的新增目标最多，共 ${fmt(most.appeared)} 个。${most!==highest?'同时在场的峰值出现在'+wname(highest)+'，两项指标要分开看。':''}`)
 if(shotHigh?.shotPeak>1&&!I.bossOnly&&!I.opponent)tallies.push(`敌方弹道在 ${clock(shotHigh.shotAt)} 最密集，场上有 ${shotHigh.shotPeak} 条。`)
 if(I.alternate)tallies.push('该分组在当前工程里缺少原始波次，战斗模块使用同地图的下一组配置。')
 if(I.stopped<I.waves&&I.outcome==='Defeated')tallies.push(`本局在${wname(A.at(-1))}战败。后续编号保留配置，可从逐段记录定位。`)
 const extras=[]
 if(spec.extra.goal)extras.push(['目标',spec.extra.goal])
 if(spec.extra.stars?.length)extras.push(['星级条件',spec.extra.stars.join('、')])
 if(spec.extra.resist)extras.push(['配置抗性',spec.extra.resist])
 if(spec.extra.pool?.length)extras.push(['首领池',spec.extra.pool.join('、')])
 if(spec.extra.rounds)extras.push(['目标胜局',spec.extra.rounds+' 局'])
 if(spec.extra.prize?.length)extras.push(['关卡奖励',spec.extra.prize.join('、')])
 if(spec.extra.bossTime)extras.push(['首领时限',spec.extra.bossTime+' 秒'])
 if(spec.extra.loopScale)extras.push(['循环属性系数','× '+spec.extra.loopScale])
 if(I.clock)extras.push(['时限配置',I.clock+' 秒'])
 $('analysis').innerHTML=`<div><h3>${esc(category.tag)}</h3><p>${esc(introduction)}</p></div><div><h3>这一局发生了什么</h3><p>${esc(tallies.join('')||peakText())}</p></div>${extras.length?`<div class="extras">${extras.map(([k,v])=>`<p><b>${esc(k)}</b>${esc(v)}</p>`).join('')}</div>`:''}`
 let bins=[]
 if(A.length<=2){
  const list=spans()
  for(const [k,tag]of clockedBall?[['ours','我方控球最久'],['theirs','对方控球最久'],['touch','接球次数最多']]:[['damage','伤害最高'],['hostile','敌方弹道最多'],['peak','在场目标最多']]){
   const row=P.top(k,list)
   if(!row||!row[k])continue
   bins.push(`<button data-focus-time="${row.at}"><span>${tag} ↗</span><b>${clock(row.at,false)} – ${clock(row.until,false)}</b><small>${metricName[k]}　${mValue(row,k)}</small></button>`)
  }
 }else{
  const ends=bosses.length>=2&&bosses.length<=5?bosses.map(e=>e.idx+1):[]
  if(ends.length&&ends.at(-1)!==W.length)ends.push(W.length)
  if(!ends.length){
   const count=Math.min(5,Math.max(2,Math.round(W.length/10)))
   for(let i=1;i<=count;i++)ends.push(Math.ceil(W.length*i/count))
  }
  let start=0
  for(const finish of ends){
   const list=W.slice(start,finish),combat=list.filter(e=>e.exists)
   start=finish
   const leader=P.top('peak',combat)
   const label=list[0].key+' – '+list.at(-1).key+' '+keyWord
   const time=combat.reduce((s,a)=>s+a.duration,0)
   const kills=combat.reduce((s,a)=>s+a.kills,0)
   bins.push(`<button data-to="${(leader||list[0]).idx}"><span>${label} ↗</span><b>${combat.length?ms(time)+' · '+fmt(kills)+' 击杀':'配置预览'}</b><small>${leader?leader.key+' 峰值 '+leader.peak+' 个目标':'本局未到达'}</small></button>`)
  }
 }
 $('windows').innerHTML=bins.join('')
 $('windows').hidden=!bins.length
 $('comparison').hidden=A.length<=1
}
function compare(a,b){
 const l=W[a],r=W[b]
 if(!l||!r)return
 charts=[l,r]
 $('left').value=String(a);$('right').value=String(b)
 const measure=(label,x,y,unit='')=>{
  const max=Math.max(x,y,1)
  const bar=z=>`<div><b>${fmt(z)}${unit}</b><span><i style="width:${z*100/max}%"></i></span></div>`
  return `<div class="compareRow">${bar(x)}<div>${label}</div>${bar(y)}</div>`
 }
 $('compareRows').innerHTML=measure('新出场',l.appeared,r.appeared)+measure('前段留存',l.carried,r.carried)+measure('在场峰值',l.peak,r.peak)+measure('本段击杀',l.kills,r.kills)+measure('累计伤害',l.damage,r.damage)+measure('用时',+seconds(l.duration),+seconds(r.duration),'s')
 const dif=(x,y,u)=>x===y?'相同':(y>x?'多 ':'少 ')+fmt(Math.abs(y-x))+' '+u
 $('compareNote').textContent=(!l.exists||!r.exists)?'其中至少一段没有可播放的战斗帧，零值表示没有观测记录。':`与${wname(l)}相比，${wname(r)}的新增目标数${dif(l.appeared,r.appeared,'个')}，在场峰值${dif(l.peak,r.peak,'个')}。两侧地图各显示本段的代表帧。`
 paintCompare()
}
function paintCompare(){
 if($('comparison').hidden)return
 charts.forEach((w,i)=>views[i].draw(P,w,w.preview,{user:false,ownFire:false,tails:true,enemyFire:false}))
}
$('left').onchange=$('right').onchange=()=>compare(+$('left').value,+$('right').value)
$('compareQuick').onclick=e=>{
 const b=e.target.closest('[data-pair]')
 if(b)compare(...b.dataset.pair.split(',').map(Number))
}
function compareSetup(){
 if(A.length<2)return
 const pairs=[[A[0],A.at(-1),'首尾'],[A[0],highest,'开场与峰值'],[highest,longest,'峰值与最长']]
 $('compareQuick').innerHTML=pairs.filter(([a,b])=>a!==b).map(([a,b,s])=>`<button data-pair="${a.idx},${b.idx}">${s}</button>`).join('')
 compare(A[0].idx,(highest===A[0]?A.at(-1):highest).idx)
}

$('type').innerHTML='<option value="">全部类型</option>'+[...new Set(W.map(b=>b.kind))].map(k=>`<option>${k}</option>`).join('')
function ledger(){
 const term=$('search').value.trim().toLowerCase(),key=$('sort').value,kind=$('type').value
 const matches=W.filter(a=>{
  if(kind&&a.kind!==kind)return false
  if(!term)return true
  if(/^\d+$/.test(term))return a.n===+term||a.d.id===+term||a.map===term||a.types.includes(+term)||a.foes.some(t=>t.unit===+term)
  return [a.kind,wTitle(a),a.layout,a.map,planText(a),...a.foes.map(t=>unitLabel(t))].join(' ').toLowerCase().includes(term)
 }).sort((a,b)=>key==='idx'?a.idx-b.idx:b[key]-a[key]||a.idx-b.idx)
 $('total').textContent=matches.length+' / '+W.length
 $('empty').hidden=matches.length>0
 $('rows').innerHTML=matches.map(t=>{
  const loc=t.layout||t.map
  const extra=t.carried?'　留存 '+t.carried:''
  const stance=quadrants(t.newborn,t.geo)
  const main=stance.length?'主要在'+stance[0][0]+(stance[0][0].length===1?'侧':''):''
  const moving=t.exists?`${main?main+' · ':''}${t.moved} 个新增目标移动过${t.dashes.length?' · '+t.dashes.length+' 个首次冲锋':''}`:t.blank?'仅展示配置':'暂停战斗时钟'
  return `<tr data-idx="${t.idx}" class="${t===w?'current':''}"><td><button data-to="${t.idx}">${t.key} ↗</button></td>
  <td><b>${esc(wTitle(t))}</b><small>${esc(loc)} · ${t.d.id}</small></td><td>${esc(keysText(t.groups,3)||planText(t)||t.kind)}<small>${esc(t.kind+extra)}</small></td>
  <td>${t.blank?'—':clock(t.at)}<small>${t.exists?sec(t.duration):'—'}</small></td>
  <td>${t.exists?t.appeared+' / '+t.peak:'—'}</td><td>${t.exists?fmt(t.kills):'—'}<small>${t.exists?fmt(t.damage):''}</small></td><td>${esc(moving)}</td></tr>`
 }).join('')
}
$('search').oninput=$('type').onchange=$('sort').onchange=ledger
$('reset').onclick=()=>{$('type').value=$('search').value='';$('sort').value='idx';ledger()}
$('export').onclick=()=>csv(I.slug+'-waves',[
 ['玩法','配置编号','序号','循环','任务编号','事件','地图','布阵','演算结果','起始帧','结束帧','时长秒','新增目标','前段留存','在场峰值','移动过的新增目标','本段击杀','本段伤害','敌方弹道','解读'],
 ...W.map(e=>[mode(item),I.id,e.n,e.loop,e.d.id,e.kind,e.map,e.layout,e.blank?'无演算记录':e.exists?'已演算':'暂停',e.blank?'':e.at,e.blank?'':e.until,...(e.exists?[seconds(e.duration),e.appeared,e.carried,e.peak,e.moved,e.kills,e.damage,e.hostile]:Array(8).fill('')),fact(e)])
])
$('exportTargets').onclick=()=>csv(I.slug+'-motion',[
 ['全关序号','入场段','阵营','角色编号','角色名','首领','首次记录帧','末记录帧','出现秒','首次位移秒','首次冲锋秒','首次位置X','首次位置Z','末位置X','末位置Z','总路程格','记录时最大生命','末生命','AI','基础移速','攻击距离'],
 ...P.units.map(a=>[a.i+1,a.n,['玩家','友方','对手'][a.side],a.unit,unitLabel(a),a.boss?'是':'否',a.at,a.last,seconds(a.at),a.first>=0?seconds(a.first):'',a.charge>=0?seconds(a.charge):'',a.x/100,a.z/100,a.seq.at(-4)/100,a.seq.at(-3)/100,a.distance,a.max,a.seq.at(-1),unit(a.unit).ai,a.aiSpeed/100,a.range/100])
])
$('exportLand').onclick=()=>{
 const rows=[['地形','类型','左X','上Z','宽度格','高度格','物件ID']]
 for(const [name,m]of Object.entries(P.maps)){
  const b=m.metrics
  rows.push([name,'场地',b.left/100,b.top/100,b.w,b.h,''])
  for(const [key,label]of [['stones','石块'],['water','水域'],['blocks','静态阻挡']])for(let [x,y,u,v]of m[key])rows.push([name,label,m.origin[0]/100+x,m.origin[1]/100-y,u,v,''])
  for(const [id,x,z,u,v]of m.deco)rows.push([name,'摆件',x/100,z/100,u,v,id])
 }
 csv(I.slug+'-terrain',rows)
}
const campaign=isCampaign(item)
const provenance=campaign?(item.m==='hard'?'UnityPort/Reports/CommandsHard':'UnityVisual/Assets/Data/Replays'):'UnityPort/BattleProbe/Challenges.cs · Planner.cs'
const report=campaign?(item.m==='hard'?'HardStages.tsv':'NormalStages.tsv'):'ModeDetails.tsv'
$('sources').innerHTML=`<p><b>核对结果</b>　${item.draw?'本局足球加时后平局，验收清单在结算字段中记为 Defeated，放入未通过组。 ':''}${esc(category.name)}，配置 ${I.id}，随机种子 ${I.seed}。${I.frames.toLocaleString()} 帧、${fmt(I.kills)} 次击杀、${fmt(I.damage)} 点伤害和${item.draw?'未通过':result(item)}状态与 <code>UnityVisual/Documentation/Checks/${report}</code> 一致。</p>
 <p><b>回放来源</b>　读取本地关卡表与地图，交给工程的 LocalChapter 和 LocalBattle 离线执行。${campaign?'玩家方向和技能选择取自逐帧输入记录。':'操作来自工程的本地验收程序，重新记录输入并将同一组指令交给战斗模块复算。'}输入来源为 <code>${provenance}</code>。战斗模块每秒 30 帧，页面按帧显示位置。切换速度只改变观看速度。</p>
 <p><b>目标与移动</b>　新出场统计本段首次记录的敌方轨迹，包含召唤、分裂、重新登场及第二形态。留存统计此前出现且段首仍在场的目标。在场峰值取同一帧的最大存活数。位置保留两位小数，路程逐帧累加，含生命归零帧。移动数只统计新增目标在本段的首次位移。标记大小便于识别。攻击距离圈取目标出场时的属性，实际技能、视野和障碍还会影响行动。</p>
 <p><b>地图</b>　地形取自 <code>UnityVisual/Assets/Data/Maps/Waves</code>。水域、石块、静态阻挡分别取 WaterRects、StoneRects、ColliderRects，通行性按战斗模块处理后的地格标记。摆件用虚线框表示。飞行单位可能使用独立边界。弹道只包括每帧结算后仍在场的飞行物，部分即时命中没有轨迹。</p>
 <p><b>解读范围</b>　技能选择和演算跳过的事件可能不占用战斗帧。未进入的后续波次由独立的关卡实例读取，位置为配置预览。怪物有独立名称时优先读取中文表，缺少名称时按模型或编号标识。玩法解读是从配置和本局表现推断的设计意图，测试通过数量不代表玩家胜率。</p>`
design();parameterPanel();compareSetup();ledger()
const first=W.find(e=>e.n===Number(uri.searchParams.get('wave'))&&e.loop===Number(uri.searchParams.get('loop')||0))||A[0]||W[0]
const frameParam=uri.searchParams.get('frame')
go(first.idx,frameParam&&/^\d+$/.test(frameParam)?Number(frameParam):null)
if(uri.hash==='#playback')$('playback').scrollIntoView()
if(uri.hash==='#design')$('design').scrollIntoView()
if(uri.hash==='#ledger')$('ledger').scrollIntoView()
if(uri.hash==='#inspect')showBoard()
new ResizeObserver(()=>{plot();paintCompare()}).observe($('plot'))
new ResizeObserver(()=>paint()).observe($('field'))
new ResizeObserver(()=>paintCompare()).observe($('mapA'))
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
document.documentElement.dataset.ready='true'
})().catch(error=>{
 console.error(error)
 const box=document.getElementById('boot')||document.body.insertBefore(document.createElement('p'),document.body.firstChild)
 box.textContent='无法载入这份回放。请用近期版本的 Chrome 或 Edge 打开，并保留 assets 文件夹。'+error.message
 document.documentElement.dataset.ready='failed'
})
