// Chapter 1 retains its annotated layout trials. All chapters share one player and chart.
const mode=modeNames[meta.mode]
const timed=meta.mode===2
const phaseSize=timed?10:10
const chapterName='第 '+meta.id+' 章 · '+meta.name
const phaseEnd=n=>Math.min(W.length,Math.ceil(n/phaseSize)*phaseSize)
const areaFor=w=>original?payload.terrain:catalog.maps[w.map]
const most=(rows,key)=>rows.reduce((a,b)=>a[key]>=b[key]?a:b)
const bosses=W.filter(w=>w.t===2)
const caption=(n,v)=>'第 '+n+' 波最高，'+v
function prepareChapter(){
 document.querySelector('.intro .tag').textContent='普通主线　/　第 '+meta.id+' 章　·　'+mode
 document.querySelector('.intro h1').textContent=meta.name
 document.querySelector('footer span').textContent=chapterName+'　·　离线分析'
 $('plot').setAttribute('aria-label','全章 '+W.length+' 波数据，选择一波查看详情')
 $('auto').parentNode.title='连播本章全部战斗帧，黄色刻度标出阶段战起点'
 if(original)return
 const peak=most(W,'count'),longest=most(W,'time')
 document.querySelector('.intro p').textContent=timed?'按时间推进刷怪，切换节点时保留仍在场的目标和弹道。':
  mode+' · '+new Set(W.filter(w=>w.key).map(w=>w.map)).size+' 张场地，'+bosses.length+' 场阶段战。'
 document.querySelector('.overview').innerHTML=[['总波次',W.length],['出场目标',fmt(meta.targets)],['演示击杀',fmt(meta.kills)],['演示用时',clock(meta.frames)]].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')
 for(const k of Object.keys(bars)){
  const w=most(W,k),bar=bars[k]
  const step=10**Math.max(0,Math.floor(Math.log10(w[k]))-1)
  bar.max=Math.ceil(w[k]/(step*2))*step*2
  bar.mid=bar.max/2
  bar.caption=caption(w.n,chartValue(w,k))
 }
 bars.count.caption='按新出场统计，'+bars.count.caption
 const jumps=new Map([[1,'开场'],[peak.n,'最多目标'],[longest.n,'最长战斗']])
 for(const w of bosses)if(!jumps.has(w.n))jumps.set(w.n,'阶段战')
 jumps.set(W.length,'终战')
 document.querySelector('.jumps').innerHTML='<span class="muted">看点</span>'+[...jumps].sort((a,b)=>a[0]-b[0]).map(([n,t])=>'<button data-go="'+n+'">'+pad(n)+' '+t+'</button>').join('')
 $('layoutctrl').hidden=true
 $('type').options[5].text='有上一波延续目标'
 $('type').options[6].text='发生受击'
 $('search').placeholder='搜怪物名、波次或布阵'
 document.querySelector('.tablehint>span').textContent='点击波号回看。生命和目标数只计本波新出场。'
 document.querySelectorAll('thead th')[2].textContent='新出场 / 事件'
 document.querySelectorAll('thead th')[5].textContent='回放记录'
 document.querySelector('[data-csv="1"]').textContent='出场坐标 CSV ↓'
 document.querySelector('[data-csv="2"]').textContent='行动记录 CSV ↓'
 document.querySelector('#chapters h2').textContent='分段回放'
 document.querySelector('#chapters .sectiontitle span').textContent='按每 10 波分段，点击查看段内压力峰值'
 const firstBoss=bosses[0]||W[0]
 document.querySelector('.presets').innerHTML=[[1,W.length,'首尾两波'],[firstBoss.n,W.length,'阶段战'],[peak.n,longest.n,'数量与用时']].map(([a,b,t])=>'<button data-pair="'+a+','+b+'">'+t+'</button>').join('')
 const methods=document.querySelector('.methods')
 while(methods.lastElementChild!==$('riskMethod'))methods.lastElementChild.remove()
 methods.insertAdjacentHTML('beforeend','<p><b>本章回放。</b>'+chapterName+'，'+mode+'，种子 '+meta.seed+'。读取本章记录的移动、选卡和出战配置，使用工程内的 LocalBattle 以每秒 30 帧重新演算。结算波次、帧数、击杀、生命、伤害和技能数与演示结果逐项核对。</p>'+
 '<p><b>统计范围。</b>目标首次出场时计入数量与最大生命。过场清除不算击杀。延续目标从本波起点开始显示，统计在本波内的位移和动作。仅显示每帧结算后仍在场的敌方飞行物。选卡暂停不计时，演示跳过的选择与下一波共享起点。</p>'+
 '<p><b>地图。</b>按每波对应的地图文件绘制边界、地格与静态障碍。场外来敌可切换「全景」查看。走位风险只按场地边界、敌人和敌弹估算，未模拟内部障碍绕行。角色名取自本地语言表，缺少名称时按模型文件名描述。编号见目标组成。</p>')
}
function chapterDetail(w){
 const part=pressureStatsFor(w)
 const stat=(k,v)=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>'
 $('waveTag').textContent='第 '+pad(w.n)+' 波　/　'+(w.key?mode:labels[w.t])+'　·　第 '+Math.ceil(w.n/10)+' 段'
 $('source').textContent=w.skip?'演示中跳过':'演示起点 '+clock(w.f)
 $('title').textContent=w.title
 $('text').textContent=w.key?w.desc+'本波持续 '+round(w.end-w.f)+' 秒。':'此处暂停战斗时钟，选择结束后进入下一波。'
 $('measure').innerHTML=w.key?stat('新出场',w.count)+stat('延续在场',w.tracks.length-w.count)+stat('峰值在场',w.peak)+stat('总生命',fmt(w.hp)):''
 $('measure').hidden=!w.key
 $('composition').innerHTML=w.key&&d.units.length?'<h3>目标组成</h3>'+d.units.map(id=>{
  const group=w.tracks.filter(a=>a.id===id),carry=group.filter(a=>a.prior).length
  return '<div class="unitline"><span><i class="mk '+actorShape(id)+'" style="--c:'+actorColor(id)+'"></i>'+U[id].name+' × '+group.length+'</span><span>新出场 '+(group.length-carry)+(carry?' · 延续 '+carry:'')+'</span><span>#'+id+'</span></div>'
 }).join(''):''
 $('motionNote').hidden=!part
 if(part)$('motionNote').innerHTML='<div class="motionTitle"><b>本波压力</b><span>均压 '+part.mean+'　适压率 '+part.fit+'%</span></div><p>峰值 '+defaultPressure[part.peak].value+'，出现在波内 '+round(part.peak-w.f)+' 秒。高压共 '+round(part.high)+' 秒。</p>'
 $('detail').innerHTML=w.key?'<div class="fact">地图 <b>'+w.map+'</b>　'+(timed?'计时节点 '+w.n:'布阵 '+w.layout)+'　任务 '+w.id+'</div>':'<button data-go="'+(w.n+1)+'">查看下一波 →</button>'
}
function pressureStatsFor(w){
 return w.key?pressureStats(defaultPressure,w.f,w.end):null
}
function summarizePhases(){
 const cards=[]
 for(let i=0;i<W.length;i+=10){
  const part=W.slice(i,i+10),last=part.at(-1)
  const stats=pressureStats(defaultPressure,part[0].f,last.end)
  const peak=part.find(w=>w.key&&stats.peak<=w.end)
  const targets=part.reduce((s,w)=>s+w.count,0)
  cards.push('<article class="panel"><div class="tag">'+pad(i+1)+' – '+pad(last.n)+' 波</div><h3>'+targets+' 个新目标</h3><div class="phaseinfo">均压 '+stats.mean+' · 受击 '+stats.hits.length+' 次</div><div class="phasebar"><i style="width:'+stats.fit+'%"></i></div><p>适压率 '+stats.fit+'%，高压共 '+round(stats.high)+' 秒。</p><button class="bosslink" data-frame="'+stats.peak+'">第 '+peak.n+' 波 · 峰值 '+defaultPressure[stats.peak].value+' ↗</button></article>')
 }
 $('phases').innerHTML=cards.join('')
 $('phases').style.setProperty('--columns',cards.length)
 $('phases').onclick=e=>{
  const f=+e.target.dataset.frame
  if(!f)return
  go(W.find(w=>w.key&&w.end>=f).n)
  seekFlow(f)
  $('flow').scrollIntoView({block:'start'})
 }
}
function exportChapter(index){
 const rows=[['章节,波次,任务,地图,布阵,新出场,延续,新目标总生命,起帧,结束帧,均压,适压率%,受击次数'],
  ['章节,波次,编号,角色ID,名称,横坐标X,纵坐标Z,出场帧,最大生命'],
  ['章节,波次,编号,角色ID,名称,延续目标,波内轨迹起帧,首次移动帧,首次冲锋帧,路程格,击杀帧']][index]
 for(const w of W){
  const p=pressureStatsFor(w)
  if(!index)rows.push([meta.id,w.n,w.id,w.map,w.layout,w.count,w.tracks.length-w.count,w.hp,w.f,w.end,p?.mean,p?.fit,w.hurt.length].join(','))
  else for(const a of w.tracks){
   const name='"'+U[a.id].name.replaceAll('"','""')+'"'
   const info=[meta.id,w.n,a.uid,a.id,name]
   if(index===1&&!a.prior)rows.push([...info,a.x/100,a.z/100,a.born,a.max].join(','))
   if(index===2)rows.push([...info,+a.prior,a.born,a.move,a.dash,a.dist,a.removed||!Number.isFinite(a.died)?'':a.died].join(','))
  }
 }
 return rows.join('\r\n')
}
