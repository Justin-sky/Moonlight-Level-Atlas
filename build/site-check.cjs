'use strict'
// Run the same high-level checks through file:// and an optional hosted URL.
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const {pathToFileURL} = require('node:url')
const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright')
const root = process.env.ATLAS_URL || pathToFileURL(path.resolve(__dirname, '..') + path.sep).href
const remote = !root.startsWith('file:')
const quick = process.argv.includes('quick')
const report = {root: remote ? root : 'local', pages:0, axes:0, downloads:0, errors:[]}

async function main(){
 const browser = await chromium.launch({headless:true, executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--disable-background-networking','--disable-gpu']})
 const context = await browser.newContext({viewport:{width:1366,height:900},offline:!remote,acceptDownloads:true})
 const page = await context.newPage()
 page.setDefaultTimeout(45000)
 page.on('pageerror',e=>report.errors.push(e.message))
 page.on('response',r=>{
   if(r.status()>=400 && !r.url().endsWith('/favicon.ico'))report.errors.push(r.status()+' '+r.url())
 })
 page.on('requestfailed',r=>{
   const reason=r.failure()?.errorText
   if(reason!=='net::ERR_ABORTED')report.errors.push(reason+' '+r.url())
 })
 const visit=async name=>{
   const url=new URL(name,root).href
   const response=await page.goto(url,{waitUntil:'load'})
   if(remote)assert.equal(response?.status(),200,name)
   if(name.startsWith('first/')){
     await page.waitForFunction(()=>document.getElementById('rows')?.children.length===50)
   }else{
     await page.waitForFunction(()=>document.documentElement.dataset.ready,undefined,{polling:40})
     assert.equal(await page.evaluate(()=>document.documentElement.dataset.ready),'true',name)
   }
   const layout=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth])
   assert(layout[0]<=layout[1]+2,name+' horizontal overflow '+layout)
   report.pages++
 }
 const click=id=>page.locator('#'+id).evaluate(el=>el.click())
 const download=async id=>{
   const [d]=await Promise.all([page.waitForEvent('download'),click(id)])
   assert(d.suggestedFilename().endsWith('.csv'))
   const data=fs.readFileSync(await d.path(),'utf8')
   assert(data.trim().split(/\r?\n/).length>1)
   await d.delete()
   report.downloads++
 }
 try{
   await visit('index.html')
   assert.equal(await page.evaluate(()=>Atlas.items.length),4614)
   await page.locator('#modes [data-mode="normal"]').first().click()
   await page.fill('#q','月光森林')
   assert(await page.locator('[data-key="normal-1"]').count())
   await page.fill('#q','')
   await page.selectOption('#where','blocks')
   assert(await page.locator('[data-key="normal-3"]').count())
   await download('export')
   await click('reset')
   await page.locator('[data-pick="normal-1"]').first().evaluate(el=>el.click())
   await page.locator('[data-pick="normal-3"]').first().evaluate(el=>el.click())
   await click('compare')
   assert(await page.evaluate(()=>document.getElementById('diff').open))
   await click('close')
   console.log('catalog, search, terrain filter, CSV and comparison passed')
   await visit('levels/normal/1.html?wave=8&frame=1648#inspect')
   await page.evaluate(()=>{
     const $=id=>document.getElementById(id)
     if(!$('auto').checked)$('auto').click()
     if(+$('scrub').value!==1648)throw Error('unexpected playback position: '+$('scrub').value)
     if($('actor').options.length<2)throw Error('no trackable actors')
     $('track').click()
   })
   const snapshot=()=>page.evaluate(()=>({
     actor:document.getElementById('actor').value,
     pos:document.getElementById('actorState').textContent.match(/X .+$/)?.[0],
     frame:+document.getElementById('scrub').value
   }))
   const before=await snapshot()
   await page.waitForFunction(prev=>{
     const current=document.getElementById('actorState').textContent.match(/X .+$/)?.[0]
     return current && prev.pos && current!==prev.pos && +document.getElementById('scrub').value>prev.frame
   },before,{polling:30})
   await page.evaluate(()=>{const el=document.getElementById('play');if(el.textContent.includes('暂停'))el.click()})
   const after=await snapshot()
   assert.equal(after.actor,before.actor)
   assert.notEqual(after.pos,before.pos)
   console.log('enemy movement',before,after)
   report.movement={before,after}
   await click('formation')
   assert.equal(await page.getAttribute('#formation','aria-pressed'),'true')
   await click('animate')
   await click('plus')
   await click('minus')
   await click('expand')
   assert(await page.evaluate(()=>document.getElementById('zoom').open))
   await click('expand')
   await page.waitForFunction(()=>!document.getElementById('zoom').open)
   await visit('levels/normal/3.html?wave=1#inspect')
   await page.evaluate(()=>{
      const $=s=>document.getElementById(s)
      const field=$('field')
      const before=field.toDataURL()
      $('terrain').click()
      if(field.toDataURL()===before)throw Error('obstacles did not change')
      $('terrain').click()
      for(const id of ['decor','enemyFire','ownFire','tails','air']){$(id).click();$(id).click()}
   })
   await download('exportLand')
   await visit('levels/hard/1.html?wave=3')
   await visit('levels/gold/10002.html')
   await visit('modes/index.html')
   console.log('mainline, hard, shared replay and mode index passed')
   if(quick)return
   await visit('first/index.html?wave=8')
   await visit('formations/normal-3.html?wave=1#compare')
   await download('export')
   await visit('formations/gold-10002.html')
   await visit('formations/dark-10001.html')
   await visit('formations/normal-143.html?wave=31#compare')
   assert(await page.locator('.fallback').count())
   const keys=await page.evaluate(()=>Object.keys(Atlas.modes))
   assert.equal(keys.length,28)
   for(const width of [1280,360]){
     await page.setViewportSize({width,height:800})
     let stages=0
     for(const key of keys){
       await visit('modes/'+key+'.html')
       const result=await page.evaluate(()=>{
         const $=id=>document.getElementById(id)
         if(/\b(NaN|Infinity|undefined|null)\b/.test($('main').innerText))throw Error('bad field in overview')
         const a=$('axis')
         for(let k=0;k<a.options.length;k++){
            a.selectedIndex=k
            a.dispatchEvent(new Event('change',{bubbles:true}))
            const bar=$('bars').querySelector('g')
            if(!bar)throw Error('empty chart')
            bar.dispatchEvent(new MouseEvent('click',{bubbles:true}))
            if(!$('selectStage').value||!$('stage').querySelector('a').href.includes('/levels/'))throw Error('no link')
         }
         return [$('selectStage').options.length,a.options.length]
       })
       stages+=result[0]
       report.axes+=result[1]
     }
     assert.equal(stages,4614)
     console.log(width,'mode overview links',stages,'cumulative axes',report.axes)
   }
   for(const name of ['index.html','modes/index.html','levels/normal/1.html?wave=8','levels/hard/1.html?wave=3','formations/normal-3.html','first/index.html'])await visit(name)
 }finally{
   await browser.close()
   console.log(JSON.stringify(report))
   assert.deepEqual(report.errors,[])
 }
}
main().catch(e=>{console.error(e);process.exitCode=1})
