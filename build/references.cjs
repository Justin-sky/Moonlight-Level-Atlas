'use strict'
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib'),base=path.join(__dirname,'cache')
const inventory=JSON.parse(fs.readFileSync(path.join(base,'inventory.json')))
const records={}
for(const {slug} of inventory){
 const buf=z.gunzipSync(fs.readFileSync(path.join(base,'web',slug+'.gz')))
 const p=JSON.parse(buf.toString('utf8',8,8+buf.readUInt32BE(4)))
 const layouts=p.defs.filter(d=>d.pool.length>1&&!(p.info.chapterType===0&&[3,4,5,12].includes(d.type)))
 records[slug]={rows:p.defs.map(d=>d.id),labs:layouts.map(d=>d.n),kind:p.info.chapterType,solo:p.info.bossOnly,duel:p.info.opponent,extra:p.info.alternate,multi:p.info.party}
}
fs.writeFileSync(path.join(base,'definitions.json'),JSON.stringify(records))
console.log(inventory.length,'stages',Object.values(records).filter(r=>r.labs.length).length,'with alternative layouts')
