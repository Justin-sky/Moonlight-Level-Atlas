'use strict'
// Pass PLAYWRIGHT_PATH if Playwright is not installed in this Node workspace.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url')
const root=path.resolve(__dirname,'..'),logs=path.join(__dirname,'cache/logs')
global.window={};require('../assets/catalog-data.js')
const [idx=0,jobs=1]=process.argv.slice(2).map(Number)
const overview=process.argv.includes('overview')
const started=Date.now()
async function verify(i){
 const $=s=>document.getElementById(s)
 if(document.documentElement.dataset.ready!=='true')throw Error($('boot')?.textContent||'not ready')
 if(document.documentElement.scrollWidth>innerWidth+2)throw Error('horizontal scroll '+document.documentElement.scrollWidth)
 const issue=/\b(NaN|Infinity|undefined|null)\b/
 const step=$('wave')
 if(step.length!==i.w)throw Error('wrong wave count '+step.length)
 if(!$('field').width||!$('field').height)throw Error('missing map')
 if(issue.test(document.querySelector('main').textContent))throw Error('invalid value in default view')
 const controls=(name,value)=>{
  const el=$(name);el.value=String(value)
  el.dispatchEvent(new Event('change',{bubbles:true}))
 }
 const paint=$('field').getContext('2d')
 let check=0,running=0,unseen=0,samples=0
 for(let n=0;n<step.options.length;n++){
  controls('wave',n)
  if(step.selectedIndex!==n||!$('waveTitle').textContent||!$('mapTitle').textContent||!$('chapterTag').textContent)throw Error('wave '+n)
  if(issue.test($('inspect').textContent))throw Error('invalid data at wave '+(n+1)+' '+$('inspect').textContent.match(/.{0,20}\b(NaN|Infinity|undefined|null)\b.{0,20}/)?.[0])
  const active=!$('play').disabled
  if(active)running++
  else unseen++
  if(!check&&active){
   const range=$('scrub'),v=+range.value
   if(v<0||v>+range.max)throw Error('invalid time')
   $('formation').click()
   if($('formation').getAttribute('aria-pressed')!=='true')throw Error('static view')
   $('animate').click()
   if($('animate').getAttribute('aria-pressed')!=='true')throw Error('dynamic view')
   if($('actor').options.length>1){
    controls('actor',$('actor').options[1].value)
    if(!$('actorState').textContent||$('actorMeta').hidden)throw Error('unit cannot be selected')
    $('release').click()
   }
   check=1
  }
  samples++
 }
 if(!check)throw Error('no active wave')
 $('auto').click()
 const range=$('scrub')
 if(+range.max!==i.f)throw Error('stage length')
 for(const t of [0,Math.floor(i.f*.52),i.f]){
  range.value=String(t);range.dispatchEvent(new Event('input',{bubbles:true}))
  if(+range.value!==t||$('play').disabled)throw Error('seek '+t)
 }
 const photo=paint.getImageData(0,0,$('field').width,$('field').height).data
 let changed=0
 for(let i=0;i<photo.length;i+=68)if(photo[i]!==11||photo[i+1]!==39||photo[i+2]!==52)changed++
 if(changed<5)throw Error('empty map')
 return [samples,running,unseen]
}
async function run(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-background-networking','--disable-gpu','--disable-extensions','--no-first-run']})
 const context=await browser.newContext({viewport:{width:1280,height:900},offline:true})
 let page,errors=[]
 const fresh=async()=>{
  if(page)await page.close().catch(()=>{})
  page=await context.newPage()
  page.setDefaultTimeout(18000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,160))})
 }
 let list=window.Atlas.items.filter((i,k)=>k%jobs===idx)
 if(overview)list=[...new Set(list.map(i=>i.m))].map(m=>list.find(i=>i.m===m))
 const report={ok:[],failed:[],checked:0,played:0,static:0}
 const write=()=>fs.writeFileSync(path.join(logs,(overview?'check-types-':'browser-')+idx+'.json'),JSON.stringify(report))
 try{
  for(let k=0;k<list.length;k++){
   if(!page||k%85===0||page.isClosed())await fresh()
   const i=list[k],target=path.join(root,'levels',i.m,i.s.slice(i.m.length+1)+'.html')
   let success=false
   for(let attempt=0;attempt<2&&!success;attempt++){
    errors=[]
    try{
     await page.goto(pathToFileURL(target).href,{waitUntil:'load'})
     if(!await page.evaluate(()=>!!document.documentElement.dataset.ready))await page.waitForFunction(()=>document.documentElement.dataset.ready,undefined,{polling:15})
     const [all,yes,no]=await page.evaluate(verify,i)
     if(errors.length)throw Error(errors[0])
     report.ok.push(i.s);report.checked+=all;report.played+=yes;report.static+=no
     success=true
    }catch(e){
     if(!attempt)await fresh()
     else {
      report.failed.push([i.s,e.message.slice(0,260)])
      if(report.failed.length<16)console.error(i.s,e.message.slice(0,220))
     }
    }
   }
   if(k%20===19||k===list.length-1){
    write()
    console.log(k+1,list.length,'ok',report.ok.length,'errors',report.failed.length,'waves',report.checked,Math.round((Date.now()-started)/1000)+'s')
   }
   if(report.failed.length>=6&&!report.ok.length)throw Error('repeated page initialization failures')
  }
 }finally{
  await browser.close()
  write()
 }
 if(report.failed.length)process.exitCode=1
}
run().catch(e=>{console.error(e);process.exitCode=1})
