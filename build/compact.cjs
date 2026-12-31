'use strict'
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib'),assert=require('node:assert/strict')
const {decode}=require('../assets/codec.js')
const cache=path.join(__dirname,'cache'),packs=path.join(cache,'packs'),web=path.join(cache,'web')
fs.mkdirSync(web,{recursive:true})
function encode(p,limit){
 const dest=Buffer.allocUnsafe(limit+512)
 const meta=Buffer.from(JSON.stringify({...p,bullets:p.bullets.length,units:p.units.map(u=>({...u,seq:u.seq.length/4}))}))
 dest.writeUInt32BE(0x414c5631)
 dest.writeUInt32BE(meta.length,4)
 meta.copy(dest,8)
 let q=8+meta.length
 function put(a){
  while(a>=128){dest[q++]=(a&127)|128;a=Math.floor(a/128)}
  dest[q++]=a
 }
 function signed(v){put(v<0?-v*2-1:v*2)}
 for(const u of p.units){
  const s=u.seq
  for(let d=0;d<4;d++){
   let v=0
   for(let i=d;i<s.length;i+=4){signed(s[i]-v);v=s[i]}
  }
 }
 for(const b of p.bullets)put(b.seq.length/2)
 for(const key of ['at','side','weapon','owner','x','z']){
  let prev=0
  for(const b of p.bullets){const v=b[key];signed(v-prev);prev=v}
 }
 for(const b of p.bullets){
  const s=b.seq
  for(let d=2;d<4;d++){
   let v=0
   for(let i=d;i<s.length;i+=2){
    const delta=s[i]-v
    if(delta>=-64&&delta<=63)dest[q++]=(delta<<1)^(delta>>31)
    else signed(delta)
    v=s[i]
   }
  }
 }
 assert(q<=dest.length)
 return dest.subarray(0,q)
}
function same(p,r){
 for(const key of Object.keys(p)){
  if(key==='units'||key==='bullets'){
   const a=p[key],b=r[key],props=Object.keys(a[0]||{}).filter(k=>k!=='seq')
   assert.equal(a.length,b.length)
   for(let i=0;i<a.length;i++){
    const left=a[i],right=b[i]
    for(const k of props)if(left[k]!==right[k])throw Error(key+' '+i+' '+k)
    const x=left.seq,y=right.seq
    if(x.length!==y.length)throw Error('length '+key)
    for(let j=0;j<x.length;j++)if(x[j]!==y[j])throw Error(key+' '+i+' ['+j+'] '+x[j]+' != '+y[j])
   }
  }else assert.deepEqual(r[key],p[key])
 }
}
module.exports={encode,same}
if(require.main===module){
const [index,count]=process.argv.slice(2).map(Number)
const list=Number.isInteger(index)?JSON.parse(fs.readFileSync(path.join(cache,'inventory.json'))).map(x=>x.slug).filter((s,i)=>i%count===index):['normal-1','normal-3','tower-11055','guard-10001','jungle-22554','team-1000001','kungfu-110184']
let num=0,old=0,now=0,t=Date.now(),fail=0,skipped=0
function log(){console.log(num,list.length,'failed',fail,'skipped',skipped,'size',old,now,(100*now/Math.max(1,old)).toFixed(2)+'%','time',(Date.now()-t)/1000)}
for(const id of list){
 try{
  const name=path.join(packs,id+'.json.gz'),file=path.join(web,id+'.gz')
  if(Number.isInteger(index)&&fs.existsSync(file)&&fs.statSync(file).mtimeMs>Math.max(fs.statSync(name).mtimeMs,fs.statSync(__filename).mtimeMs,fs.statSync(path.join(__dirname,'../assets/codec.js')).mtimeMs)){num++;skipped++;continue}
  const raw=fs.readFileSync(name),buf=z.gunzipSync(raw)
  const data=JSON.parse(buf),compact=encode(data,buf.length)
  const packed=z.gzipSync(compact,{level:6})
  const restored=decode(z.gunzipSync(packed))
  same(data,restored)
  if(!Number.isInteger(index))console.log(id,raw.length,packed.length)
  fs.writeFileSync(file+'.tmp',packed)
  fs.renameSync(file+'.tmp',file)
  old+=raw.length;now+=packed.length;num++
  if(num%100===0)log()
 }catch(e){console.error(id,e.stack);fail++}
}
log()
if(fail)process.exitCode=1
}
