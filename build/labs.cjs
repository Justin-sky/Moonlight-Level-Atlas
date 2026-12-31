'use strict'
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict')
const {encode,same}=require('./compact.cjs'),{decode}=require('../assets/codec.js')
const root=path.join(__dirname,'..'),cache=path.join(__dirname,'cache'),output=path.join(root,'formations'),logs=path.join(cache,'lab-index')
global.window={};require('../assets/catalog-data.js')
const bySlug=new Map(window.Atlas.items.map(i=>[i.s,i]))
const escape=v=>String(v).replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('& ','&amp; ')
for(const folder of [output,logs])fs.mkdirSync(folder,{recursive:true})
function write(file,data){
 fs.writeFileSync(file+'.tmp',data)
 fs.renameSync(file+'.tmp',file)
}
function render(slug,raw){
 const target=path.join(output,slug+'.html'),record=path.join(logs,slug+'.json')
 if(fs.existsSync(target)&&fs.existsSync(record)&&fs.statSync(target).mtimeMs>Math.max(fs.statSync(raw).mtimeMs,fs.statSync(__filename).mtimeMs))return false
 const src=JSON.parse(zlib.gunzipSync(fs.readFileSync(raw))),i=bySlug.get(slug)
 const jobs=JSON.parse(fs.readFileSync(path.join(cache,'jobs',slug+'.json')))
 assert.equal(src.info.slug,slug)
 assert.equal(src.attempts.length,jobs.reduce((s,j)=>s+j.options.length,0))
 const head='<!doctype html>\n<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#102e38">'+
 '<title>'+escape(window.Atlas.modes[i.m].name+' · '+i.title)+' · 布阵对照</title><link rel="stylesheet" href="../assets/base.css"><link rel="stylesheet" href="../assets/lab.css"></head>'+
 '<body><div id="boot">正在读取布阵记录…</div><noscript>请用启用 JavaScript 的浏览器查看这些布阵。</noscript>\n'
 const index={slug,seed:src.info.seed,groups:[],total:src.attempts.length,results:src.info.results}
 const blocks=[]
 let count=0,samples=0,points=0
 for(const job of jobs){
  const variants=src.attempts.filter(a=>a.n===job.n)
  assert.deepEqual(variants.map(v=>v.layout),job.options)
  assert.equal(new Set(job.options).size,job.options.length)
  count+=variants.length
  const one=variants[0],last=variants.at(-1),offset=one.index,start=one.from
  const units=src.units.slice(offset,last.index+last.count),bullets=src.bullets.slice(start,last.from+last.shots)
  const maps={}
  for(const v of variants){
   v.index-=offset;v.from-=start
   maps[v.map]=src.maps[v.map]
   assert(maps[v.map])
   assert(v.end<=job.duration)
   if(v.status){
    const heroes=units.slice(v.index,v.index+v.count).filter(a=>a.side===0)
    assert.equal(heroes.reduce((s,a)=>s+a.seq.length/4,0),v.end+1)
   }else assert(Array.isArray(v.plan))
  }
  const info={points:bullets.reduce((s,b)=>s+b.seq.length/2,0),samples:units.reduce((s,a)=>s+a.seq.length/4,0)}
  points+=info.points;samples+=info.samples
  const data={info,units,bullets,variants,maps}
  const limit=65536+units.length*480+bullets.length*80+variants.length*4800+info.samples*20+info.points*10
  const chunk=zlib.gzipSync(encode(data,limit),{level:6})
  const verify=decode(zlib.gunzipSync(chunk))
  same(data,verify)
  index.groups.push({n:job.n,mission:job.mission,room:job.room,layout:job.name,at:job.at,duration:job.duration,num:job.options.length})
  blocks.push('<script type="application/octet-stream" id="chunk-'+job.n+'">'+chunk.toString('base64')+'</script>\n')
 }
 assert.equal(src.info.points,points)
 assert.equal(src.info.samples,samples)
 const scripts=['catalog-data','units','common','codec','core','map','lab'].map(s=>'<script src="../assets/'+s+'.js"></script>').join('')
 const html=head+'<script id="manifest" type="application/json">'+JSON.stringify(index).replaceAll('<','\\u003c')+'</script>\n'+blocks.join('')+scripts+'</body></html>\n'
 write(target,html)
 write(record,JSON.stringify({...src.info,bytes:Buffer.byteLength(html),total:count,groups:jobs.map(j=>j.n)}))
 return true
}
const [shard=0,total=1]=process.argv.slice(2).map(Number)
const list=fs.readdirSync(path.join(cache,'jobs')).filter(f=>f.endsWith('.json')).map(f=>f.slice(0,-5))
let n=0,miss=0,bad=0,done=0
for(let k=shard;k<list.length;k+=total){
 const slug=list[k],file=path.join(cache,'drills',slug+'.gz')
 if(!fs.existsSync(file)){miss++;continue}
 try{if(render(slug,file))done++;n++}
 catch(e){console.error(slug,e.stack.slice(0,300));bad++}
 if(done&&done%20===0)console.log('ready',n,'bad',bad,'new',done)
}
console.log('ready',n,'bad',bad,'new',done,'pending',miss)
if(bad)process.exitCode=1
