'use strict';
let activity, topics, phase='home', sceneTime=0, lane=0, mode, deck, index, hp, timed;
let selected, pointer, last=performance.now(), z=1, stream=null, flash;
let passed, beat, resumePhase, cooldown, outcome, round, results, gateWindow;
const active=()=>phase==='collect'||phase==='ask'||phase==='passing';
const remaining=()=>Math.max(0,ANSWER_SECONDS-round.answerSeconds);
const sideX=side=>side==='L'?-1:side==='R'?1:0;
const fmt=value=>Number(value.toFixed(2)).toString();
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
  activity?.clear();
  phase='home';lane=0;stream=null;pointer=selected=null;
  canvas.classList.remove('zoom');
  $('home').hidden=$('homeGear').hidden=false;
  $('play').hidden=$('shade').hidden=true;
  mixer.sync();
}
function requestStart(topic){
  if(activity)activity.enter(topic);
  else start(topic);
}
function start(topic){
  deck=deckFor(topic);mode=topic;timed=$('timed').checked;
  hp=3;index=0;results=[];
  $('home').hidden=$('homeGear').hidden=true;$('play').hidden=false;
  ask();
}
function questionText(){
  const target=$('question');
  target.replaceChildren();
  if(!round.slots){target.append(round.card.question);return}
  // Give every placeholder the same width as its revealed character.
  for(let i=0;i<round.slots;i++)add('mark','□',target);
}
function revealNext(){
  const i=round.found++;
  const tile=$('question').children[i];
  tile.textContent=round.chars[i];
  tile.classList.add('found','reveal');
  if(round.found===round.slots)$('question').replaceChildren(round.card.question);
}
// One ordered path. The renderer can see ahead but only the head can collide.
function streamCoin(i=stream.head){
  const {group,first}=stream;
  const side=Math.floor(i/group)%2===0?first:(first==='L'?'R':'L');
  const due=coinTime(i,round.slots);
  const depth=Math.max(0,due-round.collectSeconds)*1.17;
  const wave=Math.sin(Math.PI*((i%group)+.5)/group);
  // Curve the distant row, then converge on the exact lane center at the line.
  const blend=Math.min(1,depth/.68);
  const x=sideX(side)*(1-.85*(1-wave)*blend*blend*(3-2*blend));
  return {side,due,depth,x};
}
function ask(){
  const chars=[...q().question];
  const slots=$('spell').checked?chars.length:0;
  round={card:q(),chars,slots,found:0,missed:0,collectSeconds:0,answerSeconds:0,
    wrong:0,retries:0,timeout:false,ok:false,attempts:[]};
  z=1;pointer=selected=null;lane=flash=0;outcome=null;
  canvas.classList.remove('zoom');
  $('shade').hidden=true;$('play').inert=false;
  $('play').classList.remove('frozen');
  $('life').textContent=hearts();$('progress').textContent='第 '+(index+1)+' / '+deck.length+' 題';
  $('tag').textContent=q().topic+' · '+(q().type==='ox'?'是非題':'二選一');
  questionText();$('quiz').scrollTop=0;
  if(slots){
    phase='collect';$('gates').hidden=true;
    stream={head:0,group:coinGroup(slots),first:Math.random()<.5?'L':'R'};
    mixer.sync();
  }else openGates();
  last=performance.now();updateHud();draw();
}
// A retry only changes the approaching gates. The same round owns both clocks.
function openGates(){
  phase='ask';stream=null;z=1;beat=0;
  gateWindow=timed?remaining():ANSWER_SECONDS;
  selected=pointer=null;
  $('gates').hidden=false;
  for(const [id,value] of [['left',q().left],['right',q().right]]){
    const chars=[...value];
    const split=breakAt(value);
    $(id).textContent=chars.length>4?chars.slice(0,split).join('')+'\n'+chars.slice(split).join(''):value;
    $(id).setAttribute('aria-label',(id==='left'?'左門 ':'右門 ')+value);
  }

  mixer.sync();
}
// Prefer word boundaries for the current long labels. The answer value stays intact.
function breakAt(value){
  const prefix=/^(不動產|附近的|興建|簡訊或|只能寄|照鄰居|先等|立即|先向|按縣市|地籍異動)/.exec(value);
  return prefix && value.length-prefix[0].length<=4 ? prefix[0].length : Math.ceil([...value].length/2);
}

function waitingForChoice(){
  return phase==='ask'&&!timed&&!selected&&z<=.5;
}
function pick(side){
  if(phase!=='ask'&&phase!=='collect')return;
  if(selected!==side)mixer.play('click');
  const waiting=waitingForChoice();
  selected=side;
  if(waiting)mixer.sync();
}
function updateHud(){
  const collecting=!!stream,pass=phase==='passing';
  $('play').classList.toggle('danger',!collecting&&z<=.35);
  $('play').classList.toggle('collecting',collecting);
  const ratio=collecting?round.found/round.slots:timed?remaining()/ANSWER_SECONDS:z;
  $('track').firstElementChild.style.transform='scaleX('+ratio+')';
  $('score').textContent=fmt(scoreSummary(results,deck.length).total)+' 分';
  $('collected').textContent=collecting?'補字 '+round.found+' / '+round.slots:
    (round.retries?'重試 '+round.retries:'選門')+(timed?' · '+Math.ceil(remaining()-1e-9)+' 秒':'');
  let hint=selected?(selected==='L'?'◀ 左道':'右道 ▶')+'　過門前可換道':'← 點擊或滑動選門 →';
  if(z<=.35)hint=selected?'即將過門！'+(selected==='L'?' ◀ 左道':' 右道 ▶'):'快選一道！';
  if(collecting){
    const side=streamCoin().side;
    hint=side==='L'?'◀ 左道收集金幣':'右道收集金幣 ▶';
    if(flash>0)hint='漏接　'+hint;
  }
  if(pass)hint=outcome.ok?'答對了！':round.timeout?'時間到！':hp?'撞門 −1 心　再試一次':'體力用完了！';
  $('hint').classList.toggle('retry',pass&&!outcome.ok);
  $('hint').classList.toggle('success',pass&&outcome.ok);
  if($('hint').textContent!==hint)$('hint').textContent=hint;
}
function moveRunner(dt){
  lane+=Math.max(-dt*8,Math.min(dt*8,sideX(selected)-lane));
}
function advanceCoin(dt){
  const next=streamCoin();
  round.collectSeconds+=dt;
  if(round.collectSeconds+1e-9<next.due)return;
  stream.head++;
  if(Math.abs(lane-sideX(next.side))>.22){
    round.missed++;flash=.32;
    return;
  }
  flash=0;revealNext();mixer.play('coin');
  if(round.found===round.slots){
    round.collectSeconds=next.due;
    openGates();
  }
}
function collide(){
  if(phase!=='ask'||z>0)return;
  const reached=selected&&Math.abs(lane-sideX(selected))<=.22;
  const side=reached?selected:null;
  round.timeout=timed&&remaining()<=1e-9;
  round.ok=!round.timeout&&side===q().answer;
  outcome={card:q(),selected:side,seconds:round.answerSeconds,ok:round.ok,timeout:round.timeout};
  round.attempts.push(outcome);
  if(!round.ok){
    hp--;
    if(!round.timeout)round.wrong++;
  }
  if(round.ok||!hp||round.timeout)results.push(round);
  $('life').textContent=hearts();
  phase='passing';passed=0;pointer=null;
  mixer.effects.warning.pause();mixer.sync();
  mixer.play(round.ok?'pass':'crash');
}
function advanceGate(dt){
  const previous=z;
  // Choosing a lane accelerates the approach, changing lanes never resets z.
  const rate=selected?Math.max(1/FAST_GATE,1/gateWindow+.25):1/gateWindow;
  // Sub-frame crossings should not lower the speed bonus on slower displays.
  const spent=Math.min(dt,z/rate,timed?remaining():Infinity);
  round.answerSeconds+=spent;
  z=Math.max(!selected&&!timed ? .5:0,z-spent*rate);
  if(z<=1e-9||(timed&&remaining()<=1e-9))z=0;
  if((previous>.35&&z<=.35)||(previous>.5&&waitingForChoice()))mixer.sync();
  if(z>0&&z<=.35){
    beat-=dt;
    if(beat<=0){beat=.25+z;mixer.play('warning')}
  }
  if(z<=0)collide();
}
function afterGate(){
  if(!hp||round.timeout){explain();return}
  if(round.ok){
    if(index===deck.length-1)finish();
    else {index++;ask()}
  }else{
    round.retries++;openGates();
  }
}
function explain(){
  phase='explain';mixer.sync();
  canvas.classList.add('zoom');
  const {card,selected:side}=outcome;
  showModal('#d71849');
  add('strong',card.topic+'　'+hearts()+'　'+fmt(scoreSummary(results,deck.length).total)+' 分');
  const title=add('h2','');
  const phrase=round.timeout?'時間到！扣 1 心':'體力用完了！';
  [...phrase].forEach((char,i)=>{add('span',char,title).style.animationDelay=(i*.06)+'s'});
  add('p',card.question);
  add('strong','正解　'+answer(card)+'　｜　'+(round.timeout?'逾時':'你選了　'+label(card,side)));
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
  phase='end';mixer.sync();showModal();
  const art=hp===0?pictures.sad:pictures.win;
  if(art.naturalWidth){const img=add('img','');img.alt='';img.src=art.src}
  add('strong',(mode||'綜合挑戰')+'　'+hearts());
  add('h2',hp===0?'挑戰失敗':'順利抵達終點！');
  const s=scoreSummary(results,deck.length);
  add('p',fmt(s.total)+' / 100 分').classList.add('total');
  const sum=key=>results.reduce((n,r)=>n+Number(r[key]),0);
  add('p','完成 '+results.length+' / '+deck.length+' 題，答對 '+sum('ok')+' 題');
  const list=add('div','');list.classList.add('breakdown');
  const rows=[
    ['準確率（60%）',s.accuracy],['蒐集速度獎勵',s.collection],['答題速度獎勵',s.speed],
    ['答錯 '+sum('wrong')+' 次',-s.mistakes],['重跑 '+sum('retries')+' 次',-s.retries],
    ['逾時 '+sum('timeout')+' 次',-s.timeout],['保底補分',s.floor]
  ];
  for(const [name,n] of rows){
    const row=add('div','',list);add('span',name,row);add('b',(n>0?'+':'')+fmt(n),row);
  }
  add('small','漏接 '+sum('missed')+' 枚。蒐集占 15%，答題速度占 25%。無缺字時答題速度占 40%。每題至少 5 分，未作答的其餘題目不計分。');
  activity?.registration();
  action('再玩一次',()=>requestStart(mode),true);action('回到主選單',home);
  for(const review of [true,false]){
    const cards=results.filter(r=>Boolean(r.wrong||r.timeout)===review);
    if(cards.length)add('strong',review?'錯題複習':'答對題目回顧');
    cards.forEach((r,i)=>{
      const {card}=r,d=add('details','');d.open=review&&i===0;
      add('summary',card.question,d);
      add('p','左門　'+card.left+'　／　右門　'+card.right,d);
      add('p','作答順序　'+r.attempts.map(a=>a.timeout?'逾時':label(card,a.selected)).join(' → '),d);
      add('strong','正解　'+answer(card)+'　｜　單題 '+fmt(gradeRound(r).total)+' 分',d);
      add('small','蒐集 '+r.collectSeconds.toFixed(1)+' 秒，作答 '+r.answerSeconds.toFixed(1)+' 秒',d);
      add('p',card.why,d);add('small',SOURCES[card.source].name,d);
    });
  }
}
function pauseGame(){
  if(!active())return;
  resumePhase=phase;phase='paused';pointer=null;
  $('play').classList.add('frozen');
  mixer.stopEffects();mixer.sync();showModal();
  add('h2','暫停與設定');
  add('p',stream?'跟著金幣串換道，每枚揭一字。漏接不扣心。':'過門前可換道。答錯扣一心，再挑戰同一題。');
  volumeControls();
  action('繼續遊戲',()=>{
    last=performance.now();phase=resumePhase;
    $('shade').hidden=true;$('play').inert=false;
    $('play').classList.remove('frozen');mixer.sync();
  },true);
  action('回到主選單',home);
}
function volumeControls(){
  for(const [key,title] of [['music','背景音樂'],['effects','遊戲音效']]){
    const row=add('label',title);row.classList.add('volume');
    const slider=add('input','',row);slider.type='range';slider.min=0;slider.max=100;
    slider.id=key+'Volume';slider.value=Math.round(mixer.settings[key]*100);
    const output=add('output',slider.value+'%',row);
    slider.oninput=()=>{
      mixer.settings[key]=Number(slider.value)/100;
      output.textContent=slider.value+'%';mixer.sync();
    };
    if(key==='effects')slider.onchange=()=>mixer.play('click');
  }
  const mute=add('label','全部靜音');mute.classList.add('mute');
  const checkbox=add('input','',mute);checkbox.type='checkbox';checkbox.id='muted';
  checkbox.checked=mixer.settings.muted;
  checkbox.onchange=()=>{mixer.mute(checkbox.checked);mixer.play('click')};
}
function closeSettings(){
  phase='home';last=performance.now();
  $('shade').hidden=true;$('home').inert=false;
  $('homeGear').disabled=false;$('homeGear').focus();
}
$('homeGear').onclick=()=>{
  if(phase!=='home')return;
  phase='settings';$('home').inert=true;$('homeGear').disabled=true;
  showModal();add('h2','音量設定');volumeControls();
  action('關閉',closeSettings,true);
};
window.pauseGame=pauseGame;
window.gameBack=()=>{
  if(phase==='home')return false;
  if(phase==='settings')closeSettings();
  else if(phase==='end')home();
  else pauseGame();
  return true;
};
$('pause').onclick=()=>{pauseGame();mixer.play('click')};
function backgroundGame(){mixer.suspend();pauseGame()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)backgroundGame();else mixer.foreground()});
window.addEventListener('blur',backgroundGame);
window.addEventListener('focus',mixer.foreground);
window.addEventListener('pagehide',backgroundGame);
window.addEventListener('pageshow',mixer.foreground);
$('left').onclick=e=>{if(!e.detail)pick('L')};
$('right').onclick=e=>{if(!e.detail)pick('R')};
$('play').onpointerdown=e=>{
  if(e.isPrimary&&(phase==='collect'||phase==='ask')&&!e.target.closest('#pause,#quiz,.status')){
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
  if(e.key==='Escape'&&phase==='settings'){closeSettings();return}
  if(e.target.type==='range')return;
  if(e.key==='ArrowLeft')pick('L');if(e.key==='ArrowRight')pick('R');if(e.key==='Escape')pauseGame();
});

function frame(now){
  const dt=Math.max(0,(now-last)/1000);
  last=now;
  if(phase==='home'||active()){
    sceneTime+=Math.min(.08,dt);
    if(phase==='collect'||phase==='ask'){
      for(let rest=dt;rest>1e-9&&phase!=='passing';rest-=1/60){
        const step=Math.min(rest,1/60);
        moveRunner(step);flash-=step;
        if(phase==='collect')advanceCoin(step);
        else advanceGate(step);
      }
    }else if(phase==='passing'){
      passed+=dt;
      if(passed>=.45)afterGate();
    }
    if(active())updateHud();
    if(phase==='home'||active())draw();
  }
  requestAnimationFrame(frame);
}
let initialized=false;
function init(extension=null){
  // 只有離線資料檔提供 BANK_VERSION。活動版須等活動模組完成驗證才能建立首頁。
  if(initialized)return false;
  if(document.documentElement?.hasAttribute('data-activity') || !window.BANK_VERSION){
    if(!extension || typeof extension.enter!=='function')return false;
  }
  try{topics=checkBank(window.QUESTIONS,window.SOURCES)}
  catch(error){showModal();add('h2','題庫讀取失敗');add('p',error.message);return}
  initialized=true;
  activity=extension;
  $('topics').replaceChildren();
  const icons=['M3 5h18v4q0 7-9 7T3 9ZM7 5v5q0 6 5 6t5-6V5M12 16v4M7 20h10',
    'M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7',
    'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4ZM10 20q2 3 4 0',
    'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15M15 6v15'];
  ['',...topics].forEach((t,i)=>{
    const b=action(t||'綜合挑戰',()=>requestStart(t),false,$('topics'));
    b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[i%4]+'"/></svg>');
  });
  $('logo').onload=()=>{$('logo').hidden=false};

  resize();requestAnimationFrame(frame);
  return true;
}
