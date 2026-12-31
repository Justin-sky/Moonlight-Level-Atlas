'use strict'
// Validate the actual file:// payload and the decoding/segment code that the browser uses.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),cache=path.join(__dirname,'cache')
const engine=require('../assets/core.js')
const {decode}=require('../assets/codec.js')
global.window={}
require('../assets/catalog-data.js')
const atlas=window.Atlas
const inventory=JSON.parse(fs.readFileSync(path.join(cache,'inventory.json')))
const [part=0,total=1]=process.argv.slice(2).map(Number)
const records=[],errors=[],remarks={}
const logs=path.join(cache,'logs')
assert.equal(atlas.items.length,inventory.length)
const rows=inventory.filter((l,k)=>k%total===part)
const date=Date.now()
let slug
function note(key,data){
 const r=remarks[key]??={count:0,examples:[]}
 r.count++
 if(r.examples.length<5)r.examples.push([slug,data])
}
function check(l,i){
 const file=path.join(root,'levels',l.mode,l.slug.slice(l.mode.length+1)+'.html')
 const html=fs.readFileSync(file,'utf8')
 assert(html.includes('/codec.js')&&html.trimEnd().endsWith('</body></html>'))
 const spec=JSON.parse(/id="spec" type="application\/json">([^\n]+)<\/script>/.exec(html)[1])
 const packed=Buffer.from(/id="pack">([a-zA-Z0-9+/=]+)<\/script>/.exec(html)[1],'base64')
 const source=fs.readFileSync(path.join(cache,'web',slug+'.gz'))
 const shared=/src="\.\.\/\.\.\/assets\/shared\/([a-zA-Z0-9_-]+)\.js"/.exec(html)
 let bytes
 if(shared){
  const js=fs.readFileSync(path.join(root,'assets','shared',shared[1]+'.js'),'utf8')
  const encoded=JSON.parse(js.split('=',2).length?js.slice(js.indexOf('=')+1,js.lastIndexOf(';')):'')
  bytes=Buffer.concat([packed,zlib.gunzipSync(Buffer.from(encoded,'base64'))])
  assert(bytes.equals(zlib.gunzipSync(source)),'shared payload differs')
 }else{
  assert(packed.equals(source),'web bytes')
  bytes=zlib.gunzipSync(packed)
 }
 const data=decode(bytes),inf=data.info
 assert.equal(spec.slug,slug);assert.equal(inf.slug,slug);assert.equal(i.s,slug)
 assert.equal([inf.outcome,inf.frames,inf.kills,inf.damage].join('/'),l.expected)
 assert.equal(i.f,inf.frames);assert.equal(i.k,inf.kills);assert.equal(i.h,inf.damage)
 assert.equal(i.w,l.waves);assert.equal(data.defs.length,l.waves)
 assert.equal(inf.moved,i.v);assert.equal(inf.foes,i.u)
 assert.equal(inf.blocked,i.b);assert.equal(inf.peak,i.p)
 assert.equal(!!i.draw,!!data.match?.draw)
 if(l.mode==='guard')assert(data.objectives.length&&data.objectives[0].length===6)
 if(l.mode==='pvp')assert(data.match?.players>0&&data.match.state.length)
 if(inf.football)assert.equal(data.ball.length,inf.frames+1)
 assert.equal(data.results.at(-1)[1],inf.kills);assert.equal(data.results.at(-1)[2],inf.damage)
 for(const r of ['results','objectives','score'])for(let j=1;j<data[r].length;j++)assert(data[r][j][0]>=data[r][j-1][0])
 const p=engine.prepare(data),frames=inf.frames
 assert(p.active.length>0)
 assert.equal(p.hero.reduce((s,u)=>s+u.last-u.at+1,0),frames+1)
 assert.equal(p.segments.length,l.waves+inf.loops)
 assert.equal(p.segments[0].at,0)
 assert.equal(p.enemies.length,i.u);assert.equal(p.enemies.filter(u=>u.first>=0).length,i.v)
 assert.equal(p.units.reduce((s,u)=>s+u.seq.length/4,0),inf.samples)
 assert.equal(p.bullets.reduce((s,b)=>s+b.seq.length/2,0),inf.points)
 assert.equal(p.events.reduce((s,w)=>s+w.duration,0),frames)
 assert.equal(p.events.reduce((s,w)=>s+w.damage,0),inf.damage)
 assert.equal(p.events.reduce((s,w)=>s+w.kills,0),inf.kills)
 let regions=0,tiles=0,decor=0,water=0,stone=0,wall=0
 for(const g of Object.values(p.maps)){
  assert(g.width>0&&g.height>0&&g.metrics.w>0&&g.metrics.h>0)
  assert.equal(g.metrics.grid.length,g.width*g.height)
  for(const [x,y,w,h]of [...g.stones,...g.blocks,...g.water])assert(w>0&&h>0)
  regions+=g.metrics.regions;tiles+=g.metrics.zero;decor+=g.deco.length
  water+=g.water.length;stone+=g.stones.length;wall+=g.blocks.length
 }
 assert.equal(regions,i.b)
 let last=0,unknown=0,starts=0
 for(let j=0;j<p.segments.length;j++){
  const w=p.segments[j]
  assert.equal(w.d.n,w.n);assert(w.geo&&w.map,'unknown map '+w.map)
  assert(w.at>=0&&w.duration>=0&&w.last<=frames)
  assert(w.preview>=w.at&&w.preview<=w.last)
  if(w.exists) {
   assert.equal(w.at,last);last=w.until;starts+=w.appeared
   assert.equal(p.findTime(w.at),w)
   assert.equal(p.findTime(w.last),w)
   for(const [f]of engine.markers(w))assert(f>=w.at&&f<=w.last)
  }else if(w.blank&&w.kind==='未到达')unknown++
 }
 assert.equal(last,frames)
 if(starts!==inf.foes)note('births vs all',[starts,inf.foes])
 const counts=new Uint16Array(frames+1)
 for(let n=0;n<p.units.length;n++){
  const a=p.units[n]
  assert.equal(a.i,n);assert(a.at>=0&&a.last<=frames&&a.seq.length>0&&a.seq.length%4===0)
  const s=a.seq
  assert.equal(s[0],a.x);assert.equal(s[1],a.z)
  let first=-1,charge=-1,length=0
  for(let off=0,t=a.at;off<s.length;off+=4,t++){
   if(a.side===2&&s[off+3]>0)counts[t]++
   if(s[off+2]===4&&charge<0)charge=t
   if(off&&(s[off]!==s[off-4]||s[off+1]!==s[off-3])){
    if(first<0)first=t
    const x=s[off]-s[off-4],y=s[off+1]-s[off-3]
    length+=Math.sqrt(x*x+y*y)/100
   }
  }
  assert.equal(first,a.first);assert.equal(charge,a.charge)
  if(Math.abs(length-a.distance)>.00501)throw new Error('length mismatch')
 }
 for(const b of p.bullets){
  if(b.at<0||b.last>frames||b.seq.length<=0||b.seq.length%2!==0||b.owner>=p.units.length)throw Error('shot time or owner')
  if(b.seq[0]!==b.x||b.seq[1]!==b.z)throw Error('shot start')
 }
 const peak=Math.max(...counts)
 if(peak!==inf.peak)note('simulated vs captured peak',[peak,inf.peak])
 let different=0
 for(const w of p.active){
  let max=0
  for(let q=w.at;q<=w.last;q++)if(counts[q]>max)max=counts[q]
  if(max!==w.peak)different++
 }
 if(different)note('segment peak mismatch',different)
 return {s:slug,f:frames,w:l.waves,active:p.active.length,blank:p.segments.filter(w=>w.blank).length,unknown,k:inf.kills,units:p.units.length,foes:inf.foes,moved:inf.moved,samples:inf.samples,points:inf.points,shots:p.bullets.length,maps:inf.geometry.length,regions,tiles,decor,water,stone,wall,bytes:Buffer.byteLength(html)}
}
let n=0
for(let i=part;i<inventory.length;i+=total){
 const l=inventory[i];slug=l.slug
 try{records.push(check(l,atlas.items[i]))}
 catch(e){
  errors.push([slug,e.message.slice(0,300)])
  if(errors.length<=8)console.error(slug,e.stack.slice(0,600))
 }
 if(++n%100===0)console.log(n,rows.length,'errors',errors.length,Math.round((Date.now()-date)/1e3)+'s')
}
fs.writeFileSync(path.join(logs,'validation-'+part+'.json'),JSON.stringify({records,errors,remarks}))
console.log(n,rows.length,'errors',errors.length,'notes',JSON.stringify(Object.fromEntries(Object.entries(remarks).map(([k,v])=>[k,v.count]))),Math.round((Date.now()-date)/1e3)+'s')
if(errors.length)process.exitCode=1
