// Moonlight has free movement. Test 16 possible two-tile dodges over 12 frames.
// With constant velocities, the smallest separation is on a relative line segment.
const dodgeSteps=Array.from({length:16},(_,i)=>[2*Math.cos(i*Math.PI/8),2*Math.sin(i*Math.PI/8)])
function unsafeFraction(x,z,hazards,area){
 if(!hazards.length)return 0
 let possible=0,blocked=0
 for(const [dx,dz] of dodgeSteps){
  if(Math.abs(x+dx)>area.width/2-.3||Math.abs(z+dz)>area.height/2-.3)continue
  possible++
  for(const h of hazards){
   const vx=h.vx-dx,vz=h.vz-dz
   const t=Math.max(0,Math.min(1,-(h.x*vx+h.z*vz)/(vx*vx+vz*vz||1)))
   if((h.x+t*vx)**2+(h.z+t*vz)**2<=h.radius**2){blocked++;break}
  }
 }
 return possible?blocked/possible:0
}
// Frame f is the state before a wave. Its actual simulation steps are (f, end].
// Branches inherit the preceding pressure and hit cooldown, never later default events.
function samplePressure(record,from,samples){
 let {smooth,lastHurt}=samples[from]
 for(let f=from+1;f<=record.end;f++){
  const [x,z]=H.xy[f],[px,pz]=H.xy[f-1],hazards=[]
  let alive=0,bosses=0,active=0,shots=0,near=Infinity
  const project=(a,b,oldA,oldB,radius)=>{
   hazards.push({x:a/100-x,z:b/100-z,vx:(a-oldA)*.12,vz:(b-oldB)*.12,radius})
  }
  for(const a of record.tracks){
   if(f<a.born||f>=a.died)continue
   const age=f-a.born,p=a.state[age],prev=a.state[age-1]||p,boss=a.boss??(a.id>=210000)
   alive++
   if(boss)bosses++
   if(p[2]>=1&&p[2]<=4)active++
   project(p[0],p[1],prev[0],prev[1],boss?1.35:.85)
  }
  for(const b of record.shots){
   const k=2*(f-b.first),xy=b.xy
   if(k<0||k>=xy.length)continue
   shots++
   near=Math.min(near,Math.hypot(xy[k]/100-x,xy[k+1]/100-z))
   project(xy[k],xy[k+1],xy[k-2]??xy[k],xy[k-1]??xy[k+1],.6)
  }
  const hurt=record.hurt.includes(f)
  if(hurt)lastHurt=f
  const unsafe=unsafeFraction(x,z,hazards,record.map?areaFor(record):T)
  const density=(alive?13:0)+Math.min(18,alive*2+bosses)
  const weapons=Math.min(19,active*4.2),bullets=Math.min(26,shots*1.15)
  const space=unsafe*55,close=Math.max(0,1-near/1.5)*18,moving=x!==px||z!==pz?5:0
  const impact=Math.max(0,1-(f-lastHurt)/30)*28
  const raw=Math.min(100,density+weapons+bullets+space+close+moving+impact)
  const firepower=weapons+bullets,avoidance=space+close+moving
  const driver=hurt?'刚刚受击':!alive&&!shots&&!impact?'暂无威胁':
   impact>=Math.max(density,firepower,avoidance)?'受击恢复中':
   firepower>=Math.max(density,avoidance)?'火力密集':density>=avoidance?'单位集中':'避让空间受限'
  smooth+=.24*(raw-smooth)
  samples[f]={smooth,lastHurt,value:Math.round(smooth),alive,shots,unsafe,hurt,driver}
 }
 return samples
}
const defaultPressure=[{smooth:0,lastHurt:-Infinity,value:0,alive:0,shots:0,unsafe:0,hurt:false}]
for(const w of W)if(w.key){
 samplePressure(w,w.f,defaultPressure)
 if(!original){
  w.peak=0;w.peakFrame=w.f
  for(let f=w.f+1;f<=w.end;f++){
   if(defaultPressure[f].alive>w.peak){
    w.peak=defaultPressure[f].alive;w.peakFrame=f
   }
  }
  w.desc+='最高同时在场 '+w.peak+' 只。受击 '+w.hurt.length+' 次。'
 }
}

function pressureStats(samples,lo,hi){
 let sum=0,fit=0,high=0,peak=lo+1,hits=[],run=0,longest=0
 for(let f=lo+1;f<=hi;f++){
  const s=samples[f]
  sum+=s.value
  if(s.value>samples[peak].value)peak=f
  if(s.value>70){high++;longest=Math.max(longest,++run)}
  else{run=0;if(s.value>=30)fit++}
  if(s.hurt)hits.push(f)
 }
 const size=hi-lo
 return {mean:(sum/size).toFixed(1),fit:(fit*100/size).toFixed(1),high,peak,hits,longest}
}

const curve=$('curve'),loopFlow=$('flowLoop')
let preferredRange='all',range,lo,hi,pressure,stats,chartX,chartY
const pressureLabel=v=>v<30?'低压':v>70?'高压':'适压'
const flowWave=f=>range==='wave'?wave:W.find(w=>w.key&&w.end>Math.min(hi-1,f))||W.at(-1)
const flowTime=f=>range==='wave'?'+'+round(f-lo)+' 秒':clock(f)
// Keep the whole chapter visible when the curve is zoomed. Only the selected
// wave can have an alternate formation, so swap just that column during trials.
const barsNode=$('pressureBars'),pressureRead=$('pressureRead')
function wavePressure(samples,start,end){
 const {mean,peak,high}=pressureStats(samples,start,end)
 return {mean,peak,high,value:samples[peak].value}
}
const chapterPressure=W.map(w=>w.key?wavePressure(defaultPressure,w.f,w.end):null)
let trialPressure=null
const pressureOf=w=>w===wave&&trialPressure?trialPressure:chapterPressure[w.n-1]
function pressureText(w){
 const p=pressureOf(w),name='第 '+pad(w.n)+' 波'+(w===wave&&trialPressure?' · 试演':'')
 return name+(p?'　均压 '+p.mean+'　峰值 '+p.value:'　'+labels[w.t]+' · 选择暂停')
}
const pressureButtons=W.map(w=>{
 const button=document.createElement('button')
 button.type='button'
 button.dataset.pressure=w.n
 const tick=w.n===1||w.n%5===0||w.n===W.length
 button.innerHTML='<i></i><span>'+(tick?w.n:'')+'</span>'
 button.onpointerenter=()=>setText(pressureRead,pressureText(w))
 button.onfocus=()=>setText(pressureRead,pressureText(w))
 button.onclick=()=>{
  if(wave!==w)go(w.n)
  const p=pressureOf(w)
  if(p)seekFlow(p.peak,w)
 }
 button.onkeydown=e=>{
  const target={ArrowLeft:w.n-2,ArrowRight:w.n,Home:0,End:W.length-1}[e.key]
  if(target==null)return
  e.stopPropagation();e.preventDefault()
  pressureButtons[target]?.focus({preventScroll:true})
 }
 barsNode.append(button)
 return button
})
barsNode.onpointerleave=barsNode.onfocusout=()=>setText(pressureRead,pressureText(wave))
function refreshPressureBars(){
 trialPressure=d.normal?null:wavePressure(pressure,wave.f,footage.end)
 for(const w of W){
  const p=pressureOf(w),button=pressureButtons[w.n-1]
  button.tabIndex=wave===w?0:-1
  button.setAttribute('aria-pressed',wave===w)
  button.classList.toggle('event',!p)
  button.style.setProperty('--mean',(p?.mean||0)+'%')
  button.style.setProperty('--peak',(p?.value||0)+'%')
  button.title=pressureText(w)+(p?'　高压 '+round(p.high)+' 秒 · 点击定位到波内 '+round(p.peak-w.f)+' 秒':'')
  button.setAttribute('aria-label',button.title)
 }
 setText(pressureRead,pressureText(wave))
}

function prepareFlow(){
 pressure=defaultPressure
 if(!d.normal){
  pressure=[]
  pressure[wave.f]=defaultPressure[wave.f]
  samplePressure(footage,wave.f,pressure)
 }
 refreshPressureBars()
 configureHeat()
 setFlowRange()
}
function setFlowRange(){
 range=!d.normal?'wave':preferredRange==='wave'&&!limit?'part':preferredRange
 const part=Math.floor((wave.n-1)/10)*10
 lo=range==='all'?0:range==='part'?W[part].f:wave.f
 hi=range==='all'?endFrame:range==='part'?W[Math.min(W.length-1,part+9)].end:footage.end
 for(const b of all('[data-range]')){
  b.disabled=b.dataset.range==='wave'?!limit:!d.normal
  b.setAttribute('aria-pressed',b.dataset.range===range)
 }
 loopFlow.disabled=!limit
 if(!limit)loopFlow.checked=false
 stats=pressureStats(pressure,lo,hi)
 const name=!d.normal?'候选试演':range==='wave'?'第 '+pad(wave.n)+' 波':range==='part'?pad(part+1)+'–'+pad(Math.min(W.length,part+10))+' 波':'全关'
 showPressureStats(name)
 $('flowStats').innerHTML='<b>'+name+'</b><span>高压 <b>'+round(stats.high)+' 秒</b></span><span>受击 <b>'+stats.hits.length+' 次</b></span>'
 $('flowPeak').textContent='压力峰值 '+pressure[stats.peak].value
 $('flowPeak').title='定位到第 '+flowWave(stats.peak).n+' 波 · '+flowTime(stats.peak)
 $('flowHurt').disabled=!stats.hits.length
 $('flowHurt').title=stats.hits.length?'在选区内循环定位到受击帧':'当前范围内没有受击记录'
 curve.setAttribute('aria-valuemin',lo)
 curve.setAttribute('aria-valuemax',hi)
 $('flowTip').hidden=true
 drawFlow()
}
function drawFlow(){
 const w=curve.clientWidth,h=curve.clientHeight
 if(!w||!pressure)return
 const scale=window.devicePixelRatio||1
 curve.width=Math.round(w*scale);curve.height=Math.round(h*scale)
 const g=curve.getContext('2d'),left=29,right=w-6,top=18,bottom=h-21
 g.scale(curve.width/w,curve.height/h)
 const x=chartX=f=>left+(f-lo)/(hi-lo)*(right-left)
 const y=chartY=v=>bottom-(bottom-top)*v/100
 g.font='11px "Segoe UI", sans-serif'
 for(const [a,b,c] of [[0,30,'#edf4fa'],[30,70,'#dcf3ea'],[70,100,'#fff0e6']]){
  g.fillStyle=c;g.fillRect(left,y(b),right-left,y(a)-y(b))
 }
 g.fillStyle='#46636b';g.textAlign='right'
 for(const v of [0,30,70,100])g.fillText(v,left-6,y(v)+3)
 g.textAlign='left'
 let labelEnd=0
 function divider(f,label,strong){
  const px=x(f)
  g.fillStyle=strong?'#728e9499':'#91aaaf55'
  g.fillRect(px,top,1,bottom-top)
  if(!label||px<labelEnd||px+g.measureText(label).width>right)return
  g.fillStyle=strong?'#95415d':'#52717a'
  g.fillText(label,px,12)
  labelEnd=px+g.measureText(label).width+8
 }
 if(range==='wave'){
  d.time.forEach((t,i)=>divider(lo+Math.round(t*30),'批 '+(i+1),false))
 }else{
  g.fillStyle='#0d5d7020'
  g.fillRect(x(wave.f),top,x(wave.end)-x(wave.f),bottom-top)
  for(const a of W){
   if(!a.key||a.f<lo||a.f>=hi)continue
   const label=range==='part'||a.t===2||a.n===1?'波 '+pad(a.n):''
   divider(a.f,label,a.t===2)
  }
 }
 const ticks=Math.min(10,Math.max(2,Math.floor((right-left)/68)))
 g.fillStyle='#486972'
 for(let k=0;k<=ticks;k++){
  const f=Math.round(lo+(hi-lo)*k/ticks)
  g.textAlign=!k?'left':k===ticks?'right':'center'
  const label=range==='wave'?((f-lo)/30).toFixed(1)+'s':clock(f).slice(0,5)
  g.fillText(label,x(f),h-4)
 }
 // Clip a second stroke at the threshold, keeping even very short peaks visible.
 g.beginPath()
 for(let f=lo;f<=hi;f++)g.lineTo(x(f),y(pressure[f].value))
 g.lineWidth=range==='all'?1.4:1.9;g.lineJoin='round';g.strokeStyle='#007c70';g.stroke()
 const high=new Path2D()
 high.rect(left,0,right-left,y(70))
 g.save();g.clip(high);g.strokeStyle='#d85a1b';g.lineWidth+=.6;g.stroke();g.restore()
 for(const f of stats.hits){
  g.beginPath();g.arc(x(f),y(pressure[f].value),4.4,0,Math.PI*2)
  g.fillStyle='#cf3347';g.fill();g.strokeStyle='white';g.lineWidth=1.4;g.stroke()
 }
 updateFlow(wave.f+current)
}
function updateFlow(f){
 if(!chartX)return
 const s=pressure[f],tag=pressureLabel(s.value)
 showPressureFrame(f,s,tag)
 const cursor=$('flowCursor'),status=$('flowStatus')
 cursor.style.left=chartX(f)+'px'
 cursor.style.setProperty('--point',chartY(s.value)+'px')
 cursor.classList.toggle('hit',s.hurt)
 const time='第 '+pad(wave.n)+' 波 · '+flowTime(f)
 setText($('flowClock'),time)
 setText(status,limit?tag+' '+s.value:'选择暂停')
 status.dataset.band=limit?tag:''
 setText($('flowFactors'),!limit?'选择事件不占战斗帧':(s.hurt?'受击 · ':'')+'存活 '+s.alive+' · 敌弹 '+s.shots+' · 风险方向 '+Math.round(s.unsafe*100)+'%')
 curve.setAttribute('aria-valuenow',f)
 curve.setAttribute('aria-valuetext',time+'，'+status.textContent)
}
function seekFlow(f,sourceWave){
 f=Math.max(lo,Math.min(hi,f))
 const target=sourceWave||flowWave(f)
 pause()
 if(target!==wave)go(target.n)
 current=f-wave.f
 preview=false
 if(!motionOn())selected=-1
 updateScene()
}
function pointerFrame(e){
 const rect=curve.getBoundingClientRect(),px=e.clientX-rect.left,py=e.clientY-rect.top
 const hit=stats.hits.find(f=>Math.hypot(chartX(f)-px,chartY(pressure[f].value)-py)<8)
 return hit??Math.max(lo,Math.min(hi,Math.round(lo+(hi-lo)*(px-chartX(lo))/(chartX(hi)-chartX(lo)))))
}
curve.onpointerdown=e=>{
 if(e.button!==0||!e.isPrimary)return
 curve.setPointerCapture(e.pointerId)
 $('flowTip').hidden=true
 seekFlow(pointerFrame(e))
}
curve.onpointermove=e=>{
 if(!e.isPrimary)return
 const f=pointerFrame(e)
 if(curve.hasPointerCapture(e.pointerId)){seekFlow(f);return}
 if(e.pointerType==='touch')return
 const tip=$('flowTip'),s=pressure[f]
 tip.textContent='第 '+pad(flowWave(f).n)+' 波 · '+flowTime(f)+' · '+pressureLabel(s.value)+' '+s.value+(s.hurt?' · 受击':'')
 tip.hidden=false
 tip.style.left=Math.max(0,Math.min(curve.clientWidth-tip.offsetWidth,chartX(f)-tip.offsetWidth/2))+'px'
}
curve.onpointerleave=()=>$('flowTip').hidden=true
curve.onkeydown=e=>{
 const f=wave.f+current,step=e.shiftKey?30:1
 const keys={ArrowLeft:f-step,ArrowRight:f+step,Home:lo,End:hi}
 if(!(e.key in keys)&&e.key!==' ')return
 e.preventDefault();e.stopPropagation()
 if(e.key===' '){if(!e.repeat)$('play').click()}
 else seekFlow(keys[e.key])
}
$('flowRanges').onclick=e=>{
 if(!e.target.dataset.range)return
 preferredRange=e.target.dataset.range
 setFlowRange()
}
$('flowPeak').onclick=()=>seekFlow(stats.peak)
$('flowHurt').onclick=()=>seekFlow(stats.hits.find(f=>f>wave.f+current)??stats.hits[0])
$('flowHelp').onclick=()=>$('notes').open=true
loopFlow.onchange=()=>{
 if(loopFlow.checked)$('auto').checked=false
 configureTimeline();updateScene()
}
const flowWatch=new ResizeObserver(drawFlow)
flowWatch.observe(curve)
