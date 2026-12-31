'use strict'
const fs=require('node:fs'),z=require('node:zlib'),path=require('node:path')
const build=path.join(__dirname,'cache'),dir=path.join(build,'jobs')
fs.mkdirSync(dir,{recursive:true})
const {decode}=require('../assets/codec.js')
const list=JSON.parse(fs.readFileSync(path.join(build,'inventory.json')))
const [index=0,count=1]=process.argv.slice(2).map(Number),stats={}
for(let n=index;n<list.length;n+=count){
 const i=list[n]
 if(!['normal','hard','gold','activity','endless','divine','dark','arcade','kungfu','ultimate','raid','tower','team'].includes(i.mode))continue
 if(i.mode==='tower'||i.mode==='kungfu'||i.mode==='ultimate'||i.mode==='raid'||i.mode==='team')continue // fixed or time-driven formations
 const p=decode(z.gunzipSync(fs.readFileSync(path.join(build,'web',i.slug+'.gz'))))
 if(p.info.rush||p.info.timed||p.info.opponent||p.info.bossOnly)continue
 const jobs=[]
 for(const d of p.defs){
  if(d.pool.length<=1)continue
  const e=p.events.find(x=>x.n===d.n)
  const at=e?.at||0,until=e?.until||0
  const recorded=!!(e&&until>at&&p.units.some(a=>a.side===2&&a.at>=at&&a.at<until))
  if(p.info.chapterType===0&&[3,4,5,12].includes(d.type))continue
  jobs.push({n:d.n,mission:d.id,room:p.info.chapterType===0,at,duration:recorded?until-at:0,name:d.layout,options:d.pool})
 }
 if(!jobs.length)continue
 fs.writeFileSync(path.join(dir,i.slug+'.json'),JSON.stringify(jobs))
 const s=stats[i.mode]??=[0,0,0,0,0]
 s[0]++
 for(const job of jobs){s[1]++;s[2]+=job.options.length;s[3]+=job.options.length*job.duration;if(!job.duration)s[4]+=job.options.length}
}
console.log(JSON.stringify(stats))
