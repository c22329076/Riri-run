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
  Object.assign(messages,{
    EVENT_CHANGED:'活動已切換，請重新整理。',CONFIG_CHANGED:'設定已更新，請重新整理。',
    RUN_EXPIRED:'此局已過期，請重新挑戰。',BOARD_CLOSED:'排行榜尚未開放。',
    NOT_READY:'活動正在維護，請稍後再試。',STATS_OFF:'本次不記錄遊玩統計。',
    NO_SCORE:'尚未登錄成績。',CLOSED:'目前未開放或已超過活動時間。'
  });
  let config,visible=false,viewId=null,viewSent=false,viewBusy=false;
  let session=null, pending=null, onReturn=null;
  function clear(){
    session=pending=onReturn=null;
    $('home').inert=false;
    $('homeGear').disabled=false;
  }
  function returned(){
    if(document.hidden)return;
    if(config)visible=true;
    if(pending?.consent)view();
    if(onReturn)onReturn();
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
  const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
  const fixed=Object.freeze({modeId:'runner',spell:true,timed:true,route:''});
  const responses={config:['CONFIG'],start:['STARTED'],finish:['FINISHED'],view:['VIEWED'],
    feedback:['THANKS'],register:['SAVED','UPDATED','KEPT'],participation:['PREFERENCE'],leaderboard:['BOARD']};
  function reason(e){return Object.prototype.hasOwnProperty.call(messages,e)?messages[e]:'連線失敗，請稍後重試。'}
  async function api(action,params={},owner=null){
    const payload={action,clientVersion:CONFIG.release,bankVersion:CONFIG.bankVersion,...params};
    if(action!=='config')Object.assign(payload,{eventId:config.eventId,modeId:'runner',ruleVersion:config.ruleVersion});
    if(owner){
      if(identity()!==owner)throw 'INVALID_IDENTITY';
      payload.idToken=liff.getIDToken();payload.accessToken=liff.getAccessToken();
      if(!payload.idToken||!payload.accessToken)throw 'AUTH_REQUIRED';
    }
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
    try{
      const response=await fetch(CONFIG.appsScriptUrl,{
        method:'POST',mode:'cors',credentials:'omit',redirect:'follow',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'text/plain;charset=UTF-8'},signal:controller.signal,body:JSON.stringify(payload)
      });
      if(!response.ok)throw 'RETRY';
      const value=await response.json();
      if(owner && identity()!==owner)throw 'INVALID_IDENTITY';
      if(value?.ok===false && typeof value.status==='string' && !Object.values(responses).flat().includes(value.status))throw value.status;
      if(value?.ok!==true || !responses[action].includes(value.status))throw 'RETRY';
      return value;
    }finally{clearTimeout(timer)}
  }
  function choice(text,parent=$('modal')){
    const label=add('label','',parent);label.className='choice';
    const box=add('input','',label);box.type='checkbox';box.checked=false;
    add('span',text,label);return box;
  }
  async function view(){
    if(!visible || document.hidden || !config.stats || !pending?.consent || viewSent || viewBusy)return;
    viewBusy=true;
    // 同一分頁登入往返沿用隨機瀏覽鍵，不存帳號、權杖或同意選項。
    const key='lili-view-'+config.eventId;
    try{
      if(!viewId){
        try{viewId=sessionStorage.getItem(key)}catch(_){}
        if(!/^[a-f0-9]{32}$/.test(viewId))viewId=id();
        try{sessionStorage.setItem(key,viewId)}catch(_){}
      }
      await api('view',{viewId,revision:config.revision,consent:true});viewSent=true;
    }catch(_){}finally{viewBusy=false}
  }
  function authError(error){
    return error==='INVALID_IDENTITY'||error==='AUTH_REQUIRED';
  }
  function refreshButton(where){
    action('重新整理',()=>location.reload(),true,where);
  }
  function enter(){
    if(pending)return;
    home();phase='settings';$('home').inert=true;$('homeGear').disabled=true;
    const ticket=pending={requestId:id(),busy:false,consent:false};
    const cancel=()=>{modalBack=home;action('回到主選單',home)};
    panel(config.title,config.announcement||'地政二選一');
    if(!config.active){add('strong',messages.CLOSED);refreshButton();cancel();return}
    instructions();
    add('small','開始與送出時會用 LINE 權杖驗證帳號和好友。開局暫存局次、題序、活動內代碼及時間，用於驗證成績。');
    if(config.notice)add('small',config.notice).className='note';
    add('small',config.registration?'成績由你在結算時自行登錄。未登錄不列入名單。':'本活動目前不開放登錄，仍可遊玩。');
    let consent;
    if(config.stats){
      add('small','選用統計供評估宣導效果，記錄隨機瀏覽鍵、活動內代碼、開局與結算時間、結果、分數、登錄狀態及逐題正誤、重試與逾時。不同意也能遊玩與依規則登錄。');
      consent=choice('我同意提供這一局的遊玩統計（選填）');
      consent.id='analytics';
    }
    action('出發！',()=>{
      if(pending!==ticket||ticket.busy)return;
      ticket.consent=!!consent?.checked;
      check();
    },true);
    cancel();
    async function check(){
      if(ticket!==pending || ticket.busy)return;
      ticket.busy=true;onReturn=null;
      panel('準備出發','正在確認 LINE 好友與題組…');
      view();
      const friend=()=>{
        panel('還差一步！','請加入「測試用LineBot」好友或解除封鎖，回來後重新確認。');
        friendAction($('modal'),check);cancel();
      };
      let stage='friend';
      try{
        const owner=identity();
        if(!owner){
          panel('登入 LINE','請使用具測試資格的 LINE 帳號並允許存取個人檔案。');
          action('登入 LINE',login,true);cancel();return;
        }
        if(ticket.owner && ticket.owner!==owner)throw 'INVALID_IDENTITY';
        ticket.owner=owner;
        const result=await limited(liff.getFriendship());
        if(ticket!==pending)return;
        if(typeof result?.friendFlag!=='boolean' || identity()!==owner)throw 'RETRY';
        if(!result.friendFlag){friend();return}
        stage='start';
        const run=await api('start',{...fixed,requestId:ticket.requestId,revision:config.revision,consent:ticket.consent},owner);
        if(ticket!==pending)return;
        if(!Array.isArray(run.deck)||run.deck.length!==5||new Set(run.deck).size!==5||
          !run.runId || run.consent!==ticket.consent)throw 'INVALID_RUN';
        const cards=run.deck.map(qid=>QUESTIONS.find(q=>q.id===qid));
        if(!cards.every(Boolean))throw 'BANK_CHANGED';
        clear();session={owner,run,cards};start(cards);
        if(document.hidden)backgroundGame();
      }catch(error){
        if(ticket!==pending)return;
        if(error==='NOT_FRIEND'){friend();return}
        panel(stage==='friend'?'無法確認好友狀態':'無法開始挑戰',reason(error));
        if(['CONFIG_CHANGED','EVENT_CHANGED','CLOSED','BANK_CHANGED'].includes(error))refreshButton();
        else if(authError(error))action('重新登入 LINE',login,true);
        else action('重新確認',check,true);
        cancel();
      }finally{ticket.busy=false}
    }
  }
  function issued(cards){return !!session && session.cards===cards}
  function registration(){
    if(!session || phase!=='end'||(hp>0 && results.length!==5))return;
    const current=session,{owner,run}=session;
    const report={...fixed,runId:run.runId,deck:deck.map(c=>c.id),
      rounds:results.map(r=>({id:r.card.id,collectSeconds:r.collectSeconds,
        attempts:r.attempts.map(a=>({side:a.selected,seconds:a.seconds,timeout:a.timeout}))}))};
    const box=add('div','');box.className='breakdown';box.id='registration';
    add('strong',config.title,box);
    const statsNote=add('small','',box);
    const valid=()=>session===current && phase==='end';
    let eligible=config.registration && (!config.pass||hp>0) && Number(fmt(scoreSummary(results,5).total))>=config.min;
    const limit=add('small','',box);
    function restrictions(){
      limit.textContent=eligible?'可自願登錄，最低 '+config.min+' 分'+(config.pass?'，須通關。':'。'):
        '本局未達門檻或登錄已關閉。最低 '+config.min+' 分'+(config.pass?'，須通關。':'。');
    }
    restrictions();
    if(eligible){
      add('small','按下登錄會傳送 LINE 驗證資料及本局作答，供核對最高分。私人名單保存帳號識別碼、顯示名稱、最高分與時間。每局另記活動內鍵、局次、時間、分數及登錄結果，供查核及防止重複。',box);
      if(config.board)add('small','首次登錄可選擇公開。已登錄者沿用參榜設定，請到排行榜另行加入或退出。代號是化名，仍可能被辨識。',box);
    }
    const listed=eligible && config.board?choice('同意以活動代號公開分數與名次',box):null;
    const note=add('strong','',box);note.setAttribute('role','status');
    const controls=add('footer','',box);
    let saved=false,selectedListing;
    function offer(){
      controls.replaceChildren();onReturn=null;
      if(!eligible)return;
      const button=action('登錄成績',async()=>{
        if(!valid()||button.disabled)return;
        button.disabled=true;note.textContent='正在登錄…';
        if(selectedListing===undefined)selectedListing=!!listed?.checked;
        if(listed)listed.disabled=true;
        try{
          const r=await api('register',{...report,listed:selectedListing},owner);
          if(!valid())return;
          if(!Number.isFinite(r.score)||r.score<0||r.score>100||typeof r.listed!=='boolean')throw 'RETRY';
          saved=true;controls.replaceChildren();statsNote.textContent='';
          note.textContent=messages[r.status]+'，私人最高 '+r.score+' 分。'+(r.listed?'已參加公開排行。':'未參加公開排行。');
          if(config.board)action('查看我的排名',()=>board(null),true,controls);
        }catch(error){
          if(!valid())return;
          controls.replaceChildren();
          note.textContent=reason(error);
          if(error==='NOT_FRIEND'){
            const recheck=async()=>{
              try{
                const result=await limited(liff.getFriendship());
                if(valid() && result?.friendFlag===true){note.textContent='好友確認成功，請再按登錄。';offer()}
              }catch(_){if(valid())note.textContent='無法確認好友狀態，請稍後重新確認。'}
            };
            friendAction(controls,recheck);
          }else if(authError(error))action('重新登入並重玩',()=>{home();login()},true,controls);
          else if(['BANK_CHANGED','EVENT_CHANGED','BOARD_CLOSED'].includes(error))refreshButton(controls);
          else if(!['CLOSED','INVALID_RUN','RUN_EXPIRED','INELIGIBLE'].includes(error)){
            if(error!=='BUSY')note.textContent=retry;
            offer();
          }
        }
      },true,controls);
    }
    offer();
    if(config.feedback)feedbackButton(report,owner,valid);
    // 只有已同意的局自動批次送出。register 可補齊中斷的 finish。
    if(run.consent){
      statsNote.textContent='正在確認本局統計…';
      api('finish',report,owner).then(r=>{
        if(!valid()||saved)return;
        statsNote.textContent='本局已記錄遊玩統計。';
        if(!r.registration){eligible=false;restrictions();controls.replaceChildren()}
      }).catch(()=>{if(valid()&&!saved)statsNote.textContent='尚未確認統計結果，仍可查看本機分數。'});
    }else{
      api('config').then(r=>{
        if(!valid()||saved)return;
        const c=r.config;
        if(c.eventId!==config.eventId || !c.registration || (c.pass && !hp) ||
          Number(fmt(scoreSummary(results,5).total))<c.min){
          eligible=false;controls.replaceChildren();
          limit.textContent=c.eventId!==config.eventId?messages.EVENT_CHANGED:
            !c.registration?'目前已關閉登錄或超過活動時間。':'本局未達目前的登錄條件。';
        }
      }).catch(()=>{});
    }
  }
  function feedbackButton(report,owner,valid){
    const entry=action('給我們回饋',open);
    const thanks=add('strong','');
    thanks.setAttribute('role','status');
    let pendingReply=null;
    function open(){
      if(!valid()||entry.disabled)return;
      const dialog=$('modal'),previous=Array.from(dialog.childNodes),scroll=dialog.scrollTop;
      let busy=false,rating=0;
      function leave(){
        if(busy || !valid())return;
        modalBack=null;dialog.replaceChildren(...previous);
        dialog.scrollTop=scroll;
        (entry.disabled?thanks:entry).focus({preventScroll:true});
      }
      showModal();modalBack=leave;
      const form=add('div','');form.id='feedback';
      const put=(tag,text)=>add(tag,text,form);
      put('h2','給我們回饋');
      put('small','自願填寫，不影響成績、排名或活動資格。');
      if(config.prompt)put('small',config.prompt).className='note';
      put('strong','這次遊戲對你認識地政服務有幫助嗎？（必填）');
      const row=put('div','');row.className='ratings';row.setAttribute('role','group');
      row.setAttribute('aria-label','自評幫助程度');
      const buttons=[1,2,3,4,5].map(n=>{
        const btn=action(String(n),()=>select(n),false,row);
        btn.setAttribute('aria-label',n+' 分');return btn;
      });
      const endpoints=put('small','');endpoints.className='ends';
      add('span','完全沒有',endpoints);add('span','非常有幫助',endpoints);
      put('label','下次想多了解什麼？（選填）').htmlFor='interest';
      const interest=put('select','');interest.id='interest';
      for(const item of ['',...new Set(QUESTIONS.map(q=>q.topic)),'其他'])
        add('option',item||'不指定',interest).value=item;
      put('label','還有哪些地方可以改進？（選填）').htmlFor='opinion';
      const comment=put('textarea','');comment.id='opinion';comment.rows=3;comment.autocomplete='off';
      comment.placeholder='請勿填寫個資或個案內容';
      const counter=put('small','');
      put('small','送出時以 LINE 與本局作答驗證資格並防止重送。回饋內容不附姓名，限授權人員用於改善遊戲與宣導，僅彙總分析。個案請洽本所。');
      const contact=put('a','中壢地政事務所網站 ↗');
      contact.href='https://www.zhongli-land.tycg.gov.tw/';contact.target='_blank';contact.rel='noopener noreferrer';
      const status=put('strong','');status.setAttribute('role','status');
      const send=action('送出回饋',submit,true,form),cancel=action('取消',leave,false,form);
      const controls=[...buttons,interest,comment,send,cancel];
      function select(n){
        rating=n;buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i+1===n)));
        update();
      }
      function update(){
        const count=[...comment.value].length;
        counter.textContent=count+' / 200 字，請勿填寫個資或個案。';
        const unsafe=/^[\s'"]*[=+@-]|[<>\x00-\x1f\x7f-\x9f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/.test(comment.value.trim().normalize('NFKC'));
        status.textContent=count>200?'請縮短至 200 字以內。':unsafe?'請使用單行純文字，避免公式或標籤。':!rating?'請先選擇 1 至 5 分。':'';
        send.disabled=busy||!!status.textContent;
      }
      if(pendingReply){
        comment.value=pendingReply.comment;interest.value=pendingReply.topic;
      }
      function retryOnly(){
        for(const input of [...buttons,interest,comment])input.disabled=true;
        send.textContent='重新送出';cancel.textContent='返回成績';
        status.textContent='尚未確認收件，請重送原回饋。';
      }
      comment.oninput=update;select(pendingReply?.rating||0);
      if(pendingReply)retryOnly();
      async function submit(){
        if(busy||!valid()||send.disabled)return;
        busy=true;controls.forEach(c=>c.disabled=true);
        status.textContent='正在送出…';
        pendingReply={requestId:pendingReply?.requestId||id(),rating,topic:interest.value,comment:comment.value};
        try{
          await api('feedback',{...report,...pendingReply},owner);
          done();
        }catch(e){
          if(!valid())return;
          if(e==='ALREADY_SENT'){done();return}
          busy=false;controls.forEach(c=>c.disabled=false);
          // 斷線時第一份可能已寫入。只重送同一份，避免顯示與實際收件不一致。
          if(e==='INVALID_FEEDBACK'){
            pendingReply=null;status.textContent='請檢查評分與純文字內容。';return;
          }
          retryOnly();
          if(e==='FEEDBACK_OFF'){send.disabled=true;status.textContent='目前未開放回饋。'}
          else if(typeof e==='string'&&e!=='RETRY'&&e!=='BUSY')status.textContent=reason(e);
        }
      }
      function done(){
        if(!valid())return;
        busy=false;pendingReply=null;entry.hidden=entry.disabled=true;
        thanks.textContent='謝謝你！本局回饋已收到。';thanks.tabIndex=-1;
        leave();thanks.scrollIntoView({block:'center'});
      }
    }
  }
  function board(back){
    const dialog=$('modal'),previous=back?null:Array.from(dialog.childNodes),scroll=dialog.scrollTop;
    const focused=document.activeElement;
    let generation=0;
    function leave(){
      generation++;onReturn=null;
      if(back)back();
      else{
        dialog.replaceChildren(...previous);modalBack=null;
        dialog.scrollTop=scroll;focused?.focus({preventScroll:true});
      }
    }
    function begin(){
      showModal();modalBack=leave;
      add('h2','排行榜');add('strong',config.title);
    }
    function close(){action(back?'返回設定':'返回成績',leave)}
    async function load(page){
      onReturn=null;const token=++generation;
      begin();add('p','正在讀取排名…');close();
      const owner=identity();
      try{
        let r,personalError;
        try{r=await api('leaderboard',{page,mine:!!owner},owner)}
        catch(error){
          if(!owner||(!authError(error)&&error!=='NOT_FRIEND'))throw error;
          personalError=error;
          r=await api('leaderboard',{page,mine:false});
        }
        if(token!==generation)return;
        if(!Array.isArray(r.rows))throw 'RETRY';
        begin();
        add('small','最高分前 '+r.limit+' 名，並列同名次並保留榜尾同分。代號為化名，仍可能被辨識。');
        add('small','更新時間　'+new Date(r.updated).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}));
        if(!r.rows.length)add('p','目前沒有公開排名。');
        for(const entry of r.rows){
          const row=add('div','');row.className='rank';
          add('b',entry.rank,row);add('span',entry.alias,row);add('b',entry.score+' 分',row);
        }
        if(page>0)action('上一頁',()=>load(page-1));
        if(r.more)action('下一頁',()=>load(page+1));
        const self=add('div','');self.className='self';
        if(!owner || personalError){
          add('small',personalError?reason(personalError):'登入 LINE 並確認好友後可查詢自己的成績。',self);
          if(personalError==='NOT_FRIEND')friendAction(dialog,()=>load(page));
          else action('登入 LINE',login);
        }else{
          const m=r.mine;
          add('strong','我的排名　'+(!m?'尚未登錄':m.rank===null?'未參加公開排行':'第 '+m.rank+' 名'),self);
          add('span','我的最高分　'+(m?m.score:'—'),self);
          add('small','參榜人數　'+r.participants,self);
          if(m){
            if(m.rank!==null)add('small','我的代號　'+m.alias,self);
            const change=action(m.rank===null?'加入公開排行':'退出公開排行',async()=>{
              change.disabled=true;
              try{
                await api('participation',{listed:m.rank===null},owner);
                if(token===generation)load(0);
              }catch(e){if(token===generation){change.disabled=false;add('small',reason(e),self)}}
            });
          }
        }
        close();
      }catch(e){
        if(token!==generation)return;
        begin();add('p',e==='BOARD_CLOSED'?messages.BOARD_CLOSED:'讀取失敗。'+reason(e));
        if(authError(e))action('重新登入 LINE',login);
        else if(e==='NOT_FRIEND')friendAction(dialog,()=>load(0));
        else if(e!=='BOARD_CLOSED')action('重試',()=>load(page));
        else if(owner){
          const out=action('退出公開排行',async()=>{
            out.disabled=true;
            try{await api('participation',{listed:false},owner);out.textContent='已退出公開排行'}
            catch(err){out.textContent=reason(err)}
          });
        }
        close();
      }
    }
    load(0);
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
      try{
        config=(await api('config')).config;
        if(!config?.eventId||config.bankVersion!==bank.version||config.modeId!=='runner')throw 'BANK_CHANGED';
      }catch(e){panel('無法取得活動設定',reason(e));return}
      if(init({enter,registration,clear,issued,board})){
        clear();visible=!document.hidden;
      }
    }catch(_){panel('題庫讀取失敗','請確認網路、UTF-8 與 JSON 格式後重新整理。')}
    finally{
      clearTimeout(timer);
      if(!topics)action('重新整理',()=>location.reload(),true);
    }
  }
  boot();
})();
