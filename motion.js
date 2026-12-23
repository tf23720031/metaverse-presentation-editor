'use strict';
/* 播放動畫。預設編排放在 PLAN，不寫進簡報資料；使用者改過動畫的物件以自己的設定為準。 */
const Motion=(()=>{
  const TYPES={none:'無',fade:'淡入',rise:'上移',left:'從左滑入',right:'從右滑入',zoom:'放大',wipe:'向右展開',wipeR:'向左展開',wipeUp:'向上展開',draw:'描繪線條',count:'數字累加',dock:'拼合就位',emerge:'從遠方浮現'},LOOPS={none:'無',float:'漂浮',pulse:'脈動',beacon:'光暈擴散'};
  const r=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
  // [步驟, 效果, 物件編號, {d:時長, w:延遲, sx/sy:依位置錯開}]
  const sections=(a,b,c)=>[[1,'fade',a,{sy:300}],[2,'fade',b,{sy:300}],[3,'fade',c,{sy:300}]];
  const PLAN={
    1:[[0,'wipe',[4],{d:1200}],[0,'fade',[5],{d:1000,w:800}],[0,'rise',[0],{w:200,d:800}],[0,'draw',[3],{w:800,d:700}],[0,'fade',[1],{w:1100}]],
    2:[[0,'rise',[0]],[0,'fade',[7],{d:700}],[0,'zoom',[4,5],{w:150,d:800}],[0,'rise',[6,2],{w:800}],[1,'wipe',[8,1,9],{d:900}]],
    3:[[0,'rise',[0]],[0,'zoom',[38],{d:900,w:200}],[0,'draw',r(25,29),{w:900}],[0,'fade',r(1,10),{w:1100}],[1,'wipe',[39,11],{d:1000}],[1,'draw',[30,31],{w:300}],[1,'fade',[55,56,57,60,61,62,63],{w:900}],[1,'wipeUp',r(40,51),{w:500,sx:1200}],[1,'fade',r(12,23),{w:700,sx:1200}],[1,'draw',r(32,37),{w:1000,sx:1200,d:400}]],
    4:[[0,'rise',[0]],[0,'rise',[14,27],{w:300,d:800}],[0,'draw',[9],{w:900}],[0,'fade',[1,2],{w:1000}],[1,'wipe',[12,25],{d:700}],[1,'rise',[15,26,23],{w:500,d:800}],[1,'draw',[10],{w:1100}],[1,'fade',[3,4],{w:1200}],[2,'wipe',[13,24],{d:700}],[2,'rise',[16,21],{w:500,d:900}],[2,'draw',[11],{w:1200}],[2,'fade',[5,6],{w:1300}],[3,'rise',[17,7]]],
    5:[[0,'rise',[0]],[0,'zoom',[23,14,15],{w:300,d:700}],[1,'zoom',[24],{d:900}],[1,'fade',[12,13],{w:500}],[2,'zoom',[25],{d:1000}],[2,'fade',[10,11],{w:500}],[2,'fade',[30,31,32,33,34,35],{w:900}],[3,'draw',[17]],[3,'fade',[20,1,2,3],{w:250}],[3,'draw',[18],{w:500}],[3,'fade',[21,4,5,6],{w:750}],[3,'draw',[19],{w:1000}],[3,'fade',[22,7,8,9],{w:1250}]],
    6:[[0,'rise',[0]],[0,'rise',[29],{w:200}],[0,'rise',[28],{w:450}],[0,'rise',[27],{w:700}],[0,'rise',[26],{w:950}],[0,'rise',[25],{w:1200}],[0,'fade',[34,35,36,37,38,39,40,41,42],{w:1700}],[1,'left',[1,2]],[1,'draw',r(19,21),{w:400,sy:500}],[1,'fade',r(5,10),{w:300,sy:500}],[2,'right',[3,4]],[2,'draw',r(22,24),{w:400,sy:500}],[2,'fade',r(11,16),{w:300,sy:500}],[3,'wipe',[30],{d:800}],[3,'fade',[17],{w:500}]],
    7:[[0,'rise',[0]],[0,'wipe',[13],{d:1400}],[0,'fade',[17,20,21,22,23,24,25],{w:1200}],...sections([8,1,4],[11,9,2,5],[12,10,3,6])],
    8:[[0,'rise',[0]],[0,'zoom',[26,9],{w:300}],[0,'fade',[45,46],{w:700}],[1,'fade',[21,1,4],{sy:300}],
      [2,'fade',[24,22,2,5],{sy:300}],[2,'wipe',[34],{d:600}],[2,'fade',[29,13,47,48,49],{w:500}],[2,'wipe',[35],{w:900,d:700}],[2,'zoom',[30,14],{w:1500}],[2,'fade',[50,51],{w:1700}],[2,'wipe',[36],{w:1900,d:600}],[2,'zoom',[31,15],{w:2400}],[2,'draw',[20],{w:2000}],[2,'fade',[17],{w:2200}],
      [3,'fade',[25,23,3,6],{sy:300}],[3,'wipe',[32],{d:500}],[3,'fade',[27,10,11,42,43,44],{w:400}],[3,'wipe',[33],{w:800,d:350}],[3,'zoom',[28,12],{w:1100}],[3,'draw',[19],{w:900}],[3,'fade',[16],{w:1100}],[3,'count',[7],{w:1300,d:1500}],[3,'fade',[8],{w:2600}]],
    9:[[0,'rise',[0]],[0,'fade',[18,16,17,7,8,10],{d:1000}],...sections([11,1,4],[14,12,2,5],[15,13,3,6])],
    10:[[0,'rise',[0]],[0,'fade',[1],{w:300}],[0,'fade',[5],{w:300}],[0,'wipe',[35],{w:500,d:700}],[0,'fade',[6],{w:1000}],[0,'wipe',[34],{w:1200,d:700}],[0,'zoom',[31,32,33],{w:700,sx:1000}],[0,'fade',[7],{w:1800}],
      [1,'rise',[37]],[1,'fade',[36,2,44,46,53,...r(8,14)],{w:350}],[2,'rise',[39]],[2,'fade',[38,3,47,50,54,...r(15,21)],{w:350}],[3,'rise',[41]],[3,'fade',[40,4,45,48,49,51,55,...r(22,28)],{w:350}],[4,'wipe',[42],{d:800}],[4,'fade',[29],{w:500}]],
    11:[[0,'rise',[0]],[0,'fade',[1],{w:300}],[0,'fade',[35,36,37,38,39,19,20,43,44,45,46,47,48,49,50,51,52,54,55,56],{w:200,d:800}],
      // 每一步放上一個因素：框滑入、引線描出，砝碼再落進秤盤（砝碼由 Balance 處理）。先風險、後效益。
      ...[[29,14,2,3,23],[30,15,6,7,24],[31,16,8,9,25],[64,62,10,11,65],[32,63,4,5,26],[33,17,60,61,27],[34,18,12,13,28]].flatMap(([box,num,a,b,line],i)=>[[i+1,i<4?'left':'right',[box,num,a,b],{d:500}],[i+1,'draw',[line],{w:300,d:500}]]),
      [8,'wipe',[40],{d:800}],[8,'fade',[21],{w:500}]],
    // 第 12 頁：射線從消失點往外畫出，ROI 焦點亮起；五個方向的文字依序從消失點飛進框裡，最後焦點連到趨勢預測
    12:[[0,'rise',[0]],[0,'fade',[1],{w:300}],[0,'fade',[39,...r(40,52),55,54],{d:1200}],[0,'wipeR',r(27,35),{w:500,d:1300}],
      [0,'fade',r(21,25),{w:300,sx:900}],[0,'zoom',[59,60],{w:1500,d:700}],[0,'fade',[58],{w:1900,d:700,loop:'beacon'}],
      // 射線圖在框的位置是挖空的，框要先出現；文字再從消失點飛進框裡
      ...[[2,3,4],[5,6,7],[8,9,10],[11,12,13],[14,15,16]].map((ids,i)=>[i+1,'emerge',ids,{d:900,ox:1128,oy:378}]),
      [6,'draw',[20],{d:500}],[6,'zoom',[26,17,18],{w:350}]],
    // 第 13 頁：三項建議依序滑入；拼圖卡進缺口後，藍色從下往上擴散到整棟建築，再打出結語
    13:[[0,'rise',[0]],[0,'fade',[1],{w:300}],[0,'wipeUp',[19],{w:200,d:1500}],[0,'fade',[11,24,25,26,27,28,29,30,31,32,33,34,35,36,37,39],{w:1500}],[1,'left',[15,2,3,4]],[2,'left',[16,5,6,7]],[3,'left',[17,8,9,10]],[4,'dock',[18],{d:900}],[4,'wipeUp',[42],{w:850,d:1600}],[4,'fade',[12],{w:1300}],[5,'wipe',[20],{d:700}],[5,'fade',[13],{w:400}]]
  };
  const table=new Map();
  window.SOURCE_DECK.forEach((s,i)=>{
    const byNum=new Map(s.objects.map(o=>[+o.id.split('-').pop(),o]));
    for(const [step,type,nums,o={}] of PLAN[i+1]||[]){
      const list=nums.map(n=>byNum.get(n)).filter(Boolean),k=o.sx?'x':'y',span=o.sx||o.sy||0,c=list.map(b=>b[k]+(k==='x'?b.w:b.h)/2),lo=Math.min(...c),hi=Math.max(...c);
      list.forEach((b,j)=>table.set(b.id,{type,step,duration:o.d||600,delay:(o.w||0)+(span&&hi>lo?Math.round(span*(c[j]-lo)/(hi-lo)):0),loop:o.loop||'none',...(o.ox!=null&&{ox:o.ox,oy:o.oy})}));
    }
  });
  const BASE={type:'none',step:0,duration:600,delay:0,loop:'none'};
  function of(o){const a=o.animation||{};return a.custom||a.type!=='none'?{...BASE,...a}:{...BASE,...table.get(o.id)}}
  const bake=(o,from)=>{const a=of(from);o.animation={...a,custom:true};return o};
  let step=0,timer,epoch=0,auto=null,holding=false;
  const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches,list=()=>objects().filter(o=>!o.hidden),node=o=>$('art').querySelector('[data-id="'+CSS.escape(o.id)+'"]');
  const last=()=>Math.max(0,...list().map(o=>{const a=of(o);return a.type==='none'?0:a.step|0})),shown=o=>{const a=of(o);return a.type==='none'||(!holding&&(a.step|0)<=step)};
  const isAuto=()=>auto??viewOnly;
  const OFFSET='translate(54px,-16px) ';
  // 每次重畫後，把還沒輪到的物件藏起來
  function afterDraw(){
    if(playing)for(const o of list()){
      const el=node(o);if(!el)continue;
      if(!shown(o)){if(of(o).type==='dock'){el.style.transform=OFFSET+el.style.transform;loop(el,'float')}else{el.style.opacity=0;el.dataset.wait='1'}}
      else if(of(o).loop!=='none')loop(el,of(o).loop);
    }
    Balance.attach();
  }
  function loop(el,kind){
    if(calm())return;
    if(kind==='beacon'){const t={duration:2000,iterations:Infinity,easing:'ease-out'},op=parseFloat(el.style.opacity||1);el.animate([{transform:'scale(.7)'},{transform:'scale(1.7)'}],{...t,composite:'add'});el.animate([{opacity:Math.min(1,op*2.5)},{opacity:0}],t);return}
    const f=kind==='float'?[{transform:'translateY(0)'},{transform:'translateY(-9px)'}]:[{transform:'scale(1)'},{transform:'scale(1.045)'}];
    el.animate(f,{duration:kind==='float'?1700:900,iterations:Infinity,direction:'alternate',easing:'ease-in-out',composite:'add'});
  }
  function run(n){
    clearTimeout(timer);const mine=++epoch;let end=0;
    for(const o of list()){
      const a=of(o);if(a.type==='none'||(a.step|0)!==n)continue;
      const el=node(o);if(!el)continue;end=Math.max(end,a.delay+a.duration);if(calm())continue;
      const opt={duration:a.duration,delay:a.delay,fill:'backwards',easing:'cubic-bezier(.2,.7,.2,1)'},base=el.style.transform,op=o.opacity,go=(f,x)=>el.animate(f,{...opt,...x}),E='-40px';
      const inset=(t,r,b,l)=>'inset('+[t,r,b,l].join(' ')+')',open=inset(E,E,E,E);
      switch(a.type){
        case'rise':go([{opacity:0,transform:'translateY(28px) '+base},{opacity:op,transform:base}]);break;
        case'left':go([{opacity:0,transform:'translateX(-46px) '+base},{opacity:op,transform:base}]);break;
        case'right':go([{opacity:0,transform:'translateX(46px) '+base},{opacity:op,transform:base}]);break;
        case'zoom':go([{opacity:0,transform:base+' scale(.72)'},{opacity:op,transform:base+' scale(1.03)',offset:.75},{opacity:op,transform:base}]);break;
        case'wipe':go([{clipPath:inset(E,'100%',E,E)},{clipPath:open}],{easing:'ease-in-out'});break;
        case'wipeR':go([{clipPath:inset(E,E,E,'100%')},{clipPath:open}],{easing:'ease-in-out'});break;
        case'wipeUp':go([{clipPath:inset('100%',E,E,E)},{clipPath:open}],{easing:'ease-in-out'});break;
        // 從消失點（未指定時為頁面中央）縮小處沿透視方向飛到定位
        case'emerge':{const dx=(a.ox??672)-(o.x+o.w/2),dy=(a.oy??378)-(o.y+o.h/2);go([{opacity:0,transform:'translate('+dx+'px,'+dy+'px) scale(.12) '+base},{opacity:op,transform:'translate('+dx*.06+'px,'+dy*.06+'px) scale(1.02) '+base,offset:.8},{opacity:op,transform:base}],{easing:'cubic-bezier(.2,.6,.2,1)'});break}
        case'dock':go([{transform:OFFSET+base},{transform:'translate(-5px,2px) '+base,offset:.72},{transform:base}],{easing:'ease-in-out'});break;
        case'draw':if(o.shape==='path'&&!o.style.dash){
            el.querySelectorAll('polyline').forEach(p=>{p.setAttribute('pathLength','1');p.setAttribute('stroke-dasharray','1 1');p.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{...opt,easing:'ease-in-out'}).onfinish=()=>{p.removeAttribute('pathLength');p.setAttribute('stroke-dasharray','none')}});
            el.querySelectorAll('circle').forEach(c=>c.animate([{opacity:0},{opacity:0,offset:.8},{opacity:1}],opt));break}
          go([{clipPath:inset(E,'100%',E,E)},{clipPath:open}]);break;
        case'count':go([{opacity:0},{opacity:op}],{duration:Math.min(300,a.duration)});count(o,el,a,mine);break;
        default:go([{opacity:0},{opacity:op}]);
      }
    }
    label();if(isAuto()&&n<last())timer=setTimeout(()=>{if(playing&&mine===epoch)next()},end+900);
    return end;
  }
  function count(o,el,a,mine){
    const m=o.kind==='text'&&o.text.match(/\d+(?:\.\d+)?/);if(!m)return;const goal=+m[0],dec=(m[0].split('.')[1]||'').length,t0=performance.now()+a.delay;
    const put=v=>el.replaceChildren(textSvg({...o,text:o.text.replace(m[0],v)}));put((0).toFixed(dec));
    (function f(t){if(mine!==epoch||!el.isConnected){if(el.isConnected)el.replaceChildren(textSvg(o));return}const k=Math.max(0,Math.min(1,(t-t0)/a.duration));put(k===1?m[0]:(goal*(1-(1-k)**3)).toFixed(dec));if(k<1)requestAnimationFrame(f)})(performance.now());
  }
  async function enter(full=false){
    const mine=++epoch;clearTimeout(timer);step=full?last():0;label();
    // 圖片還沒到就先等一下，避免動畫播完圖才出現；最多等 6 秒
    if(!full&&!pageLoaded(current())){holding=true;drawArt();await Promise.race([loadPage(current()),new Promise(r=>setTimeout(r,6000))]);if(mine!==epoch)return;holding=false}
    holding=false;drawArt();Balance.enter(!full);if(full)label();else run(0);
  }
  function next(){if(holding){epoch++;holding=false;drawArt();Balance.enter(false);label();return}if(step<last()){step++;drawArt();run(step)}else if(page<deck.length-1)go(page+1)}
  function prev(){if(step>0){step--;epoch++;clearTimeout(timer);drawArt();label()}else if(page>0){back=true;go(page-1)}}
  let back=false;function arrived(){const f=back;back=false;enter(f)}
  function leave(){epoch++;holding=false;clearTimeout(timer);step=0}
  function label(){const n=last();$('playNumber').textContent=(page+1)+' / '+deck.length+(n?'　第 '+step+' / '+n+' 步':'');$('autoPlay').textContent=isAuto()?'自動播放':'逐步播放';$('autoPlay').setAttribute('aria-pressed',isAuto())}
  function toggleAuto(){auto=!isAuto();label();if(auto&&step<last())next()}
  // ---- 編輯面板
  function panel(root,list){
    const s=section(root,list.length>1?'動畫 · '+list.length+' 個物件一起改':'動畫'),g=fields(s),as=list.map(of),same=k=>as.every(a=>a[k]===as[0][k])?as[0][k]:undefined;
    const set=(k,v)=>mutate(()=>list.forEach((o,i)=>o.animation={...as[i],custom:true,[k]:v}));
    field(g,'進場效果',same('type'),{values:Object.values(TYPES),ids:Object.keys(TYPES)},v=>set('type',v));
    field(g,'第幾步出現',same('step'),{min:0,max:30,step:1},v=>set('step',Math.round(v)));
    field(g,'時長 ms',same('duration'),{min:1,max:30000},v=>set('duration',v));field(g,'延遲 ms',same('delay'),{min:0,max:60000},v=>set('delay',v));
    field(g,'持續動作',same('loop'),{values:Object.values(LOOPS),ids:Object.keys(LOOPS)},v=>set('loop',v));note(s,'第 0 步會隨頁面出現，第 1 步以後按一下才出現。');
    row(s,[['▷ 從這頁播放',()=>play(true)]]);
  }
  function pagePanel(root){
    const s=section(root,'本頁動畫'),n=last(),c=objects().filter(o=>of(o).type!=='none').length;note(s,c?c+' 個物件有動畫，'+(n?'講解時按 '+n+' 次依序出現。':'隨頁面自動出現。'):'這一頁沒有動畫。');
    row(s,[['▷ 從這頁播放',()=>play(true)],['清除本頁動畫',()=>mutate(()=>objects().forEach(o=>{if(!o.locked)o.animation={...BASE,custom:true}}))],['恢復建議動畫',()=>mutate(()=>objects().forEach(o=>{if(!o.locked)o.animation={type:'none',duration:600,delay:0}}))]]);
    Balance.panel(root);
  }
  return{of,bake,afterDraw,arrived,next,prev,leave,panel,pagePanel,toggleAuto,shown,calm,get step(){return step},last}
})();

/* 第 11 頁天平：橫梁繞支點轉動，秤盤保持垂直並跟著掛點移動。預設權重下和 PDF 完全相同。
   播放時從水平開始，每一步有一個因素的砝碼落進秤盤，天平逐步傾斜；觀看與編輯時直接顯示全部權重。 */
const Balance=(()=>{
  const ID={post:'p11-image-039',right:'p11-image-038',left:'p11-image-037',panR:'p11-image-036',panL:'p11-image-035',labelL:'p11-text-019',labelR:'p11-text-020',bit:'p11-image-049'},DIMS=[44,45,46,47,48].map(n=>'p11-image-0'+n);
  // 左欄四項風險、右欄三項效益；預設 10 比 7，差 3 分時與 PDF 原稿的傾斜相同
  const FACTORS=[['p11-text-002','技術成本',3,-1],['p11-text-006','資訊安全',3,-1],['p11-text-008','法律規範',2,-1],['p11-text-010','平台依賴',2,-1],['p11-text-004','市場接受度',2,1],['p11-text-060','營運效率',2,1],['p11-text-012','投資報酬率',3,1]];
  // 原稿傾角、最大傾角；傾角隨分差平滑趨近上限，逐項加重時每一步都看得出變化，差 3 分時剛好是原稿傾角
  const REST=-10.1,MAX=20,K=Math.atanh(-REST/MAX)/3;
  let w=null,els=null,th=0,vel=0,raf=0,hold=null,t0=0,touched=false,layer,fly=null,entered=false,instant=false;
  const landed=new Set(),flying=new Map();
  // 舊版存的是 6 項權重，項目順序不同，直接改用預設值
  const saved=p=>{const b=Array.isArray(p.balance)&&p.balance.length===FACTORS.length?p.balance:[];return FACTORS.map((f,i)=>({w:Number.isFinite(b[i]?.w)?Math.max(0,Math.min(5,b[i].w)):f[2],side:b[i]?.side===1||b[i]?.side===-1?b[i].side:f[3]}))};
  const find=id=>objects().find(o=>o.id===id&&!o.hidden),post=()=>find(ID.post);
  const active=()=>(playing||viewOnly)&&!comparing&&[ID.post,ID.left,ID.right,ID.panL,ID.panR].every(find);
  const counted=i=>!playing||landed.has(i),allIn=()=>w.every((f,i)=>counted(i));
  const sums=()=>w.reduce((s,f,i)=>{if(counted(i))s[f.side<0?0:1]+=f.w;return s},[0,0]);
  const target=()=>{if(hold!==null)return hold;const [a,b]=sums();return MAX*Math.tanh((b-a)*K)-REST};
  const spin=(x,y,c,a)=>{const t=a*Math.PI/180,dx=x-c.x,dy=y-c.y;return{x:c.x+dx*Math.cos(t)-dy*Math.sin(t),y:c.y+dx*Math.sin(t)+dy*Math.cos(t)}};
  // 使用者可能移動過天平，錨點以物件目前的位置換算
  const at=(o,seedBox,x,y)=>({x:o.x+(x-seedBox.x)/seedBox.w*o.w,y:o.y+(y-seedBox.y)/seedBox.h*o.h});
  const seedOf=id=>window.SOURCE_DECK[10].objects.find(o=>o.id===id);
  function attach(){
    cancelAnimationFrame(raf);raf=0;els=null;layer||=$('live');
    if(!active()){layer.replaceChildren();layer.hidden=true;w=null;entered=false;stopFlights();landed.clear();return}
    if(!w){w=saved(post());th=target();vel=0;touched=false}
    const g=id=>{const o=find(id);return o&&{o,el:$('art').querySelector('[data-id="'+CSS.escape(id)+'"]')}};els={};for(const k in ID)els[k]=g(ID[k]);
    const P=els.post.o;els.pivot=at(P,seedOf(ID.post),671.5,278.5);els.hookL=at(els.left.o,seedOf(ID.left),497,314);els.hookR=at(els.right.o,seedOf(ID.right),846,251);
    els.dims=objects().filter(o=>DIMS.includes(o.id)&&!o.hidden).map(o=>({o,el:$('art').querySelector('[data-id="'+CSS.escape(o.id)+'"]')}));
    controls();if(entered)drop();pose();kick();
  }
  function enter(intro){
    if(!active())return;w=saved(post());touched=false;hold=null;stopFlights();landed.clear();entered=true;instant=!intro;
    th=target()+(intro&&!Motion.calm()?(playing?5:-REST*1.9):0);vel=0;attach();instant=false;
  }
  // 播放時：剛輪到的因素丟一個砝碼到秤盤，落下後才計分；倒退時拿掉
  function stopFlights(){for(const a of flying.values())a.cancel();flying.clear()}
  function drop(){
    if(!playing)return;let changed=false;
    FACTORS.forEach(([id],i)=>{
      const t=find(id),on=!!t&&Motion.shown(t);
      if(!on){if(flying.has(i)){flying.get(i).cancel();flying.delete(i)}if(landed.delete(i))changed=true;return}
      if(landed.has(i)||flying.has(i))return;
      if(instant||Motion.calm()){landed.add(i);changed=true;return}
      throwWeight(i,t);
    });
    if(changed)info();
  }
  function throwWeight(i,t){
    const f=w[i],pan=f.side<0?els.panL:els.panR,hook=f.side<0?els.hookL:els.hookR,p=spin(hook.x,hook.y,els.pivot,th);
    const from={x:t.x+t.w/2,y:t.y+t.h/2},to={x:pan.o.x+pan.o.w/2+p.x-hook.x,y:pan.o.y+pan.o.h*.62+p.y-hook.y};
    const chip=make('div','drop '+(f.side<0?'risk':'gain'));chip.textContent=FACTORS[i][1]+' +'+f.w;fly.append(chip);
    const at=(x,y,k,o)=>({transform:'translate('+x+'px,'+y+'px) translate(-50%,-50%) scale('+k+')',opacity:o});
    const top=Math.min(from.y,to.y)-70;
    const a=chip.animate([at(from.x,from.y,.7,0),at(from.x,from.y,1,1),at((from.x+to.x)/2,top,1,1),at(to.x,to.y,.85,1),at(to.x,to.y,.4,0)],
      {duration:1150,delay:420,fill:'both',easing:'cubic-bezier(.45,0,.55,1)',composite:'replace'});
    flying.set(i,a);
    a.onfinish=()=>{chip.remove();if(flying.get(i)!==a)return;flying.delete(i);landed.add(i);vel+=(f.side<0?-1:1)*(8+f.w*4);info(true);kick()};
    a.oncancel=()=>chip.remove();
  }
  function kick(){if(!raf&&els){t0=performance.now();raf=requestAnimationFrame(frame)}}
  function frame(t){
    raf=0;if(!els)return;let dt=Math.min(.05,(t-t0)/1000);t0=t;const goal=target();
    if(Motion.calm()){th=goal;vel=0}else while(dt>0){const h=Math.min(dt,.008);vel+=(-34*(th-goal)-(hold!==null?14:4.2)*vel)*h;th+=vel*h;dt-=h}
    if(Math.abs(th-goal)<.02&&Math.abs(vel)<.05){th=goal;vel=0;pose();return}
    pose();raf=requestAnimationFrame(frame);
  }
  function put(e,pre){if(e?.el)e.el.style.transform=pre+'rotate('+e.o.rotation+'deg)'}
  function arm(e,dx){if(!e?.el)return;const c=els.pivot,o=e.o;e.el.style.transformOrigin='center';const m=spin(o.x+o.w/2,o.y+o.h/2,c,th);e.el.style.transform='translate('+(m.x-o.x-o.w/2+dx)+'px,'+(m.y-o.y-o.h/2)+'px) rotate('+(o.rotation+th)+'deg)'}
  function pose(){
    const off=Math.abs(th)>.03,gap=Math.min(4,Math.abs(th)*.28);arm(els.left,gap);arm(els.right,-gap);
    const swing=Math.max(-7,Math.min(7,-vel*.07));
    for(const [pan,label,hook,dx,grip] of [[els.panL,els.labelL,els.hookL,gap,els.gripL],[els.panR,els.labelR,els.hookR,-gap,els.gripR]]){
      const p=spin(hook.x,hook.y,els.pivot,th),x=p.x-hook.x+dx,y=p.y-hook.y;
      pan.el.style.transformOrigin=(hook.x-pan.o.x)+'px '+(hook.y-pan.o.y)+'px';put(pan,'translate('+x+'px,'+y+'px) rotate('+swing+'deg) ');put(label,'translate('+x+'px,'+y+'px) ');
      if(pan===els.panR&&els.bit){const o=els.bit.o;els.bit.el.style.transformOrigin=(hook.x-o.x)+'px '+(hook.y-o.y)+'px';put(els.bit,'translate('+x+'px,'+y+'px) rotate('+swing+'deg) ')}
      if(grip)grip.style.transform='translate('+x+'px,'+y+'px)';
    }
    for(const [e,z] of [[els.post,1],[els.panL,2],[els.panR,2]])e.el.style.zIndex=off?z:'';
    for(const d of els.dims)if(!d.el.dataset.wait)d.el.style.opacity=d.o.opacity*Math.max(0,1-Math.abs(th)/2);
  }
  function verdict(){const [a,b]=sums();return a===b?'兩邊平衡 → 先以試點驗證':a>b?'成本與風險較重 → 先小規模試點':'市場與效益較重 → 可評估擴大投入'}
  function info(pop){if(!els?.info)return;const [a,b]=sums();els.info.replaceChildren();const s=(c,t)=>{const e=make('span',c);e.textContent=t;els.info.append(e);return e};
    if(!touched&&!playing){s('hint','點圓點調整權重，或直接拖動秤盤');return}
    if(!touched&&!landed.size){s('hint','逐項放上秤盤，看看哪一邊比較重');return}
    s('risk','成本與風險 '+a);if(allIn()||touched)s('mid',verdict());else s('mid','　｜　');s('gain','市場與效益 '+b);
    if(pop&&!Motion.calm())els.info.animate([{transform:'translate(-50%,-50%) scale(1.08)'},{transform:'translate(-50%,-50%) scale(1)'}],{duration:350,easing:'ease-out'});
    if(touched){const r=btn('重設',()=>{w=saved(post());touched=false;controls();kick()});els.info.append(r)}}
  function controls(){
    const focus=layer.contains(document.activeElement)?document.activeElement.dataset.k:null;layer.hidden=false;
    // 飛行中的砝碼不能跟著重畫被移除
    if(!fly||!layer.contains(fly)){fly=make('div','flyLayer');layer.replaceChildren(fly)}else for(const c of [...layer.children])if(c!==fly)c.remove();
    FACTORS.forEach(([id,name],i)=>{
      const t=find(id);if(!t||(playing&&!Motion.shown(t)))return;const f=w[i],box=make('div','factor '+(f.side<0?'risk':'gain'));box.setAttribute('role','group');box.setAttribute('aria-label',name+'權重，'+(f.side<0?'成本與風險':'市場與效益'));
      Object.assign(box.style,{left:t.x+t.w+3+'px',top:t.y+t.h/2-13+'px'});
      for(let n=1;n<=5;n++){const b=make('button',n<=f.w?'on':'');b.type='button';b.dataset.k=i+'-'+n;b.title=name+' '+n+' 分';b.setAttribute('aria-label',name+' '+n+' 分');b.setAttribute('aria-pressed',n<=f.w);
        b.onclick=e=>{f.w=f.w===n?n-1:n;touched=true;controls();if(e.detail)document.activeElement?.blur();kick()};box.append(b)}
      layer.append(box)});
    for(const [k,pan,sgn] of [['gripL',els.panL,-1],['gripR',els.panR,1]]){
      const g=make('div','grip');Object.assign(g.style,{left:pan.o.x+'px',top:pan.o.y+pan.o.h*.45+'px',width:pan.o.w+'px',height:pan.o.h*.55+'px'});g.title='拖動秤盤';els[k]=g;layer.append(g);
      g.onpointerdown=e=>{e.preventDefault();g.setPointerCapture(e.pointerId);const y=coord(e).y,from=th;touched=true;info();
        g.onpointermove=m=>{const d=(coord(m).y-y)/175*57.3*sgn;hold=Math.max(-MAX-REST-2,Math.min(MAX-REST+2,from+d));kick()};
        g.onpointerup=g.onpointercancel=()=>{g.onpointermove=g.onpointerup=g.onpointercancel=null;hold=null;kick()}};
    }
    els.info=make('div','balanceInfo');Object.assign(els.info.style,{left:els.pivot.x+'px',top:'172px'});els.info.setAttribute('role','status');layer.append(els.info);info();
    if(focus)layer.querySelector('[data-k="'+focus+'"]')?.focus();
  }
  function panel(root){
    const p=post();if(!p)return;const s=section(root,'天平權重'),v=saved(p);note(s,'播放和觀看時一開始的分數。共 '+v.filter(f=>f.side<0).reduce((a,f)=>a+f.w,0)+' 比 '+v.filter(f=>f.side>0).reduce((a,f)=>a+f.w,0)+'，差 3 分時與 PDF 原稿的傾斜相同。');
    const set=(i,k,x)=>mutate(()=>{const b=saved(p);b[i][k]=x;p.balance=b}),g=fields(s);
    FACTORS.forEach(([,name],i)=>{field(g,name,v[i].w,{min:0,max:5,step:1},x=>set(i,'w',Math.round(x)));field(g,'加重哪一邊',String(v[i].side),{values:['成本與風險','市場與效益'],ids:['-1','1']},x=>set(i,'side',+x))});
    row(s,[['恢復預設分數',()=>mutate(()=>{delete p.balance})]]);
  }
  return{attach,enter,panel,get state(){return{th,vel,w,sums:w&&sums()}}}
})();
