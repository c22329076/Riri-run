'use strict';
// 只在 Pages 載入。每次開局綁定本頁記憶體中的帳號，重新登入後須重新挑戰。
(()=>{
  // 同頁再次執行這份腳本時，沿用第一次的啟動流程與監聽器。
  const bootKey=Symbol.for('lili.activity.boot');
  if(window[bootKey] || document.documentElement.dataset.failed)return;
  window[bootKey]=true;
  const retry='尚未確認登錄結果，請重試';
  const changed='題庫版本已更新，請重新整理後再挑戰。';
  const messages={
    SAVED:'已登錄成績',UPDATED:'已更新最高分',KEPT:'已保留原最高分',
    NOT_FRIEND:'請先加入好友或解除封鎖，再重新確認。',
    AUTH_REQUIRED:'LINE 授權已失效。請重新登入並重新挑戰。',
    INVALID_IDENTITY:'無法確認為同一個 LINE 帳號，請重新登入並重新挑戰。',
    BANK_CHANGED:changed, INVALID_RUN:'作答紀錄無效，請重新挑戰。',
    BUSY:'登錄人數較多，請稍後再試。',RETRY:retry,
    SHEET_ERROR:'活動名單設定異常，請通知承辦人。',CLOSED:'目前不在活動期間。',
    INELIGIBLE:'本局未符合活動登錄條件。'
  };
  let session=null, pending=null, onReturn=null;
  function clear(){
    session=pending=onReturn=null;
    $('home').inert=false;
    $('homeGear').disabled=false;
  }
  function returned(){
    if(!document.hidden && onReturn)onReturn();
  }
  window.addEventListener('focus',returned);
  window.addEventListener('pageshow',returned);
  document.addEventListener('visibilitychange',returned);

  async function limited(task,ms=15000){
    let timer;
    try{
      return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error()),ms)})]);
    }finally{clearTimeout(timer)}
  }
  async function loadLine(){
    try{
      await limited(new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src='https://static.line-scdn.net/liff/edge/2/sdk.js';
        script.onload=resolve;script.onerror=reject;
        document.head.append(script);
      }));
      await limited(liff.init({liffId:CONFIG.liffId}));
      return true;
    }catch(_){return false}
  }
  function identity(){
    try{
      if(!liff.isLoggedIn())return null;
      const id=liff.getDecodedIDToken()?.sub;
      return typeof id==='string' && id ? id : null;
    }catch(_){return null}
  }
  function login(){
    // 僅在使用者按下按鈕後導向，避免拒絕授權時循環。
    const entry=new URL('./',location.href).href;
    try{
      if(!window.liff || liff.isInClient()){
        location.assign('https://liff.line.me/'+CONFIG.liffId);
        return;
      }
      if(liff.isLoggedIn())liff.logout();
      liff.login({redirectUri:entry});
    }catch(_){location.assign(entry)}
  }
  function friendAction(where,check){
    let native=false;
    try{native=liff.isInClient() && typeof liff.requestFriendship==='function'}catch(_){}
    const join=action('加入好友／解除封鎖',async()=>{
      if(!native){
        window.open(CONFIG.friendUrl,'_blank','noopener,noreferrer');
        return;
      }
      join.disabled=true;
      try{await liff.requestFriendship()}
      catch(_){native=false;join.textContent='開啟官方帳號加入好友'}
      finally{join.disabled=false}
      if(native && join.isConnected)check();
    },true,where);
    action('重新確認',check,false,where);
    onReturn=check;
  }
  function panel(title,body){
    showModal();
    add('h2',title);add('p',body);
  }
  function enter(topic){
    if(pending)return;
    home();
    $('home').inert=true;
    $('homeGear').disabled=true;
    const ticket=pending={};
    const cancel=()=>action('回到主選單',home);
    async function check(){
      if(ticket!==pending || ticket.busy)return;
      ticket.busy=true;onReturn=null;
      panel('LINE 測試活動','正在確認登入與好友狀態…');cancel();
      try{
        const owner=identity();
        if(!owner){
          panel('登入 LINE','請使用具測試資格的 LINE 帳號，允許存取個人檔案並確認好友關係。');
          action('登入 LINE',login,true);cancel();return;
        }
        const result=await limited(liff.getFriendship());
        if(ticket!==pending)return;
        if(typeof result?.friendFlag!=='boolean' || identity()!==owner)throw Error();
        if(!result.friendFlag){
          panel('還差一步！','請加入「測試用LineBot」好友或解除封鎖，回來後重新確認。');
          friendAction($('modal'),check);cancel();return;
        }
        clear();
        session={owner,bankVersion:CONFIG.bankVersion};
        start(topic);
      }catch(_){
        if(ticket!==pending)return;
        panel('無法確認好友狀態','請檢查網路與 LINE 授權，稍後再試。');
        action('重新確認',check,true);action('重新登入 LINE',login);cancel();
      }finally{ticket.busy=false}
    }
    check();
  }
  function snapshot(){
    return JSON.stringify({
      action:'register',eventId:CONFIG.eventId,bankVersion:session.bankVersion,
      route:mode,spell:!!results[0].slots,timed,deck:deck.map(c=>c.id),
      rounds:results.map(r=>({id:r.card.id,collectSeconds:r.collectSeconds,
        attempts:r.attempts.map(a=>({side:a.selected,seconds:a.seconds,timeout:a.timeout}))}))
    });
  }
  async function post(run,idToken,accessToken){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),25000);
    try{
      const response=await fetch(CONFIG.appsScriptUrl,{
        method:'POST',mode:'cors',credentials:'omit',redirect:'follow',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'text/plain;charset=UTF-8'},signal:controller.signal,
        body:JSON.stringify({...JSON.parse(run),idToken,accessToken})
      });
      if(!response.ok)throw Error();
      const result=await response.json();
      const {ok,status,score}=result;
      if(typeof status!=='string'||!Object.prototype.hasOwnProperty.call(messages,status))throw Error();
      const success=['SAVED','UPDATED','KEPT'].includes(status);
      if(ok!==success || (success ? !(Number.isFinite(score)&&score>=0&&score<=100) : score!==undefined))throw Error();
      return {status,score};
    }finally{clearTimeout(timer)}
  }
  function registration(){
    if(!session || phase!=='end' || (hp>0 && results.length!==5))return;
    const current=session, run=snapshot();
    const box=add('div','');box.className='breakdown';box.id='registration';
    add('strong','LINE 測試活動',box);
    add('small','自願登錄供活動測試。按下後送出 LINE 驗證資料與作答紀錄，名單只保存帳號識別碼、顯示名稱、最高分及首次登錄與更新時間。各路線共用最高分。',box);
    if(CONFIG.notice)add('small',CONFIG.notice,box);
    const note=add('strong','',box);
    note.setAttribute('role','status');
    const controls=add('footer','',box);
    const valid=()=>session===current && phase==='end' && box.isConnected;
    function show(status,score){
      controls.replaceChildren();onReturn=null;
      note.textContent=messages[status]+(score===undefined?'':'，最高 '+score+' 分。');
      if(status==='NOT_FRIEND'){
        let checking=false;
        const check=async()=>{
          if(!valid()||checking)return;
          checking=true;
          try{
            const result=await limited(liff.getFriendship());
            if(!valid())return;
            if(typeof result?.friendFlag!=='boolean')throw Error();
            if(result.friendFlag)offer('好友確認成功，請再次按下登錄。');
            else note.textContent=messages.NOT_FRIEND;
          }catch(_){if(valid())note.textContent='無法確認好友狀態，請稍後重新確認。'}
          finally{checking=false}
        };
        friendAction(controls,check);
      }else if(status==='INVALID_IDENTITY'||status==='AUTH_REQUIRED'){
        action('重新登入並重玩',()=>{home();login()},true,controls);
      }else if(status==='BANK_CHANGED')action('重新整理',()=>location.reload(),true,controls);
      else if(status==='RETRY'||status==='BUSY')offer(messages[status]);
    }
    function offer(message){
      note.textContent=message;controls.replaceChildren();onReturn=null;
      const button=action('登錄成績',async()=>{
        if(button.disabled || !valid())return;
        button.disabled=true;note.textContent='正在登錄…';
        let idToken,accessToken;
        try{
          idToken=liff.getIDToken();accessToken=liff.getAccessToken();
        }catch(_){}
        const owner=identity();
        if(!owner||!idToken||!accessToken)return show('AUTH_REQUIRED');
        if(owner!==current.owner)return show('INVALID_IDENTITY');
        try{
          const {status,score}=await post(run,idToken,accessToken);
          if(valid()){
            if(identity()!==current.owner)show('INVALID_IDENTITY');
            else show(status,score);
          }
        }catch(_){if(valid())show('RETRY')}
      },true,controls);
    }
    offer('');
  }

  async function boot(){
    $('homeGear').disabled=true;
    $('home').inert=true;
    if(!await loadLine()){
      panel('無法啟動 LINE','請檢查網路、LINE 授權與測試資格後重試。');
      action('重試',()=>location.reload(),true);
      return;
    }
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch('data/questions.json?v='+CONFIG.release+'-'+CONFIG.bankVersion,
        {cache:'no-store',credentials:'omit',signal:controller.signal});
      if(!response.ok)throw Error();
      const bank=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await response.arrayBuffer()));
      try{validateBank(bank)}
      catch(error){panel('題庫檢查失敗',error.message);return}
      if(bank.version!==CONFIG.bankVersion){panel('需要更新',changed);return}
      window.QUESTIONS=bank.questions;window.SOURCES=bank.sources;
      if(init({enter,registration,clear}))clear();
    }catch(_){panel('題庫讀取失敗','請確認網路、UTF-8 與 JSON 格式後重新整理。')}
    finally{
      clearTimeout(timer);
      if(!topics)action('重新整理',()=>location.reload(),true);
    }
  }
  boot();
})();
