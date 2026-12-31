'use strict';
const UI=(()=>{
 const $=id=>document.getElementById(id), all=(q,where=document)=>Array.from(where.querySelectorAll(q))
 const escape=text=>String(text??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
 const {modes,items,stats}=Atlas, bySlug=new Map(items.map(i=>[i.s,i])),byMode={}
 for(const m of Object.keys(modes))byMode[m]=items.filter(i=>i.m===m)
 const fmt=n=>Number(n||0).toLocaleString('zh-CN')
 const pad=n=>String(n).padStart(2,'0')
 const ms=f=>pad(Math.floor(f/1800))+':'+pad(Math.floor(f/30)%60)
 const mode=i=>modes[i.m].name
 const isCampaign=i=>i.m==='normal'||i.m==='hard'
 const stage=i=>isCampaign(i)?`第 ${i.id} 关 · ${i.title}`:i.title
 const link=(i,root='')=>root+'levels/'+i.m+'/'+i.s.slice(i.m.length+1)+'.html'
 const unit=id=>Library.units[id]||{n:'单位 '+id}
 const title=id=>unit(id).n
 const icon=`<svg width="29" height="29" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M7 4Q28 4 28 25L8 24Z M4 28 27 5M20 6l7-1-1 7M3 23l1 5 5 1"/></svg>`
 const csv=(name,rows)=>{
  const cell=v=>'"'+String(v??'').replaceAll('"','""')+'"'
  const file=new Blob(['\ufeff',rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file);a.download=name+'.csv'
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),1200)
 }
 const groups=['主线','闯关','生存','首领','协作','对战']
 const options=(m)=>groups.map(g=>`<optgroup label="${g}">${Object.keys(modes).filter(k=>modes[k].group===g&&byMode[k].length).map(k=>`<option value="${k}" ${k===m?'selected':''}>${modes[k].name} · ${byMode[k].length}</option>`).join('')}</optgroup>`).join('')
 const urlState=(changes,hash=null)=>{
  const url=new URL(location.href)
  Object.entries(changes).forEach(([k,v])=>v==null||v===''?url.searchParams.delete(k):url.searchParams.set(k,v))
  if(hash!==null)url.hash=hash
  try{history.replaceState(null,'',url)}catch{}
 }
 const result=i=>i.ok?'通过':i.draw?'平局':'战败'
 const modeType=i=>i.m==='pvp'?(i.id===1000015?'足球对战':i.id===1000016?'组队争夺':'礼物争夺'):i.duel||modes[i.m].group==='对战'?(i.w===1?'单局对战':'分局对战'):i.solo||modes[i.m].group==='首领'?'限时计伤':i.kind===0?'逐房推进':i.kind===2?'计时增援':i.m==='activity'&&i.id===20011?'分路推进':i.m==='raid'?'分批增援':'逐波清场'
 const describe=i=>{
  if(i.m==='pvp'){
   if(i.id===1000015)return '球的位置决定双方下一步的移动方向。把时间轴拖到射门前后，观察控球方和防守方的站位变化。'
   if(i.id===1000016)return '争夺蛋糕会把不同队伍引向同一区域。留意人数占优的一方能否守住集中区域，以及另一方能否绕过障碍。'
   return '怪物与收集目标会把对手引到同一区域。比较从出生处到交火点的路线，再看双方会在哪些狭窄位置碰面。'
  }
  if(i.m==='activity'&&i.id===20011)return '三条路线各有自己的目标。把时间轴停在队伍换路时，观察不同方向的目标生命、箭矢与小幽灵的推进距离。'
  if(i.m==='raid'&&i.w===1)return '单个节点把压力放在首领本身。计时内观察射击间隔和玩家路线，核对躲避动作对累计伤害的影响。'
  return modes[i.m].logic
 }
 return {$,all,escape,fmt,pad,ms,groups,icon,csv,options,urlState,modes,items,bySlug,byMode,stats,mode,stage,link,unit,title,isCampaign,result,modeType,describe}
})()
