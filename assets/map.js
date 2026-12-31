'use strict';
const Field=(()=>{
 const palette=['#ffc367','#beb0ff','#77d6ff','#aff088','#f7a9df','#ef985e','#9ebafb','#eceb7d','#7ce3df','#f3ac9d']
 const teal='#74f4d2',friend='#4cc0ff',boss='#ff829c'
 const color=(w,id,isBoss=false)=>isBoss?boss:palette[Math.max(0,w.colors.indexOf(id))%palette.length]
 const kind=(w,id)=>Math.max(0,w.colors.indexOf(id))%4
 const subject=(w,a)=>a.side===0?teal:a.side===1?friend:color(w,a.unit,a.boss)
 const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
 const TAU=Math.PI*2
 function circle(c,x,y,r){c.beginPath();c.arc(x,y,Math.max(.1,r),0,TAU)}
 function path(c,pts){
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()
 }
 function unitShape(c,x,y,r,k){
  if(k===3){path(c,[[x,y-r*1.2],[x+r*1.12,y+r*.85],[x-r*1.12,y+r*.85]])}
  else if(k===1)path(c,[[x,y-r*1.24],[x+r*1.24,y],[x,y+r*1.24],[x-r*1.24,y]])
  else if(k===2){c.beginPath();c.rect(x-r*.9,y-r*.9,r*1.8,r*1.8)}
  else circle(c,x,y,r)
 }
 function symbol(c,x,y,r,k,col,solid=true,elite=false){
  unitShape(c,x,y,r,elite?1:k)
  c.lineWidth=solid?1.02:1.65;c.fillStyle=solid?col:'#0f303d';c.strokeStyle=solid?'#08232e':col;c.fill();c.stroke()
  if(elite){circle(c,x,y,r*1.52);c.strokeStyle=col;c.lineWidth=1.35;c.stroke()}
 }
 function line(c,x,y,a,b,col,width=1){
  c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
 }
 function stone(c,x,y,w,h,s){
  c.fillStyle='#303f4b';c.fillRect(x,y,w,h)
  const inset=Math.min(w*.1,h*.1,s*.12),a=x+inset,b=y+inset,r=x+w-inset,d=y+h-inset
  const cut=Math.min((r-a)*.2,(d-b)*.2,s*.3)
  c.fillStyle='#917f69';path(c,[[a+cut,b],[r-cut,b],[r,b+cut],[r,d-cut],[r-cut,d],[a+cut,d],[a,d-cut],[a,b+cut]]);c.fill()
  c.fillStyle='#635955';path(c,[[a,d-cut],[r,d-cut*2],[r,d-cut],[r-cut,d],[a+cut,d]]);c.fill()
  c.fillStyle='#c1ad89';path(c,[[a,b+cut],[a+cut,b],[r-cut,b],[r,b+cut],[a+cut,b+cut],[a,b+cut*2]]);c.fill()
  if(s>=11)line(c,a+cut*1.5,b+cut*1.5,(a+r)*.5,b+cut*1.5,'#dbc69a',Math.max(1,s*.075))
 }
 class Arena{
  constructor(canvas,mini=false){
   this.canvas=canvas;this.mini=mini;this.ctx=canvas.getContext('2d',{alpha:false})
   this.back=document.createElement('canvas');this.points=[];this.key=''
  }
  layout(w,settings){
   const {canvas,back,ctx:c,mini}=this
   const rect=canvas.getBoundingClientRect(),width=Math.max(1,Math.round(rect.width)),height=Math.max(1,Math.round(rect.height))
   const scale=Math.min(2,window.devicePixelRatio||1)
   const g=w.geo,b=g.metrics
   const key=[width,height,scale,!!settings.terrain,!!settings.decor,!!settings.air].join('|')
   if(this.key===key&&this.geo===g)return
   this.key=key;this.geo=g
   canvas.width=back.width=Math.round(width*scale);canvas.height=back.height=Math.round(height*scale)
   const box=g.air&&settings.air?g.sky:b
   const left=Math.min(b.left,box[0]??b.left),right=Math.max(b.right,box[2]??b.right)
   const top=Math.max(b.top,box[1]??b.top),bottom=Math.min(b.bottom,box[3]??b.bottom)
   const s=Math.min((width-(mini?18:67))*100/(right-left),(height-(mini?18:50))*100/(top-bottom))
   const step=this.step=Math.max(.35,s)
   const cx=width*.5+(mini?0:7),cy=height*.5+(mini?0:4)
   const X=this.X=x=>cx+(x-(right+left)*.5)*step/100
   const Y=this.Y=z=>cy-(z-(top+bottom)*.5)*step/100
   this.width=width;this.height=height;this.scale=scale
   const a=back.getContext('2d',{alpha:false})
   a.setTransform(scale,0,0,scale,0,0)
   a.fillStyle='#0b2734';a.fillRect(0,0,width,height)
   const x=X(b.left),y=Y(b.top),gw=step*b.w,gh=step*b.h
   this.rect={x,y,gw,gh}
   if(g.air&&settings.air){
    a.strokeStyle='#699bc0';a.lineWidth=1.45;a.setLineDash([5,4])
    a.fillStyle='#102c40';a.fillRect(X(left),Y(top),X(right)-X(left),Y(bottom)-Y(top));a.strokeRect(X(left),Y(top),X(right)-X(left),Y(bottom)-Y(top));a.setLineDash([])
   }
   a.fillStyle='#123844';a.fillRect(x,y,gw,gh)
   a.save();a.beginPath();a.rect(x,y,gw,gh);a.clip()
   const ox=X(g.origin[0]),oy=Y(g.origin[1]),gx=u=>ox+u*step,gy=v=>oy+v*step
   const land=settings.terrain
   if(land){
    const shades=['#394751','#133946','#193f4e','#153f4d','#163e48','#16414d','#1b4350','#1a434a','#20474d','#123746','#244851','#17404b','#1b3d4c']
    for(let j=0;j<g.height;j++)for(let i=0;i<g.width;i++){
     const k=b.grid.charCodeAt(j*g.width+i)
     if(k===1)continue
     a.fillStyle=shades[k]||shades[1];a.fillRect(gx(i),gy(j),step+.5,step+.5)
    }
   }
   if(step>4&&!mini){
    for(let i=0;i<=g.width;i++)line(a,gx(i),y,gx(i),y+gh,'#89b6c022',.7)
    for(let j=0;j<=g.height;j++)line(a,x,gy(j),x+gw,gy(j),'#89b6c022',.7)
   }
   a.setLineDash([3,4])
   line(a,X(0),y,X(0),y+gh,'#7faab477',1)
   line(a,x,Y(0),x+gw,Y(0),'#7faab477',1)
   a.setLineDash([])
   if(land){
    for(const [i,j,u,v] of g.water){
     const px=gx(i),py=gy(j),ww=step*u,hh=step*v
     a.save();a.beginPath();a.rect(px,py,ww,hh);a.clip()
     a.fillStyle='#185b79';a.fillRect(px,py,ww,hh)
     const period=Math.max(6,step*.9)
     for(let dy=period*.32;dy<hh+2;dy+=period*.62){
      a.beginPath();a.moveTo(px,py+dy)
      for(let dx=0;dx<=ww;dx+=period)a.bezierCurveTo(px+dx+period*.25,py+dy-period*.22,px+dx+period*.75,py+dy+period*.22,px+dx+period,py+dy)
      a.lineWidth=1;a.strokeStyle='#59afceaa';a.stroke()
     }
     a.restore();a.strokeStyle='#589abb';a.lineWidth=1;a.strokeRect(px+.4,py+.4,ww-.8,hh-.8)
    }
    for(const [i,j,u,v]of g.stones){
     for(let k=0;k<u;k++)for(let n=0;n<v;n++)stone(a,gx(i+k),gy(j+n),step,step,step)
     a.strokeStyle='#e0c896';a.lineWidth=Math.max(.7,Math.min(step*.1,1.35));a.strokeRect(gx(i),gy(j),step*u,step*v)
    }
    for(const [i,j,u,v]of g.blocks){
     const px=gx(i),py=gy(j),ww=step*u,hh=step*v
     a.save();a.beginPath();a.rect(px,py,ww,hh);a.clip()
     a.fillStyle='#724f4d';a.fillRect(px,py,ww,hh)
     for(let k=-hh;k<ww;k+=Math.max(4,step*.52))line(a,px+k,py+hh,px+k+hh,py,'#d7997488',1.6)
     a.restore();a.strokeStyle='#e8a884';a.lineWidth=1.1;a.strokeRect(px,py,ww,hh)
    }
    if(settings.decor){
     for(const [id,sx,sz,u,v]of g.deco){
      const tx=X(sx),ty=Y(sz),size=Math.min(3.5,step*.21)
      a.strokeStyle='#c4d8c2aa';a.lineWidth=.9;a.setLineDash([2.4,2.4]);a.strokeRect(tx+1,ty+1,Math.max(1,u*step-2),Math.max(1,v*step-2));a.setLineDash([])
      a.fillStyle='#d5e3b2';a.fillRect(tx+1,ty+1,size,size)
     }
     for(const [,sx,sz]of g.items)symbol(a,X(sx),Y(sz),3,2,'#bbded0',false)
    }
   }
   a.restore()
   a.strokeStyle=land?'#4f7077':'#57828b';a.lineWidth=mini?2:Math.min(8,step*.5);a.strokeRect(x,y,gw,gh)
   if(!mini&&land){
    a.strokeStyle='#98ac9e';a.lineWidth=Math.min(5,step*.3);a.setLineDash([Math.max(4,step-.95),1.1]);a.strokeRect(x,y,gw,gh);a.setLineDash([])
   }
   a.lineWidth=1.2;a.strokeStyle='#e1ca98';a.strokeRect(x,y,gw,gh)
   if(!mini){
    a.font='11px "Segoe UI", sans-serif';a.fillStyle='#a5c1c7'
    const by=step<3?20:step<7?10:step<13?5:step<20?4:2
    const interval=by*100
    a.textAlign='right';a.textBaseline='middle'
    for(let z=Math.ceil(b.bottom/interval)*interval;z<=b.top;z+=interval)a.fillText(String(z/100),x-9,Y(z))
    a.textAlign='center';a.textBaseline='bottom'
    for(let u=Math.ceil(b.left/interval)*interval;u<=b.right;u+=interval)a.fillText(String(u/100),X(u),y-7)
    a.fillStyle='#93b4bb';a.fillText('X',x+gw+14,y-7);a.fillText('Z',x-16,y+gh+20)
   }
   c.setTransform(scale,0,0,scale,0,0)
  }
  coordinate(e){
   const b=this.canvas.getBoundingClientRect(),dx=e.clientX-b.left,dy=e.clientY-b.top
   return {dx,dy,x:(dx-this.X(0))/this.step,z:(this.Y(0)-dy)/this.step}
  }
  nearest(e){
   const {dx,dy}=this.coordinate(e)
   let found=null,d=e.pointerType==='touch'?21:10
   for(const p of this.points){
    const delta=Math.hypot(dx-p.x,dy-p.y)
    if(delta<=d){found=p;d=delta}
   }
   return found
  }
  ground(e){
   const {x,z}=this.coordinate(e),g=this.geo,b=g.metrics
   const i=Math.floor(x-g.origin[0]/100),j=Math.floor(g.origin[1]/100-z)
   if(i<0||j<0||i>=g.width||j>=g.height)return ''
   const contains=([u,v,w,h])=>i>=u&&i<u+w&&j>=v&&j<v+h
   const kind=g.stones.some(contains)?'石块':g.water.some(contains)?'水域':g.blocks.some(contains)?'静态阻挡':!b.grid.charCodeAt(j*g.width+i)?'不可通行':'可通行'
   return `${kind}　X ${x.toFixed(1)}　Z ${z.toFixed(1)}`
  }
  trace(a,start,end,col,alpha,width,dash=false){
   const u=Math.max(a.at,start),v=Math.min(a.last,end)
   if(v<=u)return
   const c=this.ctx,d=a.seq
   c.save();c.strokeStyle=col;c.lineWidth=width;c.globalAlpha=alpha;c.lineJoin='round';c.lineCap='round'
   if(dash)c.setLineDash([3.5,4])
   c.beginPath()
   let lastX=Infinity,lastZ=Infinity
   for(let t=u;t<=v;t++){
    let pos=4*(t-a.at),x=d[pos],z=d[pos+1]
    if(x===lastX&&z===lastZ)continue
    if(t===u)c.moveTo(this.X(x),this.Y(z))
    else c.lineTo(this.X(x),this.Y(z))
    lastX=x;lastZ=z
   }
   c.stroke();c.restore()
  }
  draw(p,w,f,options={}){
   const opt={terrain:true,decor:true,air:true,user:true,tails:true,enemyFire:true,ownFire:false,spawn:false,focus:null,reach:false,...options}
   const c=this.ctx,mini=this.mini
   this.layout(w,opt)
   const {X,Y,step:s,width,height}=this
   const scale=this.scale
   c.setTransform(1,0,0,1,0,0);c.drawImage(this.back,0,0);c.setTransform(scale,0,0,scale,0,0)
   this.points=[]
   const focus=opt.focus
   const R=mini?clamp(s*.31,1.75,3.1):clamp(s*.36,3.8,8)
   const size=(a)=>a.boss?R*1.44:a.side===0?R*1.28:a.side===1?R*1.04:R
   if(p.info.mode==='guard'){
    circle(c,X(0),Y(0),R*1.7);c.strokeStyle='#c0dd81';c.fillStyle='#37895e';c.fill();c.stroke()
    c.fillStyle='#ddf2ba';path(c,[[X(0),Y(0)-R],[X(0)+R*.75,Y(0)],[X(0),Y(0)+R],[X(0)-R*.75,Y(0)]]);c.fill()
   }
   if(p.info.brawl&&p.match){
    for(const [x,z] of p.match.deposits){
     const h=Math.max(4,s*.8)
     c.strokeStyle='#83f2db';c.fillStyle='#51caaa48';c.lineWidth=1.5
     c.fillRect(X(x)-h,Y(z)-h,h*2,h*2);c.strokeRect(X(x)-h,Y(z)-h,h*2,h*2)
     line(c,X(x)-h*.45,Y(z),X(x)+h*.45,Y(z),'#bdffef',1.7)
     line(c,X(x),Y(z)-h*.45,X(x),Y(z)+h*.45,'#bdffef',1.7)
    }
    if(!opt.spawn)for(const d of p.match.drops){
     if(f<d.at||f>d.until)continue
     const [,x=d.x,z=d.z]=Engine.atTime(d.changes,f)
     const px=X(x),py=Y(z),r=R*.82
     c.fillStyle='#ffce69';c.strokeStyle='#743f19';c.lineWidth=.85
     path(c,[[px,py-r],[px+r,py],[px,py+r],[px-r,py]]);c.fill();c.stroke()
    }
   }
   if(opt.spawn||!w.exists){
    const people=w.newborn.length?w.newborn:w.plan.map(([unit,x,z])=>({unit,x,z,side:2,boss:0}))
    for(const a of people){
     const x=X(a.x),y=Y(a.z),r=size(a)
     symbol(c,x,y,r,kind(w,a.unit),subject(w,a),true,a.boss)
     this.points.push({x,y,a})
    }
    if(people.length===0&&!mini)this.banner(w.exists?'本段没有新目标':w.blank?'本局未进入':'选择事件')
    return
   }
   if(opt.user){
    for(const a of w.heroes){
     this.trace(a,w.at,w.last,teal,.3,1.7,true)
     this.trace(a,w.at,f,teal,.75,2)
    }
   }
   if(opt.enemyFire||opt.ownFire)for(const [a,b,x,z,r,side]of w.areas){
    if(a>f||b<f||(side===2?!opt.enemyFire:!opt.ownFire))continue
    circle(c,X(x),Y(z),r*s/100);c.fillStyle=side===2?'#fe85661f':'#56eebb13';c.fill();c.strokeStyle=side===2?'#ff947aaa':'#78f7d689';c.lineWidth=1.4;c.stroke()
   }
   if(opt.enemyFire||opt.ownFire)for(const shot of w.bullets){
    if(f<shot.at||f>shot.last||(shot.side===2?!opt.enemyFire:!opt.ownFire))continue
    const j=(f-shot.at)*2,x=X(shot.seq[j]),y=Y(shot.seq[j+1])
    const enemy=shot.side===2
    if(j)line(c,X(shot.seq[j-2]),Y(shot.seq[j-1]),x,y,enemy?'#ff967691':'#99edd877',1.3)
    circle(c,x,y,clamp(s*.132,1.3,2.65));c.fillStyle=enemy?'#ff8a6a':'#9cf8dc';c.fill()
   }
   if(focus){
    const col=subject(w,focus)
    this.trace(focus,w.at,w.last,col,.95,2.2,true)
    this.trace(focus,w.at,f,col,.94,2.4)
    if(focus.at>=w.at)symbol(c,X(focus.x),Y(focus.z),3,0,col,false)
    if(opt.reach&&focus.range>0&&Engine.alive(focus,f)){
     const t=Engine.point(focus,f)
     c.save();c.beginPath();const r=this.rect;c.rect(r.x,r.y,r.gw,r.gh);c.clip()
     circle(c,X(t.x),Y(t.z),focus.range/100*s)
     c.fillStyle='#ffc47010';c.fill();c.strokeStyle=col;c.lineWidth=1.2;c.setLineDash([5,6]);c.stroke();c.restore()
    }
   }
   for(const [,id,start,born,x,z]of w.warn){
    if(start>f||born<=f)continue
    symbol(c,X(x),Y(z),R,kind(w,id),color(w,id),false)
   }
   const drawUnit=a=>{
    if(!Engine.alive(a,f))return
    const index=(f-a.at)*4,t=a.seq,x=X(t[index]),y=Y(t[index+1]),act=t[index+2]
    const r=size(a),col=subject(w,a)
    const hero=a.side===0
    if(a.side===2&&opt.tails&&a!==focus&&a.first>=0&&a.first<=f)this.trace(a,Math.max(w.at,f-13),f,col,.64,r*.52)
    c.save()
    if(focus&&a!==focus&&a.side===2)c.globalAlpha=.63
    if(act===2||act===4){
     c.strokeStyle='#ff8a66';c.lineWidth=1.6;c.setLineDash(act===4?[]:[2.7,1.9])
     circle(c,x,y,r+(a.boss?6.5:3));c.stroke();c.setLineDash([])
    }
    if(hero){
     circle(c,x,y,r+1.1);c.fillStyle='#072932';c.fill();c.strokeStyle=teal;c.lineWidth=2.2;c.stroke()
     circle(c,x,y,r*.51);c.fillStyle=teal;c.fill()
    }else if(a.side===1){
     symbol(c,x,y,r,2,friend);line(c,x-r*.46,y,x+r*.46,y,'#0b4367',1.3);line(c,x,y-r*.46,x,y+r*.46,'#0b4367',1.3)
    }else symbol(c,x,y,r,kind(w,a.unit),col,true,a.boss)
    if(a===focus){
     c.strokeStyle='#fff';c.lineWidth=1.8;circle(c,x,y,r+(a.boss?7.5:5));c.stroke()
     if(a.max>0){
      c.fillStyle='#0b1922';c.fillRect(x-15,y-r-13,30,4)
      c.fillStyle=col;c.fillRect(x-15,y-r-13,30*clamp(t[index+3]/a.max,0,1),4)
     }
    }
    c.restore()
    this.points.push({x,y,a})
   }
   for(const a of w.foes)if(a!==focus)drawUnit(a)
   for(const a of w.actors)if(a.side===1&&a!==focus)drawUnit(a)
   for(const a of w.heroes)if(a!==focus)drawUnit(a)
   if(focus&&w.actors.includes(focus))drawUnit(focus)
   if(p.ball.length&&p.ball[f]){
    const [x,z]=p.ball[f];symbol(c,X(x),Y(z),R*.9,0,'#fff');circle(c,X(x),Y(z),R*.25);c.fillStyle='#122f3d';c.fill()
   }
   if(!mini&&f>=w.at&&w.foes.length&&w.foes.every(a=>a.last<=f&&!Engine.alive(a,f))&&w.kind!=='对战'&&!p.info.timed&&!p.info.opponent&&!p.info.bossOnly&&!p.info.rush&&!(f===p.info.frames&&!p.info.outcome.startsWith('Clear')))this.banner('本波已清场')
  }
  banner(text){
   const c=this.ctx
   c.save();c.font='bold 12px "Microsoft YaHei UI", sans-serif'
   const xc=this.width*.5,yc=this.rect.y+22,r=c.measureText(text).width*.5+12
   c.fillStyle='#143e45ed';c.strokeStyle='#68beaf';c.lineWidth=1
   c.fillRect(xc-r,yc-12,r*2,24);c.strokeRect(xc-r,yc-12,r*2,24)
   c.textAlign='center';c.textBaseline='middle';c.fillStyle='#bafff1';c.fillText(text,xc,yc);c.restore()
  }
 }
 function assign(w){
  w.colors=[...new Set([...w.foes.map(a=>a.unit),...w.types,...w.warn.map(a=>a[1]),...w.plan.map(a=>a[0])])]
 }
 return {Arena,assign,color,subject,kind,palette,teal,friend,boss}
})()
