'use strict';
const $=id=>document.getElementById(id), all=q=>[...document.querySelectorAll(q)]
const {waves:W,maps:M,units:U,hero:H,variants:V,exports:CSV}=payload
const original=meta.id===1
let T=payload.terrain
const subscriptions=new AbortController()
/* CHAPTER */
const pad=n=>String(n).padStart(2,'0'), fmt=n=>n.toLocaleString('zh-CN'), round=t=>(t/30).toFixed(2)
const clock=f=>pad(Math.floor(f/1800))+':'+round(f%1800).padStart(5,'0')
const labels=['','小怪','首领','天使','宝箱']
const marks=['','●','◆','✦','▣']
const colors=['','#087e70','#a64360','#525fb0','#b76513']
const star=['#ffca79','#b6afff','#73d9ff','#f8a5ba']
const symbols=['','d','q','']
const playhead=$('scrub')
const titleOf=w=>`${pad(w.n)} · ${w.title}`
function dataFor(w,k){
 if(!original){
  const s=w.spawns,mob=s.map(a=>a[0]),units=[...new Set(mob)]
  const time=[...new Set(s.map(a=>a[3]))].sort((a,b)=>a-b)
  return {s,units,mob,time,hp:w.hp,last:Math.round((time.at(-1)||0)*30),normal:true,addition:0}
 }
 const s=M[k]||[],units=[...new Set(s.map(p=>p[0]))]
 const mob=s.flatMap(([id])=>[id,...U[id].extra])
 const time=[...new Set(s.map(p=>p[3]))].sort((a,b)=>a-b)
 const hp=Math.round(mob.reduce((a,id)=>a+U[id].hp,0)*w.hs)
 return {s,units,mob,time,hp,last:Math.round((time.at(-1)||0)*30),normal:k===w.key,addition:mob.length-s.length}
}
W.forEach(w=>{w.d=dataFor(w,w.key);w.time=(w.end-w.f)/30})
const bars={
 count:{max:30,mid:15,name:'目标数',unit:'只',caption:'含分裂与变身，峰值为第 36 波的 28 只'},
 hp:{max:50000,mid:25000,name:'总生命',unit:'',caption:'按各形态生命累加，第 50 波共 49,500'},
 time:{max:60,mid:30,name:'演示用时',unit:' 秒',caption:'单次演示中，第 10 波用时最长，约 54.33 秒'}
}
let wave=W[0], d=wave.d, metric='count', current=0, limit=0, playing=false, raf=0, lastTick=0, floating=0, selected=-1, preview=true
const opts=W.map(w=>`<option value="${w.n}">第 ${titleOf(w).replace(' · ',' 波 · ')}</option>`).join('')
$('wave').innerHTML=opts
const chartValue=(w,k)=>k==='time'?w.time.toFixed(2)+' 秒':fmt(w[k])+bars[k].unit
const key=(col,name)=>`<span><i class="sw" style="background:${col}"></i>${name}</span>`
prepareChapter()
function drawPlot(){
 const plot=$('plot'),width=plot.clientWidth
 if(!width)return
 const left=metric==='hp'?36:23,dx=(width-left-1)/W.length,bw=Math.max(2.3,dx*.61),zero=99,bar=bars[metric]
 let g=''
 for(const v of [0,bar.mid,bar.max]){
  const y=zero-v/bar.max*80
  g+=`<path d="M${left} ${y}H${width}" stroke="#dce6e5" stroke-dasharray="${v?'3 3':'0'}"/><text x="${left-6}" y="${y+4}" text-anchor="end">${metric==='hp'&&v?+(v/10000).toFixed(2)+'万':v}</text>`
 }
 for(let k=0;k<Math.ceil(W.length/10);k++){
  const x=left+dx*(k*10+Math.min(10,W.length-k*10)/2)
  if(k)g+=`<path d="M${left+dx*k*10} 18V102" stroke="#d5e4e1"/>`
  g+=`<text x="${x}" y="11" text-anchor="middle" fill="#526d74">${!original||width<520?pad(k*10+1)+'–'+pad(Math.min(W.length,k*10+10)):['认识敌人','混编与夹击','争夺中场','群怪与反弹','连续围攻'][k]}</text>`
 }
 for(const w of W){
  const x=left+(w.n-.5)*dx,y=zero-(w[metric]/bar.max)*80
  const val=w.t>=3?labels[w.t]:chartValue(w,metric)
  g+=`<g data-i="${w.n}" role="button" tabindex="${wave===w?0:-1}" aria-label="第 ${w.n} 波 ${w.title} ${val}" aria-pressed="${wave===w}" class="${w===wave?'on':''}"><rect class="focus" x="${x-dx*.49}" y="16" width="${dx*.98}" height="108" rx="3"/>`
  if(w.t>=3){
   g+=`<text x="${x}" y="95" font-size="${Math.min(16,dx*1.1)}" font-weight="bold" fill="${colors[w.t]}" text-anchor="middle">${marks[w.t]}</text>`
  }else{
   let extra=metric==='count'?w.d.addition*80/bar.max:0
   if(extra)g+=`<rect x="${x-bw/2}" y="${y}" width="${bw}" height="${extra+.2}" rx="1.6" fill="${w.t===2?'#dd91a6':'#76c9b5'}"/>`
   g+=`<rect x="${x-bw/2}" width="${bw}" y="${y+extra}" height="${Math.max(1,zero-y-extra)}" rx="${Math.min(1.8,bw/4)}" fill="${colors[w.t]}"/>`
  }
  if(w.n===wave.n||(width>890||w.n%5===0||w.n===1)&&Math.abs(wave.n-w.n)*dx>14){
   g+=`<text x="${x}" y="117" text-anchor="middle" fill="${w===wave?'#7a4300':'#526a72'}" font-weight="${w===wave?'700':'400'}">${w.n}</text>`
  }
  g+='</g>'
 }
 plot.innerHTML=`<svg viewBox="0 0 ${width} 126" font-size="11" fill="#517078">${g}</svg>`
 $('legend').innerHTML=key(colors[1],'小怪')+key(colors[2],'首领')+(original&&metric==='count'?key('#76c9b5','浅色为追加目标'):'')+`<span><b style="color:${colors[4]}">▣</b> 宝箱</span><span><b style="color:${colors[3]}">✦</b> 天使</span>`
 $('plotNote').textContent=bar.caption
 $('tip').hidden=true
}
$('plot').onpointermove=e=>{
 const n=Number(e.target.closest('[data-i]')?.dataset.i),tip=$('tip')
 if(!n||e.pointerType==='touch'){tip.hidden=true;return}
 let w=W[n-1]
 tip.innerHTML=`<b>${titleOf(w)}</b>`+(w.t<3?`${w.count} 只 · ${fmt(w.hp)} 生命 · ${round(w.end-w.f)} 秒`:'选择事件 · 不计演示时间')
 tip.hidden=false
 const r=tip.parentNode.getBoundingClientRect(),a=tip.offsetWidth/2+5
 tip.style.left=Math.min(r.width-a,Math.max(a,e.clientX-r.left))+'px'
 tip.style.top='-31px'
}
$('plot').onpointerleave=()=>$('tip').hidden=true
$('plot').onclick=e=>{const g=e.target.closest('[data-i]');if(g)go(+g.dataset.i)}
$('plot').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();e.target.closest('[data-i]')?.dispatchEvent(new MouseEvent('click',{bubbles:true}))}}
$('metrics').onclick=e=>{if(!e.target.dataset.m)return;metric=e.target.dataset.m;all('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===metric));drawPlot()}
const plotWatch=new ResizeObserver(drawPlot)
plotWatch.observe($('plot'))
const sColor=(v,id,boss)=>boss?'#ff97b6':star[v.units.indexOf(id)%star.length]
const shape=(v,id,boss)=>boss?'b':symbols[v.units.indexOf(id)%symbols.length]
const X=x=>90+x*10,Y=z=>178-z*10
function pin(x,y,rad,t,c,solid){
 const attr=`fill="${solid?c:'#173d49'}" stroke="${c}" stroke-width="1.45"`
 if(t==='d')return `<path d="M${x} ${y-rad-1}l${rad+1} ${rad+1} -${rad+1} ${rad+1} -${rad+1} -${rad+1}Z" ${attr}/>`
 if(t==='q')return `<rect x="${x-rad}" y="${y-rad}" width="${rad*2}" height="${rad*2}" rx="1.1" ${attr}/>`
 return `<circle cx="${x}" cy="${y}" r="${rad}" ${attr}/>`+(t==='b'?`<circle cx="${x}" cy="${y}" r="${rad+3.5}" fill="none" stroke="${c}"/>`:'')
}
/* MOTION */
function sceneBounds(){
 let x=T.width/2,z=T.height/2
 if($('zoom').checked&&timed)for(const a of footage.tracks){
  for(const p of a.state){x=Math.max(x,Math.abs(p[0])/100);z=Math.max(z,Math.abs(p[1])/100)}
 }
 return [X(-x)-27,Y(z)-13,x*20+48,z*20+32].join(' ')
}
function mapGrid(){
 const x=T.width/2,z=T.height/2
 const rect='x="'+X(-x)+'" y="'+Y(z)+'" width="'+T.width*10+'" height="'+T.height*10+'"'
 let labels=''
 for(let j=Math.floor(z/5)*5;j>=-z;j-=5)labels+='<text x="'+(X(-x)-6)+'" y="'+(Y(j)+3)+'" text-anchor="end">'+j+'</text>'
 for(let i=Math.ceil(-x/5)*5;i<=x;i+=5)labels+='<text x="'+X(i)+'" y="'+(Y(-z)+12)+'" text-anchor="middle">'+i+'</text>'
 return '<defs><pattern id="grid" width="10" height="10" x="'+X(-x)+'" y="'+Y(z)+'" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" stroke="#345462" stroke-width=".85" fill="none"/></pattern></defs>'+
  '<rect '+rect+' fill="#102f3d" stroke="#567681"/>'+terrainMarkup()+
  '<g pointer-events="none"><rect '+rect+' fill="url(#grid)"/><path d="M'+X(-x)+' 178H'+X(x)+' M90 '+Y(-z)+'V'+Y(z)+'" stroke="#628291" stroke-dasharray="3 4"/><g fill="#abc7cc" font-size="10">'+labels+'</g></g>'
}
$('zoomcheck').hidden=!timed
$('zoom').onchange=()=>$('board').querySelector('svg').setAttribute('viewBox',sceneBounds())
function initScene(){
 const boss=wave.t===2
 const grid=mapGrid()
 const pts=d.s.map(([id,x,z,t],i)=>{
  const c=sColor(d,id,boss),form=shape(d,id,boss)
  return `<g data-pin="${i}" transform="translate(${X(x)} ${Y(z)})" style="cursor:pointer"><title>${U[id].name}　(${x}, ${z})　${t.toFixed(1)} 秒</title>
  <circle r="9" fill="transparent"/><g class="hollow">${pin(0,0,boss?8:4.4,form,c,false)}</g><g class="solid">${pin(0,0,boss?8:4.4,form,c,true)}</g><circle class="ring" r="${boss?14:7.8}" fill="none" stroke="#fff" stroke-width="1.3"/></g>`
 }).join('')
 let path=''
 if(H&&wave.key){
  let last=''
  for(let i=wave.f;i<=wave.f+limit;i++){
   const [x,z]=H.xy[i],p=X(x).toFixed(1)+' '+Y(z).toFixed(1)
   if(last!==p)path+=(path?'L':'M')+p
   last=p
  }
 }
 let event=''
 if(!wave.key){
  event=`<g transform="translate(90 174)" text-anchor="middle" fill="${wave.t===3?'#c0baff':'#ffce81'}">
  <circle r="41" fill="#183b48"/><g transform="translate(0 -5)" fill="none" stroke="currentColor" color="${wave.t===3?'#c0baff':'#ffce81'}" stroke-width="2.5" stroke-linejoin="round">
  ${wave.t===3?'<path d="M0 19L-17 2C-32 -13 -11 -29 0 -14C11 -29 32 -13 17 2Z"/><ellipse cx="0" cy="-27" rx="12" ry="3"/>':'<path d="M-23 17V-5Q-23 -17 -10 -17H10Q23 -17 23 -5V17ZM-23 -2H23M-13 17V-15M13 17V-15"/><rect x="-4" y="-5" width="8" height="10" rx="2" fill="#183b48"/>'}
  </g><text y="65" font-size="15" font-weight="600">${labels[wave.t]}事件</text></g>`
 }
 $('board').innerHTML=`<svg viewBox="${sceneBounds()}" role="img" aria-label="第${wave.n}波，${motionOn()?'怪物动态回放':'出场位置'}，${d.s.length}个目标，横向${T.width}格，纵向${T.height}格">${grid}
 <g id="paths" fill="none" stroke="#6aead0" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"><path d="${path}" stroke-opacity=".44" stroke-width="2" stroke-dasharray="2 4"/><path id="taken" d="${path}" stroke-width="2.1" pathLength="1"/></g><g id="spawnPins">${pts}</g><g id="motionLayer"></g>${event}
 <g id="player" pointer-events="none"><circle r="6.4" fill="#0d2a35" stroke="#6aead0" stroke-width="2"/><circle r="2.8" fill="#6aead0"/></g></svg>`
 $('pathcheck').hidden=!path
 $('board').onpointerdown=e=>{
  if(e.button!==0||e.pointerType==='touch'||!motionOn())return
  const i=nearestActor(e)
  if(i>=0)chooseActor(i)
 }
 $('board').onclick=e=>{
  const pin=e.target.closest('[data-pin]')
  if(motionOn()){
   const i=nearestActor(e)
   if(i>=0||selected>=0)chooseActor(i)
  }else if(pin)inspectUnit(+pin.dataset.pin)
 }
 $('mapkey').innerHTML=d.units.map(id=>`<span><i class="mk ${shape(d,id,boss)}" style="--c:${sColor(d,id,boss)}"></i>${U[id].name}<b>× ${d.s.filter(p=>p[0]===id).length}</b></span>`).join('')+(path?'<span id="hk"><i class="mk h"></i>玩家 · 演示</span>':'')
 $('batches').classList.toggle('many',d.time.length>7)
 $('batches').innerHTML=d.time.map(t=>`<button data-time="${Math.round(t*30)}" aria-label="跳至出场 ${t} 秒"><span>${t.toFixed(1)} 秒</span><span class="batchbars">${d.s.filter(a=>a[3]===t).map(([id])=>`<i style="background:${sColor(d,id,boss)}"></i>`).join('')}</span><span>× ${d.s.filter(p=>p[3]===t).length}</span></button>`).join('')
 if(!wave.key)$('batches').innerHTML=`<p style="color:#c7e0e4;font-size:14px">${wave.t===3?'技能馈赠或治疗':'宝箱技能三选一'}</p>`
 if(wave.key&&!d.s.length)$('batches').innerHTML='<span class="cap">等待下一次出场</span>'
 configureTimeline()
 $('darknote').textContent=!wave.key?'选择事件不占用演示战斗帧，可切换到下一波。':(d.normal?'出生布阵保留出场位置。切换到「动态回放」查看怪物行动。':'切换到「动态回放」可查看该阵型的离线试演。')+'空心点为预警。'
 prepareMotion()
}
// 时间轴以战斗帧为单位。选择事件的战斗时长为零，可从图表单独访问。
const endFrame=W.at(-1).end
/* FLOW */
/* SAFETY */
const whole=()=>$('auto').checked&&d.normal
function configureTimeline(){
 const full=whole()
 $('auto').disabled=!d.normal
 if(!d.normal)$('auto').checked=false
 const markers=full?W.filter(w=>w.t===2).map(w=>w.f):d.time.map(t=>t*30)
 playhead.max=full?endFrame:limit||1
 $('ticks').innerHTML=markers.map(f=>`<i style="left:${100*f/playhead.max}%"></i>`).join('')
 playhead.setAttribute('aria-label',full?'全关演示时间，刻度为首领起点':'本波时间，刻度为敌人出场')
 $('replay').title=full?'从第一波播放':'从头播放本波'
 $('replay').setAttribute('aria-label',$('replay').title)
 playhead.disabled=$('play').disabled=$('replay').disabled=$('rate').disabled=!limit&&!full
}
function inspectUnit(i){
 pause()
 preview=false
 selected=i
 $('coords').open=true
 current=Math.round(d.s[i][3]*30)
 updateScene()
}
function updateScene(){
 const frame=wave.f+current,active=!!H&&wave.key&&$('trail').checked
 let arrived=0,warn=0
 if(motionOn())renderMotion(frame)
 else all('[data-pin]').forEach((el,i)=>{
  const diff=Math.round(d.s[i][3]*30)-current
  if(diff<=0)arrived++
  else if(diff<=30)warn++
  el.style.opacity=diff>30?0:1
  el.style.pointerEvents=diff>30?'none':'auto'
  el.querySelector('.hollow').style.display=diff>0?'':'none'
  el.querySelector('.solid').style.display=diff<=0?'':'none'
  el.querySelector('.ring').style.display=i===selected?'':'none'
 })
 all('[data-pos]').forEach((b,i)=>b.classList.toggle('picked',selected===i))
 all('[data-time]').forEach(b=>{
  const diff=+b.dataset.time-current
  b.classList.toggle('done',diff<=0);b.classList.toggle('warn',diff>0&&diff<=30)
 })
 $('paths').style.display=$('player').style.display=active?'':'none'
 if($('hk'))$('hk').style.display=active?'':'none'
 if(active){
  const [x,z]=H.xy[frame]
  $('player').setAttribute('transform',`translate(${X(x)} ${Y(z)})`)
  const path=$('taken')
  if(!path._lens){
   let len=[0]
   for(let j=wave.f+1;j<=wave.f+limit;j++)len.push(len.at(-1)+Math.hypot(H.xy[j][0]-H.xy[j-1][0],H.xy[j][1]-H.xy[j-1][1]))
   path._lens=len
  }
  path.setAttribute('stroke-dasharray',`${path._lens[current]/(path._lens.at(-1)||1)} 1`)
 }
 if(!motionOn())$('live').innerHTML=wave.key?`<div class="cap">累计出场 · 预警中 ${warn} 只</div><h3>${arrived} <small>/ ${d.s.length} 只</small></h3>`:`<div class="cap">第 ${pad(wave.n)} 波</div><h3>${labels[wave.t]}</h3>`
 $('timer').textContent=whole()?clock(frame)+' / '+clock(endFrame):limit?`${round(current)} / ${round(limit)} 秒`:'选择暂停'
 $('clock').textContent=whole()?'第 '+pad(wave.n)+' 波 · '+round(current)+' 秒':d.normal?'演示 '+clock(frame):'阵型试演 · '+statusName[footage.status]+'结束'
 updateFlow(frame)
 playhead.value=whole()?frame:current
 playhead.setAttribute('aria-valuetext',whole()?clock(frame):round(current)+' 秒')
}
function pause(){playing=false;cancelAnimationFrame(raf);$('play').textContent='▶ 播放'}
function play(reset=false){
 if(whole()&&!limit)go(wave.n+1)
 if(!limit)return
 if(reset||preview||current>=limit){current=0;selected=-1}
 preview=false
 if(playing)pause()
 playing=true;lastTick=performance.now();floating=current
 $('play').textContent='Ⅱ 暂停'
 updateScene()
 function tick(now){
  if(!playing)return
  floating+=Math.min(120,now-lastTick)/1000*30*Number($('rate').value)
  lastTick=now
  const frame=Math.min(limit,Math.floor(floating))
  if(current!==frame){current=frame;updateScene()}
  if(current>=limit){
   const next=W.find(w=>w.n>wave.n&&w.key)
   if(loopFlow.checked){
    if(wave.f+current>=hi)seekFlow(lo)
    else if(next)go(next.n)
    play(true)
   }else if(whole()&&next){go(next.n);play(true)}
   else pause()
   return
  }
  raf=requestAnimationFrame(tick)
 }
 raf=requestAnimationFrame(tick)
}
function showScene(){
 const box=document.querySelector('.inspect').getBoundingClientRect()
 if(box.top>0&&box.top+560>innerHeight)document.querySelector('.controls').scrollIntoView({block:'start'})
}
$('play').onclick=()=>{
 if(playing){pause();return}
 if(whole()&&current+wave.f===endFrame)go(1)
 play()
 showScene()
}
$('replay').onclick=()=>{if(whole())go(1);play(true);showScene()}
$('auto').onchange=()=>{if($('auto').checked)loopFlow.checked=false;configureTimeline();updateScene()}
$('trail').onchange=updateScene
playhead.oninput=()=>{
 pause()
 const value=+playhead.value
 if(whole()){
  const target=W.find(w=>value<w.end&&w.key)||W.at(-1)
  if(wave!==target)go(target.n)
  current=value-target.f
 }else current=value
 preview=false;if(!motionOn())selected=-1;updateScene()
}
$('batches').onclick=e=>{let b=e.target.closest('[data-time]');if(b){pause();preview=false;selected=-1;current=+b.dataset.time;updateScene()}}

function renderDetail(){
 if(!original){chapterDetail(wave);return}
 const w=wave,full=d.normal,boss=w.t===2
 renderMotionNote()
 $('waveTag').textContent=`第 ${pad(w.n)} 波　/　${labels[w.t]}　·　第 ${Math.ceil(w.n/10)} 段`
 $('source').textContent=full?(w.skip?'演示中跳过':`演示起点 ${clock(w.f)}`):'候选试演 · 同一段玩家输入'
 $('title').textContent=full?w.title:'对照布阵 · '+$('layout').value
 $('text').textContent=full?w.desc:`与默认布阵相比，预设敌人从 ${w.d.s.length} 只变为 ${d.s.length} 只，含派生目标从 ${w.count} 只变为 ${d.mob.length} 只。本次只换布阵。关卡倍率、进入本波前的战斗状态和玩家输入保持一致。`
 const stat=(key,value,unit='')=>`<div><dt>${key}</dt><dd>${value}<small>${unit}</small></dd></div>`
 $('measure').innerHTML=w.key?
  stat('预设出场',d.s.length,'只')+stat(w.n===50?'第二形态':'分裂追加',d.addition,'只')+stat('合计目标',d.mob.length,'只')+stat('总生命',fmt(d.hp)):
  stat('上波目标',W[w.n-2].count,'只')+stat('下一波',pad(w.n+1))+stat('下波目标',W[w.n].count,'只')+stat('下波总生命',fmt(W[w.n].hp))
 $('composition').innerHTML=w.key?`<h3>敌人组成</h3>`+d.units.map(id=>{
   const list=d.s.filter(a=>a[0]===id)
   return `<div class="unitline"><span><i class="mk ${shape(d,id,boss)}" style="--c:${sColor(d,id,boss)}"></i>${U[id].name} × ${list.length}</span><span>每只 ${fmt(Math.round(U[id].hp*w.hs))} 生命</span><span>${[...new Set(list.map(a=>a[3]))].sort((a,b)=>a-b).map(t=>t.toFixed(1)).join(' / ')} 秒</span></div>`
  }).join('')+(d.addition?`<div class="note">${w.n===50?'变身后追加坏蛋王第二形态，生命 22,000。':w.n===10?'1 只首领 → 2 只中型史莱姆 → 6 只小史莱姆，共 9 个目标。':`${d.addition/3} 只大史莱姆各分裂出 3 只小史莱姆，额外增加 ${fmt(Math.round(d.addition*100*w.hs))} 生命。`}</div>`:''):
 `<h3>${w.t===3?'天使的选择':'固定宝箱'}</h3><div class="note">${w.t===3?'接受馈赠可获得一项技能，选择治疗则回复一定比例的生命。':'从宝箱专属技能池中挑选技能。升级选卡另按战斗经验触发。'}</div><p style="margin-top:12px">${w.skip?'历史演示中技能池已用尽，未单独记录这次选择。':'演示在选择期间暂停战斗时钟，与下一波共享起始帧。'}</p>`
 $('layoutctrl').hidden=!w.key
 $('default').disabled=full
 const level=full&&w.key?`<div class="fact">正式局估算　经验 +${w.gain}，累计 ${w.xp}　<b>${w.up?'升至':'当前'} Lv.${w.lv}</b></div>`:''
 const data=w.key?`<div class="fact">生命倍率 <b>×${w.hs}</b>　攻击倍率 <b>×${w.atk}</b>${full?`　演示用时 <b>${round(limit)} 秒</b>`:''}</div>${level}`:''
 const list=w.key?`<details id="coords"><summary>逐只坐标与出场时间 · ${d.s.length} 条</summary><div class="coordlist">${d.s.map(([id,x,z,t],i)=>`<button data-pos="${i}">${U[id].name} · ${t.toFixed(1)} 秒<small>X ${x}　Z ${z}　#${id}</small></button>`).join('')}</div></details>`:''
 $('detail').innerHTML=data+(boss?`<div class="note">里程碑奖励　${w.reward}</div>`:'')+(!w.key?`<button data-go="${w.n+1}">查看下一波 · ${W[w.n].title} →</button>`:'')+list
}
function layout(k){
 pause()
 preview=true
 T=areaFor(wave)
 d=dataFor(wave,k)
 footage=d.normal?wave:readTrial(k)
 limit=footage.end-wave.f
 current=previewFrame()
 selected=-1
 $('layout').value=k
 prepareFlow()
 initScene();renderDetail();updateScene()
}
function go(n,scroll=false){
 if(!W[n-1])return
 const focused=document.activeElement?.hasAttribute('data-i')
 wave=W[n-1]
 $('wave').value=n
 $('prev').disabled=n===1
 $('next').disabled=n===W.length
 const group=(title,items)=>items.length?`<optgroup label="${title} · ${items.length} 套">${items.map(s=>`<option value="${s}">${s}${s===wave.key?'　默认':''}</option>`).join('')}</optgroup>`:''
 $('layout').innerHTML=group('首访池',wave.first)+group('常规池独有',wave.normal.filter(s=>!wave.first.includes(s)))||'<option value="">无布阵</option>'
 layout(wave.key)
 all('.jumps button').forEach(el=>el.classList.toggle('picked',+el.dataset.go===n))
 all('#rows tr').forEach(r=>r.classList.toggle('current',+r.dataset.n===n))
 drawPlot()
 if(focused)$('plot').querySelector('.on')?.focus({preventScroll:true})
 if(scroll)$('waves').scrollIntoView({block:'start'})
 document.title=`第 ${pad(n)} 波 · ${wave.title} | ${chapterName}`
 const link=new URL(location.href);link.searchParams.set('wave',n);link.hash=''
 try{history.replaceState(null,'',link)}catch{}
}
$('layout').onchange=e=>layout(e.target.value)
$('default').onclick=()=>layout(wave.key)
$('wave').onchange=e=>go(+e.target.value)
$('prev').onclick=()=>go(wave.n-1)
$('next').onclick=()=>go(wave.n+1)
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest('select,input,textarea,summary')||$('waves').getBoundingClientRect().bottom<0)return
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(wave.n+(e.key==='ArrowRight'?1:-1))}
},{signal:subscriptions.signal})
document.addEventListener('click',e=>{
 const nav=e.target.closest('[data-go]')
 if(nav){go(+nav.dataset.go,!nav.closest('.jumps'));return}
 const point=e.target.closest('[data-pos]')
 if(point)inspectUnit(+point.dataset.pos)
 const btn=e.target.closest('[data-csv]')
 if(btn){
  const idx=+btn.dataset.csv,link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob(['\ufeff',(original?CSV[idx]:exportChapter(idx))],{type:'text/csv;charset=utf-8'}))
  link.download='stage-'+pad(meta.id)+'-'+['waves','spawns','movement'][idx]+'.csv'
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),3000)
 }
},{signal:subscriptions.signal})
const passages=[
 ['先教走位，再教分裂','前两波各出四只怪。按基础掉落合计 16 经验，刚好超过首次升级所需的 15 点。第 4 波先让玩家见识分裂，第 10 波再连续分裂两次。'],
 ['把退路变成来路','紫藤球和沙虫轮流从上下两头进场。第 16 波起敌方攻击恢复到基础值，玩家要学会借横向空间绕开冲锋。'],
 ['从两端挤向中央','第 24 波先围中央，第 26 波直接封住横轴。第 28 波的分裂把 10 只变成 22 个目标，换边和清怪要同时考虑。'],
 ['先换边，再突围','第 33、34 波用相似组合调换来敌方向。宝箱之后，第 36 波把两头的压力叠在一起，单波目标数达到全关最高。'],
 ['连续考验清场能力','第 46 波近战分三批出现，第 47 波立刻换成下方远程与分裂混编。最后再从环射切换到扇射，检验持续躲避能力。']
]
if(!original)summarizePhases()
else{
const blocks=passages.map(([heading,copy],i)=>{
 const part=W.slice(i*10,i*10+10),boss=part[9]
 return {heading,copy,boss,targets:part.reduce((s,w)=>s+w.count,0),hp:part.reduce((s,w)=>s+w.hp,0)}
})
$('phases').innerHTML=blocks.map(({heading,copy,boss,targets,hp},i)=>`<article class="panel">
 <div class="tag">${pad(10*i+1)} – ${pad(10*i+10)} 波</div><h3>${heading}</h3><div class="phaseinfo">${targets} 个目标 · ${fmt(hp)} 生命</div>
 <div class="phasebar" aria-label="分段总生命对比"><i style="width:${100*hp/Math.max(...blocks.map(b=>b.hp))}%"></i></div><p>${copy}</p><button class="bosslink" data-go="${boss.n}">${boss.n}　${boss.title} ↗</button></article>`).join('')
}
$('a').innerHTML=$('b').innerHTML=opts
function compare(a,b){
 $('a').value=a;$('b').value=b
 all('[data-pair]').forEach(el=>el.classList.toggle('picked',el.dataset.pair===a+','+b))
 const l=W[a-1],r=W[b-1]
 const row=(label,x,y,unit='')=>{
  const v=Math.max(x,y,1)
  const m=z=>`<div><b>${fmt(z)}${unit}</b><span class="barspace"><i style="width:${z/v*100}%"></i></span></div>`
  return `<div class="pair">${m(x)}<span>${label}</span>${m(y)}</div>`
 }
 $('compareRows').innerHTML=(original?row('预设出场',l.d.s.length,r.d.s.length)+row('追加目标',l.d.addition,r.d.addition):row('受击次数',l.hurt.length,r.hurt.length))+row(original?'合计目标':'新出场',l.count,r.count)+row('总生命',l.hp,r.hp)+row('演示用时',+round(l.end-l.f),+round(r.end-r.f),'s')
 const insights={'1,4':'同为四只出场，第 4 波因两只大史莱姆分裂，多了六个目标，总生命增加 75%。','10,50':'首场首领只有终战约四分之一的总生命，演示用时却超过三倍。两次分裂和角色成长都会影响时间。','36,46':'第 36 波多出 10 个击杀目标，第 46 波却多了 4,600 点总生命。怪物数量和清场负担会给出不同的排序。'}
 $('comparison').textContent=(original&&insights[a+','+b])||(a===b?'两侧为同一波。':(!l.key||!r.key)?'选择事件不发生战斗，演示中暂停计时。':`第 ${b} 波相比第 ${a} 波，目标数${diff(r.count-l.count)}，总生命${diff(r.hp-l.hp)}。`)
}
function diff(x){return x===0?'相同':(x>0?'增加 ':'减少 ')+fmt(Math.abs(x))}
$('a').onchange=$('b').onchange=()=>compare(+$('a').value,+$('b').value)
all('[data-pair]').forEach(el=>el.onclick=()=>compare(...el.dataset.pair.split(',').map(Number)))
function mini(w){
 if(!w.key)return `<span style="font-size:25px;color:${colors[w.t]}">${marks[w.t]}</span>`
 return `<svg width="46" height="80" viewBox="${X(-areaFor(w).width/2)-8} ${Y(areaFor(w).height/2)-8} ${areaFor(w).width*10+16} ${areaFor(w).height*10+16}" aria-label="${w.title}预设出场点"><path d="M25 178H155M90 13V343" stroke="#385665" stroke-width="4"/>${w.d.s.map(([id,x,z])=>pin(X(x),Y(z),w.t===2?16:8,shape(w.d,id,w.t===2),sColor(w.d,id,w.t===2),true)).join('')}</svg>`
}
function table(){
 const term=$('search').value.toLowerCase().trim(),t=+$('type').value,m=$('sort').value
 const rows=W.filter(w=>{
  const match=(!t||t===w.t||t===5&&(original?w.d.addition>0:w.tracks.length>w.count)||t===6&&(original?w.up:w.hurt.length))
  const text=[w.title,w.key,w.reward,labels[w.t],...w.d.mob.map(id=>U[id].name)].join(' ').toLowerCase()
  return match&&(!term||(/^\d+$/.test(term)?Number(term)===w.n||Number(term)===w.id||w.d.mob.includes(Number(term)):text.includes(term)))
 }).sort((a,b)=>m==='n'?a.n-b.n:b[m]-a[m]||a.n-b.n)
 $('total').textContent=`${rows.length} / ${W.length}`
 $('empty').hidden=rows.length!==0
 $('rows').innerHTML=rows.map(w=>`<tr data-n="${w.n}" class="${w===wave?'current':''}">
 <td><button data-go="${w.n}" aria-label="查看第${w.n}波">${pad(w.n)}</button></td><td>${mini(w)}</td>
 <td><b>${w.title}</b><small>${w.key&&!original?[...new Set(w.tracks.filter(a=>!a.prior).map(a=>a.id))].map(id=>U[id].name+' × '+w.tracks.filter(a=>a.id===id&&!a.prior).length).join('、')||'无新增':w.key?w.d.units.map(id=>U[id].name+' × '+w.d.s.filter(a=>a[0]===id).length).join('、'):labels[w.t]+'事件'}</small>${w.up?`<small style="color:#006f60">预计升至 Lv.${w.lv}</small>`:''}</td>
 <td>${clock(w.f)}<small>${w.key?round(w.end-w.f)+' 秒':w.skip?'演示跳过':'暂停'}</small></td>
 <td>${w.key?`<b>${w.count} 只</b>${w.d.addition?'（+'+w.d.addition+'）':''}<small>${fmt(w.hp)} 生命</small>`:'—'}</td><td>${w.desc}</td>
 </tr>`).join('')
}
$('sort').onchange=$('type').onchange=$('search').oninput=table
$('reset').onclick=()=>{$('type').value=0;$('search').value='';table()}
if(original)$('heroNote').textContent=H?.note||''
compare(1,original?4:W.length)
table()
const first=Number(new URL(location.href).searchParams.get('wave'))
go(Number.isInteger(first)&&first>0&&first<=W.length?first:original?36:1)
return ()=>{pause();subscriptions.abort();plotWatch.disconnect();flowWatch.disconnect()}
