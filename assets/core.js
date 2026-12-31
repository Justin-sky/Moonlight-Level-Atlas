'use strict';
// All positions in the payload are world coordinates in hundredths of a grid cell.
// The game advances at 30 ticks/s. No browser animation or random AI step is inserted.
const Engine=(()=>{
 const fps=30,actions=['待机','移动','蓄力','攻击','冲锋','出场']
 const fmt=n=>Number(n||0).toLocaleString('zh-CN')
 const pad=n=>String(n).padStart(2,'0')
 const seconds=f=>(f/fps).toFixed(2)
 function clock(f,detail=true){
  f=Math.max(0,f)
  return pad(Math.floor(f/1800))+':'+pad(Math.floor(f/30)%60)+(detail?'.'+pad(Math.round((f%30)*100/30)):'')
 }
 function point(a,f){
  const i=(f-a.at)*4
  return i<0||i>=a.seq.length?null:{x:a.seq[i],z:a.seq[i+1],action:a.seq[i+2],hp:a.seq[i+3]}
 }
 const alive=(a,f)=>f>=a.at&&f<=a.last&&a.seq[4*(f-a.at)+3]>0
 function group(arr,get){
  const keys=new Map()
  for(const item of arr){const k=get(item);if(!keys.has(k))keys.set(k,[]);keys.get(k).push(item)}
  return [...keys].sort((a,b)=>b[1].length-a[1].length)
 }
 function countBy(items,get=x=>x){return group(items,get).map(([id,a])=>[id,a.length])}
 function bounds(geo){
  const b=geo.bound,[left,top,right,bottom]=b
  const w=(right-left)/100,h=(top-bottom)/100
  let pass=0,zero=0,grid=atob(geo.tiles)
  for(let y=0;y<geo.height;y++)for(let x=0;x<geo.width;x++){
   const px=geo.origin[0]+x*100+50,pz=geo.origin[1]-y*100-50
   if(px>=left&&px<right&&pz>bottom&&pz<=top){
    if(grid.charCodeAt(y*geo.width+x))pass++
    else zero++
   }
  }
  let tight=Infinity,channels=0,tightZ=null
  if(zero)for(let y=0;y<geo.height;y++){
   let open=0,lanes=0,last=false
   const z=geo.origin[1]-y*100-50
   if(z<=bottom||z>top)continue
   for(let x=0;x<geo.width;x++){
    const xx=geo.origin[0]+x*100+50
    if(xx<left||xx>=right)continue
    const ok=grid.charCodeAt(y*geo.width+x)>0
    if(ok){open++;if(!last)lanes++}
    last=ok
   }
   if(open&&open<tight){tight=open;channels=lanes;tightZ=z/100}
  }
  return {left,top,right,bottom,w,h,pass,zero,grid,tight,channels,tightZ,regions:geo.stones.length+geo.water.length+geo.blocks.length}
 }
 function inRange(a,f,t){return a.at<=t&&a.last>=f}
 function expand(a,step){
  const data=a.seq
  let x=a.x,z=a.z
  for(let k=0;k<data.length;k+=step){x+=data[k];z+=data[k+1];data[k]=x;data[k+1]=z}
  a.last=a.at+data.length/step-1
 }
 function classify(w,i){
  if(w.blank)return w.d.type===3?'天使':w.d.type===4?'宝箱':w.d.type===12?'选择':'未到达'
  if(i.football)return '足球'
  if(i.brawl)return '争夺'
  if(i.opponent)return '对战'
  if(i.rush)return '关口'
  if(i.timed){
   if(w.d.notice===2||w.d.notice===8||w.boss)return '首领'
   if(w.d.clear===1)return '清场'
   return w.appeared?'增援':w.kills||w.foes.length?'持续战斗':'事件'
  }
  if(w.d.type===2||w.boss||i.bossOnly)return '首领'
  if(!w.appeared&&(w.d.type===3||w.d.type===4||w.d.type===12))return ({3:'天使',4:'宝箱',12:'选择'})[w.d.type]
  if(!w.duration)return '选择'
  return i.chapterType===0?'房间':'战斗'
 }
 function prepare(p){
  if(p.segments)return p
  const info=p.info, events=p.events
  for(const m of Object.values(p.maps))m.metrics=bounds(m)
  for(const u of p.units)expand(u,4)
  for(const b of p.bullets)expand(b,2)
  const visited=new Set(events.map(e=>e.n))
  const makeBlank=(n,at)=>({n,at,until:at,loop:0,blank:true,peak:0,peakAt:at,kills:0,damage:0,from:0,life:0,level:0})
  let last=0
  const list=[]
  for(const e of events){
   if(!e.loop)for(let n=last+1;n<e.n;n++)if(!visited.has(n))list.push(makeBlank(n,e.at))
   list.push(e)
   last=Math.max(last,e.n)
  }
  for(let n=last+1;n<=p.defs.length;n++)if(!visited.has(n))list.push(makeBlank(n,info.frames))
  p.segments=list
  p.hero=p.units.filter(a=>a.side===0)
  p.enemies=p.units.filter(a=>a.side===2)
  p.friends=p.units.filter(a=>a.side===1)
  p.guns=p.bullets.filter(b=>b.side===2)
  p.splits=0
  for(let idx=0;idx<list.length;idx++){
   const w=list[idx]
   w.idx=idx
   w.d=p.defs[w.n-1]
   w.geo=p.maps[w.map||w.d.map]
   w.duration=w.until-w.at
   w.layout=w.layout||w.d.layout||''
   w.map=w.map||w.d.map
   w.last=Math.max(w.at,w.until-(w.until<info.frames?1:0))
   w.exists=!w.blank&&w.duration>0
   w.actors=w.exists?p.units.filter(a=>inRange(a,w.at,w.last)):[]
   w.foes=w.actors.filter(a=>a.side===2)
   w.heroes=w.actors.filter(a=>a.side===0)
   w.newborn=w.foes.filter(a=>a.at>=w.at)
   w.appeared=w.newborn.length
   w.carried=w.foes.filter(a=>a.at<w.at&&alive(a,w.at)).length
   w.count=w.foes.length
   w.bullets=w.exists?p.bullets.filter(a=>inRange(a,w.at,w.last)):[]
   w.areas=w.exists?p.areas.filter(a=>a[0]<=w.last&&a[1]>=w.at):[]
   w.hostile=w.bullets.filter(s=>s.side===2&&s.at>=w.at).length
   w.danger=w.bullets.filter(s=>s.side===2)
   w.warn=w.exists?p.warnings.filter(q=>q[2]<=w.last&&q[3]>w.at):[]
   w.choices=p.choices.filter(q=>q.n===w.n&&q.f>=w.at&&q.f<=w.until)
   w.moved=w.newborn.filter(a=>a.first>=0&&a.first<=w.last).length
   w.dashes=w.foes.filter(a=>a.charge>=w.at&&a.charge<=w.last)
   w.hp=w.newborn.reduce((s,a)=>s+a.max,0)
   w.boss=w.newborn.filter(a=>a.boss).length
   w.plan=w.d.plan||[]
   w.kind=classify(w,info)
   w.key=pad(w.n)+(w.loop?' · 循环'+w.loop:'')
   w.groups=group(w.newborn,a=>a.unit)
   w.batches=group(w.newborn,a=>a.at).sort((a,b)=>a[0]-b[0])
   w.types=w.groups.length?w.groups.map(g=>g[0]):w.d.ids
   w.ratio=w.appeared?w.moved/w.appeared:0
   w.instants=w.exists?w.batches.map(([t])=>t):[]
   w.preview=preview(w)
  }
  p.active=list.filter(w=>w.exists)
  p.top=(key,data=p.active)=>data.reduce((best,v)=>!best||v[key]>best[key]?v:best,null)
  p.findTime=f=>{
   let start=0,end=p.active.length
   while(start+1<end){
    const mid=(start+end)>>1
    if(p.active[mid].at<=f)start=mid
    else end=mid
   }
   return p.active[start]||list[0]
  }
  study(p)
  return p
 }
 // Facts are measured in the recorded view. A short distance to the player alone
 // says nothing about whether AI acquired a target or had line of sight.
 function study(p){
  const length=p.info.frames+1
  const hx=new Int32Array(length),hz=new Int32Array(length),hp=new Float64Array(length)
  for(const a of p.hero){
   const seq=a.seq
   for(let q=0,f=a.at;q<seq.length;q+=4,f++){
    hx[f]=seq[q];hz[f]=seq[q+1];hp[f]=seq[q+3]
   }
  }
  const shots=new Int32Array(length+1)
  for(const b of p.guns){shots[b.at]++;shots[b.last+1]--}
  for(let f=1;f<length;f++)shots[f]+=shots[f-1]
  for(const a of p.enemies){
   const s=a.seq
   let d2=Infinity,near=-1
   for(let k=0,t=a.at;k<s.length;k+=4,t++){
    if(s[k+3]<=0||hp[t]<=0)continue
    const dx=s[k]-hx[t],dz=s[k+1]-hz[t],d=dx*dx+dz*dz
    if(d<d2){d2=d;near=t}
   }
   a.closest=Math.sqrt(d2)*.01;a.closeAt=near
   a.initialGap=Math.hypot(a.x-hx[a.at],a.z-hz[a.at])*.01
  }
  for(const w of p.segments){
   w.shotPeak=0;w.shotAt=w.at;w.coverage=0;w.hits=[];w.travel=0
   if(!w.exists)continue
   for(let f=w.at;f<=w.last;f++){
    if(shots[f]>w.shotPeak){w.shotPeak=shots[f];w.shotAt=f}
    if(shots[f]>0)w.coverage++
    if(f>w.at){
     if(hp[f]<hp[f-1])w.hits.push([f,hp[f-1]-hp[f]])
     const x=hx[f]-hx[f-1],z=hz[f]-hz[f-1]
     w.travel+=Math.sqrt(x*x+z*z)*.01
    }
   }
   w.nearest=w.newborn.reduce((best,a)=>!best||a.initialGap<best.initialGap?a:best,null)
   w.previo=w.foes.filter(a=>a.at<w.at&&alive(a,w.at))
   const day=w.batches[0]?.[0]
   w.overlap=day==null?0:w.previo.filter(a=>alive(a,day)).length
   w.started=day??w.at
  }
 }
 function preview(w){
  if(!w.exists)return w.at
  if(w.duration<=2)return w.at
  const step=Math.max(1,Math.floor(w.duration/80))
  let best=w.at,score=-1
  for(let f=w.at;f<=w.last;f+=step){
   let standing=0,moving=0,dash=0
   for(const a of w.foes){
    if(!alive(a,f))continue
    standing++
    const k=4*(f-a.at),q=a.seq
    if(k&&(q[k]!==q[k-4]||q[k+1]!==q[k-3]))moving++
    if(q[k+2]===4)dash++
   }
   let n=0
   for(const b of w.danger)if(b.at<=f&&f<=b.last&&++n>=14)break
   const now=standing+moving*.82+Math.min(2,dash)*.95+n*.13
   if(now>score){score=now;best=f}
  }
  return best
 }
 function atTime(series,f){
  let l=0,r=series.length
  while(l<r){const m=(l+r)>>1;if(series[m][0]<=f)l=m+1;else r=m}
  return series[l-1]||[]
 }
 function markers(w){
  let values=new Map()
  const mark=(f,label)=>{if(f>=w.at&&f<=w.last&&!values.has(f))values.set(f,label)}
  if(w.batches.length)mark(w.batches[0][0],'首批出场')
  if(w.peak>1)mark(w.peakAt,'在场峰值')
  const dash=w.dashes.map(a=>a.charge).sort((x,y)=>x-y)[0]
  if(dash!=null)mark(dash,'首次冲锋')
  const moving=w.newborn.filter(a=>a.first>=w.at&&a.first<=w.last).sort((a,b)=>a.first-b.first)[0]
  if(moving)mark(moving.first,'开始移动')
  if(w.danger.length)mark(w.danger[0].at,'敌方弹道')
  if(w.shotPeak>1)mark(w.shotAt,'弹道峰值')
  if(w.hits.length)mark(w.hits[0][0],'生命下降')
  if(w.batches.length>1)mark(w.batches.at(-1)[0],'最后一批')
  return [...values].sort((a,b)=>a[0]-b[0])
 }
 function quadrants(actors,geo){
  const {left,right,bottom,top}=geo.metrics
  const mx=(left+right)*.5,mz=(bottom+top)*.5,dx=(right-left)*.16,dz=(top-bottom)*.16
  const zones=a=>{
   let sx=a.x<mx-dx?'左':a.x>mx+dx?'右':'',sz=a.z<mz-dz?'下':a.z>mz+dz?'上':''
   return sx+sz||'中央'
  }
  return countBy(actors,zones)
 }
 return {fps,actions,expand,fmt,pad,seconds,clock,point,alive,group,countBy,bounds,prepare,atTime,markers,quadrants}
})()
if(typeof module!=='undefined'&&module.exports)module.exports=Engine
