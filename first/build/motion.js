// The renderer never advances AI. Time is an integer 30 Hz simulation frame.
// State samples are [x*100, z*100, Motion, hp], including the final lethal step.
const stateName=['待机','移动','蓄力','攻击','冲锋','出场']
let footage=wave
const statusName=['清场','输入用完','玩家阵亡']
// Each additional formation has been simulated with precisely the same pre-wave state and inputs.
function readTrial(key){
 const raw=atob(V[wave.n+'/'+key])
 let offset=0
 const get=()=>{
  let result=0,shift=0,b
  do{
   if(offset>=raw.length)throw new Error('试演数据提前结束')
   b=raw.charCodeAt(offset++);result|=(b&127)<<shift;shift+=7
  }while(b&128)
  return (result>>>1)^-(result&1)
 }
 const f=wave.f,end=f+get(),status=get(),count=get(),nb=get(),uid=get()
 const tracks=[],shots=[]
 for(let i=0;i<count;i++){
  const id=get(),born=f+get(),death=get(),x=get(),z=get(),max=get(),size=get()
  const state=[],died=death?f+death:Infinity,warn=born-(i<d.s.length?30:10)
  let px=x,pz=z,move=null,dash=null,dist=0
  while(state.length<size){
   const run=get(),dx=get(),dz=get(),m=get(),hp=get()
   if((dx||dz)&&move===null)move=born+state.length
   if(m===4&&dash===null)dash=born+state.length
   for(let r=0;r<run;r++)state.push([px+=dx,pz+=dz,m,hp])
   dist+=Math.hypot(dx,dz)*run/100
  }
  if(!size)state.push([x,z,5,max])
  tracks.push({id,uid:uid+i,born,warn,died,x,z,max,state,move,dash,dist:Math.round(dist*100)/100})
 }
 for(let i=0;i<nb;i++){
  const owner=get(),first=f+get(),weapon=get(),len=get(),xy=[]
  let x=0,z=0
  while(xy.length<2*len){
   const run=get(),dx=get(),dz=get()
   for(let r=0;r<run;r++)xy.push(x+=dx,z+=dz)
  }
  shots.push({owner,first,weapon,xy})
 }
 const hurt=Array.from({length:get()},()=>f+get())
 if(offset!==raw.length)throw new Error('试演数据未读完')
 let peak=0,peakFrame=f
 for(const at of [...new Set(tracks.map(a=>a.born))].sort((a,b)=>a-b)){
  if(at>end)break
  const living=tracks.filter(a=>a.born<=at&&a.died>at).length
  if(living>peak){peak=living;peakFrame=at}
 }
 return {tracks,shots,hurt,status,end,peak,peakFrame,count:tracks.filter(a=>a.born<=end).length,moved:tracks.filter(a=>a.move!=null).length}
}
const requestedMotion=()=>footage.tracks.length>0
let dynamicView=true, actors=[], bullets=[], groups=[], focusIndex=-2
const motionOn=()=>requestedMotion()&&dynamicView
const sceneX=v=>X(v/100).toFixed(1),sceneY=v=>Y(v/100).toFixed(1)
const drawAt=(x,z)=>`translate(${sceneX(x)} ${sceneY(z)})`
const uniqueIds=()=>[...new Set(footage.tracks.map(a=>a.id))]
const isBoss=id=>original?wave.t===2&&id>=210000:U[id].boss
const actorColor=id=>d.units.includes(id)?sColor(d,id,isBoss(id)):id===210007?'#ffb470':id===200039?'#c4abff':'#a2e57c'
const actorShape=id=>d.units.includes(id)?shape(d,id,isBoss(id)):isBoss(id)?'b':id===200039?'d':''
const actorSize=id=>isBoss(id)?7.6:[200003,200040].includes(id)?3.35:4.4
const unitName=i=>`${pad(i+1)}　${U[footage.tracks[i].id].name}`
const setText=(el,v)=>{if(el.textContent!==v)el.textContent=v}
const shown=(el,v)=>{const style=v?'':'none';if(el.style.display!==style)el.style.display=style}
function terrainMarkup(){
 const [left,top]=T.origin
 // Nonzero floor IDs are walkable variations. Only a collider or a zero tile blocks movement.
 const floor=['#744a48','#143849','#1d4350',null,null,'#153e4a','#214852','#174452','#234651',null,'#254854','#1c414c','#1b3e4b']
 const cells=T.tiles.map((id,k)=>{
  const cx=k%T.width,cy=Math.floor(k/T.width)
  const x=X(left+cx),y=Y(top-cy),stopped=T.blocked.includes(k)
  return `<rect x="${x}" y="${y}" width="10" height="10" fill="${stopped?'url(#blocked)':floor[id]||floor[1]}"><title>地格 ${cx+1} × ${cy+1}　X ${left+cx+.5}　Z ${top-cy-.5}　${stopped?'阻挡':'可通行'}　地面编号 ${id}</title></rect>`
 }).join('')
 const borders=T.edges.map(([x,z,x1,z1],i)=>{
  const line=`M${X(x)} ${Y(z)}L${X(x1)} ${Y(z1)}`
  const vertical=x===x1
  const nudge=vertical?`translate(${Math.sign(x)*3.3} 0)`:`translate(0 ${-Math.sign(z)*3.3})`
  return `<g class="boundary" data-wall="${i}"><title>场地边界　${vertical?'X = '+x:'Z = '+z}</title>
    <g transform="${nudge}"><path d="${line}" stroke="#294c55" stroke-width="6.2"/>
    <path d="${line}" stroke="#57737a" stroke-width="4.7" stroke-dasharray="9 1"/>
    <path d="${line}" stroke="#8fa8a5" stroke-width=".8" stroke-dasharray="8 2"/></g>
    <path d="${line}" stroke="#e2cb96" stroke-width="1.45"/></g>`
 }).join('')
 const blocks=T.obstacles.map(([kind,col,row,w,h])=>`<rect x="${X(left+col)}" y="${Y(top-row)}" width="${10*w}" height="${10*h}" stroke="#e6a16d" fill="url(#blocked)"><title>${kind}　${w} × ${h} 格</title></rect>`).join('')
 return `<g id="terrainLayer"><defs><pattern id="blocked" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#64493f"/><path d="M0 4L4 0" stroke="#e6a16d" stroke-width=".9"/></pattern></defs><g id="floorCells">${cells}</g>${blocks}${borders}</g>`
}
function showTerrain(){
 const visible=$('terrain').checked
 $('terrainInfo').hidden=!visible
 shown($('terrainLayer'),visible)
}
$('terrain').onchange=showTerrain
function setTerrainInfo(){
 $('terrainInfo').innerHTML=`<span><i aria-hidden="true"></i>场地边界　${T.width} × ${T.height} 格</span><span>内部障碍 ${T.obstacles.length} 处　可通行 ${T.tiles.length-T.blocked.length} 格</span>`
}
function prepareMotion(){
 setTerrainInfo()
 actors=[];bullets=[];groups=[];focusIndex=-2
 const possible=requestedMotion(),enabled=motionOn()
 $('mapmode').hidden=!possible
 $('maplabel').hidden=!!possible
 $('maplabel').textContent=wave.key?'转场等待':labels[wave.t]+'事件'
 $('actorInfo').hidden=!enabled
 $('restartWave').hidden=!enabled
 $('dynamic').setAttribute('aria-pressed',!!enabled)
 $('static').setAttribute('aria-pressed',!enabled)
 $('firecheck').hidden=!enabled||!footage.shots.length
 $('pathcheck').hidden=!possible
 $('board').classList.toggle('moving',!!enabled)
 $('board').querySelector('#spawnPins').style.display=enabled?'none':''
 showTerrain()
 if(!enabled)return
 const tracks=footage.tracks
 $('board').querySelector('#motionLayer').innerHTML=`<g id="tails" fill="none" pointer-events="none" stroke-linecap="round" stroke-linejoin="round">${tracks.map(a=>`<path stroke="${actorColor(a.id)}" stroke-width="2.4" opacity=".68"/>`).join('')}</g>
 <g id="focusTrack" pointer-events="none" fill="none"><path stroke-width="1.65" stroke-dasharray="2.8 3.5" opacity=".86"/><circle r="2.4" stroke-width="1.3" fill="#0c2835"/></g>
 <g id="playingActors">${tracks.map((a,i)=>{
  const color=actorColor(a.id),form=actorShape(a.id),r=actorSize(a.id)
  return `<g data-actor="${i}" data-uid="${a.uid}" style="display:none;cursor:pointer">
   <title>${unitName(i)}　点击追踪</title>
   <g class="pre">${pin(0,0,r,form,color,false)}</g><g class="body">${pin(0,0,r,form,color,true)}</g>
   <circle class="aim" pointer-events="none" r="${r+2.3}" stroke="#ff8366" stroke-width="1.35" stroke-dasharray="2.5 1.5" fill="none"/>
   <circle class="selected" pointer-events="none" r="${r+4}" stroke="#fff" stroke-width="1.4" fill="none"/>
   </g>`
 }).join('')}</g>
 <g id="enemyShots" fill="#ff8069" stroke="#ffa790" stroke-width=".45" pointer-events="none">${footage.shots.map(()=>'<circle r="1.62" style="display:none"/>').join('')}</g>
 <g id="cleared" pointer-events="none" transform="translate(90 31)" style="display:none"><rect x="-43" y="-10" width="86" height="20" rx="5" fill="#123f44" stroke="#6aead0"/><text text-anchor="middle" y="4" font-size="11" fill="#b4ffec">本波已清场</text></g>`
 actors=tracks.map((a,i)=>{
  const el=$('playingActors').children[i]
  return {a,el,tail:$('tails').children[i],pre:el.querySelector('.pre'),body:el.querySelector('.body'),aim:el.querySelector('.aim'),ring:el.querySelector('.selected')}
 })
 bullets=footage.shots.map((b,i)=>({b,el:$('enemyShots').children[i]}))
 const ids=uniqueIds()
 const legend=ids.map((id,i)=>{
  const label=U[id].name.replace('坏蛋王·第二形态','坏蛋王二形态')
  return `<span title="场上存活数 / 本波总数"><i class="mk ${actorShape(id)}" style="--c:${actorColor(id)}"></i>${label}<b id="living${i}"></b></span>`
 })
 $('mapkey').innerHTML=legend.join('')+'<span id="hk"><i class="mk h"></i>玩家</span>'+(bullets.length?'<span id="pk"><i class="mk shot"></i>敌方飞行物</span>':'')
 groups=ids.map((id,i)=>({id,el:$('living'+i),total:tracks.filter(a=>a.id===id).length}))
 $('live').innerHTML='<div class="cap">场上存活　·　预警 <span id="pending"></span></div><h3><span id="alive"></span><small id="killed"></small></h3><div class="cap" id="activity"></div>'
 $('focusUnit').innerHTML='<option value="-1">追踪单只怪物…</option>'+tracks.map((a,i)=>`<option value="${i}" ${a.born>footage.end?'disabled':''}>${unitName(i)} · ${a.born>footage.end?'仅预警':a.move==null?'未移动':a.dist.toFixed(2)+' 格'}</option>`).join('')
 $('darknote').textContent='空心点预警，实心点存活。短线是最近的移动轨迹，红圈表示蓄力或冲锋。'
}
function trackPath(state,from=0,to=state.length-1){
 let result='',last=''
 for(let i=from;i<=to;i++){
  const p=state[i],pt=sceneX(p[0])+' '+sceneY(p[1])
  if(pt!==last)result+=(result?'L':'M')+pt
  last=pt
 }
 return result
}
function actionFor(i){
 const a=footage.tracks[i]
 const shot=footage.shots.find(q=>q.owner===a.uid&&q.first>=wave.f)
 return a.dash!=null?{frame:a.dash,label:'看冲锋'}:a.move!=null?{frame:a.move,label:'看移动'}:shot?{frame:shot.first,label:'看攻击'}:{frame:a.born,label:'看出场'}
}
function sampleActor(){
 const firstDash=footage.tracks.findIndex(a=>a.dash!=null)
 if(firstDash!==-1)return firstDash
 let best=0
 footage.tracks.forEach((a,i)=>{if(a.dist>footage.tracks[best].dist)best=i})
 if(!footage.tracks[best].dist&&footage.shots.length)best=Math.max(0,footage.tracks.findIndex(a=>a.uid===footage.shots[0].owner))
 return best
}
function renderFocus(frame){
 const active=selected>=0
 const a=footage.tracks[selected]
 if(focusIndex!==selected){
  focusIndex=selected
  $('focusUnit').value=String(selected)
  $('clearUnit').hidden=!active
  const path=$('focusTrack')
  shown(path,active)
  const i=active?selected:sampleActor(),cue=actionFor(i)
  $('seeAction').textContent=cue.label
  $('seeAction').title=`播放 ${unitName(i)}　${round(cue.frame-wave.f)} 秒`
  if(!active){
   $('focusText').textContent=footage.moved?`本波 ${footage.moved} / ${footage.count} 只移动过。点选怪物，暂停查看整条路线。`:'本波目标均未移动。点选怪物可查看出场和击杀时间。'
   return
  }
  path.setAttribute('stroke',actorColor(a.id))
  path.querySelector('path').setAttribute('d',trackPath(a.state))
  path.querySelector('circle').setAttribute('transform',drawAt(a.x,a.z))
  const action=a.move==null?'未发生位移':`${round(a.move-wave.f)} 秒起步${a.dash!=null?'　'+round(a.dash-wave.f)+' 秒冲锋':''}`
  $('playingActors').append(actors[selected].el)
  $('focusText').innerHTML=`<div class="focusstate" id="focusState"></div><div>${a.prior?'从上一波延续':round(a.born-wave.f)+' 秒出场'}　${action}　${Number.isFinite(a.died)?round(a.died-wave.f)+(a.removed?' 秒离场':' 秒击杀'):'结束时存活'}　共 ${a.dist.toFixed(2)} 格</div>`
 }
 if(!active)return
 const p=a.state[Math.max(0,Math.min(a.state.length-1,frame-a.born))]
 const state=frame<a.warn?'待出场':frame<a.born?'预警':frame>=a.died?(a.removed?'已离场':'已击杀'):stateName[p[2]]
 setText($('focusState'),`${state}　生命 ${frame<a.born?'—':fmt(p[3])} / ${fmt(a.max)}　X ${(p[0]/100).toFixed(2)}　Z ${(p[1]/100).toFixed(2)}`)
}
function renderMotion(frame){
 let alive=0,dead=0,warn=0,walking=0,dash=0,attacks=0
 const counts={}
 for(let i=0;i<actors.length;i++){
  const {a,el,tail,pre,body,aim,ring}=actors[i]
  const past=frame>=a.died
  if(past)dead++
  const visible=!past&&frame>=a.warn
  shown(el,visible)
  if(!visible){shown(tail,false);continue}
  const age=frame-a.born
  const p=a.state[Math.max(age,0)]
  const waiting=age<0
  if(waiting)warn++
  else{
   alive++;counts[a.id]=(counts[a.id]||0)+1
   const old=a.state[age-1]
   if(old&&(p[0]!==old[0]||p[1]!==old[1]))walking++
   if(p[2]===4)dash++
   if(p[2]===3)attacks++
  }
  el.setAttribute('transform',drawAt(p[0],p[1]))
  el.dataset.state=waiting?'预警':stateName[p[2]]
  shown(pre,waiting);shown(body,!waiting)
  shown(aim,!waiting&&(p[2]===2||p[2]===4))
  shown(ring,selected===i)
  const start=Math.max(0,age-13)
  const hasTail=age>0&&a.move!=null&&a.move<=frame
  shown(tail,hasTail)
  if(hasTail)tail.setAttribute('d',trackPath(a.state,start,age))
 }
 const shots=$('fire').checked
 shown($('enemyShots'),shots)
 if($('pk'))shown($('pk'),shots)
 if(shots)for(const {b,el} of bullets){
  const k=(frame-b.first)*2,on=k>=0&&k<b.xy.length
  shown(el,on)
  if(on)el.setAttribute('transform',drawAt(b.xy[k],b.xy[k+1]))
 }
 const cut=!d.normal&&current===limit&&footage.status!==0
 shown($('cleared'),dead===actors.length||cut)
 setText($('cleared').querySelector('text'),cut?(footage.status===2?'玩家阵亡':'输入结束'):'本波已清场')
 for(const g of groups)setText(g.el,`${counts[g.id]||0} / ${g.total}`)
 setText($('pending'),warn+' 只')
 setText($('alive'),String(alive))
 setText($('killed'),` 只　${original?'击杀':'离场'} ${dead} / ${original?footage.count:actors.length}`)
 setText($('activity'),cut?statusName[footage.status]:dead===actors.length?'已清场':`移动中 ${walking} 只${dash?'　冲锋 '+dash+' 只':attacks?'　攻击 '+attacks+' 只':''}`)
 renderFocus(frame)
}
function chooseActor(i,jump=false){
 if(!motionOn()||i>=actors.length)return
 if(i>=0&&footage.tracks[i].born>footage.end)return
 pause();preview=false;selected=i
 const a=footage.tracks[i]
 if(a&&(jump||wave.f+current<a.warn||wave.f+current>=a.died))current=a.born-wave.f
 updateScene()
}
// Resolve taps by distance in map space so adjacent enemies never swallow one another's hit area.
function nearestActor(e){
 const svg=$('board').querySelector('svg')
 const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
 const frame=wave.f+current
 let best=-1,nearest=e.pointerType==='touch'?16:9
 for(let i=0;i<actors.length;i++){
  const a=actors[i].a
  if(frame<a.warn||frame>=a.died)continue
  const p=a.state[Math.max(0,frame-a.born)]
  const dist=Math.hypot(X(p[0]/100)-point.x,Y(p[1]/100)-point.y)
  if(dist<nearest){nearest=dist;best=i}
 }
 return best
}
$('focusUnit').onchange=e=>chooseActor(+e.target.value,true)
$('clearUnit').onclick=()=>chooseActor(-1)
$('seeAction').onclick=()=>{
 if(!motionOn())return
 pause();preview=false
 if(selected<0)selected=sampleActor()
 const a=footage.tracks[selected],cue=actionFor(selected)
 current=Math.max(0,Math.max(a.born-9,cue.frame-10)-wave.f)
 play();showScene()
}
$('restartWave').onclick=()=>{pause();selected=-1;play(true);showScene()}
$('fire').onchange=updateScene
function changeMode(enabled){
 if(!requestedMotion()||dynamicView===enabled)return
 dynamicView=enabled
 if(selected>=d.s.length)selected=-1
 if(preview)current=previewFrame()
 initScene();updateScene()
}
$('dynamic').onclick=()=>changeMode(true)
$('static').onclick=()=>changeMode(false)
function previewFrame(){
 if(!motionOn())return Math.min(limit,d.last)
 if(!original)return Math.max(0,footage.peakFrame-wave.f)
 const i=sampleActor(),cue=actionFor(i)
 // A representative paused frame. Starting playback always goes back to the first warning.
 return Math.min(limit,Math.max(d.last,Math.min(cue.frame+(cue.label==='看冲锋'?5:16),footage.tracks[i].died-1)-wave.f))
}
function renderMotionNote(){
 const info=$('motionNote')
 info.hidden=!requestedMotion()
 if(info.hidden)return
 const count=footage.moved
 const peak=`${round(footage.peakFrame-wave.f)} 秒时最多有 ${footage.peak} 只同时在场`
 const summary=count?`${count} / ${footage.count} 只移动过`:'本波目标均未移动'
 const extra={
  8:'右上方的小史莱姆向下追击。左下方有一只出场两帧后就被击杀，没来得及移动。最后一只南瓜幽灵在全关 01:02.67 被击杀。',
  36:'5 只瓢虫、4 只大史莱姆和 8 只分裂体发生过位移。上方 6 只紫藤球离玩家最近也有 17 格，超出了约 7.9 格的索敌范围。',
  46:'三批共出现 18 只紫藤球，其中 5 只发生位移。对照第 36 波，可以看到玩家位置对索敌的影响。'
 }
 const details=groupsFromTracks()
 const result=d.normal?(extra[wave.n]||details):`本次试演在 ${round(limit)} 秒结束，${['场上目标已全部清除。','已用完原始输入，场上仍有目标。','玩家阵亡。'][footage.status]}${details}`
 info.innerHTML=`<div class="motionTitle"><b>${d.normal?'本局行动':'阵型试演'}</b><span>${summary}</span></div><p>${peak}。${result}</p>`
}
function groupsFromTracks(){
 if(!footage.moved)return footage.shots.length?'目标留在原地也能攻击，打开敌方弹道可查看射击方向。':'本局没有记录到目标位移。'
 const lines=uniqueIds().map(id=>{
  const tracked=footage.tracks.filter(a=>a.id===id)
  return `${U[id].name} ${tracked.filter(a=>a.move!=null).length}/${tracked.length}`
 })
 return '移动数量为'+lines.join('、')+'。'
}
