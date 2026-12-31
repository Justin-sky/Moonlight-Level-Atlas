'use strict';
(()=>{
const {$,all,escape:esc,fmt,ms,icon,csv,options,urlState,modes,items,bySlug,byMode,stats,mode,stage,link,title,unit,groups,isCampaign,result,modeType}=UI
const read=k=>new URL(location.href).searchParams.get(k)||''
const modeKeys=groups.flatMap(g=>Object.keys(modes).filter(k=>modes[k].group===g&&byMode[k].length))
const valid=m=>modeKeys.includes(m)?m:''
let current=valid(read('mode')),page=Number(read('page'))||1
let picked=[...new Set(read('compare').split(',').map(s=>bySlug.get(s)).filter(Boolean))].slice(0,2)
let filtered=[],pages=1
const size=20,metric=(k,v)=>`<div><dt>${k}</dt><dd>${v}</dd></div>`
const tag=(i,text=modeType(i))=>`<span class="tone ${i.kind===0?'blue':i.kind===2?'gold':modes[i.m].group==='对战'?'rose':''}">${text}</span>`
const flag=i=>`<span class="flag ${i.ok?'':'loss'}">${result(i)}</span>`
const total=(data,key)=>data.reduce((a,i)=>a+i[key],0)
const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s·]/g,'')
const ix=new Map()
function searchKey(i){
 if(ix.has(i))return ix.get(i)
 const terms=[mode(i),modes[i.m].group,stage(i),i.s,i.id,i.geo,...i.maps,modeType(i),i.room||'',...i.ids.map(n=>n+' '+title(n)+' '+(unit(n).m||''))]
 if(isCampaign(i))terms.push((i.m==='normal'?'普通':'困难')+i.id,'第'+i.id+'章')
 if(i.m==='tower')terms.push('第'+(i.id-11000)+'层','塔'+(i.id-11000))
 if(i.m==='jungle')terms.push('丛林'+(i.id-22000))
 const key=terms.map(norm).join('|')
 ix.set(i,key)
 return key
}
const features=[
 ['normal-1',8,1648,'追踪小怪走位','普通第 1 关 · 第 8 波','从出生到追击'],
 ['normal-3',1,41,'观察石块与通道','普通第 3 关 · 首个房间','4 处石块 · 6 个摆件'],
 ['normal-4',17,3964,'拆解增援叠加','普通第 4 关 · 第 17 段','42 个敌人同时在场'],
 ['guard-10001',10,6333,'守卫中央目标','守卫魔植 · 10001','第 10 段 · 72 个敌人']
]
$('brandIcon').innerHTML=icon
$('stats').innerHTML=[metric('玩法分类',modeKeys.length),metric('关卡与地图',fmt(items.length)),metric('配置段数',fmt(stats.waves)),metric('演算时长',fmt(Math.round(stats.frames/108000))+'<small>小时</small>')].join('')
$('features').innerHTML=features.filter(([s])=>bySlug.has(s)).map(([s,n,f,label,sub,note])=>
 `<a class="feature" href="${link(bySlug.get(s))}?wave=${n}&amp;frame=${f}#inspect"><div><small>${sub}</small><h3>${label} <span>↗</span></h3><span>${note}</span></div><img alt="" src="assets/${s}.svg"></a>`).join('')
$('scope').textContent=`本地清单共有普通主线 ${byMode.normal.length} 关、困难主线 ${byMode.hard.length} 关，以及 ${modeKeys.length-2} 类专项玩法的 ${fmt(items.length-byMode.normal.length-byMode.hard.length)} 个入口。对战同编号的不同地图分别统计。部分玩法共用战斗配置。本次记录含 ${fmt(items.filter(i=>i.ok).length)} 次通过、${fmt(items.filter(i=>!i.ok&&!i.draw).length)} 次战败和 ${items.filter(i=>i.draw).length} 次平局。`
const modeBtn=(m,name,list)=>`<button data-mode="${m}" aria-pressed="${m===current}"><span>${name}</span><span>${fmt(list.length)}</span></button>`
$('modes').innerHTML=modeBtn('','全部关卡',items)+groups.map(g=>{
 const keys=modeKeys.filter(k=>modes[k].group===g)
 return keys.length?`<h3>${g}</h3><div>${keys.map(k=>modeBtn(k,modes[k].name,byMode[k])).join('')}</div>`:''
}).join('')
$('mode').innerHTML='<option value="">全部玩法</option>'+options(current)
$('mode').value=current
$('type').innerHTML+=[...new Set(items.map(modeType))].map(t=>`<option>${t}</option>`).join('')
for(const id of ['q','type','where','sort']){const el=$(id);el.value=read(id);if(el.selectedIndex===-1)el.selectedIndex=0}
const conditions={plain:i=>!i.b,blocks:i=>i.b>0,loss:i=>!i.ok&&!i.draw,draw:i=>i.draw,pass:i=>i.ok,unseen:i=>i.seen<i.w,moving:i=>i.v>0}
function sync(){
 urlState({mode:current,q:$('q').value.trim(),type:$('type').value,where:$('where').value,sort:$('sort').value,page:page>1?page:'',compare:picked.map(i=>i.s).join(',')})
}
function setMode(m,reset=true){
 current=valid(m)
 $('mode').value=current
 if(reset)for(const id of ['q','type','where','sort'])$(id).value=''
 apply(true)
 if($('browse').getBoundingClientRect().top<0)$('browse').scrollIntoView()
}
function summary(list){
 $('overviewLink').href='modes/'+(current||'index')+'.html'
 $('overviewLink').textContent=current?'玩法分析 ↗':'玩法总览 ↗'
 $('heading').textContent=current?modes[current].name:'全部关卡'
 $('logic').textContent=current?modes[current].logic:'从玩法或关卡编号进入回放。选择两行「对比」，可跨玩法查看地形、敌方数量和战斗节奏的差异。'
 $('total').textContent=fmt(list.length)+' 个入口'
 all('[data-mode]').forEach(e=>e.setAttribute('aria-pressed',e.dataset.mode===current))
 const pick=$('modes').querySelector('[aria-pressed=true]')
 if(pick){const panel=$('modes'),pos=pick.getBoundingClientRect(),view=panel.getBoundingClientRect()
  if(pos.bottom>view.bottom-10||pos.top<view.top+8)panel.scrollTop+=pos.top-view.top-view.height*.4}
 $('insight').hidden=!current
 if(!current)return
 const peak=list.reduce((a,b)=>a.p>=b.p?a:b)
 const times=list.map(i=>i.f).sort((a,b)=>a-b)
 const mid=times.length/2,median=times.length%2?times[Math.floor(mid)]:(times[mid-1]+times[mid])/2
 $('insight').innerHTML=`<span>关内段数合计 <b>${fmt(total(list,'w'))}</b></span><span>用时中位数 <b>${ms(median)}</b></span><span>含内部阻挡 <b>${fmt(list.filter(i=>i.b).length)}</b> 关</span><a href="${link(peak)}#design">在场峰值最高 <b>${peak.p}</b> ↗</a>`
}
function apply(reset=false){
 if(reset)page=1
 const list=current?byMode[current]:items
 summary(list)
 const tokens=$('q').value.trim().split(/\s+/).map(norm).filter(Boolean),type=$('type').value,fn=conditions[$('where').value],sort=$('sort').value
 filtered=list.filter(i=>(!type||modeType(i)===type)&&(!fn||fn(i))&&tokens.every(t=>searchKey(i).includes(t)))
 if(sort)filtered.sort((a,b)=>sort==='quick'?a.f-b.f:b[sort]-a[sort])
 else if(tokens.length===1&&/^\d+$/.test(tokens[0])){
  const n=Number(tokens[0]),rank=i=>i.id===n?0:i.m==='tower'&&i.id===n+11000||i.m==='jungle'&&i.id===n+22000?1:2
  filtered.sort((a,b)=>rank(a)-rank(b))
 }
 pages=Math.max(1,Math.ceil(filtered.length/size))
 pageTo(page)
}
const levelName=i=>`<a href="${link(i)}" class="levelName">${esc(stage(i))}</a>`
function row(i){
 const active=picked.includes(i)
 return `<tr data-key="${i.s}" class="${active?'current':''}">
 <td>${levelName(i)}<small>${mode(i)}　${esc(i.geo)}${i.b?' <span class="obst" title="石块、水域或阻挡区域">▦ 有阻挡</span>':''}</small></td>
 <td>${tag(i)}</td><td>${fmt(i.w)}</td>
 <td><div class="peak"><span>${fmt(i.p)}</span><i style="--p:${Math.min(100,Math.round(Math.sqrt(i.p/72)*100))}%"></i></div></td>
 <td>${fmt(i.k)}</td><td>${ms(i.f)}</td><td>${flag(i)}</td>
 <td><button title="${active?'取消对比':'加入关卡对比'}" aria-pressed="${active}" aria-label="${esc(mode(i)+stage(i))}加入对比" data-pick="${i.s}" ${picked.length===2&&!active?'disabled':''}>${active?'已选':'＋'}</button></td></tr>`
}
function pageTo(n,scroll=false){
 page=Math.min(pages,Math.max(1,Math.floor(n)||1))
 const start=(page-1)*size,end=Math.min(start+size,filtered.length)
 $('found').textContent=filtered.length?`共 ${fmt(filtered.length)} 个结果　显示 ${fmt(start+1)} – ${fmt(end)}`:'没有匹配结果'
 $('export').disabled=!filtered.length
 $('empty').hidden=!!filtered.length
 $('results').innerHTML=filtered.slice(start,end).map(row).join('')
 const step=(n,t)=>`<button data-page="${n}" ${n<1||n>pages?'disabled':''}>${t}</button>`
 const prev=step(page-1,'‹ 上一页'),next=step(page+1,'下一页 ›')
 $('pagerTop').hidden=$('pager').hidden=pages===1
 $('pagerTop').innerHTML=`${prev}<span>${page} / ${pages}</span>${next}`
 $('pager').innerHTML=`<div class="cluster">${step(1,'首页')}${prev}${next}${step(pages,'末页')}</div>
 <form id="goPage" class="cluster"><span>第</span><input type="number" id="pageNo" aria-label="页码" min="1" max="${pages}" value="${page}"> / ${pages} 页<button>跳转</button></form>`
 $('goPage').onsubmit=e=>{e.preventDefault();pageTo(+$('pageNo').value,true)}
 sync()
 if(scroll)$('selection').scrollIntoView({block:'start'})
}
function compare(){
 if(picked.length!==2)return
 const [a,b]=picked
 const cell=(label,fn)=>`<tr><th>${label}</th>${picked.map(i=>`<td>${fn(i)}</td>`).join('')}</tr>`
 const m=(label,k)=>cell(label,i=>fmt(i[k]))
 const unitList=i=>i.ids.length?i.ids.slice(0,7).map(n=>esc(title(n))).join('、')+(i.ids.length>7?' 等 '+i.ids.length+' 种':''):'—'
 const diff=(l,r,unit='')=>r===l?'相同':(r>l?'多 ':'少 ')+fmt(Math.abs(l-r))+unit
 $('diffBody').innerHTML=`<p class="contrast">与左侧相比，右侧的敌方在场峰值${diff(a.p,b.p,' 个')}，配置段数${diff(a.w,b.w,' 段')}，内部阻挡区域${diff(a.b,b.b,' 处')}。</p>
 <div class="tablebox"><table>${cell('关卡',i=>levelName(i)+'<small>'+mode(i)+'</small>')}
 ${cell('规则',i=>tag(i))}${cell('主要地图',i=>esc(i.geo))}${cell('独立地图',i=>i.maps.length+' 张')}
 ${m('内部阻挡','b')}${cell('已到达 / 配置',i=>i.seen+' / '+i.w)}
 ${m('敌方轨迹','u')}${m('有位移轨迹','v')}${m('同时在场峰值','p')}
 ${cell('敌方种类',unitList)}${m('击杀','k')}${m('伤害','h')}
 ${cell('演算用时',i=>ms(i.f))}${cell('结算',flag)}
 ${cell('回放',i=>`<a href="${link(i)}#inspect">查看走位 ↗</a>`)}</table></div>`
 $('diff').showModal()
 urlState({diff:1})
}
function selection(){
 $('tray').hidden=!picked.length
 document.body.classList.toggle('picking',picked.length>0)
 $('picks').innerHTML=picked.map(i=>`<button data-pick="${i.s}" title="移出对比">${esc((isCampaign(i)?mode(i)+' ':'')+stage(i))} ×</button>`).join('')+(picked.length===1?'<small>再选一关</small>':'')
 $('compare').textContent=picked.length?`对比 ${picked.length} / 2`:'关卡对比'
 $('openDiff').disabled=$('compare').disabled=picked.length!==2
}
function toggle(s){
 const i=bySlug.get(s)
 if(!i)return
 if(picked.includes(i))picked=picked.filter(v=>v!==i)
 else if(picked.length<2)picked.push(i)
 selection();pageTo(page)
}
document.addEventListener('click',e=>{
 const t=e.target.closest('button, a, tr')
 if(!t)return
 if(t.hasAttribute('data-mode'))setMode(t.dataset.mode)
 else if(t.dataset.page)pageTo(Number(t.dataset.page),true)
 else if(t.dataset.pick)toggle(t.dataset.pick)
 else if(t.dataset.key&&!window.getSelection()?.toString()){
  const link=t.querySelector('.levelName')
  if(e.metaKey||e.ctrlKey)window.open(link.href,'_blank','noopener')
  else location.href=link.href
 }
})
$('mode').onchange=e=>setMode(e.target.value)
$('q').oninput=()=>apply(true)
for(const id of ['type','where','sort'])$(id).onchange=()=>apply(true)
$('reset').onclick=()=>setMode(current)
$('clear').onclick=()=>setMode('')
$('remove').onclick=()=>{picked=[];selection();pageTo(page)}
$('compare').onclick=$('openDiff').onclick=compare
$('close').onclick=()=>$('diff').close()
$('diff').onclose=()=>urlState({diff:null})
$('export').onclick=()=>csv((modes[current]?.name||'全部玩法')+'-关卡筛选',[['玩法','编号','关卡','地图','规则','配置段','已到达','内部阻挡','敌方轨迹','有位移','在场峰值','击杀','伤害','用时秒','结算','页面'],...filtered.map(i=>[mode(i),i.id,stage(i),i.geo,modeType(i),i.w,i.seen,i.b,i.u,i.v,i.p,i.k,i.h,(i.f/30).toFixed(2),result(i),link(i)])])
function showSite(){
 if(location.hash==='#method')$('method').open=true
 if(['#method','#browse','#top'].includes(location.hash))$(location.hash.slice(1)).scrollIntoView({block:'start'})
}
window.addEventListener('hashchange',showSite)
apply()
selection()
showSite()
if(read('diff')==='1'&&picked.length===2)compare()
document.documentElement.dataset.ready='true'
})()
