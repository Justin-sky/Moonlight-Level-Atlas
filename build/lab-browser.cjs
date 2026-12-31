'use strict'
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url')
const root=path.join(__dirname,'..'),base=path.join(root,'formations'),cache=path.join(__dirname,'cache')
const dir=path.join(cache,'lab-ui')
fs.mkdirSync(dir,{recursive:true})
const [shard=0,total=1]=process.argv.slice(2).map(Number)
const files=fs.readdirSync(path.join(cache,'jobs')).filter(f=>f.endsWith('.json')).map(f=>f.replace('.json','')).sort()
const time=Date.now()
async function check(){
 const $=s=>document.getElementById(s)
 const error=(msg)=>{throw Error(msg+' group '+$('choose').value)}
 if(document.documentElement.scrollWidth>innerWidth+2)error('page overflows')
 const manifest=JSON.parse($('manifest').textContent)
 let count=0,playable=0,blocked=0,fallback=0,staticOnly=0
 if($('choose').options.length!==manifest.groups.length)error('groups')
 for(const job of manifest.groups){
  const select=$('choose')
  select.value=String(job.n)
  await select.onchange({target:select})
  if($('compare').getAttribute('aria-busy')!=='false')error('loading')
  if($('rows').children.length!==job.num||$('choiceA').options.length!==job.num||$('choiceB').options.length!==job.num)error('count')
  if($('choiceA').value===$('choiceB').value||!$('choiceA').value||!$('choiceB').value)error('pair')
  if(/\b(undefined|Infinity|NaN|null)\b/.test($('compare').textContent))error('bad text')
  if(!$('arenaA').width||!$('arenaB').height||!$('statusA').textContent||!$('statusB').textContent)error('map')
  count+=job.num
  if(job.duration){
   if($('play').disabled)error('play disabled')
   $('stepForward').click()
   $('static').click()
   if($('static').getAttribute('aria-pressed')!=='true')error('spawn')
   $('moving').click()
   const bar=$('time');bar.value=bar.max;bar.oninput({target:bar})
   if(+$('time').value!==+$('time').max||!$('stepForward').disabled)error('seek')
   playable+=job.num
  }else{
   if(!$('play').disabled)error('unrecorded play')
   staticOnly+=job.num
  }
  if($('terrainA').textContent.indexOf('阻挡')>=0)blocked++
  const end=$('choiceB').options.length-1
  $('choiceB').value=String(end);$('choiceB').onchange({target:$('choiceB')})
  if(+$('choiceB').value!==end)error('last layout')
  if(document.querySelector('.fallback'))fallback++
 }
 return {count,groups:manifest.groups.length,playable,staticOnly,fallback,blocked}
}
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-background-networking','--disable-gpu']})
 const context=await browser.newContext({viewport:{width:1190,height:870},offline:true})
 let page,errors=[],done=0,skipped=0,failed=0,missing=0
 try{
  for(let k=shard;k<files.length;k+=total){
   const id=files[k],file=path.join(base,id+'.html'),record=path.join(dir,id+'.json')
   if(!fs.existsSync(file)){missing++;continue}
   const meta=JSON.parse(fs.readFileSync(path.join(cache,'lab-index',id+'.json')))
   if(fs.existsSync(record)&&fs.statSync(record).mtimeMs>Math.max(fs.statSync(file).mtimeMs,fs.statSync(path.join(root,'assets/lab.js')).mtimeMs)){
    // A terminated browser run can leave an incomplete cache entry behind.
    try{
     const saved=JSON.parse(fs.readFileSync(record))
     if(saved.id===id&&saved.count===meta.total&&saved.groups===meta.groups.length&&saved.playable+saved.staticOnly===meta.total){
      skipped++
      continue
     }
    }catch{}
   }
   try{
    if(!page||done%24===0){
     if(page)await page.close()
     page=await context.newPage()
     page.setDefaultTimeout(24000)
     page.on('pageerror',e=>errors.push(e.message))
    }
    errors=[]
    await page.goto(pathToFileURL(file).href,{waitUntil:'load'})
    await page.waitForFunction(()=>document.documentElement.dataset.ready,undefined,{polling:20})
    const summary=await page.evaluate(check)
    if(errors.length)throw Error(errors.join(','))
    if(summary.count!==meta.total)throw Error('total')
    const temporary=record+'.'+process.pid+'.tmp'
    fs.writeFileSync(temporary,JSON.stringify({id,...summary}),{flush:true})
    fs.renameSync(temporary,record)
    done++
    if(done%10===0)console.log(done,skipped,failed,(Date.now()-time)/1e3+'s')
   }catch(e){console.error(id,e.message.slice(0,380));failed++}
   if(failed>4&&!done)break
  }
 }finally{await browser.close()}
 console.log('new',done,'cached',skipped,'failed',failed,'pending',missing,(Date.now()-time)/1e3+'s')
 if(failed)process.exitCode=1
}
main().catch(e=>{console.error(e);process.exitCode=1})
