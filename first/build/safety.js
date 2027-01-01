// Project each arena into the same 32 x 18 grid, retaining left/right and top/bottom.
// Map colors describe proximity in that grid, independent of the 16-direction score.
const heatCols=32,heatRows=18,heatSize=heatCols*heatRows
const heatMode=$('heatMode'),heatTrail=$('heatTrail'),heatCanvas=$('safetyMap')
const heatCtx=heatCanvas.getContext('2d')
const liveCells=new Uint8Array(heatSize),areaMasks=new WeakMap(),heatTotals=new WeakMap()
const heatColors=Array.from({length:256},(_,v)=>{
 const stops=[[16,111,101],[33,144,123],[231,168,65],[232,70,68]]
 const i=Math.min(2,Math.floor(v/85)),t=v/85-i
 return 'rgb('+stops[i].map((a,k)=>Math.round(a+(stops[i+1][k]-a)*t)).join(',')+')'
})
let cumulativeHeat=null,heatPreference='live'
function heatMask(area){
 if(areaMasks.has(area))return areaMasks.get(area)
 const blocked=new Set(area.blocked)
 const mask=Uint8Array.from({length:heatSize},(_,k)=>{
  const x=Math.floor((k%heatCols+.5)*area.width/heatCols)
  const z=Math.floor((Math.floor(k/heatCols)+.5)*area.height/heatRows)
  return blocked.has(z*area.width+x)?0:1
 })
 areaMasks.set(area,mask)
 return mask
}
function stampThreat(cells,area,x,z,r){
 const cx=heatCols*(.5+x/(100*area.width)),cy=heatRows*(.5-z/(100*area.height))
 if(cx<0||cx>heatCols||cy<0||cy>heatRows)return
 const right=Math.min(heatCols-1,Math.floor(cx+r)),bottom=Math.min(heatRows-1,Math.floor(cy+r))
 for(let j=Math.max(0,Math.floor(cy-r));j<=bottom;j++){
  for(let i=Math.max(0,Math.floor(cx-r));i<=right;i++){
   const k=j*heatCols+i,dist2=(i+.5-cx)**2+(j+.5-cy)**2
   const v=Math.round(255*(1-dist2/(r*r)))
   if(v>cells[k])cells[k]=v
  }
 }
}
function sampleHeat(cells,record,area,at){
 cells.fill(0)
 for(const a of record.tracks){
  if(at<a.born||at>=a.died)continue
  const pos=a.state[at-a.born]
  stampThreat(cells,area,pos[0],pos[1],(a.boss??(a.id>=210000))?3.2:1.5)
 }
 for(const b of record.shots){
  const k=(at-b.first)*2
  if(k>=0&&k<b.xy.length)stampThreat(cells,area,b.xy[k],b.xy[k+1],1.1)
 }
}
// Cache per-wave sums, not every grid at every frame. A room contributes only
// where the cell is walkable. Trials have their own records and cache keys.
function waveHeat(record,start,area){
 if(heatTotals.has(record))return heatTotals.get(record)
 const sum=new Uint32Array(heatSize),cells=new Uint8Array(heatSize)
 for(let f=start+1;f<=record.end;f++){
  sampleHeat(cells,record,area,f)
  for(let k=0;k<heatSize;k++)sum[k]+=cells[k]
 }
 heatTotals.set(record,sum)
 return sum
}
function accumulateHeat(mode){
 const part=Math.floor((wave.n-1)/10)*10
 const section=mode==='all'?W:mode==='part'?W.slice(part,part+10):[wave]
 const sum=new Float64Array(heatSize),counts=new Uint32Array(heatSize)
 for(const w of section){
  if(!w.key)continue
  const record=w===wave?footage:w,area=areaFor(w),mask=heatMask(area)
  const values=waveHeat(record,w.f,area)
  for(let k=0;k<heatSize;k++)if(mask[k]){
   sum[k]+=values[k]
   counts[k]+=record.end-w.f
  }
 }
 // Normalize cumulative exposure within this range so sparse hotspots stay legible.
 let peak=0
 for(let k=0;k<heatSize;k++){
  sum[k]=counts[k]?sum[k]/counts[k]:-1
  peak=Math.max(peak,sum[k])
 }
 if(peak)for(let k=0;k<heatSize;k++)if(sum[k]>0)sum[k]=Math.round(255*Math.sqrt(sum[k]/peak))
 return sum
}
function configureHeat(){
 for(const option of heatMode.options){
  option.disabled=option.value==='wave'?!limit:option.value!=='live'&&!d.normal
 }
 heatMode.value=heatMode.querySelector('[value="'+heatPreference+'"]').disabled?'live':heatPreference
 cumulativeHeat=heatMode.value==='live'?null:accumulateHeat(heatMode.value)
 setText($('heatTitle'),cumulativeHeat?'累计热力图':'安全区热力图')
 heatCanvas.title=cumulativeHeat?'颜色反映选区内各位置的相对威胁，安全百分比按当前帧计算':'绿色区域威胁较低，红色区域靠近敌人或敌弹，灰蓝区域不可通行'
}
function paintHeat(frame){
 const ctx=heatCtx,mask=heatMask(T)
 sampleHeat(liveCells,footage,T,frame)
 let safe=0,total=0
 ctx.fillStyle='#0b4d49';ctx.fillRect(0,0,640,360)
 for(let k=0;k<heatSize;k++){
  if(mask[k]){total++;if(liveCells[k]<64)safe++}
  const v=cumulativeHeat?cumulativeHeat[k]:mask[k]?liveCells[k]:-1
  ctx.fillStyle=v<0?'#304959':heatColors[v]
  ctx.fillRect(k%heatCols*20,Math.floor(k/heatCols)*20,19.4,19.4)
 }
 if(limit&&heatTrail.checked){
  const x=f=>640*(.5+H.xy[f][0]/T.width),y=f=>360*(.5-H.xy[f][1]/T.height)
  ctx.beginPath()
  for(let f=Math.max(wave.f,frame-50);f<=frame;f++)ctx.lineTo(x(f),y(f))
  ctx.lineJoin='round';ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke()
  ctx.beginPath();ctx.arc(x(frame),y(frame),6,0,Math.PI*2)
  ctx.fillStyle='#14374b';ctx.fill();ctx.stroke()
 }
 const readout=limit&&total?'安全 '+Math.round(100*safe/total)+'%':'选择暂停'
 setText($('heatSafe'),readout)
 heatCanvas.setAttribute('aria-label',heatMode.selectedOptions[0].text+'，当前帧'+readout+(heatTrail.checked?'，显示玩家轨迹':''))
}
function showPressureStats(name){
 setText($('pressureScope'),name)
 setText($('pressureMean'),stats.mean)
 setText($('pressureFit'),stats.fit+'%')
 setText($('pressureHigh'),(stats.high*100/(hi-lo)).toFixed(1)+'%')
 setText($('pressureRun'),round(stats.longest)+' 秒')
}
function showPressureFrame(f,s,tag){
 const score=limit?s.value:0,bar=$('pressureMeter')
 $('pressureSummary').style.setProperty('--level',score>70?'#d2473f':score>=30?'#097f70':'#3373ac')
 setText($('pressureBand'),limit?tag:'暂停')
 setText($('pressureCause'),limit?s.driver||'暂无威胁':'选择事件')
 setText($('pressureScore'),limit?String(score):'—')
 bar.setAttribute('aria-valuenow',score)
 bar.setAttribute('aria-valuetext',limit?score+' 分，'+tag:'选择暂停')
 $('pressureFill').style.width=score+'%'
 paintHeat(f)
}
heatMode.onchange=()=>{
 heatPreference=heatMode.value
 configureHeat()
 paintHeat(wave.f+current)
}
heatTrail.onchange=()=>paintHeat(wave.f+current)
