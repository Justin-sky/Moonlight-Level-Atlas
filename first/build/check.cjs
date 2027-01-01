const {chromium}=require('playwright-core')
const path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const here=path.resolve(__dirname,'../..')
;(async()=>{
 const browser=await chromium.launch({headless:true})
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  page.setDefaultTimeout(25000)
  page.on("console",m=>{if(m.type()==="error")console.error(m.text())})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
  const url=pathToFileURL(path.join(here,'first/index.html')).href
  await page.goto(url+'?chapter=121',{timeout:90000})
  await page.waitForFunction(()=>el('loading').hidden||el('loading').textContent.includes('失败'))
  assert.equal(await page.locator('a.brand').getAttribute('href'),'../index.html')
  const result=await page.evaluate(async()=>{
   const findings=[]
   if(catalog.chapters.length!==230)throw Error('Incomplete catalog')
   const check=(id,cond,msg)=>{if(!cond)throw new Error('chapter '+id+' '+msg)}
   for(const c of catalog.chapters){
    const id=c.id
    try{
     await openChapter(id)
     check(id,el('flow').getBoundingClientRect().left>=document.querySelector('.dark').getBoundingClientRect().right-1,'chart placement')
     check(id,el('loading').hidden,el('loading').textContent)
     check(id,activeChapter===id&&el('wave').length===c.waves,'count')
     check(id,el('flowHurt').disabled===(c.hits===0),'hit total')
     check(id,el('curve').getAttribute('aria-valuemax')==c.frames,'duration')
     check(id,el('flowStats').innerText.indexOf('NaN')<0,'pressure')
     const bars=el('pressureBars').children
     check(id,bars.length===c.waves&&el('safetyMap').getBoundingClientRect().bottom<el('curve').getBoundingClientRect().top,'pressure overview')
     if(el('play').disabled){
      check(id,el('heatSafe').textContent==='选择暂停'&&el('pressureScore').textContent==='—','event pause')
      el('wave').value=1
      el('wave').dispatchEvent(new Event('change'))
     }
     check(id,el('heatSafe').textContent.includes('%')&&el('pressureRun').textContent.includes('秒'),'safety and high run')
     check(id,el('pressureScore').textContent===el('flowStatus').textContent.split(' ')[1],'score sync')
     el('pressureDetails').open=true
     for(const bar of bars){
      const mean=parseFloat(bar.style.getPropertyValue('--mean')),peak=parseFloat(bar.style.getPropertyValue('--peak'))
      check(id,0<=mean&&mean<=peak&&peak<=100,'pressure column '+bar.dataset.pressure)
     }
     bars[c.waves-1].click()
     check(id,+el('wave').value===c.waves&&bars[c.waves-1].getAttribute('aria-pressed')==='true','pressure seek')
     el('flowPeak').click()
     check(id,!!el('board').querySelector('svg')&&el('flowClock').textContent.length,'map')
     if(c.hits){
      el('flowHurt').click()
      check(id,el('flowFactors').textContent.includes('受击'),'hit seek')
     }
     el('wave').value=c.waves
     el('wave').dispatchEvent(new Event('change'))
     document.querySelector('[data-range=part]').click()
     check(id,el('curve').getAttribute('aria-valuemax')==c.frames,'last part')
     document.querySelector('[data-range=wave]').click()
     el('scrub').value=el('scrub').max
     el('scrub').dispatchEvent(new Event('input'))
     check(id,el('curve').getAttribute('aria-valuenow')==c.frames,'last frame')
     check(id,el('title').textContent.length>0&&!document.querySelector('main').innerText.includes('undefined'),'text')
    }catch(e){findings.push(e.message)}
    if(findings.length>6)break
    if(id%20===0)console.info('tested',id)
   }
   return findings
  })
  console.log('findings',result)
  assert.deepEqual(result,[])
  console.log('All 230 chapters OK')
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
