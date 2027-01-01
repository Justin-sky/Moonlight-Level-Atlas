'use strict'
const el=id=>document.getElementById(id)
const catalog=JSON.parse(el('catalog').textContent)
const chapterPicker=el('chapter')
const modeNames=['房间推进','常规波次','计时生存']
const cleanMain=document.querySelector('main').cloneNode(true)
let unmount,activeChapter=0,loadSerial=0
for(const c of catalog.chapters)chapterPicker.add(new Option('第 '+c.id+' 章　'+c.name,c.id))

// Reconstruct planar little-endian deltas. Only the active recording is expanded.
async function recording(meta){
 if(meta.id===1)return JSON.parse(el('source-data').textContent)
 const compressed=Uint8Array.from(atob(el('route'+meta.id).textContent),v=>v.charCodeAt(0))
 const data=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
 const bytes=new Uint8Array(await new Response(data).arrayBuffer())
 let offset=bytes.indexOf(10)+1
 const r=JSON.parse(new TextDecoder().decode(bytes.subarray(0,offset-1)))
 if(r.id!==meta.id)throw Error('章节与回放不匹配')
 function columns(count,width){
  const nums=new Int32Array(count*width)
  for(let col=0;col<width;col++){
   let v=0
   for(let i=0,p=offset;i<count;i++,p++){
    v+=bytes[p]|bytes[p+count]<<8|bytes[p+2*count]<<16|bytes[p+3*count]<<24
    nums[i*width+col]=v
   }
   offset+=4*count
  }
  return nums
 }
 const path=columns(meta.frames+1,2)
 const xy=Array.from({length:meta.frames+1},(_,i)=>[path[i*2]/100,path[i*2+1]/100])
 const bodies=columns(r.tracks.reduce((n,a)=>n+a.size,0),4)
 let pos=0
 for(const a of r.tracks){
  a.state=Array.from({length:a.size},()=>[bodies[pos++],bodies[pos++],bodies[pos++],bodies[pos++]])
  a.removed=!a.died
  if(a.removed)a.died=a.born+a.size
 }
 const bullets=columns(r.shots.reduce((n,q)=>n+q.size,0),2)
 pos=0
 for(const q of r.shots){
  q.xy=bullets.subarray(pos,pos+q.size*2)
  pos+=2*q.size
 }
 if(offset!==bytes.length)throw Error('轨迹长度校验失败')
 const units=catalog.units
 const byWave=new Map(r.events.map(e=>[e.n,e]))
 const waves=[]
 let end=meta.frames
 for(let n=meta.waves;n>0;n--){
  const e=byWave.get(n),f=e?.f??end
  const t=e?.type===9?2:e?.type??(n%10===5?4:3)
  const key=end>f?(e.key||e.map):''
  const tracks=[],spawns=[]
  let moved=0,added=0,hp=0
  if(key)for(const a of r.tracks){
   if(a.born>end||a.died<=f)continue
   const born=Math.max(f,a.born),prior=a.born<=f&&f>0
   const state=a.state.slice(born-a.born,end-a.born+1)
   const [x,z]=state[0]
   let move=null,dash=null,dist=0
   for(let j=0;j<state.length;j++){
    const p=state[j],q=state[j-1]||p
    if(q[0]!==p[0]||q[1]!==p[1]){
     dist+=Math.hypot(p[0]-q[0],p[1]-q[1])
     if(move==null)move=born+j
    }
    if(dash==null&&p[2]===4)dash=born+j
   }
   if(move!=null)moved++
   if(!prior){added++;hp+=a.max}
   spawns.push([a.id,x/100,z/100,(born-f)/30])
   tracks.push({...a,prior,state,x,z,born,move,dash,dist:+(dist/100).toFixed(2),died:a.died>end?Infinity:a.died})
  }
  const shots=key?r.shots.filter(q=>q.first<=end&&q.first+q.size>f):[]
  const fresh=tracks.filter(a=>!a.prior)
  const ids=[...new Set(fresh.map(a=>a.id))]
  const names=ids.slice(0,2).map(id=>units[id].name).join('、')
  const title=!key?(t===4?'宝箱选择':'天使选择'):t===2?(e.type===9?'阶段战 · ':'首领 · ')+(units[tracks.find(a=>a.boss)?.id]?.name||names||'首领战'):
   names+(ids.length>2?'等':'')||(tracks.length?'持续交战':'转场等待')
  const desc=!key?'选择期间暂停战斗计时。':
   '本波新出场 '+added+' 只'+(tracks.length>added?'，延续上波 '+(tracks.length-added)+' 只':'')+'。'
  const map=e?.map||waves[0]?.map||meta.map
  waves.unshift({n,f,end,key,t,title,desc,tracks,shots,spawns,layout:e?.key,map,moved,
   id:e?.mission??meta.prefix*1000+n,hp,count:added,skip:!e,first:key?[key]:[],normal:[],
   hurt:r.hurt.filter(at=>f<at&&at<=end),hs:1,atk:1})
  end=f
 }
 if(waves.reduce((sum,w)=>sum+w.count,0)!==meta.targets)throw Error('出场总数校验失败')
 return {waves,units,hero:{xy},terrain:catalog.maps[waves[0].map],maps:{},variants:{},exports:[]}
}

function readLink(){
 const p=new URL(location.href).searchParams
 const id=Number(p.get('chapter')||p.get('stage'))
 return Number.isInteger(id)&&id>=1&&id<=catalog.chapters.length?id:1
}
async function openChapter(id,push=false){
 const meta=catalog.chapters[id-1]
 if(!meta)return
 const serial=++loadSerial
 chapterPicker.value=id
 el('chapterNo').value=id
 el('beforeChapter').disabled=id===1
 el('afterChapter').disabled=id===catalog.chapters.length
 el('loading').textContent='正在读取第 '+id+' 章回放…'
 el('loading').hidden=false
 try{
  const payload=await recording(meta)
  if(serial!==loadSerial)return
  if(unmount)unmount()
  const main=cleanMain.cloneNode(true)
  document.querySelector('main').replaceWith(main)
  activeChapter=id
  if(push){
   const url=new URL(location.href)
   url.searchParams.set('chapter',id)
   url.searchParams.delete('wave')
   url.searchParams.delete('stage')
   url.hash=''
   history.pushState(null,'',url)
  }
  unmount=mount(payload,meta)
  el('loading').hidden=true
  if(push)window.scrollTo(0,0)
 }catch(e){
  if(serial!==loadSerial)return
  el('loading').textContent='第 '+id+' 章载入失败 · '+e.message
  console.error(e)
 }
}
chapterPicker.onchange=()=>openChapter(+chapterPicker.value,true)
el('beforeChapter').onclick=()=>openChapter(+chapterPicker.value-1,true)
el('afterChapter').onclick=()=>openChapter(+chapterPicker.value+1,true)
el('jumpChapter').onsubmit=e=>{
 e.preventDefault()
 const id=el('chapterNo').valueAsNumber
 if(id!==activeChapter)openChapter(id,true)
}
window.addEventListener('popstate',()=>{
 const id=readLink()
 if(id!==activeChapter)openChapter(id)
})
openChapter(readLink())
