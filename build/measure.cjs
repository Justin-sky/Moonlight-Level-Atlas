'use strict'
// Build the comparative mode pages from the exact same recordings as the viewer.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const base=path.join(__dirname,'cache'),assets=path.join(__dirname,'../assets')
const E=require('../assets/core.js'),{decode}=require('../assets/codec.js')
global.window={}
require('../assets/catalog-data.js')
const {items}=window.Atlas
const [part,count]=process.argv.slice(2).map(Number)
const records=[],maps=new Map(),valid=new Set()
const start=Date.now()
const recordName=n=>path.join(base,'logs','measure-'+n+'.json')
function measured(i){
 const p=E.prepare(decode(zlib.gunzipSync(fs.readFileSync(path.join(base,'web',i.s+'.gz')))))
 const top=p.top('peak'),shot=p.top('shotPeak'),a=p.active
 let worldWalls=0,stone=0,water=0,deco=0,solid=0,ground=0
 for(const g of Object.values(p.maps)){
  stone+=g.stones.length;water+=g.water.length;worldWalls+=g.blocks.length;deco+=g.deco.length
  solid+=g.metrics.zero;ground+=g.metrics.zero+g.metrics.pass
 }
 const newUnits={}
 for(const member of p.enemies)newUnits[member.unit]=(newUnits[member.unit]||0)+1
 const heat=Array(9).fill(0)
 for(const w of a){
  const {left,right,top,bottom}=w.geo.metrics
  for(const unit of w.newborn){
   const norm=x=>Math.max(0,Math.min(2,Math.floor(x*3)))
   heat[norm((unit.x-left)/(right-left))+3*norm((top-unit.z)/(top-bottom))]++
  }
 }
 const boss=a.filter(w=>w.boss)
 return {s:i.s,n:a.length,px:top.n,pt:top.peakAt,sp:shot.shotPeak,sn:shot.n,st:shot.shotAt,shots:p.guns.length,over:a.filter(w=>w.overlap).length,maxover:p.top('overlap').overlap,
  stone,water,wall:worldWalls,deco,solid,ground,boss:boss.length,picks:p.choices.length,hits:a.reduce((s,w)=>s+w.hits.length,0),dash:a.reduce((s,w)=>s+w.dashes.length,0),unit:newUnits,heat}
}
if(Number.isInteger(part)){
 let n=0
 for(let idx=part;idx<items.length;idx+=count){
  records.push(measured(items[idx]))
  if(++n%160===0)console.log(n,'records',Math.round((Date.now()-start)/1000)+'s')
 }
 fs.writeFileSync(recordName(part),JSON.stringify(records))
 console.log(n,'done')
}else{
 const all=new Map()
 for(const f of fs.readdirSync(path.join(base,'logs')).filter(k=>/^measure-\d+\.json$/.test(k)))
  for(const r of JSON.parse(fs.readFileSync(path.join(base,'logs',f))))all.set(r.s,r)
 const byMode={}
 for(const i of items){
  const a=all.get(i.s)
  if(!a||a.heat.reduce((s,x)=>s+x,0)!==i.u)throw new Error(i.s)
  const row=byMode[i.m]??={counts:{},cells:new Array(9).fill(0),facts:{}}
  for(const [k,n]of Object.entries(a.unit))row.counts[k]=(row.counts[k]||0)+n
  for(let j=0;j<9;j++)row.cells[j]+=a.heat[j]
  delete a.unit;delete a.heat;delete a.s
  row.facts[i.s]=a
 }
 fs.mkdirSync(path.join(assets,'facts'),{recursive:true})
 for(const [mode,rows]of Object.entries(byMode))fs.writeFileSync(path.join(assets,'facts',mode+'.js'),'"use strict";window.Metrics='+JSON.stringify(rows)+';\n')
 console.log(Object.keys(byMode).length,'modes',all.size,'records')
}
