'use strict';
/* 共編：每個物件各自同步。遠端改動只覆蓋本機沒有動過的物件；同一物件以最後送出的為準。 */
const Sync=(()=>{
  const C={...window.DECK_CONFIG},q=new URLSearchParams(location.hash.slice(1));
  if(/^selftest/.test(q.get('deck')||''))C.deck=q.get('deck');
  const key=q.get('edit')||'';let rev=0,ws=null,joined=false,ref=0,beat,poll,retry,sendTimer,sending=false,failed=0,pulling=null,again=false,ready=false,deferred=[],canEdit=false,expiry=Date.parse(C.expires),over=false;
  const canon=v=>Array.isArray(v)?'['+v.map(canon).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}':typeof v==='number'?String(+v||0):JSON.stringify(v??null);
  const GUIDES='__guides',SLIDE='__slide',id=(s,o)=>s+'/'+o;
  function mapOf(d){const m=new Map();for(const s of d){m.set(id(s.id,SLIDE),canon({title:s.title,pos:s.pos}));for(const o of s.objects)m.set(id(s.id,o.id),canon(o));m.set(id(s.id,GUIDES),canon(s.guides))}return m}
  let synced=new Map(),checked=false;
  const seen=new Map(); // 每個物件目前已知的伺服器版本，較舊的回應一律忽略
  // 保留原本的物件參照，屬性面板正在使用的物件才不會變成舊資料
  function overwrite(t,v){for(const k of Object.keys(t))if(!(k in v))delete t[k];for(const k of Object.keys(v))if(k==='style'&&t.style)overwrite(t.style,v.style);else t[k]=v[k]}
  async function rpc(fn,body){
    const r=await fetch(C.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:C.key,'Content-Type':'application/json'},body:JSON.stringify({p_deck:C.deck,...body}),signal:AbortSignal.timeout(20000)});
    const t=await r.text();if(!r.ok){const e=Error(t.slice(0,200));e.status=r.status;throw e}return t?JSON.parse(t):null;
  }
  function state(){
    const el=$('sync');if(!el)return;const dirty=canEdit&&ready&&hasChanges();
    const [c,t]=!ready?['wait','連線中…']:failed?['bad',canEdit?'離線，修改尚未儲存':'離線，重新連線中']:sending||dirty?['wait','儲存中…']:['ok',canEdit?'已同步':'即時更新中'];
    el.className=c;el.textContent=t;
  }
  function changes(){
    const now=mapOf(deck),out=[];
    for(const [k,v] of now)if(synced.get(k)!==v){const i=k.indexOf('/');out.push({k,v,s:k.slice(0,i),o:k.slice(i+1),d:JSON.parse(v)})}
    for(const k of synced.keys())if(!now.has(k)){const i=k.indexOf('/');out.push({k,v:undefined,s:k.slice(0,i),o:k.slice(i+1),d:null,x:true})}
    return out;
  }
  const hasChanges=()=>changes().length>0;
  let label=null;
  function queue(l){if(!canEdit)return;if(l)label=l;clearTimeout(sendTimer);sendTimer=setTimeout(send,250);state()}
  async function send(){
    if(!canEdit||sending||!ready||over)return;if(drag){queue();return}
    const list=changes();if(!list.length){state();return}
    sending=true;state();const l=label;label=null;
    try{
      const r=await rpc('deck_save',{p_key:key,p_label:l,p_changes:list.map(({s,o,d,x})=>x?{s,o,d,x}:{s,o,d})});
      for(const c of list)if((seen.get(c.k)||0)<=r){seen.set(c.k,r);c.v===undefined?synced.delete(c.k):synced.set(c.k,c.v)}failed=0;sending=false;
      if(hasChanges())queue();
    }catch(e){
      sending=false;label=l;
      if(/expired/.test(e.message)){expire();return}
      if(/bad_key/.test(e.message)){canEdit=false;say('編輯網址已失效，修改沒有儲存');setMode();return}
      failed++;clearTimeout(sendTimer);sendTimer=setTimeout(send,Math.min(15000,1000*2**failed));
    }
    state();
  }
  function valid(o){try{return o&&typeof o==='object'&&validObject(o)}catch{return false}}
  function apply(items){
    if(drag){deferred.push(...items);return}
    items=items.filter(it=>(seen.get(id(it.s,it.o))||0)<=it.r);
    const here=mapOf(deck),viewing=current().id;let touched=false;
    for(const it of items){
      if(it.o!==SLIDE)continue;
      const k=id(it.s,SLIDE),at=deck.findIndex(s=>s.id===it.s),base=seed.find(s=>s.id===it.s);
      if(edit&&at===page){deferred.push(it);continue}
      const data=it.x?undefined:it.d??(base&&{title:base.title,pos:base.pos});
      if(data&&(typeof data.title!=='string'||!Number.isFinite(data.pos)))continue;
      if(!data){
        seen.set(k,it.r);if(at<0||deck.length<2)continue;
        for(const q of [...synced.keys()])if(q.startsWith(it.s+'/'))synced.delete(q);
        deck.splice(at,1);touched=true;continue;
      }
      seen.set(k,it.r);const next=canon({title:data.title,pos:data.pos}),clean=here.get(k)===synced.get(k);if(at>=0)synced.set(k,next);
      if(at<0&&synced.has(k)){synced.set(k,next);continue} // 這頁剛在本機刪除、還沒送出，不要讓舊回應把它加回來
      if(at<0){deck.push({id:it.s,title:data.title,pos:data.pos,reference:base?.reference,thumb:base?.thumb,objects:[],guides:[]});synced.set(k,next);synced.set(id(it.s,GUIDES),'[]');touched=true}
      else if(clean&&here.get(k)!==next){deck[at].title=data.title;deck[at].pos=data.pos;touched=true}
    }
    sortPages();const now=deck.findIndex(s=>s.id===viewing);
    if(now>=0)page=now;else{page=Math.min(page,deck.length-1);selected.clear();say('剛才那一頁已被其他人刪除')}
    for(const it of items){
      if(it.o===SLIDE)continue;
      const k=id(it.s,it.o),slide=deck.find(s=>s.id===it.s);if(!slide)continue;
      if(drag||(edit&&slide===current()&&edit.o.id===it.o)){deferred.push(it);continue}
      const base=seed.find(s=>s.id===it.s)||{objects:[],guides:[]},isGuide=it.o===GUIDES;
      let data=it.x?undefined:it.d??(isGuide?base.guides:base.objects.find(o=>o.id===it.o));
      if(data!==undefined&&!isGuide&&!valid(data))continue;
      if(data!==undefined&&!isGuide&&data.id!==it.o)continue;
      if(isGuide&&!(Array.isArray(data)&&data.every(g=>['v','h'].includes(g?.axis)&&Number.isFinite(g.pos))))continue;
      const next=data===undefined?undefined:canon(data),mine=here.has(k)?here.get(k):isGuide?canon(slide.guides):undefined,clean=mine===synced.get(k);
      seen.set(k,it.r);next===undefined?synced.delete(k):synced.set(k,next);
      if(!clean||mine===next)continue;
      touched=true;
      if(isGuide){slide.guides=copy(data);continue}
      const i=slide.objects.findIndex(o=>o.id===it.o);
      if(data===undefined){if(i>=0)slide.objects.splice(i,1);selected.delete(it.o)}
      else if(i>=0)overwrite(slide.objects[i],copy(data));else slide.objects.push(copy(data));
    }
    if(!touched)return;
    warm();
    for(const s of deck)s.objects.sort((a,b)=>a.z-b.z||(a.id<b.id?-1:1));
    const typing=edit&&document.activeElement===edit.input;
    if($('inspector').contains(document.activeElement)&&document.activeElement.matches('input,select')){drawArt();nav();overlay()}else render();
    if(typing){const el=$('art').querySelector('[data-id="'+CSS.escape(edit.o.id)+'"]');if(el)el.style.visibility='hidden'}
  }
  function settle(){if(deferred.length&&!drag&&!edit){const d=deferred;deferred=[];apply(d)}}
  async function pull(){
    if(over)return;if(pulling){again=true;return pulling}
    pulling=(async()=>{
      try{
        const r=await rpc('deck_load',{p_since:rev});
        if(!r)throw Error('missing deck');if(r.expired){expire(r.expires_at);return}
        expiry=Date.parse(r.expires_at);for(const it of r.items)it.r=r.rev;apply(r.items);rev=Math.max(rev,r.rev);ready=true;if(!canEdit||!hasChanges())failed=0;await authorize();
      }catch(e){failed++}
      state();
    })();
    await pulling;pulling=null;if(again){again=false;return pull()}
  }
  async function authorize(){
    if(checked||!key||over)return;
    const yes=await rpc('deck_can_edit',{p_key:key});checked=true;canEdit=yes===true;setMode();if(!canEdit)say('編輯網址不正確，目前只能觀看');
  }
  function connect(){
    if(over)return;clearInterval(beat);joined=false;
    try{ws=new WebSocket(C.url.replace('http','ws')+'/realtime/v1/websocket?apikey='+encodeURIComponent(C.key)+'&vsn=1.0.0')}catch{return}
    const topic='realtime:deck:'+C.deck,tell=(t,event,payload)=>ws.readyState===1&&ws.send(JSON.stringify({topic:t,event,payload,ref:String(++ref),join_ref:'1'}));
    ws.onopen=()=>{tell(topic,'phx_join',{config:{broadcast:{ack:false,self:false},presence:{key:''},postgres_changes:[],private:false}});beat=setInterval(()=>tell('phoenix','heartbeat',{}),25000)};
    ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}
      if(m.topic===topic&&m.event==='phx_reply'&&m.payload?.status==='ok'&&!joined){joined=true;pull()}
      if(m.event==='broadcast')pull();
      if(m.topic===topic&&(m.event==='phx_error'||m.event==='phx_close'))ws.close()};
    ws.onclose=()=>{clearInterval(beat);joined=false;clearTimeout(retry);if(!over)retry=setTimeout(connect,4000)};
  }
  function tick(){
    clearTimeout(poll);if(over)return;if(Date.now()>=expiry){expire();return}
    poll=setTimeout(async()=>{if(!document.hidden)await pull();tick()},joined&&!failed?20000:4000);
  }
  function expire(at){
    over=true;canEdit=false;clearTimeout(poll);clearTimeout(sendTimer);ws?.close();
    const d=new Date((at?Date.parse(at):expiry)-1).toLocaleDateString('zh-TW',{timeZone:'Asia/Taipei',year:'numeric',month:'long',day:'numeric'});
    $('gate').hidden=false;$('gate').replaceChildren();const h=make('h1'),p=make('p');h.textContent='這份簡報已到期';p.textContent='開放期限到 '+d+' 為止。需要再次開啟，請聯絡簡報擁有者。';$('gate').append(h,p);
  }
  function setMode(){viewOnly=!canEdit;document.body.classList.toggle('viewOnly',viewOnly);$('modeLabel').textContent=canEdit?'共同編輯':'觀看模式';selected.clear();render();state()}
  // ---- uploaded pictures live in their own table; objects only carry the id
  const loading=new Map();
  function fetchAsset(aid){
    if(loading.has(aid))return;
    loading.set(aid,rpc('deck_asset_get',{p_id:aid}).then(d=>{if(!d)throw Error('missing');putLocal(aid,d);if(!drag&&!edit){drawArt();nav()}}).catch(()=>setTimeout(()=>loading.delete(aid),8000)));
  }
  function putLocal(aid,data){window.ART_ASSETS[aid]=data;alphaMaps.delete(aid);pics.delete(aid);minis.clear()}
  async function upload(data){
    const h=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data))),aid='u:'+[...h].map(b=>b.toString(16).padStart(2,'0')).join('');
    await rpc('deck_asset_put',{p_key:key,p_id:aid,p_data:data});putLocal(aid,data);return aid;
  }
  async function history(){
    const p=dialog('版本備份');note(p,'每隔約 10 分鐘有修改時會自動備份，匯入或還原前也會備份一次，保留最近 60 份。還原會套用到所有人的畫面。');
    let list;try{list=await rpc('deck_history',{p_key:key})}catch{note(p,'目前無法讀取備份，請稍後再試。');return}
    if(!list.length)note(p,'目前還沒有備份。');
    for(const v of list){const r=make('div','guideRow version'),t=make('span');t.textContent=new Date(v.at).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})+'　'+v.label;
      const b=btn('還原',async()=>{if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='確定還原？';return}
        b.disabled=true;clearTimeout(sendTimer);
        try{while(sending)await new Promise(r=>setTimeout(r,80));await send();await rpc('deck_restore',{p_key:key,p_id:v.id});await pull();past=[];future=[];historyButtons();$('dialog').close();say('已還原備份')}catch{b.disabled=false;b.textContent='還原失敗，再試一次'}});
      r.append(t,b);p.append(r)}
  }
  async function start(){
    synced=mapOf(seed);setMode();await Promise.race([pull(),new Promise(r=>setTimeout(r,4000))]);
    if(over)return;connect();tick();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()});addEventListener('online',()=>{pull();queue()});
    addEventListener('beforeunload',e=>{if(canEdit&&hasChanges()){send();e.preventDefault();e.returnValue=''}});
  }
  return{start,upload,fetchAsset,queue,settle,mapOf,canon,history,get canEdit(){return canEdit},get idle(){return ready&&!sending&&!hasChanges()},get joined(){return joined},viewUrl:()=>location.origin==='null'?location.href.split('#')[0]:location.origin+location.pathname,editUrl:()=>location.href};
})();
