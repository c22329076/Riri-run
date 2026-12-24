'use strict';
// HTMLMediaElement works both under file:// and WebViewAssetLoader, without fetch.
const mixer=(()=>{
  const settings={music:.42,effects:.78,muted:!$('sound').checked};
  const tracks={run:new Audio('audio/BGM/Tangy.wav'),menu:new Audio('audio/BGM/Get-Ready.mp3')};
  const effects={};
  for(const name of ['coin','pass','crash','click','warning'])effects[name]=new Audio('audio/'+name+'.wav');
  for(const track of Object.values(tracks)){track.loop=true;track.preload='metadata'}
  let unlocked=false,background=false,current=null,context,master;
  const silent=()=>!unlocked||settings.muted||background||document.hidden;
  function stopEffects(){
    for(const effect of Object.values(effects))effect.pause();
  }
  function sync(){
    const running=phase==='collect'||(phase==='ask'&&!waitingForChoice())||phase==='passing';
    const track=running?tracks.run:tracks.menu;
    const focus=phase==='passing'||phase==='explain' ? .27:phase==='paused' ? .54:
      phase==='ask'&&z<=.35?1.14:1;
    const volume=silent()?0:settings.effects;
    if(master)master.gain.value=volume;
    for(const [name,clip] of Object.entries(effects))clip.volume=volume*(name==='warning' ? .5:1);
    if(!volume)stopEffects();
    const next=silent()||!settings.music?null:track;
    if(current!==next){
      if(current)current.pause();
      current=next;
      if(current&&!current.error)current.play().catch(()=>{});
    }
    if(current)current.volume=Math.min(1,settings.music*focus);
  }
  // An optional short, filtered noise burst when a local SE file can't play.
  function fallback(name){
    if(!master||silent()||!settings.effects||context.state!=='running')return;
    const [duration,cutoff]={click:[.045,2600],coin:[.12,6200],pass:[.22,3400],
      crash:[.19,480],warning:[.08,1800]}[name];
    const audio=context.createBuffer(1,Math.ceil(context.sampleRate*duration),context.sampleRate);
    const data=audio.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=(Math.random()-.5)*(1-i/data.length)**3;
    const source=context.createBufferSource(),filter=context.createBiquadFilter();
    source.buffer=audio;filter.type='bandpass';filter.frequency.value=cutoff;
    source.connect(filter);filter.connect(master);source.start();
  }
  function play(name){
    if(silent()||!settings.effects)return;
    const clip=effects[name];
    if(!clip||clip.error){fallback(name);return}
    try{
      clip.currentTime=0;
      clip.play().catch(e=>{if(e.name!=='AbortError')fallback(name)});
    }catch{fallback(name)}
  }
  function unlock(){
    if(document.hidden)return;
    background=false;
    if(!unlocked){
      unlocked=true;
      try{
        const Context=window.AudioContext||window.webkitAudioContext;
        if(Context){context=new Context();master=context.createGain();master.connect(context.destination)}
      }catch{}
    }
    if(context?.state==='suspended')context.resume().catch(()=>{});
    const previous=current;
    sync();
    // Retry a gesture-blocked play only within another user gesture.
    if(current&&previous===current&&current.paused&&!current.error)current.play().catch(()=>{});
  }
  function suspend(){background=true;sync()}
  function foreground(){background=false;sync()}
  function mute(value){
    settings.muted=value;$('sound').checked=!value;sync();
  }
  for(const type of ['pointerdown','pointerup','keydown','click'])
    document.addEventListener(type,e=>{if(e.isTrusted)unlock()},true);
  document.addEventListener('click',e=>{
    if(e.target.closest('button:not(#pause),summary'))play('click');
  },true);
  $('sound').onchange=()=>{mute(!$('sound').checked);play('click')};
  return {settings,tracks,effects,play,sync,mute,suspend,foreground,stopEffects};
})();
