'use strict';
const $ = id => document.getElementById(id);
const canvas=$('world'), ctx=canvas.getContext('2d');

const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let w,h,scale;
function resize(){
  w=canvas.clientWidth;h=canvas.clientHeight;scale=Math.min(devicePixelRatio||1,2);
  const width=Math.round(w*scale),height=Math.round(h*scale);
  if(canvas.width!==width || canvas.height!==height){
    canvas.width=width;canvas.height=height;
  }
  ctx.setTransform(scale,0,0,scale,0,0);
  // Resizing clears the backing store, including when the game clock is suspended.
  if(w&&h&&topics)draw();
}
window.addEventListener('resize',resize);
function oval(x,y,rx,ry,color,angle=0){
  ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.fill();
}
function box(x,y,b,d,color){ctx.fillStyle=color;ctx.fillRect(x,y,b,d)}
function poly(color,...points){
  ctx.fillStyle=color;ctx.beginPath();for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);ctx.closePath();ctx.fill();
}
// Optional local artwork. Missing files fall back to the original procedural runner.
const loadArt=name=>{const img=new Image();img.src='art/mascot/'+name+'.png';return img};
const still=loadArt('back');
const frames=Array.from({length:6},(_,i)=>loadArt('run_0'+(i+1)));

const pictures={front:loadArt('front'),sad:loadArt('sad'),win:loadArt('win')};
const navy='#122b4d';
function runner(x,y,size,time,front){
  const f=Math.sin(time*13);
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);
  oval(0,0,39,7,'#12294460');
  const animated=frames.every(pic=>pic.naturalWidth>0);
  const frame=Math.floor(time*11)%6;
  const pic=front && pictures.front.naturalWidth?pictures.front:animated?frames[frame]:still;
  if(pic.naturalWidth>0){
    const ratio=Math.min(146/pic.naturalHeight,158/pic.naturalWidth);
    const width=pic.naturalWidth*ratio,height=pic.naturalHeight*ratio;
    // Feet in the supplied transparent 1024px sheets. Tight crops use the full bitmap.
    const baseline=pic.naturalHeight===1024?(animated&&!front&&frame%3===2?880:900)/1024:1;
    if(front)ctx.translate(0,-4-4*Math.sin(time*4));
    else ctx.rotate((selected?(selected==='L'?-1:1)-lane:0)*.075);
    ctx.drawImage(pic,-width/2,-height*baseline,width,height);
    ctx.restore();return;
  }
  const edge='#63311e',fur='#f8a348',cream='#ffe1a3';
  for(const d of [-1,1]){
    oval(13*d,-12+d*f*6,9,12,edge,d*.2);
    oval(13*d,-10+d*f*6,6,8,cream);
    oval(22*d,-35-d*f*5,8,14,edge,d*.45);
    oval(22*d,-35-d*f*5,6,12,fur,d*.45);
  }
  oval(0,-35,23,26,edge);oval(0,-36,20,23,'#0c908c');box(-19,-32,38,5,cream);
  ctx.save();ctx.translate(1,-19);ctx.rotate(f*.11);
  oval(21,-10,16,27,edge,.78);oval(21,-10,13,24,fur,.78);oval(25,-12,7,16,cream,.78);oval(25,-12,3,12,edge,.78);ctx.restore();
  for(const d of [-1,1]){oval(d*25,-92,13,16,edge,d*.3);oval(d*25,-93,10,12,fur,d*.3)}
  oval(0,-71,39,32,edge);oval(0,-71,36,29,fur);
  for(const d of [-1,1]){oval(d*17,-73,6,24,cream,d*-.23);oval(d*22,-72,4,19,edge,d*-.28)}
  oval(0,-75,7,25,edge);ctx.restore();
}

// A common ground plane. d=0 at the line, x in road half-widths.
function project(d,x=0){
  const k=1/(1+.84*d);
  return {k,x:w*(.5+.49*x*k),y:h*(horizon+(.86-horizon)*k)};
}
let horizon;
function strip(a,b,x1,x2,color){
  const p=project(a,x1),q=project(b,x1);
  poly(color,p.x,p.y,project(a,x2).x,p.y,project(b,x2).x,q.y,q.x,q.y);
}
function skyScene(t,home){
  const y=h*horizon;
  const sky=ctx.createLinearGradient(0,0,0,y);
  sky.addColorStop(0,'#2cc2ff');sky.addColorStop(1,'#c5f6f8');box(0,0,w,y+1,sky);
  if(home)for(let i=0;i<20;i++){
    const a=i*Math.PI/10;
    poly('#ffffff35',w*.5,y,w*.5+2*h*Math.cos(a),y+2*h*Math.sin(a),w*.5+2*h*Math.cos(a+.13),y+2*h*Math.sin(a+.13));
  }
  oval(w*.84,y*.74,w*.092,w*.092,'#ffe85c');
  for(let i=0;i<6;i++){
    const x=w*((i*.24+t*.007)%1.42-.2),cy=y*(.53+i%3*.146),r=w*(.034+.014*(i%2));
    for(let j=-1;j<=1;j++)oval(x+j*r,cy+Math.abs(j)*r*.38,r*1.13,r*(j===0?1:.59),'#fffefa');
  }
  for(let i=0;i<10;i++){
    const x=w*i/8;
    poly('#76cfd0',x-w*.3,y,x,y-w*(.1+i%3*.05),x+w*.25,y);
  }
  box(0,y,w,h-y,'#94d35e');
  for(let i=0;i<12;i++){
    const x=i*w/11;
    oval(x,y,w*.082,w*(.04+i%3*.02),'#60b994');
  }
}
function building(x,y,s,d,i){
  const ht=(1.7+i%4*.55)*s,b=s*1.18;
  const wall=['#ffdb90','#ff9578','#f5f8f3','#81d5ed'][i%4];
  box(x-b*.5,y-ht,b,ht,wall);
  box(x-b*.57,y-ht,b*1.14,.12*s,'#326982');
  box(x-b*.44,y-ht-.24*s,b*.45,.24*s,'#70a1b1');
  box(x+(d===1?-.5:.25)*b,y-ht,b*.25,ht,'#24487733');
  for(let j=.3;j<ht/s-.45;j+=.6)for(let l=-1;l<=1;l++){
    box(x+l*s*.31-s*.105,y-ht+j*s,s*.21,s*.3,'#45869f');
    box(x+l*s*.31-s*.105,y-ht+j*s,s*.21,s*.075,'#d7f7ff');
  }
  box(x-b*.32,y-s*.51,b*.64,s*.51,'#497590');
  for(let k=0;k<7;k++)box(x+b*(k/7-.5),y-s*.67,b/7+.3,s*.2,k%2?'#fff9df':'#ee5550');
}
function tree(x,y,s){
  oval(x,y,s*.61,s*.13,'#285b5944');
  box(x-s*.095,y-s*1.45,s*.19,s*1.45,'#8e5439');
  oval(x,y-s*1.63,s*.68,s*.91,'#13846b');
  oval(x-s*.08,y-s*1.82,s*.6,s*.76,'#36ba69');
  oval(x-s*.24,y-s*2.11,s*.32,s*.38,'#90df52');
}
function course(t,home){
  horizon=home ? .43 : .335;
  skyScene(t,home);
  strip(200,-.32,-1.23,1.23,'#ffd67b');
  strip(200,-.32,-1.09,1.09,'#fff7dc');
  strip(200,-.32,-1,1,'#466188');
  strip(200,-.32,-.96,.96,'#587396');
  strip(200,-.32,-.022,.022,'#466188');
  for(let j=0;j<39;j++){
    const a=(j*.38-t*.97%14.82+14.82)%14.82-.37,b=a+.19;
    strip(a,b,-.014,.014,'#fcf7dc');
    for(const d of [-1,1]){
      strip(a,b,1.012*d,1.088*d,'#ff6553');
      strip(a,b,.926*d,.95*d,'#e4fafa');
    }
  }
  if(!home){
    for(let i=0;i<24;i++)for(let j=0;j<2;j++)
      strip(-.017+j*.039,.022+j*.039,i/12-1,(i+1)/12-1,(i+j)%2?'#fff5ca':'#264263');
  }
  const objects=[];
  for(let i=0;i<32;i++){
    const d=i%2?1:-1;
    const depth=(i*.77-t*.97%24.64+24.64)%24.64-.4;
    const p=project(depth,(i%4<2?2.25:1.55)*d);
    const s=p.k*w*(i%4<2 ? .47 : .27);
    objects.push({depth,paint:()=>i%4<2?building(p.x,p.y,s,d,Math.floor(i/4)+i%2):tree(p.x,p.y,s)});
  }
  objects.sort((a,b)=>b.depth-a.depth).forEach(o=>o.paint());
}
function gateGeometry(depth,side){
  const p=project(depth,side*.5),width=w*.461*p.k;
  const top=p.y-h*.355*p.k;
  return {...p,top,width,height:h*.12*p.k};
}
function gate(side,depth,shake){
  const {x,y,top,width:b,height:a,k}=gateGeometry(depth,side);
  const left=side<0,on=selected===(left?'L':'R');
  const tone=left?'#005ed2':'#ba2461',rim=on?'#ffed36':'#fff9e5';
  const u=b*.084;
  ctx.save();
  for(const sign of [-1,1]){
    if(z<=.35||on){ctx.shadowBlur=w*(.035+.015*Math.sin(sceneTime*19));ctx.shadowColor=on?'#ffdc13':'#ff3249'}
    const cx=x+sign*(b-u)/2;
    oval(cx,y,u*1.05,u*.25,'#0a244666');
    box(cx-u*.5,top,u,y-top,navy);
    box(cx-u*.35,top,u*.7,y-top-u*.32,rim);
    ctx.shadowBlur=0;
    for(let i=0;i<4;i++){
      const cy=y-(i+1)*u*1.37;
      poly(tone,cx-u*.35,cy,cx+u*.35,cy-u*.48,cx+u*.35,cy+u*.1,cx-u*.35,cy+u*.58);
    }
    box(cx-u*.63,y-u*.65,u*1.26,u*.65,navy);
  }
  const border=Math.max(2,b*.025);
  if(z<=.35){ctx.shadowBlur=w*.05;ctx.shadowColor=on?'#ffdc13':'#ff3249'}
  box(x-b/2-border,top-border,b+2*border,a+2*border,navy);
  ctx.shadowBlur=0;
  box(x-b/2,top,b,a,rim);
  box(x-b/2+border,top+border,b-2*border,a-2*border,tone);
  box(x-b/2+border,top+border,b-2*border,border,'#ffffff65');
  if(on){
    poly(navy,x-u*1.45,top-u*1.95,x+u*1.45,top-u*1.95,x,top-u*.25);
    poly('#ffdb27',x-u,top-u*1.76,x+u,top-u*1.76,x,top-u*.59);
  }
  ctx.restore();
  const btn=$(left?'left':'right');
  btn.setAttribute('aria-pressed',String(on));
  Object.assign(btn.style,{left:x-b/2+shake+'px',top:top+'px',width:b+'px',height:a+'px',
    fontSize:(q().type==='ox'?a*.76:Math.min(b*.207,a*.385))+'px'});
}
function drawStream(){
  const count=Math.min(12,round.slots-round.found);
  for(let offset=count-1;offset>=0;offset--){
    const item=streamCoin(stream.head+offset);
    if(item.depth<=3.3)drawCoin(item);
  }
}
function drawCoin(item){
  const p=project(item.depth,item.x*.5),r=w*.054*p.k;
  const y=p.y-r*1.35+Math.sin(sceneTime*6)*r*.09;
  oval(p.x,p.y,r*.88,r*.16,'#16344f55');
  ctx.save();
  ctx.translate(p.x,y);
  ctx.scale(.85+.15*Math.cos(sceneTime*6),1);
  oval(0,2,r+2,r+2,navy);
  oval(0,0,r,r,'#f09609');
  oval(0,-r*.09,r*.93,r*.93,'#fff6ab');
  oval(0,-r*.06,r*.76,r*.76,'#f4a807');
  oval(0,0,r*.67,r*.67,'#ffdc37');
  oval(-r*.33,-r*.36,r*.25,r*.1,'#fff9c2',-.74);
  ctx.restore();
}
function rush(){
  const a=(.35-z)/.35;
  const glow=ctx.createLinearGradient(0,0,w,0);
  const color='rgba(255,26,53,'+(.18+a*.38)+')';
  glow.addColorStop(0,color);glow.addColorStop(.12,'transparent');glow.addColorStop(.88,'transparent');glow.addColorStop(1,color);
  box(0,0,w,h,glow);
  if(!reduced)for(let i=0;i<26;i++){
    const x=i%2?w:0,y=h*(.35+(i*13%29)*.025);
    const v=.09+.32*((sceneTime*2+i*.29)%1);
    poly('#fff9',x,y,x,y+3,x+(w/2-x)*v,y+(h*horizon-y)*v);
  }
}
function draw(){
  const home=phase==='home'||phase==='settings',t=sceneTime;
  const shake=!home&&!reduced&&z<=.35?Math.sin(t*87)*w*.005:0;
  ctx.save();ctx.translate(shake,0);
  course(t,home);
  if(home){
    const base=Math.min(h*.554,$('routes').offsetTop-w*.088);
    const space=base-$('home').firstElementChild.offsetHeight-w*.115;
    if(space>0)runner(w*.5,base,Math.min(w/220,space/112),t,true);
  }else{
    const movingThrough=phase==='passing' || (phase==='paused' && resumePhase==='passing');
    const depth=movingThrough&&outcome.ok ? -Math.min(.32,passed*1.25) : z;
    if(!stream && z<=.35)rush();
    if(!stream && depth>=0)for(const d of [-1,1])gate(d,depth,shake);
    // Positive-depth coins are ahead of the runner until collected.
    if(stream)drawStream();
    const p=project(0,lane*.5);
    runner(p.x,p.y,Math.min(w/316,h/630),t,false);
    if(depth<0)for(const d of [-1,1])gate(d,depth,shake);
    if(movingThrough&&!outcome.ok){
      const radius=w*(.08+.48*passed);
      for(let i=0;i<12;i++){
        const angle=i*Math.PI/6;
        const cx=p.x+radius*Math.cos(angle),cy=p.y-h*.09+radius*Math.sin(angle);
        poly(i%2?'#ffea37':'#ff305e',cx-5,cy-4,cx+5,cy+4,
          cx+w*.07*Math.cos(angle),cy+w*.07*Math.sin(angle));
      }
    }
  }
  ctx.restore();
}
