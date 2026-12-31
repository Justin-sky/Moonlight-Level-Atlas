'use strict';
(async()=>{
const {$,all,escape:esc,fmt,pad,ms,icon,csv,urlState,bySlug,stage,link,mode,title}=UI
const {seconds,clock,alive,point,expand,group,bounds}=Engine
const manifest=JSON.parse($('manifest').textContent),item=bySlug.get(manifest.slug),jobs=manifest.groups
const url=new URL(location.href)
const back=link(item,'../')
const groups=['配置预览','清场','玩家阵亡','输入结束','等待选择']
const trackLabel=j=>`第 ${pad(j.n)} ${j.room?'间':'波'}`
const card=(id,name)=>`<article class="panel lane">
 <div class="laneTitle"><span class="side">${name}</span><select id="choice${id}" aria-label="${name}布阵"></select></div>
 <div class="row meta" id="meta${id}"></div>
 <div class="arena"><canvas id="arena${id}" aria-label="${name}地图与走位"></canvas><span id="status${id}"></span><span id="now${id}"></span></div>
 <div class="row terrain" id="terrain${id}"></div><div class="keys cluster" id="keys${id}"></div>
 <div class="focus" id="focus${id}"></div></article>`
$('boot').outerHTML=`<header class="mast"><div class="wrap"><a class="brand" href="../index.html">${icon}关卡图鉴</a>
 <nav><a href="../modes/${item.m}.html?stage=${item.s}">玩法分析</a><a href="#compare">同步试演</a><a href="#list">所有布阵</a></nav>
 <div class="right"><a class="btn back" href="${back}">‹ 返回关卡回放</a></div></div></header>
 <main class="wrap"><section class="intro"><div><div class="tag">${mode(item)}　/　布阵对照</div><h1>${esc(stage(item))}</h1>
 <p>两侧共用本段的方向输入和起始配置，可分别选择布阵。</p></div>
 <dl class="numbers"><div><dt>可选段落</dt><dd>${jobs.length}</dd></div><div><dt>布阵组合</dt><dd>${fmt(manifest.total)}</dd></div><div><dt>动态试演</dt><dd>${fmt(manifest.total-manifest.results[0])}</dd></div></dl></section>
 <aside id="disclosure">本页从选定段落单独开局，使用关卡初始装备和出生位置。之前的技能、生命和走位不在这次试演里。<a class="back" href="${back}">看整关连续回放 ↗</a>${item.s==='normal-1'?'　<a id="firstDeep" href="../first/index.html">沿用前段状态试演 ↗</a>':''}</aside>
 <section id="compare">
 <div class="panel controls"><div class="row">
 <div class="cluster step"><button id="prev" aria-label="上一段">‹</button><select id="choose" aria-label="选择布阵段">${jobs.map(j=>`<option value="${j.n}">${trackLabel(j)} · ${j.num} 套${j.duration?'':' · 配置'}</option>`).join('')}</select><button id="next" aria-label="下一段">›</button></div>
 <div class="segment"><button id="moving" aria-pressed="true">动态走位</button><button id="static" aria-pressed="false">出生布阵</button></div>
 <div class="cluster"><button id="restore">默认组合</button><button id="another">右侧换一套 ›</button></div>
 </div>
 <div class="row play"><div class="cluster"><button id="play">▶ 同步播放</button><button id="start" aria-label="重回起点">↺</button><button id="stepBack" aria-label="上一帧">‹</button><button id="stepForward" aria-label="下一帧">›</button>
 <select id="speed" aria-label="播放速度">${[.25,.5,1,2,4,8].map(v=>`<option value="${v}" ${v===1?'selected':''}>${v}×</option>`).join('')}</select></div>
 <input type="range" id="time" min="0" value="0" max="1" aria-label="试演时间"><b id="timer"></b></div>
 <div class="row under"><div class="cluster"><label><input type="checkbox" id="terrain" checked>地形</label><label><input type="checkbox" id="decor" checked>摆件</label><label><input type="checkbox" id="tails" checked>怪物尾迹</label>
 <label><input type="checkbox" id="hero" checked>玩家路线</label><label><input type="checkbox" id="fire" checked>敌方弹道</label></div>
 <span id="cue"></span></div></div>
 <div id="boards">${card('A','A')}${card('B','B')}</div>
 <div class="panel" id="compareText"></div>
 </section>
 <section id="list" class="panel"><div class="row topline"><h2>本段全部布阵 <small id="available"></small></h2>
 <div class="cluster"><select id="sort" aria-label="排列布阵"><option value="index">按配置顺序</option><option value="people">敌方出场最多</option><option value="moved">发生位移最多</option><option value="shots">敌方弹道最多</option><option value="blocked">内部阻挡最多</option><option value="end">试演时间最长</option></select><button id="export">导出 CSV ↓</button></div></div>
 <div class="tablebox"><table><thead><tr><th>布阵名 / 地图</th><th>内部阻挡</th><th>记录目标</th><th>有位移</th><th>弹道</th><th>时间</th><th>停止原因</th><th>放到哪侧</th></tr></thead><tbody id="rows"></tbody></table></div></section>
 <details class="panel notes"><summary>布阵试演如何计算</summary>
 <p>每组布阵来自该段的首通池和普通池，合并后按名称去重。“原局选用”仅标注整关回放抽中的布局。本页在内存中限定布阵选择，用工程的 LocalChapter 和 LocalBattle 从目标段落开局，不改写原关卡表。两侧按同一种子、角色初始装备和方向输入逐帧执行。换房关会一并使用候选房间的地面、石块、水域与阻挡。</p>
 <p>如果关卡在开局时要求先选技能，试演使用第一项进入战斗。试演不继承此前获得的技能、增益、受伤和位置。玩家可能更早阵亡或更晚清场。遇到清场、阵亡、新的角色选择或原段方向输入结束即停下，停止的一侧保留末帧。两侧时长只便于对照布局，不能直接衡量关卡难度。</p>
 <p>有位移按各条敌方轨迹是否在试演期内改变过位置统计。敌方弹道记录每帧结束后仍在场的射弹。没有原段输入时，页面只画配置预览，不补造任何移动。图中空心点是出场预警，实心点是已在场的单位。</p>
 </details><footer class="foot"><a href="../index.html?mode=${item.m}#browse">返回玩法目录</a><a class="back" href="${back}">返回关卡回放</a></footer>
 </main>`
const A=new Field.Arena($('arenaA')),B=new Field.Arena($('arenaB'))
const sides=['A','B']
let current,choices=[],chosen={},focus={},startF=0,limit=0,t=0,running=false,raf=0,last=0,progress=0,stamp=0,birth=false,preview=true,busy=false
const opt=()=>({user:$('hero').checked,decor:$('decor').checked,terrain:$('terrain').checked,tails:$('tails').checked,enemyFire:$('fire').checked,spawn:birth,ownFire:false})
const tag=(name,value)=>`<span>${name} <b>${value}</b></span>`
function prepare(d,tape,index){
 const units=tape.units.slice(d.index,d.index+d.count)
 const bullets=tape.bullets.slice(d.from,d.from+d.shots)
 const foes=units.filter(a=>a.side===2)
 const geo=tape.maps[d.map],plan=d.plan||[]
 const people=foes.length||plan.length
 const w={actors:units,foes,heroes:units.filter(a=>a.side===0),bullets,areas:d.areas,warn:d.warnings,newborn:foes,geo,map:d.map,layout:d.layout,plan,types:plan.map(p=>p[0]),exists:d.status>0,blank:!d.status,at:0,last:d.end,kind:'试演'}
 Field.assign(w)
 const p={info:{mode:item.m,frames:d.end,outcome:d.status===1?'Cleared':'Stopped'},ball:[]}
 const moved=foes.filter(a=>a.first>=0).length
 return {...d,index,w,p,people,moved,blocked:geo.metrics.regions}
}
function pairDefault(){
 const a=choices.find(v=>v.layout===current.layout)||choices.find(v=>v.resolved===current.layout)||choices[0]
 const distinct=choices.filter(v=>(v.resolved||v.layout)!==(a.resolved||a.layout))
 const others=distinct.length?distinct:choices.filter(v=>v!==a)
 const score=v=>Math.abs(v.people-a.people)*3+Math.abs(v.moved-a.moved)*2+Math.min(10,Math.abs(v.shots-a.shots))*.3+(v.map!==a.map?4:0)+Math.min(v.end,a.end)/Math.max(1,current.duration)*4
 const b=others.reduce((b,v)=>!b||score(v)>score(b)?v:b,null)||a
 return {A:a,B:b}
}
function pause(){
 cancelAnimationFrame(raf);running=false;$('play').textContent='▶ 同步播放'
}
function setBusy(value){
 busy=value
 $('compare').setAttribute('aria-busy',value)
 $('boards').style.opacity=value?'.45':'1'
 if(value){$('cue').textContent='正在读取本段布阵…';$('play').disabled=true}
}
async function choose(j,restore=false){
 if(!j)return
 const serial=++stamp
 pause();setBusy(true)
 const text=$('chunk-'+j.n)?.textContent??window.FormationChunks?.[j.n]
 if(!text)throw new Error('缺少本段的布阵数据，请确认 assets/ 是完整的。')
 const bytes=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(text):Uint8Array.from(atob(text),x=>x.charCodeAt(0))
 const data=TraceCodec.decode(new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()))
 if(serial!==stamp)return
 for(const g of Object.values(data.maps))g.metrics=bounds(g)
 for(const a of data.units)expand(a,4)
 for(const a of data.bullets)expand(a,2)
 current=j
 choices=data.variants.map((d,i)=>prepare(d,data,i))
 $('choose').value=j.n
 $('prev').disabled=jobs[0]===j;$('next').disabled=jobs.at(-1)===j
 $('available').textContent=choices.length+' 套'
 const html=choices.map(v=>`<option value="${v.index}">${esc(v.layout)}${v.resolved?' → '+esc(v.resolved):v.layout===j.layout?' · 原局选用':''}</option>`).join('')
 for(const side of sides)$('choice'+side).innerHTML=html
 chosen=pairDefault()
 if(restore){
  for(const side of sides){
   const layout=url.searchParams.get(side.toLowerCase())
   if(layout)chosen[side]=choices.find(v=>v.layout===layout)||chosen[side]
  }
  if(chosen.A===chosen.B)chosen.A=choices.find(v=>v!==chosen.B)||chosen.A
 }
 for(const e of all('.back'))e.href=back+'?wave='+j.n+'#inspect'
 if($('firstDeep'))$('firstDeep').href='../first/index.html?wave='+j.n+'#waves'
 setBusy(false);loadPair()
}
function list(){
 const key=$('sort').value
 const rows=choices.slice().sort((a,b)=>key==='index'?a.index-b.index:b[key]-a[key])
 $('rows').innerHTML=rows.map(v=>`<tr class="${v===chosen.A||v===chosen.B?'current':''}">
 <td><b>${esc(v.layout)}</b><small>${esc(v.map)}${v.resolved?' · 实际 '+esc(v.resolved):v.layout===current.layout?' · 原局选用':''}</small></td>
 <td>${v.blocked}</td><td>${v.people}</td><td>${v.status?v.moved:'—'}</td><td>${v.status?fmt(v.shots):'—'}</td>
 <td>${v.status?seconds(v.end)+'s':'—'}</td><td><span class="tone ${v.status===2?'rose':v.status===1?'':'gold'}">${groups[v.status]}</span></td>
 <td><div class="cluster">${sides.map(s=>`<button data-pick="${v.index}" data-side="${s}" aria-pressed="${chosen[s]===v}">${s}</button>`).join('')}</div></td></tr>`).join('')
}
function loadPair(){
 if(busy)return
 pause();focus={}
 const a=chosen.A,b=chosen.B
 limit=Math.max(a.end,b.end)
 birth=!limit;preview=true
 for(const s of sides){
  const v=chosen[s],w=v.w,g=w.geo
  $('choice'+s).value=v.index
  $('meta'+s).innerHTML=tag('记录目标',v.people)+tag('有位移',v.status?v.moved:'—')+tag('弹道',v.status?fmt(v.shots):'—')+tag('内部阻挡',v.blocked)
  $('terrain'+s).innerHTML=`<b>${esc(w.map)}　${g.metrics.w} × ${g.metrics.h} 格</b><span>石块 ${g.stones.length}　水域 ${g.water.length}　静态阻挡 ${g.blocks.length}　摆件 ${g.deco.length}</span>`
  const groupType=group(w.foes.length?w.foes:w.plan.map(r=>({unit:r[0]})),a=>a.unit)
  $('keys'+s).innerHTML=groupType.map(([id,all])=>`<span><i class="dot" style="--c:${Field.color(w,id,all[0].boss)}"></i> ${esc(title(id))} × ${all.length}</span>`).join('')
 }
 const near=Object.values(chosen).filter(v=>v.end>0).map(v=>Math.min(v.end,Math.max(1,Math.floor(v.end*.3))))
 t=limit?Math.min(...near):0
 $('time').max=Math.max(limit,1)
 for(const id of ['time','start','speed','moving','play'])$(id).disabled=!limit
 $('cue').textContent=limit?`方向输入来自原局 ${clock(current.at)}，最多 ${seconds(current.duration)} 秒。点选敌人可看路线。`:'原局未进入这段战斗，仅显示配置位置。'
 const diff=(a,b,u)=>a===b?'相同':(b>a?'多 ':'少 ')+Math.abs(b-a)+' '+u
 const fallback=choices.filter(v=>v.resolved)
 const explanation=fallback.length?`<p class="fallback">本段布阵池有 ${fallback.length} 个名称没有同名地图数据。按工程选图规则，这些名称都指向第一套布阵 ${esc(fallback[0].resolved)}。表内保留配置名，箭头后为实际使用的布阵。${current.layout===fallback[0].resolved?'整关记录在本段也使用了这一套。':''}</p>`:''
 const pair=limit?`有位移的目标${diff(a.moved,b.moved,'个')}，敌方弹道${diff(a.shots,b.shots,'条')}。`:''
 $('compareText').innerHTML=`<h3>${trackLabel(current)} · 两侧差异</h3><p>与 A 相比，B 的内部阻挡${diff(a.blocked,b.blocked,'处')}，记录目标${diff(a.people,b.people,'个')}。${pair}</p>${explanation}<p class="sub">${limit?'两侧各自停止，时间轴以较长的一侧为准。短的一侧在停止后保留末帧。':'本段没有可用的玩家方向输入。'}</p>`
 urlState({wave:current.n,a:a.layout,b:b.layout})
 list();paint()
}
function draw(arena,label,opt){
 const d=chosen[label],w=d.w,frame=Math.min(d.end,t),a=focus[label]
 arena.draw(d.p,w,frame,{...opt,focus:a})
 const live=w.foes.filter(a=>alive(a,frame))
 const moving=live.filter(a=>{
  const j=(frame-a.at)*4
  return j>0&&(a.seq[j]!==a.seq[j-4]||a.seq[j+1]!==a.seq[j-3])
 }).length
 const cue=w.warn.filter(r=>r[2]<=frame&&r[3]>frame).length
 const text=(id,value)=>{const node=$(id+label);if(node.textContent!==value)node.textContent=value}
 text('status',!d.status?'配置预览':birth?'出生点':frame===d.end?groups[d.status]+' · '+seconds(frame)+' 秒':cue&&!live.length?'出场预警 '+cue:'存活 '+live.length+'　移动 '+moving)
 text('now',d.status&&!birth?(frame<d.end?seconds(frame)+' 秒':'停止'):'')
 if(!a)text('focus',d.status?`${groups[d.status]} · ${seconds(d.end)} 秒 · 击杀 ${d.kills}`:'无战斗记录')
 else{
  const pos=point(a,Math.min(a.last,Math.max(a.at,frame)))
  text('focus',`${title(a.unit)}　X ${pos.x/100}　Z ${pos.z/100}　全程 ${a.distance.toFixed(2)} 格　${frame<a.at?'待出场':frame>a.last?'离场':'生命 '+fmt(pos.hp)}`)
 }
}
function paint(){
 if(busy||!current)return
 const o=opt()
 draw(A,'A',o);draw(B,'B',o)
 $('time').value=t
 $('timer').textContent=limit?seconds(t)+' / '+seconds(limit)+' 秒':'无动作记录'
 $('stepBack').disabled=t<=0
 $('stepForward').disabled=t>=limit
 $('moving').setAttribute('aria-pressed',!birth)
 $('static').setAttribute('aria-pressed',birth)
}
function seek(frame){
 if(!limit||busy)return
 pause();birth=false;preview=false;t=Math.max(0,Math.min(frame,limit));paint()
}
function toggle(){
 if(running){pause();return}
 if(!limit||busy)return
 if(preview||t===limit)t=0
 running=true;birth=false;preview=false;progress=t;last=performance.now();$('play').textContent='Ⅱ 同步暂停'
 paint()
 function loop(now){
  if(!running)return
  progress+=Math.min(150,Math.max(0,now-last))*.03*+$('speed').value
  last=now
  const next=Math.min(limit,Math.floor(progress))
  if(next!==t){t=next;paint()}
  if(t>=limit)pause()
  else raf=requestAnimationFrame(loop)
 }
 raf=requestAnimationFrame(loop)
}
function assign(s,v){
 if(busy||!v)return
 const other=s==='A'?'B':'A'
 if(chosen[other]===v)chosen[other]=chosen[s]
 chosen[s]=v;loadPair()
}
for(const s of sides){
 $('choice'+s).onchange=e=>assign(s,choices[+e.target.value])
 const arena=s==='A'?A:B
 $('arena'+s).onclick=e=>{
  if(!limit||busy)return
  pause()
  const hit=arena.nearest(e)
  focus[s]=hit&&hit.a.side===2&&hit.a.seq&&hit.a!==focus[s]?hit.a:null
  if(focus[s]&&birth)seek(focus[s].at)
  paint()
 }
 new ResizeObserver(paint).observe($('arena'+s))
}
$('choose').onchange=e=>choose(jobs.find(j=>j.n===+e.target.value))
$('prev').onclick=()=>choose(jobs[jobs.indexOf(current)-1])
$('next').onclick=()=>choose(jobs[jobs.indexOf(current)+1])
$('restore').onclick=()=>{if(!busy){chosen=pairDefault();loadPair()}}
$('another').onclick=()=>{
 if(busy)return
 let k=(chosen.B.index+1)%choices.length
 if(choices[k]===chosen.A&&choices.length>2)k=(k+1)%choices.length
 assign('B',choices[k])
}
$('rows').onclick=e=>{
 const el=e.target.closest('[data-pick]')
 if(!el)return
 assign(el.dataset.side,choices[+el.dataset.pick]);$('compare').scrollIntoView()
}
$('sort').onchange=list
$('time').oninput=e=>seek(+e.target.value)
$('stepForward').onclick=()=>seek(t+1)
$('stepBack').onclick=()=>seek(t-1)
$('start').onclick=()=>seek(0)
$('play').onclick=toggle
$('moving').onclick=()=>{birth=false;paint()}
$('static').onclick=()=>{pause();focus={};birth=true;paint()}
for(const k of ['hero','terrain','decor','tails','fire'])$(k).onchange=paint
$('export').onclick=()=>csv(item.s+'-第'+current.n+'段-独立试演',[['配置布阵','实际布阵','地图','与原局布局相同','内部阻挡','记录目标','有位移','敌方弹道','用时秒','结果','击杀','开局方式'],...choices.map(d=>[d.layout,d.resolved||d.layout,d.map,(d.resolved||d.layout)===current.layout?'是':'否',d.blocked,d.people,d.status?d.moved:'',d.status?d.shots:'',d.status?seconds(d.end):'',groups[d.status],d.status?d.kills:'','独立单段'])])
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
document.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,select,button,a,summary'))return
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(t+(e.key==='ArrowLeft'?-1:1))}
})
await choose(jobs.find(j=>j.n===+url.searchParams.get('wave'))||jobs[0],true)
if(location.hash==='#compare')$('compare').scrollIntoView()
if(location.hash==='#list')$('list').scrollIntoView()
document.documentElement.dataset.ready='true'
})().catch(e=>{
 console.error(e)
 const el=document.getElementById('boot')||document.body.insertBefore(document.createElement('p'),document.body.firstChild)
 el.textContent='布阵数据加载失败，请保持目录结构并用近期的 Chrome 或 Edge 打开。'+e.message
 document.documentElement.dataset.ready='failed'
})
