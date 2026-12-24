'use strict';
let topics, phase='home', sceneTime=0, lane=0, mode, deck, index, hp, errors, timed;
let selected, pointer, last=performance.now(), z, points, coins, coinIndex, flash, message;
let passed, beat, resumePhase, cooldown, outcome;
const warning=new Audio('audio/warning.wav');
warning.volume=.45;
const shuffle=items=>{
  const a=[...items];
  for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]}
  return a;
};
function deckFor(topic){
  if(topic) return shuffle(QUESTIONS.filter(q=>q.topic===topic)).slice(0,5);
  const pools=shuffle(topics).map(t=>shuffle(QUESTIONS.filter(q=>q.topic===t)));
  const cards=[];
  while(cards.length<5 && pools.some(p=>p.length))for(const p of pools){
    if(p.length && cards.length<5) cards.push(p.pop());
  }
  return shuffle(cards);
}

const q=()=>deck[index];
const label=(card,side)=>side==='L'?card.left:side==='R'?card.right:'未作答';
const answer=card=>label(card,card.answer);
const hearts=()=> '♥'.repeat(hp)+'♡'.repeat(3-hp);
function add(tag,s,where=$('modal')){
  const node=document.createElement(tag); node.textContent=s; where.append(node);return node;
}

function action(text,handler,primary=false,where=$('modal')){
  const btn=add('button',text,where);
  btn.classList.toggle('primary',primary);
  btn.onclick=handler;
  return btn;
}
function showModal(burst=''){
  $('shade').hidden=false;
  $('shade').classList.toggle('impact',!!burst);
  $('shade').style.setProperty('--burst',burst);
  $('modal').replaceChildren();
  $('modal').scrollTop=0;
  $('play').inert=true;
  $('modal').focus();
}
function home(){
  phase='home';lane=0;
  canvas.classList.remove('zoom');
  $('home').hidden=false;
  $('play').hidden=$('shade').hidden=true;
}
function start(topic){
  deck=deckFor(topic); mode=topic; timed=$('timed').checked;
  hp=3;index=0;errors=[];points=0;
  if($('sound').checked){
    // Unlock local media during the initiating user gesture.
    warning.muted=true;
    warning.play().then(()=>{warning.pause();warning.currentTime=0;warning.muted=false}).catch(()=>{warning.muted=false});
  }
  $('home').hidden=true;$('play').hidden=false;ask();
}
const collected=()=>coins.filter(c=>c.got).length;
const bonus=()=>coins.length>0 && collected()===coins.length;
function questionText(){
  $('question').replaceChildren();
  const chars=[...q().question];
  let start=0;
  for(const coin of coins){
    $('question').append(chars.slice(start,coin.at).join(''));
    const mark=add('mark',coin.got?chars[coin.at]:'？',$('question'));
    mark.classList.toggle('found',coin.got);
    start=coin.at+1;
  }
  $('question').append(chars.slice(start).join(''));
  $('collected').textContent=coins.length?'補字 '+collected()+' / '+coins.length:'';
}
function ask(){
  phase='ask';z=1;selected=null;lane=0;pointer=null;beat=0;flash=0;coinIndex=0;
  canvas.classList.remove('zoom');
  coins=($('spell').checked?q().missingSlots||[]:[]).map((slot,i,a)=>({
    at:slot.at,letters:shuffle(slot.choices),target:[...q().question][slot.at],
    z:1-.5*(i+1)/a.length,got:false
  }));
  $('shade').hidden=true;$('play').inert=false;
  $('life').textContent=hearts();$('progress').textContent='第 '+(index+1)+' / '+deck.length+' 題';
  $('tag').textContent=q().topic+' · '+(q().type==='ox'?'是非題':'二選一');
  questionText();$('quiz').scrollTop=0;
  for(const [id,value] of [['left',q().left],['right',q().right]]){
    const chars=[...value];
    const split=breakAt(value);
    $(id).textContent=chars.length>4?chars.slice(0,split).join('')+'\n'+chars.slice(split).join(''):value;
    $(id).setAttribute('aria-label',(id==='left'?'左門 ':'右門 ')+value);
  }
  last=performance.now();updateHud();draw();
}
// Prefer word boundaries for the current long labels. The answer value stays intact.
function breakAt(value){
  const prefix=/^(不動產|附近的|興建|簡訊或|只能寄|照鄰居|先等|立即|先向|按縣市|地籍異動)/.exec(value);
  return prefix && value.length-prefix[0].length<=4 ? prefix[0].length : Math.ceil([...value].length/2);
}
function pick(side){
  if(phase==='ask')selected=side;
}
function updateHud(){
  $('play').classList.toggle('danger',z<=.35);
  $('track').firstElementChild.style.transform='scaleX('+Math.max(0,z)+')';
  $('score').textContent=points+' 分';
  let hint=selected?(selected==='L'?'◀ 左道':'右道 ▶')+'　過門前可換道':'← 點擊或滑動選門 →';
  if(z<=.35)hint=selected?'即將過門！'+(selected==='L'?' ◀ 左道':' 右道 ▶'):'快選一道！';
  if(bonus())hint='提示　選'+(q().answer==='L'?'左門 ◀':'右門 ▶');
  if(coins[coinIndex])hint='← 吃金幣補第 '+(coinIndex+1)+' 格 →';
  if(flash>0)hint=message;
  if(timed)hint=Math.max(0,Math.ceil(z*10))+' 秒　'+hint;
  if($('hint').textContent!==hint)$('hint').textContent=hint;
}
function collect(coin){
  const caught=Math.abs(lane)>.76 ? coin.letters[lane<0?0:1] : null;
  coin.got=caught===coin.target;
  const delta=coin.got?10:caught?-5:0;
  points+=delta;
  message=coin.got?'吃到「'+caught+'」＋10 分':caught?'吃錯「'+caught+'」−5 分':'錯過金幣！';
  flash=.75;
  coinIndex++;questionText();
  if(!coins[coinIndex]){
    selected=null; // coin lanes are never an answer
    if(!bonus())message+='　無提示';
    else message+='　請選門';
  }
}
function collide(){
  if(phase!=='ask'||z>0)return;
  const reached=selected && Math.abs(lane-(selected==='L'?-1:1))<=.22;
  const side=reached?selected:null,ok=side===q().answer;
  outcome={card:q(),selected:side,ok};
  if(ok)points+=100;
  else {hp--;errors.push(outcome)}
  $('life').textContent=hearts();
  warning.pause();phase='passing';passed=0;pointer=null;
}
function advance(dt){
  const waiting=!timed && !selected && z<=.5;
  if(!waiting){
    const speed=timed ? .1 : 1/12;
    const distance=Math.min(z,dt*speed);
    z=Math.max(0,z-distance);
    if(!timed&&!selected)z=Math.max(.5,z);
    if(z<1e-9)z=0;
    if(Math.abs(z-.5)<1e-9)z=.5;
  }
  const target=selected==='L'?-1:selected==='R'?1:0;
  lane+=Math.max(-dt*8,Math.min(dt*8,target-lane));
  flash-=dt;
  if(coins[coinIndex] && z<=coins[coinIndex].z+1e-9)collect(coins[coinIndex]);
  if(z>0 && z<=.35){
    beat-=dt;
    if(beat<=0){
      beat=.25+z;
      if($('sound').checked){warning.currentTime=0;warning.play().catch(()=>{})}
    }
  }
  if(z<=0)collide();
}
function explain(){
  phase='explain';
  canvas.classList.add('zoom');
  const {card,ok,selected:side}=outcome;
  showModal(ok?'#007466':'#d71849');
  add('strong',card.topic+'　'+hearts()+'　'+points+' 分');
  const title=add('h2','');
  const phrase=ok?'答對了！＋100':side?'撞錯門！扣 1 心':'未到位！扣 1 心';
  [...phrase].forEach((char,i)=>{add('span',char,title).style.animationDelay=(i*.06)+'s'});
  add('p',card.question);
  add('strong','正解　'+answer(card)+(ok?'':'　｜　你選了　'+label(card,side)));
  add('p',card.why);
  add('small','資料來源　'+SOURCES[card.source].name);
  const info=add('details','');
  add('summary',card.law?'完整法規說明與出處':'同主題說明與出處',info);
  add('p','左門　'+card.left+'　／　右門　'+card.right,info);
  if(card.law)add('p',card.law,info);
  else for(const other of QUESTIONS.filter(c=>c.topic===card.topic&&c.id!==card.id)){
    add('p',other.why,info);
    if(other.source!==card.source)add('small',SOURCES[other.source].name,info);
  }
  add('small',SOURCES[card.source].url,info);
  if(!card.law)add('small','離線內測題庫，未收錄法規全文。',info);
  const end=hp===0||index===deck.length-1;
  const next=action(end?'查看成績':'繼續跑　→',()=>{
    if(phase!=='explain'||performance.now()<cooldown)return;
    if(end)finish();else{index++;ask()}
  },true);
  cooldown=performance.now()+1100;
  next.disabled=info.inert=true;
  setTimeout(()=>{next.disabled=info.inert=false},1100);
}
function finish(){
  phase='end';showModal();
  const art=hp===0?pictures.sad:pictures.win;
  if(art.naturalWidth){const img=add('img','');img.alt='';img.src=art.src}
  add('strong',(mode||'綜合挑戰')+'　'+hearts());
  add('h2',hp===0?'挑戰失敗':'順利抵達終點！');
  add('p','已挑戰 '+(index+1)+' / '+deck.length+' 題，答對 '+(index+1-errors.length)+' 題，共 '+points+' 分。');
  if(errors.length)add('strong','錯題複習');
  errors.forEach(({card,selected},i)=>{
    const d=add('details','');d.open=i===0;
    add('summary',card.question,d);
    add('p','左門　'+card.left+'　／　右門　'+card.right,d);
    add('strong','你的答案　'+label(card,selected)+'　｜　正解　'+answer(card),d);
    add('p',card.why,d);add('small',SOURCES[card.source].name,d);
  });
  action('再玩一次',()=>start(mode),true);action('回首頁',home);
}
function pauseGame(){
  if(!['ask','passing'].includes(phase))return;
  resumePhase=phase;phase='paused';pointer=null;warning.pause();showModal();
  add('h2','休息一下');
  add('p','點左右半邊、滑動或按方向鍵換道。過門前請跑到定位，判定線前都能改選。');
  if(coins.length)add('p','依序補上黃色問號，每字答對加 10 分，吃錯扣 5 分。集滿可看提示，吃完請重新選門。');
  action('繼續遊戲',()=>{last=performance.now();phase=resumePhase;$('shade').hidden=true;$('play').inert=false},true);
  action('回首頁',home);
}
window.pauseGame=pauseGame;
window.gameBack=()=>{if(phase==='home')return false;if(phase==='end')home();else pauseGame();return true};
$('pause').onclick=pauseGame;
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame()});
window.addEventListener('blur',pauseGame);
$('left').onclick=e=>{if(!e.detail)pick('L')};
$('right').onclick=e=>{if(!e.detail)pick('R')};
$('play').onpointerdown=e=>{
  if(e.isPrimary&&phase==='ask'&&!e.target.closest('#pause,#quiz,.status')){
    pointer=[e.clientX,e.clientY,e.pointerId];
    $('play').setPointerCapture(e.pointerId);
  }
};
$('play').onpointercancel=()=>{pointer=null};
$('play').onpointerup=e=>{
  if(!pointer||e.pointerId!==pointer[2])return;
  const dx=e.clientX-pointer[0],dy=e.clientY-pointer[1];pointer=null;
  if(Math.abs(dx)>24&&Math.abs(dx)>Math.abs(dy))pick(dx<0?'L':'R');
  else if(Math.abs(dy)<18)pick(e.clientX-canvas.getBoundingClientRect().left<w/2?'L':'R');
};
document.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft')pick('L');if(e.key==='ArrowRight')pick('R');if(e.key==='Escape')pauseGame();
});
function frame(now){
  const dt=Math.max(0,(now-last)/1000);last=now;
  if(phase==='home'||phase==='ask'||phase==='passing'){
    sceneTime+=Math.min(.08,dt);
    if(phase==='ask'){
      // Substeps keep lane motion and pickups ordered across slow frames.
      for(let rest=dt;rest>0 && phase==='ask';rest-=1/60){
        advance(Math.min(rest,1/60));
        if(!timed&&!selected&&z===.5&&lane===0&&flash<=0)break;
      }
      updateHud();
    }else if(phase==='passing'){
      passed+=dt;
      if(passed>=.26)explain();
    }
    if(phase!=='explain')draw();
  }
  requestAnimationFrame(frame);
}
function init(){
  try{topics=checkBank(window.QUESTIONS,window.SOURCES)}
  catch(error){showModal();add('h2','題庫讀取失敗');add('p',error.message);return}
  const icons=['M3 5h18v4q0 7-9 7T3 9ZM7 5v5q0 6 5 6t5-6V5M12 16v4M7 20h10',
    'M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7',
    'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4ZM10 20q2 3 4 0',
    'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15M15 6v15'];
  ['',...topics].forEach((t,i)=>{
    const b=action(t||'綜合挑戰',()=>start(t),false,$('topics'));
    b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[i%4]+'"/></svg>');
  });
  $('logo').onload=()=>{$('logo').hidden=false};
  $('logo').src='art/brand/logo.png';
  resize();requestAnimationFrame(frame);
}
init();
