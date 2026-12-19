'use strict';
const $=id=>document.getElementById(id), make=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
const svgNS='http://www.w3.org/2000/svg', W=1344,H=756, copy=v=>JSON.parse(JSON.stringify(v)), uid=()=>globalThis.crypto?.randomUUID?.()||('ob-'+Date.now()+'-'+Math.random().toString(36).slice(2));
const seed=window.SOURCE_DECK.map((s,i)=>({...s,pos:i})), storageKey='metaverse-blueprint-editor-v4', cache=new Map(), measureCache=new Map(), ctx=document.createElement('canvas').getContext('2d');
let deck=copy(seed),page=0,selected=new Set(),past=[],future=[],clipboard=[],playing=false,comparing=false,tab='pages',scale=1,drag=null,edit=null,fitMode='fit',statusTimer,saveTimer,controlTimer,sessionOnly=false;
let prefs={grid:false,smart:true,step:8}, smartLines=[],forcedPanels=false,viewOnly=true,before=null;
const current=()=>deck[page], objects=()=>current().objects, chosen=()=>objects().filter(o=>selected.has(o.id)), movable=()=>chosen().filter(o=>!o.locked&&!o.hidden);
function asset(key){
  if(!key)return '';
  if(cache.has(key))return cache.get(key);
  const data=window.ART_ASSETS[key];if(!data){if(key.startsWith('u:'))Sync.fetchAsset(key);return ''}
  if(!data.startsWith('data:'))return data;
  const [header,b64]=data.split(','),raw=atob(b64),bytes=new Uint8Array(raw.length);
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
  const url=URL.createObjectURL(new Blob([bytes],{type:header.slice(5,header.indexOf(';'))}));
  cache.set(key,url);return url;
}
function say(message){$('status').textContent=message;clearTimeout(statusTimer);statusTimer=setTimeout(()=>$('status').textContent='',4200)}
function persist(){
  clearTimeout(saveTimer);saveTimer=setTimeout(flush,180);commit();Sync.queue();Sync.settle();
}
function flush(){try{localStorage.setItem(storageKey+'-view',JSON.stringify({page,prefs}))}catch{}}
function checkpoint(){before={map:Sync.mapOf(deck),page,sid:current().id}}
function commit(){
  if(!before)return;const now=Sync.mapOf(deck),list=[];
  for(const [k,v] of now)if(before.map.get(k)!==v)list.push([k,before.map.get(k),v]);
  for(const [k,v] of before.map)if(!now.has(k))list.push([k,v,undefined]);
  if(list.length){past.push({page:before.page,sid:before.sid,list});if(past.length>80)past.shift();future=[]}
  before=null;historyButtons();
}
function historyButtons(){$('undo').disabled=viewOnly||!past.length;$('redo').disabled=viewOnly||!future.length}
function historyStep(back){
  finishText();const src=back?past:future,dst=back?future:past;if(viewOnly||!src.length)return;const step=src.pop(),now=Sync.mapOf(deck);let skipped=0;const done=[];
  // recreate pages first and remove pages last, so their objects always have a home
  const rank=([k,a,b])=>k.endsWith('/__slide')?((back?a:b)===undefined?2:0):1;
  for(const row of [...step.list].sort((x,y)=>rank(x)-rank(y))){
    const [k,a,b]=row,from=back?b:a,to=back?a:b;if(now.get(k)!==from){skipped++;continue}
    const i=k.indexOf('/'),sid=k.slice(0,i),slide=deck.find(s=>s.id===sid),oid=k.slice(i+1);if(!slide&&oid!=='__slide'){skipped++;continue}done.push(row);
    if(oid==='__slide'){if(to===undefined){if(deck.length>1)deck.splice(deck.indexOf(slide),1)}else{const v=JSON.parse(to);if(slide)Object.assign(slide,v);else{const base=seed.find(s=>s.id===sid);deck.push({id:sid,...v,reference:base?.reference,thumb:base?.thumb,objects:[],guides:[]});now.set(sid+'/__guides',undefined)}}continue}
    if(oid==='__guides'){if(to!==undefined)slide.guides=JSON.parse(to);continue}
    const at=slide.objects.findIndex(o=>o.id===oid);
    if(to===undefined)slide.objects.splice(at,1);else if(at>=0)slide.objects[at]=JSON.parse(to);else slide.objects.push(JSON.parse(to));
  }
  for(const s of deck)s.objects.sort((a,b)=>a.z-b.z||(a.id<b.id?-1:1));
  if(done.length)dst.push({page:step.page,sid:step.sid,list:done});
  sortPages();const at=deck.findIndex(s=>s.id===step.sid);page=at>=0?at:Math.min(deck.length-1,step.page);selected.clear();render();persist();say(skipped?'部分物件已被其他人更改，未變動':back?'已復原':'已重做');
}
function sortPages(){deck.sort((a,b)=>a.pos-b.pos||(a.id<b.id?-1:1))}
function addPage(source){
  const s=current(),next=deck[page+1],pos=next?(s.pos+next.pos)/2:s.pos+1,ids=new Map(),groups=new Map();
  const paper=newObj('image','藍圖底',0,0,W,H);Object.assign(paper,{z:0,locked:true,asset:'blank-bg',crop:[0,0,0,0]});const list=source?copy(s.objects):[paper];
  for(const o of list){if(source)Motion.bake(o,o);const n=uid();ids.set(o.id,n);o.id=n;if(o.group){if(!groups.has(o.group))groups.set(o.group,uid());o.group=groups.get(o.group)}}
  for(const o of list)if(o.action?.target)o.action.target=ids.get(o.action.target)||'';
  mutate(()=>{deck.splice(page+1,0,{id:'p-'+uid().slice(0,36),title:source?s.title+'（副本）':'新頁面',pos,objects:list,guides:source?copy(s.guides):[]});page++;selected.clear()});
  $('navigator').querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'});say(source?'已複製頁面':'已新增頁面');
}
function deletePage(){
  if(deck.length<2){say('至少要保留一頁');return}
  const p=dialog('刪除頁面');note(p,'要刪除第 '+(page+1)+' 頁「'+current().title+'」嗎？所有人的畫面都會移除這一頁，可以用復原取消。');
  const r=make('div','guideRow'),sid=current().id;r.append(btn('刪除這一頁',()=>{$('dialog').close();const at=deck.findIndex(s=>s.id===sid);if(at<0||deck.length<2)return;mutate(()=>{deck.splice(at,1);page=Math.min(at,deck.length-1);selected.clear()});say('已刪除頁面，可按復原取消')}),btn('取消',()=>$('dialog').close()));p.append(r);
}
function movePage(dir){
  const to=page+dir;if(to<0||to>=deck.length)return;
  mutate(()=>{const [s]=deck.splice(page,1);deck.splice(to,0,s);const a=deck[to-1]?.pos,b=deck[to+1]?.pos;s.pos=a===undefined?b-1:b===undefined?a+1:(a+b)/2;page=to});
}
// re-rendering can make the browser fire a second change event from a removed field; ignore it so undo keeps every step
function mutate(fn){finishText();if(viewOnly||before)return;checkpoint();try{fn();refreshZ();render()}finally{persist()}}
// keep z stable: only objects that actually moved in the stack get a new number
function refreshZ(){
  const a=objects(),n=a.length;if(!n)return;const len=Array(n).fill(1),prev=Array(n).fill(-1);let best=0;
  for(let i=0;i<n;i++){for(let j=0;j<i;j++)if(a[j].z<a[i].z&&len[j]+1>len[i]){len[i]=len[j]+1;prev[i]=j}if(len[i]>len[best])best=i}
  const keep=new Set();for(let i=best;i>=0;i=prev[i])keep.add(i);
  for(let i=0;i<n;){if(keep.has(i)){i++;continue}let j=i;while(j<n&&!keep.has(j))j++;const lo=i?a[i-1].z:(j<n?a[j].z-(j-i)-1:-1),hi=j<n?a[j].z:lo+(j-i)+1,d=(hi-lo)/(j-i+1);if(d<1e-6){a.forEach((o,k)=>o.z=k);return}for(let k=i;k<j;k++)a[k].z=lo+d*(k-i+1);i=j}
}
function btn(t,fn,title){const b=make('button');b.type='button';b.textContent=t;b.onclick=fn;if(title)b.title=title;return b}
function sn(tag,attrs){const el=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs||{}))el.setAttribute(k,v);return el}
function newObj(kind,name,x,y,w,h){return{id:uid(),kind,name,x,y,w,h,z:objects().length,rotation:0,opacity:1,locked:false,hidden:false,group:null,style:{},animation:{type:'none',duration:600,delay:0}}}
const CJK='OriginalTC,"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif';
const FONTS={'Inter':'OriginalInter,'+CJK,'Roboto':'OriginalRoboto,'+CJK,'思源黑體':CJK,'微軟正黑體':'"Microsoft JhengHei","PingFang TC",sans-serif','新細明體':'"PMingLiU","Songti TC",serif','標楷體':'"DFKai-SB","BiauKai",serif','Arial':'Arial,'+CJK,'Georgia':'Georgia,"PMingLiU",serif','等寬字':'Consolas,monospace,'+CJK};
function family(f){return FONTS[f]||FONTS.Inter}
const RUN=/[ -ÖØ-ɏ•‘-‟]+|[^ -ÖØ-ɏ•‘-‟]+/g,isLatin=r=>/^[ -ÖØ-ɏ•‘-‟]/.test(r);
const isMixed=text=>{const r=text.split('\n').flatMap(l=>l.match(RUN)||[]);return r.some(isLatin)&&r.some(t=>!isLatin(t))};
const runFont=(s,t)=>(s.font==='Inter'||s.font==='Roboto')&&!isLatin(t)?CJK:family(s.font);
function runsOf(line,s,mixed){
  let pen=0;const out=[];
  (line.match(RUN)||[]).forEach((t,i)=>{
    const L=mixed&&isLatin(t),size=s.size*(L?s.latinSize||1:1),sx=(s.stretch||1)*(L?s.latin||1:1);if(i)pen+=s.gap||0;
    const key=t+'|'+size+'|'+s.weight+'|'+s.font+'|'+s.italic;let w=measureCache.get(key);
    if(w===undefined){ctx.textRendering='geometricPrecision';ctx.font=(s.italic?'italic ':'')+s.weight+' '+size+'px '+runFont(s,t);w=ctx.measureText(t).width;if(measureCache.size>9000)measureCache.clear();measureCache.set(key,w)}
    out.push({t,x:pen,size,sx});pen+=w*sx+Array.from(t).length*(s.spacing||0)});
  return{runs:out,width:pen}
}
const layoutKeys=['font','size','weight','spacing','leading','align','stretch','italic'];
function layout(o){
  const s=o.style,k=o.textScale||1,width=o.w/k,mixed=isMixed(o.text),src=o.text.split('\n'),orig=(o.original||'').split('\n');
  const native=o.fit&&layoutKeys.every(q=>s[q]===o.fit[q])&&src.length===o.lines.length&&width>=o.baseW-1.5;
  const first=o.lines[0].y*s.size/(o.fit?.size||s.size),rows=[];
  const place=w=>s.align==='置中'?(width-w)/2:s.align==='靠右'?width-w:0;
  src.forEach((line,i)=>{
    const r=runsOf(line,s,mixed);
    if(native&&(line===orig[i]||r.width<=width+1)){rows.push({...r,x:line===orig[i]&&Math.abs(width-o.baseW)<1.5?o.lines[i].x:place(r.width),y:o.lines[i].y,line});return}
    let row='';const push=()=>{const q=runsOf(row,s,mixed);rows.push({...q,x:place(q.width),line:row});row=''};
    for(const c of line){if(row&&!/[，。、：；！？」』）】)]/.test(c)&&runsOf(row+c,s,mixed).width>width+1)push();row+=c}push();
  });
  const exact=rows.every(r=>r.y!==undefined);if(!exact)rows.forEach((r,i)=>r.y=first+i*s.leading*s.size);
  return{rows,height:rows.at(-1).y+s.size*.25}
}
function naturalWidth(o){const m=isMixed(o.text);return Math.max(...o.text.split('\n').map(l=>runsOf(l,o.style,m).width))}
function textSvg(o){
  const k=o.textScale||1,s=o.style,svg=sn('svg',{viewBox:'0 0 '+o.w/k+' '+o.h/k,preserveAspectRatio:'none','aria-label':o.text});svg.style.overflow='visible';
  for(const row of layout(o).rows)for(const r of row.runs){
    const t=sn('text',{transform:'translate('+(row.x+r.x)+' '+row.y+') scale('+r.sx+' 1)','font-family':runFont(s,r.t),'font-size':r.size,'font-weight':s.weight,'font-style':s.italic?'italic':'normal','letter-spacing':(s.spacing||0)/r.sx,fill:s.color,'text-decoration':s.underline?'underline':'none','text-rendering':'geometricPrecision'});
    t.style.whiteSpace='pre';t.textContent=r.t;svg.append(t)}
  return svg;
}
function pathSvg(o){
  const svg=sn('svg',{viewBox:'0 0 '+o.w+' '+o.h}),s=o.style;svg.style.overflow='visible';
  for(const p of o.paths)svg.append(sn('polyline',{points:p.map(([x,y])=>x*o.w+','+y*o.h).join(' '),fill:'none',stroke:s.stroke,'stroke-width':s.strokeWidth,'stroke-dasharray':s.dash?s.dash*2+' '+s.dash:'none'}));
  for(const [x,y,r] of o.dots||[])svg.append(sn('circle',{cx:x*o.w,cy:y*o.h,r,fill:s.stroke}));
  return svg;
}
function drawObject(o){
  const e=make('div','object '+o.kind+(o.locked?' locked':''));e.dataset.id=o.id;e.setAttribute('aria-label',o.name);
  Object.assign(e.style,{left:o.x+'px',top:o.y+'px',width:o.w+'px',height:o.h+'px',transform:'rotate('+o.rotation+'deg)',opacity:o.opacity,display:o.hidden?'none':''});
  if(o.kind==='text'){e.append(textSvg(o))}
  else if(o.kind==='shape'&&o.shape==='path')e.append(pathSvg(o));
  else if(o.kind==='shape'){const s=sn('svg',{viewBox:'0 0 '+o.w+' '+o.h});const attr={fill:o.style.fill||'#e1edf3',stroke:o.style.stroke||'#36566b','stroke-width':o.style.strokeWidth??2};const sw=Number(attr['stroke-width'])/2;s.append(o.shape==='ellipse'?sn('ellipse',{cx:o.w/2,cy:o.h/2,rx:Math.max(0,o.w/2-sw),ry:Math.max(0,o.h/2-sw),...attr}):o.shape==='line'?sn('line',{x1:0,y1:o.h/2,x2:o.w,y2:o.h/2,...attr}):sn('rect',{x:sw,y:sw,width:Math.max(0,o.w-sw*2),height:Math.max(0,o.h-sw*2),...attr}));e.append(s)}
  else{const shell=make('div','cropWindow'),im=make('img');im.decoding='sync';im.src=asset(o.asset);im.alt='';im.draggable=false;const [l,t,r,b]=o.crop||[0,0,0,0],dw=100-l-r,dh=100-t-b;Object.assign(im.style,{width:10000/dw+'%',height:10000/dh+'%',left:-100*l/dw+'%',top:-100*t/dh+'%'});shell.append(im);e.append(shell)}
  return e;
}
function drawArt(){$('art').replaceChildren(...objects().map(drawObject));Motion.afterDraw()}
function resize(){
  const v=$('viewport'),width=v.clientWidth,height=v.clientHeight,pad=playing?0:Math.min(30,width*.045);
  scale=playing||fitMode==='fit'?Math.max(.04,Math.min((width-pad*2)/W,(height-pad*2)/H)):parseInt(fitMode)/100;
  const sh=$('sheet');Object.assign(sh.style,{left:Math.max(0,(width-W*scale)/2)+'px',top:Math.max(0,(height-H*scale)/2)+'px',transform:'scale('+scale+')'});
  sh.style.setProperty('--stroke',1.3/scale+'px');sh.style.setProperty('--knob',8/scale+'px');sh.style.setProperty('--stem',19/scale+'px');
}
// ---- pictures: the current page first, its neighbours next, everything else in the background
const pics=new Map();
function loadPic(key){
  if(pics.has(key))return pics.get(key);
  const src=asset(key),e={ok:false,im:null};if(!src)return{ok:false,done:Promise.resolve()};
  e.done=new Promise(res=>{let n=0;(function go(){
    const im=new Image(),url=n&&!src.startsWith('blob:')?src+'?r='+n:src;let t=setTimeout(fail,25000),over=false;
    function fail(){if(over)return;over=true;clearTimeout(t);im.onload=im.onerror=null;if(n++<4)setTimeout(go,600*2**n);else{pics.delete(key);res()}}
    im.onload=()=>{if(over)return;over=true;clearTimeout(t);e.ok=true;e.im=im;if(n){cache.set(key,url);if(!drag&&!edit&&!playing)drawArt()}res()};im.onerror=fail;im.src=url})()});
  pics.set(key,e);return e;
}
const pageKeys=s=>[...new Set(s.objects.filter(o=>o.kind==='image'&&!o.hidden).map(o=>o.asset))];
const pageLoaded=s=>pageKeys(s).every(k=>pics.get(k)?.ok);
const loadPage=s=>Promise.all(pageKeys(s).map(k=>loadPic(k).done));
let warming=0;
async function warm(){
  const mine=++warming,here=current();await loadPage(here);if(mine!==warming)return;refreshThumbs();
  const lean=navigator.connection?.saveData||innerWidth<=760,order=[page+1,page+2,page-1];if(!lean)deck.forEach((s,i)=>order.push(i));
  for(const i of order){const s=deck[i];if(!s||pageLoaded(s))continue;await loadPage(s);if(mine!==warming)return;refreshThumbs()}
}
function refreshThumbs(){if(tab==='pages'&&!drag&&!edit&&!$('navigator').contains(document.activeElement))nav()}
let refontTimer;
function refont(){
  clearTimeout(refontTimer);measureCache.clear();
  if(drag||edit||(playing&&document.getAnimations().some(a=>a.playState==='running'&&a.effect?.getTiming().iterations!==Infinity))){refontTimer=setTimeout(refont,500);return}
  minis.clear();drawArt();refreshThumbs();
}
const minis=new Map(),seedJson={};
function thumb(s,i){
  const json=Sync.canon(s.objects);const base=seed.find(b=>b.id===s.id);if(base&&json===(seedJson[s.id]??=Sync.canon(base.objects))){const im=make('img');im.alt='頁面縮圖';im.src=asset(s.thumb);return im}
  if(base&&!pageLoaded(s)){const im=make('img');im.alt='頁面縮圖';im.src=asset(s.thumb);return im}
  const old=minis.get(s.id);if(old?.json===json)return old.el;
  const el=make('div','mini'),sh=make('div');sh.append(...s.objects.map(drawObject));el.append(sh);minis.set(s.id,{json,el});requestAnimationFrame(()=>sh.style.transform='scale('+el.clientWidth/W+')');return el;
}
function nav(){
  const wrap=$('navigator');let oldScroll=wrap.scrollTop,oldLeft=wrap.scrollLeft;wrap.replaceChildren();
  $('pagesTab').setAttribute('aria-pressed',tab==='pages');$('layersTab').setAttribute('aria-pressed',tab==='layers');
  if(tab==='pages'){
    deck.forEach((s,i)=>{const b=btn('',()=>go(i));b.className='pageitem'+(i===page?' current':'');b.title=s.title;const im=thumb(s,i);const label=make('small'),num=make('b'),title=make('span');num.textContent=String(i+1).padStart(2,'0');title.textContent=s.title;label.append(num,title);b.append(im,label);wrap.append(b)})
  }else{
    [...objects()].reverse().forEach(o=>{const row=make('div','layer'+(selected.has(o.id)?' sel':''));const pick=btn('',e=>{pickObject(o,e.shiftKey,true);refreshSelection()});const badge=make('span','layerBadge');badge.textContent=o.kind==='text'?'T':o.kind==='svg'?'◇':'▧';pick.append(badge,document.createTextNode(o.name));pick.title=o.name;const vis=btn(o.hidden?'○':'●',()=>mutate(()=>o.hidden=!o.hidden),o.hidden?'顯示':'隱藏'),lock=btn(o.locked?'▣':'□',()=>mutate(()=>o.locked=!o.locked),o.locked?'解鎖':'鎖定');vis.className='icon';lock.className='icon';row.append(pick,vis,lock);wrap.append(row)})
  }
  wrap.scrollTop=oldScroll;wrap.scrollLeft=oldLeft;
}
function go(i){finishText();page=Math.max(0,Math.min(deck.length-1,i));if(comparing&&!current().reference)compare(false);selected.clear();smartLines=[];render();warm();if(playing)Motion.arrived();else{clearTimeout(saveTimer);saveTimer=setTimeout(flush,180)}if(tab==='pages')$('navigator').querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'})}
function render(){drawArt();if(comparing)$('reference').src=asset(current().reference);$('compare').disabled=!current().reference;$('compare').title=current().reference?'':'新增的頁面沒有 PDF 原稿';$('pageTools').hidden=viewOnly||tab!=='pages';$('pageLabel').textContent=String(page+1).padStart(2,'0')+' / '+String(deck.length).padStart(2,'0')+'　·　16∶9';nav();inspector();overlay();resize();historyButtons()}
function refreshSelection(){if(tab==='layers')nav();inspector();overlay()}
function pickObject(o,add=false,individual=false){
  if(!o){if(!add)selected.clear();return}
  const group=o.group&&!individual?objects().filter(i=>i.group===o.group&&!i.hidden&&!i.locked):[o];
  const remove=add&&group.every(i=>selected.has(i.id));if(!add)selected.clear();
  group.forEach(i=>remove?selected.delete(i.id):selected.add(i.id));
}
function coord(e){const b=$('sheet').getBoundingClientRect();return{x:(e.clientX-b.left)/scale,y:(e.clientY-b.top)/scale}}
function rotate(x,y,deg){const t=deg*Math.PI/180;return {x:x*Math.cos(t)-y*Math.sin(t),y:x*Math.sin(t)+y*Math.cos(t)}}
function bounds(list){
  if(!list.length)return null;
  const corners=list.flatMap(o=>[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>{const v=rotate(a*o.w/2,b*o.h/2,o.rotation);return{x:o.x+o.w/2+v.x,y:o.y+o.h/2+v.y}}));
  const x=Math.min(...corners.map(p=>p.x)),y=Math.min(...corners.map(p=>p.y));return{x,y,w:Math.max(...corners.map(p=>p.x))-x,h:Math.max(...corners.map(p=>p.y))-y,rotation:0};
}
function guideLine(d,isSmart){const e=make('i','guideLine '+d.axis+(isSmart?' smart':''));e.style[d.axis==='v'?'left':'top']=d.pos+'px';return e}
function box(b,secondary=false){const e=make('div','selectionbox'+(secondary?' secondary':''));Object.assign(e.style,{left:b.x+'px',top:b.y+'px',width:b.w+'px',height:b.h+'px',transform:'rotate('+(b.rotation||0)+'deg)'});return e}
function overlay(){
  const sel=$('selectionLayer'),guide=$('guideLayer');sel.replaceChildren();guide.replaceChildren();if(playing||comparing)return;
  guide.append(...current().guides.map(d=>guideLine(d,false)),...smartLines.map(d=>guideLine(d,true)));
  const list=chosen().filter(o=>!o.hidden);if(!list.length||edit)return;
  if(list.length>1)list.forEach(o=>sel.append(box(o,true)));
  const b=list.length===1?list[0]:bounds(list),outline=box(b);sel.append(outline);
  if(!movable().length||list.some(o=>o.locked))return;
  for(const [k,x,y,cur] of [['nw',0,0,'nwse'],['n',.5,0,'ns'],['ne',1,0,'nesw'],['e',1,.5,'ew'],['se',1,1,'nwse'],['s',.5,1,'ns'],['sw',0,1,'nesw'],['w',0,.5,'ew']]){
    const h=make('i','knob');h.dataset.handle=k;Object.assign(h.style,{left:x*100+'%',top:y*100+'%',cursor:cur+'-resize'});outline.append(h);
  }
  const h=make('i','spin');h.dataset.handle='rotate';outline.append(h)
}
function targets(axis,list){
  const skip=new Set(list.map(o=>o.id)),k=axis==='v'?'x':'y',size=axis==='v'?'w':'h';
  const vals=current().guides.filter(g=>g.axis===axis).map(g=>g.pos);
  if(prefs.smart){const end=axis==='v'?W:H;vals.push(0,end/2,end);for(const o of objects()){if(skip.has(o.id)||o.hidden||o.locked)continue;const b=bounds([o]);vals.push(b[k],b[k]+b[size]/2,b[k]+b[size])}}
  return vals;
}
function snap(axis,start,size,delta,list){
  const edge=start+delta,vals=targets(axis,list),tol=5/scale;let closest=tol+1,winner=null;
  for(const v of [edge,edge+size/2,edge+size])for(const t of vals){const n=t-v;if(Math.abs(n)<Math.abs(closest)){closest=n;winner=t}}
  if(winner!==null&&Math.abs(closest)<=tol){smartLines.push({axis,pos:winner});return delta+closest}
  return prefs.grid?Math.round(edge/prefs.step)*prefs.step-start:delta;
}
const alphaMaps=new Map();
function alphaMap(key){
  if(alphaMaps.has(key))return alphaMaps.get(key);alphaMaps.set(key,null);
  if(!asset(key)){alphaMaps.delete(key);return null}
  const im=new Image();im.onload=()=>{const c=make('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);let d;try{d=g.getImageData(0,0,c.width,c.height).data}catch{return}const a=new Uint8Array(c.width*c.height);for(let i=0;i<a.length;i++)a[i]=d[i*4+3];alphaMaps.set(key,{w:c.width,h:c.height,a})};im.src=asset(key);return null;
}
function inside(o,p,tol=0){const v=rotate(p.x-o.x-o.w/2,p.y-o.y-o.h/2,-o.rotation),x=v.x+o.w/2,y=v.y+o.h/2;return x>=-tol&&y>=-tol&&x<=o.w+tol&&y<=o.h+tol?{x,y}:null}
function touches(o,p){
  const tol=Math.max(3,4/scale),q=inside(o,p,tol);if(!q)return false;
  if(o.kind==='shape'&&o.shape==='path'){
    if((o.dots||[]).some(([x,y,r])=>Math.hypot(q.x-x*o.w,q.y-y*o.h)<=r+tol))return true;
    return o.paths.some(l=>l.slice(1).some(([bx,by],i)=>{const ax=l[i][0]*o.w,ay=l[i][1]*o.h,dx=bx*o.w-ax,dy=by*o.h-ay,t=Math.max(0,Math.min(1,((q.x-ax)*dx+(q.y-ay)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(q.x-ax-t*dx,q.y-ay-t*dy)<=tol+o.style.strokeWidth/2}));
  }
  if(o.kind!=='image')return true;
  const m=alphaMap(o.asset);if(!m)return true;const [l,t,r,b]=o.crop||[0,0,0,0],u=(l+q.x/o.w*(100-l-r))/100*m.w,v=(t+q.y/o.h*(100-t-b))/100*m.h,k=Math.ceil(tol*m.w/o.w);
  for(let y=Math.max(0,Math.floor(v)-k);y<=Math.min(m.h-1,v+k);y++)for(let x=Math.max(0,Math.floor(u)-k);x<=Math.min(m.w-1,u+k);x++)if(m.a[y*m.w+x]>26)return true;
  return false;
}
function hit(p){const list=objects().filter(o=>!o.hidden&&!o.locked);for(let i=list.length-1;i>=0;i--)if(touches(list[i],p))return list[i];return chosen().find(o=>!o.locked&&!o.hidden&&inside(o,p))||null}
function startPointer(e){
  if(viewOnly||playing||comparing||edit||e.button!==0)return;
  const p=coord(e),handle=e.target.dataset.handle,o=handle?null:hit(p),id=o?.id;
  if(handle){const list=movable();if(!list.length)return;const b=list.length===1?copy(list[0]):bounds(list);drag={mode:handle==='rotate'?'rotate':'resize',p,handle,b,old:copy(list)}}
  else if(o&&!o.locked){if(e.shiftKey||!selected.has(id))pickObject(o,e.shiftKey,e.altKey);const list=movable();drag={mode:'move',p,b:bounds(list),old:copy(list)};refreshSelection()}
  else{if(!e.shiftKey)selected.clear();drag={mode:'marquee',p,add:[...selected]};refreshSelection()}
  $('sheet').setPointerCapture(e.pointerId);e.preventDefault()
}
function applyTransform(p,e){
  const d=drag,b=d.b,cx=b.x+b.w/2,cy=b.y+b.h/2;
  const delta={x:p.x-d.p.x,y:p.y-d.p.y};smartLines=[];
  if(d.mode==='move'){
    if(!e.altKey){delta.x=snap('v',b.x,b.w,delta.x,d.old);delta.y=snap('h',b.y,b.h,delta.y,d.old)}
    for(const old of d.old){const o=objects().find(v=>v.id===old.id);o.x=Math.round(old.x+delta.x);o.y=Math.round(old.y+delta.y)}
  }else if(d.mode==='rotate'){
    let turn=(Math.atan2(p.y-cy,p.x-cx)-Math.atan2(d.p.y-cy,d.p.x-cx))*180/Math.PI;
    if(e.shiftKey)turn=Math.round(turn/15)*15;
    for(const old of d.old){const o=objects().find(v=>v.id===old.id),v=rotate(old.x+old.w/2-cx,old.y+old.h/2-cy,turn);o.x=cx+v.x-old.w/2;o.y=cy+v.y-old.h/2;o.rotation=(old.rotation+turn)%360}
  }else{
    const h=d.handle,sx=h.includes('e')?1:h.includes('w')?-1:0,sy=h.includes('s')?1:h.includes('n')?-1:0;
    const v=rotate(delta.x,delta.y,-b.rotation);let w=Math.max(3,b.w+sx*v.x),ht=Math.max(3,b.h+sy*v.y);
    const keep=e.shiftKey||d.old.some(o=>o.keepRatio||(o.kind==='text'&&sx&&sy))||(d.old.length>1&&d.old.some(o=>o.rotation%90!==0));
    if(keep){const k=sx&&(!sy||Math.abs(w/b.w-1)>Math.abs(ht/b.h-1))?w/b.w:ht/b.h;w=Math.max(3,b.w*k);ht=Math.max(3,b.h*k)}
    const shift=rotate((w-b.w)*sx/2,(ht-b.h)*sy/2,b.rotation);
    for(const old of d.old){const o=objects().find(v=>v.id===old.id),dx=old.x+old.w/2-cx,dy=old.y+old.h/2-cy;o.w=old.w*w/b.w;o.h=old.h*ht/b.h;o.x=cx+shift.x+dx*w/b.w-o.w/2;o.y=cy+shift.y+dy*ht/b.h-o.h/2;if(o.kind==='text'){if(keep)o.textScale=(old.textScale||1)*w/b.w;else{if(sx)o.manualWidth=true;if(sx)o.h=Math.max(o.h,layout(o).height*(o.textScale||1))}}}
  }
}
function movePointer(e){
  if(!drag){if(!viewOnly&&!playing&&!comparing&&!edit&&!e.target.dataset.handle)$('sheet').style.cursor=hit(coord(e))?'move':'default';return}const p=coord(e),d=drag;
  if(!d.started&&Math.hypot(p.x-d.p.x,p.y-d.p.y)*scale<3)return;
  if(!d.started){d.started=true;if(d.mode!=='marquee')checkpoint()}
  if(d.mode==='marquee'){
    const x=Math.min(p.x,d.p.x),y=Math.min(p.y,d.p.y),w=Math.abs(p.x-d.p.x),h=Math.abs(p.y-d.p.y);
    selected=new Set(d.add);for(const o of objects()){if(o.hidden||o.locked)continue;const b=bounds([o]);if(b.x>=x&&b.y>=y&&b.x+b.w<=x+w&&b.y+b.h<=y+h){if(o.group)objects().filter(v=>v.group===o.group&&!v.locked&&!v.hidden).forEach(v=>selected.add(v.id));else selected.add(o.id)}}
    overlay();const m=make('div','marquee');Object.assign(m.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});$('selectionLayer').append(m);
  }else{applyTransform(p,e);for(const old of d.old){const o=objects().find(v=>v.id===old.id),el=$('art').querySelector('[data-id="'+CSS.escape(old.id)+'"]');if(d.mode==='resize'){el.replaceWith(drawObject(o))}else Object.assign(el.style,{left:o.x+'px',top:o.y+'px',transform:'rotate('+o.rotation+'deg)'})}overlay()}
}
function endPointer(e){if(!drag)return;if(!drag.started&&drag.handle){const o=hit(drag.p);if(o&&!selected.has(o.id))pickObject(o,e.shiftKey,e.altKey)}const changed=drag.started&&drag.mode!=='marquee';drag=null;smartLines=[];if($('sheet').hasPointerCapture(e.pointerId))$('sheet').releasePointerCapture(e.pointerId);refreshSelection();if(changed){if(tab==='pages')nav();persist()}else Sync.settle();}
function beginText(o){
  if(viewOnly||!o||o.locked||o.hidden||o.kind!=='text'||playing||comparing)return;
  finishText();selected=new Set([o.id]);const input=make('textarea','directEdit');input.setAttribute('aria-label','直接編輯文字');input.value=o.text;input.spellcheck=false;input.rows=1;
  const s=o.style,k=o.textScale||1,sx=s.stretch||1,size=s.size*k,lh=s.leading*size;
  ctx.font=s.weight+' '+size+'px '+family(s.font);const m=ctx.measureText('國'),base=(lh-m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2+m.fontBoundingBoxAscent;
  Object.assign(input.style,{left:o.x+'px',top:o.y+layout(o).rows[0].y*k-base+'px',fontSize:size+'px',lineHeight:lh+'px',fontFamily:family(s.font),fontWeight:s.weight,fontStyle:s.italic?'italic':'normal',letterSpacing:(s.spacing||0)*k/sx+'px',color:s.color,textAlign:s.align==='置中'?'center':s.align==='靠右'?'right':'left',transform:'scaleX('+sx+')'});
  const fitBox=()=>{input.style.width=Math.max(o.w/sx+size*.6,40)+'px';input.style.height='auto';input.style.whiteSpace='pre';const need=input.scrollWidth;if(o.manualWidth){input.style.whiteSpace='pre-wrap'}else input.style.width=Math.max(need+2,o.w/sx+size*.6)+'px';input.style.height=input.scrollHeight+'px'};
  edit={o,input};const el=$('art').querySelector('[data-id="'+CSS.escape(o.id)+'"]');if(el)el.style.visibility='hidden';
  $('sheet').append(input);fitBox();overlay();inspector();input.focus();input.select();input.oninput=fitBox;input.onblur=()=>finishText();input.onkeydown=e=>{if(e.isComposing)return;e.stopPropagation();if(e.key==='Escape'||((e.ctrlKey||e.metaKey)&&e.key==='Enter')){e.preventDefault();finishText(e.key==='Escape')}}
}
function fitTextBox(o){
  const k=o.textScale||1;if(!o.manualWidth){const w=Math.max(naturalWidth(o)*k+1,o.text===o.original?o.baseW*k:0),d=o.w-w;o.w=w;if(o.style.align==='置中')o.x+=d/2;else if(o.style.align==='靠右')o.x+=d}
  o.h=layout(o).height*k;
}
function finishText(cancel=false){
  if(!edit)return;const{o,input}=edit;edit=null;input.onblur=null;const value=input.value;input.remove();
  if(!cancel&&value!==o.text){checkpoint();o.text=value;o.name=value.split('\n')[0]||'文字';fitTextBox(o);persist()}
  Sync.settle();drawArt();refreshSelection()
}
function copySelected(cut=false){const list=cut?movable():chosen();if(!list.length)return;clipboard=copy(list);if(cut)drop();say(cut?'已剪下物件':'已複製物件，可跨頁貼上')}
function paste(list=clipboard){if(!list.length)return;mutate(()=>{const groups=new Map(),ids=new Map(list.map(o=>[o.id,uid()]));selected.clear();for(const item of list){const o=Motion.bake(copy(item),item);o.id=ids.get(item.id);o.x+=16;o.y+=16;o.locked=false;o.hidden=false;if(o.group){if(!groups.has(o.group))groups.set(o.group,uid());o.group=groups.get(o.group)}if(o.action?.target&&ids.has(o.action.target))o.action.target=ids.get(o.action.target);objects().push(o);selected.add(o.id)}})}
function drop(){const ids=new Set(movable().map(o=>o.id));if(!ids.size)return;mutate(()=>{current().objects=objects().filter(o=>!ids.has(o.id));for(const o of objects())if(o.action&&ids.has(o.action.target))delete o.action;selected.clear()})}
function groupObjects(join){const list=movable();if(!list.length||join&&list.length<2)return;mutate(()=>{const id=join?uid():null;list.forEach(o=>o.group=id)})}
function reorder(dir){const list=movable();if(!list.length)return;const ids=new Set(list.map(o=>o.id));mutate(()=>{const a=objects();if(dir>0){for(let i=a.length-2;i>=0;i--)if(ids.has(a[i].id)&&!ids.has(a[i+1].id))[a[i],a[i+1]]=[a[i+1],a[i]]}else{for(let i=1;i<a.length;i++)if(ids.has(a[i].id)&&!ids.has(a[i-1].id))[a[i],a[i-1]]=[a[i-1],a[i]]}})}
function align(dir){
  const list=movable();if(!list.length)return;mutate(()=>{const b=list.length>1?bounds(list):{x:0,y:0,w:W,h:H};
    for(const o of list){const r=bounds([o]);if(dir==='左')o.x+=b.x-r.x;if(dir==='水平中')o.x+=b.x+b.w/2-r.x-r.w/2;if(dir==='右')o.x+=b.x+b.w-r.x-r.w;if(dir==='上')o.y+=b.y-r.y;if(dir==='垂直中')o.y+=b.y+b.h/2-r.y-r.h/2;if(dir==='下')o.y+=b.y+b.h-r.y-r.h}})
}
function distribute(axis){
  const list=movable();if(list.length<3)return;const k=axis==='x'?'w':'h';mutate(()=>{const arr=list.map(o=>({o,b:bounds([o])})).sort((a,b)=>a.b[axis]-b.b[axis]),first=arr[0].b,last=arr.at(-1).b,span=last[axis]+last[k]-first[axis],gap=(span-arr.reduce((s,d)=>s+d.b[k],0))/(arr.length-1);let pos=first[axis];for(const {o,b} of arr){o[axis]+=pos-b[axis];pos+=b[k]+gap}})}
function section(root,title){const s=make('section','section'),h=make('h3');h.textContent=title;s.append(h);root.append(s);return s}
function note(parent,value){const p=make('p');p.textContent=value;parent.append(p)}
function field(container,label,value,options,change){
  const l=make('label','field'+(options.wide?' wide':'')),title=make('span');title.textContent=label;l.append(title);
  const el=make(options.values?'select':'input');
  if(options.values){for(const [i,s] of options.values.entries()){const op=make('option');op.value=options.ids?options.ids[i]:s;op.textContent=s;el.append(op)}}
  else{el.type=options.type||'number';if(el.type==='number'){el.step=options.step||'any';if(options.min!=null)el.min=options.min;if(options.max!=null)el.max=options.max}}
  if(value===undefined){if(options.values){const op=make('option');op.value='';op.textContent='（多種）';op.disabled=true;el.prepend(op)}else el.placeholder='多種'}
  el.value=value===undefined?(el.type==='color'?'#000000':''):typeof value==='number'?String(Math.round(value*1000)/1000):value;el.onchange=()=>{let v=el.type==='number'?el.valueAsNumber:el.value;if(el.type==='number'){if(!Number.isFinite(v))return;v=Math.min(options.max??Infinity,Math.max(options.min??-Infinity,v))}change(v)};l.append(el);container.append(l);return el;
}
function row(parent,items){const r=make('div','row');for(const [t,fn,active] of items){const b=btn(t,fn);if(typeof active==='boolean')b.setAttribute('aria-pressed',active);r.append(b)}parent.append(r);return r}
function fields(parent){const g=make('div','fields');parent.append(g);return g}
function loadDraft(){const p=dialog('載入舊草稿');note(p,'會用共編上線前、存在這個瀏覽器裡的內容，取代所有人看到的簡報。載入前會自動備份。');p.append(btn('載入並取代',()=>{try{const data=validate({version:4,...JSON.parse(localStorage.getItem(storageKey))});mutate(()=>{deck=data.deck;sortPages();page=0;selected.clear()});Sync.queue('載入舊草稿前');$('dialog').close();say('已載入舊草稿')}catch(e){note(p,'這份草稿無法載入。')}}))}
function selectTexts(){selected=new Set(objects().filter(o=>o.kind==='text'&&!o.locked&&!o.hidden).map(o=>o.id));refreshSelection()}
// one change applied to every selected text block
function textGroup(root,texts){
  const s=section(root,'文字樣式 · '+texts.length+' 段一起改'),g=fields(s),same=k=>{const v=texts[0].style[k];return texts.every(o=>o.style[k]===v)?v:undefined};
  const set=(k,v)=>mutate(()=>{for(const o of texts){o.style[k]=typeof v==='function'?v(o.style[k]):v;if(k!=='color'&&k!=='align'&&k!=='underline')fitTextBox(o)}});
  field(g,'字型',same('font'),{values:Object.keys(FONTS),wide:true},v=>set('font',v));
  field(g,'字級 px',same('size'),{min:1,max:400},v=>set('size',v));field(g,'粗細',same('weight'),{min:100,max:900,step:50},v=>set('weight',v));
  field(g,same('color')?'字色':'字色（多種）',same('color'),{type:'color'},v=>set('color',v));field(g,'對齊',same('align'),{values:['靠左','置中','靠右']},v=>set('align',v));
  field(g,'字距 px',same('spacing'),{min:-8,max:100},v=>set('spacing',v));field(g,'行距倍數',same('leading'),{min:.4,max:5,step:.05},v=>set('leading',v));
  const all=k=>texts.every(o=>o.style[k]);row(s,[['字級 −',()=>set('size',v=>Math.max(1,Math.round(v/1.1*100)/100))],['字級 ＋',()=>set('size',v=>Math.min(400,Math.round(v*1.1*100)/100))],['斜體',()=>set('italic',!all('italic')),all('italic')],['底線',()=>set('underline',!all('underline')),all('underline')]]);
}
function inspector(){
  const root=$('inspector'),scroll=root.scrollTop;root.replaceChildren();const list=chosen(),mov=movable(),o=list.length===1?list[0]:null;
  $('selectionCount').textContent=list.length?String(list.length).padStart(2,'0'):'';
  if(comparing){const s=section(root,'原稿比對');note(s,'拖動滑桿查看同一位置的原始 PDF 與目前編輯結果。拉到最左側可查看整張重建稿。');return}
  if(viewOnly){const s=section(root,current().title);note(s,'觀看模式。內容更新時會自動顯示。');return}
  if(!list.length){const s=section(root,'目前頁面');field(fields(s),'頁面名稱',current().title,{type:'text',wide:true},v=>mutate(()=>current().title=v.trim().slice(0,80)||'未命名頁面'));note(s,'1344 × 756 px　·　'+objects().length+' 個物件');const t=section(root,'畫布操作');row(t,[['選取本頁所有文字',selectTexts]]);note(t,'點選物件以調整屬性，雙擊文字可直接修改。從空白處拖曳可框選，按住 Shift 可加選。');Motion.pagePanel(root);snapSection(root);return}
  const title=section(root,o?({text:'文字',svg:'向量圖形',shape:'幾何圖形',image:'圖像'}[o.kind]||'物件'):'多物件選取');
  const h=make('h2');h.textContent=o?(o.name.length>40?o.name.slice(0,40)+'…':o.name):list.length+' 個物件';title.append(h);
  row(title,[[list.every(v=>v.locked)?'解鎖':'鎖定',()=>mutate(()=>{const state=!list.every(v=>v.locked);list.forEach(v=>v.locked=state)})],[list.every(v=>v.hidden)?'顯示':'隱藏',()=>mutate(()=>{const state=!list.every(v=>v.hidden);list.filter(v=>!v.locked).forEach(v=>v.hidden=state)})]]);
  if(!mov.length){note(title,'可在圖層清單切換顯示及鎖定。');return}
  const texts=mov.filter(v=>v.kind==='text');if(!o&&texts.length>1)textGroup(root,texts);else if(!o&&texts.length)note(title,'再選一段以上的文字，就能一起修改樣式。');if(!o)Motion.panel(root,mov);
  if(o){
    const s=section(root,'位置與尺寸'),g=fields(s);
    for(const [key,label] of [['x','X'],['y','Y'],['w','寬度'],['h','高度'],['rotation','旋轉 °']]){
      field(g,label,o[key],{min:['w','h'].includes(key)?2:undefined},v=>mutate(()=>{if(o.keepRatio&&['w','h'].includes(key)){const ratio=v/o[key];o[key==='w'?'h':'w']*=ratio;if(o.kind==='text')o.textScale=(o.textScale||1)*ratio}else if(key==='w'&&o.kind==='text')o.manualWidth=true;o[key]=v}))
    }
    field(g,'不透明度 %',o.opacity*100,{min:0,max:100},v=>mutate(()=>o.opacity=v/100));
    row(s,[['等比例縮放',()=>mutate(()=>o.keepRatio=!o.keepRatio),!!o.keepRatio]]);
    if(o.kind==='text'){
      const ts=section(root,'文字樣式'),tf=fields(ts),sty=o.style;
      const change=(k,v)=>mutate(()=>{sty[k]=v;if(['font','size','weight','spacing','leading','stretch','italic'].includes(k))fitTextBox(o)});
      field(tf,'字型',sty.font,{values:Object.keys(FONTS),wide:true},v=>change('font',v));
      field(tf,'字級 px',sty.size,{min:1,max:400},v=>change('size',v));
      field(tf,'粗細',sty.weight,{min:100,max:900,step:50},v=>change('weight',v));field(tf,'字色',sty.color,{type:'color'},v=>change('color',v));
      field(tf,'字距 px',sty.spacing,{min:-8,max:100},v=>change('spacing',v));field(tf,'行距倍數',sty.leading,{min:.4,max:5,step:.05},v=>change('leading',v));
      field(tf,'字寬 %',(sty.stretch||1)*100,{min:30,max:300},v=>change('stretch',v/100));field(tf,'對齊',sty.align,{values:['靠左','置中','靠右']},v=>change('align',v));
      row(ts,[['斜體',()=>change('italic',!sty.italic),sty.italic],['底線',()=>change('underline',!sty.underline),sty.underline],['修改文字',()=>beginText(o)]]);
    }else if(o.kind==='image'||o.kind==='svg'){
      const cs=section(root,'素材裁切'),g=fields(cs);['左 %','上 %','右 %','下 %'].forEach((t,i)=>field(g,t,o.crop?.[i]||0,{min:0,max:95},v=>mutate(()=>{o.crop||=[0,0,0,0];o.crop[i]=Math.min(v,96-o.crop[(i+2)%4])})));
    }else if(o.kind==='shape'){
      const g=fields(section(root,o.shape==='path'?'線條樣式':'圖形樣式'));if(!['path','line'].includes(o.shape))field(g,'填色',o.style.fill,{type:'color'},v=>mutate(()=>o.style.fill=v));field(g,'描邊',o.style.stroke,{type:'color'},v=>mutate(()=>o.style.stroke=v));field(g,'線寬',o.style.strokeWidth,{min:0,max:60},v=>mutate(()=>o.style.strokeWidth=v));if(o.shape==='path')field(g,'虛線間隔',o.style.dash||0,{min:0,max:60},v=>mutate(()=>o.style.dash=v));
    }
    Motion.panel(root,[o]);const sec=section(root,'點擊互動'),af=fields(sec);
    field(af,'點擊動作',o.action?.type||'none',{values:['無','下一頁','上一頁','切換物件顯示'],ids:['none','next','prev','toggle']},v=>mutate(()=>{o.action={type:v,target:objects().find(t=>t.id!==o.id&&!t.locked)?.id||''}}));
    if(o.action?.type==='toggle'){const others=objects().filter(t=>t.id!==o.id);field(af,'目標物件',o.action.target,{values:others.map(t=>t.name),ids:others.map(t=>t.id),wide:true},v=>mutate(()=>o.action.target=v))}
  }
  const op=section(root,'物件與圖層');row(op,[['上移一層',()=>reorder(1)],['下移一層',()=>reorder(-1)],['複製',()=>paste(mov)],['刪除',drop]]);
  if(mov.length>1||mov.some(o=>o.group))row(op,[...(mov.length>1?[['群組',()=>groupObjects(true)]]:[]),...(mov.some(o=>o.group)?[['解除群組',()=>groupObjects(false)]]:[])]);
  const al=section(root,'對齊與分布');row(al,['左','水平中','右','上','垂直中','下'].map(v=>[v,()=>align(v)]));if(mov.length>=3)row(al,[['水平等距',()=>distribute('x')],['垂直等距',()=>distribute('y')]]);
  snapSection(root);root.scrollTop=scroll
}
function snapSection(root){
  const g=section(root,'畫布輔助');row(g,[['智慧吸附',()=>{prefs.smart=!prefs.smart;inspector();persist()},prefs.smart],['網格吸附',()=>{prefs.grid=!prefs.grid;inspector();persist()},prefs.grid]]);
  if(prefs.grid)field(fields(g),'網格間距 px',prefs.step,{min:1,max:256},v=>{prefs.step=v;persist()});
}
function dialog(title){$('dialogTitle').textContent=title;$('dialogBody').replaceChildren();if(!$('dialog').open)$('dialog').showModal();return $('dialogBody')}
function guideDialog(){
  const p=dialog('自訂參考線');note(p,'輸入畫布上的絕對座標。拖曳物件靠近參考線時會自動吸附。');
  current().guides.forEach((d,i)=>{const r=make('div','guideRow');r.append(document.createTextNode((d.axis==='v'?'垂直 X':'水平 Y')+'　'+d.pos+' px'),btn('移除',()=>{mutate(()=>current().guides.splice(i,1));guideDialog()}));p.append(r)});
  const r=make('div','guideRow'),sel=make('select');for(const [name,k] of [['垂直 X','v'],['水平 Y','h']]){const op=make('option');op.textContent=name;op.value=k;sel.append(op)}const val=make('input');val.type='number';val.value='672';val.setAttribute('aria-label','參考線座標');r.append(sel,val,btn('新增',()=>{if(!Number.isFinite(val.valueAsNumber))return;const pos=Math.max(0,Math.min(sel.value==='v'?W:H,val.valueAsNumber));mutate(()=>current().guides.push({axis:sel.value,pos}));guideDialog()}));p.append(r)
}
function menu(anchor,items){const pop=$('popup');pop.replaceChildren(...items.map(([t,fn])=>btn(t,()=>{pop.hidden=true;fn()})));pop.hidden=false;const r=anchor.getBoundingClientRect();pop.style.left=Math.max(4,Math.min(innerWidth-pop.offsetWidth-4,r.left))+'px';pop.style.top=(r.bottom+3)+'px'}
async function shrink(file){
  if(!file.type.startsWith('image/'))throw Error('請選擇圖片檔');
  let bmp;
  if(file.type==='image/svg+xml'){bmp=new Image();bmp.src=URL.createObjectURL(file);await bmp.decode()}
  else try{bmp=await createImageBitmap(file)}catch{throw Error('瀏覽器無法讀取這種圖片，請先轉成 JPG 或 PNG')}
  const w0=bmp.naturalWidth||bmp.width,h0=bmp.naturalHeight||bmp.height;if(!w0||!h0)throw Error('圖片沒有尺寸資訊');
  let side=Math.min(2000,Math.max(w0,h0)),quality=.9;
  for(let i=0;i<9;i++){
    const k=side/Math.max(w0,h0),c=make('canvas');c.width=Math.max(1,Math.round(w0*k));c.height=Math.max(1,Math.round(h0*k));const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(bmp,0,0,c.width,c.height);
    const data=c.toDataURL('image/webp',quality);if(data.length<1900000)return{data,w:w0,h:h0};
    if(quality>.7)quality-=.1;else side*=.8;
  }
  throw Error('圖片太大');
}
async function insertImages(files,at){
  if(viewOnly)return;const list=[...files].filter(f=>f.type.startsWith('image/'));if(!list.length){say('請選擇圖片檔');return}
  const sid=current().id;let n=0;
  for(const f of list){
    say('上傳圖片中…');
    try{
      const im=await shrink(f),key=await Sync.upload(im.data),slide=deck.findIndex(s=>s.id===sid);if(slide<0||viewOnly)return;if(page!==slide)go(slide);
      const k=Math.min(1,560/im.w,420/im.h),w=Math.max(8,Math.round(im.w*k)),h=Math.max(8,Math.round(im.h*k)),x=at?at.x-w/2:(W-w)/2,y=at?at.y-h/2:(H-h)/2;
      mutate(()=>{const o=newObj('image',(f.name||'').replace(/\.[^.]+$/,'').slice(0,60)||'圖片',Math.round(x)+n*24,Math.round(y)+n*24,w,h);o.asset=key;o.crop=[0,0,0,0];o.keepRatio=true;o.natural=[im.w,im.h];objects().push(o);selected=new Set([o.id])});n++;say('已插入圖片，拖曳控制點可調整大小');
    }catch(e){say(/storage_full/.test(e.message)?'圖片空間已滿，請先用較小的圖片':/bad_key|expired|fetch|timed? ?out|signal/i.test(e.message)?'圖片上傳失敗，請檢查網路後再試':'無法插入：'+e.message.slice(0,60))}
  }
}
function createText(){
  mutate(()=>{const o=newObj('text','新增文字',492,340,10,10);o.text=o.original='新增文字';o.lines=[{x:0,y:33.5}];o.style={font:'Inter',size:36,weight:600,color:'#1d3342',italic:false,underline:false,spacing:0,leading:1.3,align:'靠左',stretch:.95,latin:1,latinSize:1,gap:0};o.fit={...o.style};o.baseW=0;fitTextBox(o);o.baseW=o.w;objects().push(o);selected=new Set([o.id])});
  beginText(chosen()[0])
}
function createShape(shape){
  mutate(()=>{if(shape==='arrow'||shape==='line'){const o=newObj('shape',shape==='arrow'?'箭頭':'直線',560,372,224,14);o.shape='path';o.paths=[[[0,.5],[1,.5]]];if(shape==='arrow')o.paths.push([[.95,0],[1,.5],[.95,1]]);o.dots=[];o.style={fill:'none',stroke:'#34576f',strokeWidth:2};objects().push(o);selected=new Set([o.id]);return}const names={rect:'矩形',ellipse:'橢圓'},o=newObj('shape',names[shape],562,321,220,114);o.shape=shape;o.style={fill:'#e4edf1',stroke:'#34576f',strokeWidth:2};objects().push(o);selected=new Set([o.id])})
}
function exportProject(){finishText();const assets={};for(const s of deck)for(const o of s.objects)if(o.asset?.startsWith('u:')&&window.ART_ASSETS[o.asset])assets[o.asset]=window.ART_ASSETS[o.asset];const a=make('a'),url=URL.createObjectURL(new Blob([JSON.stringify({version:4,deck,prefs,assets},null,2)],{type:'application/json'}));a.href=url;a.download='元宇宙商業模式重塑.project.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);say('已匯出可編輯專案')}
function validObject(o){
  if(typeof o.id!=='string'||o.id.includes('/')||typeof o.name!=='string'||!o.style||!o.animation||!['text','image','shape'].includes(o.kind)||![o.x,o.y,o.w,o.h,o.z,o.rotation,o.opacity].every(Number.isFinite)||o.w<=0||o.h<=0)return false;
  if(o.kind==='text'&&(!Array.isArray(o.lines)||!o.lines.length||typeof o.text!=='string'||!Number.isFinite(o.style.size)))return false;
  if(o.kind==='image'&&!/^u:[0-9a-f]{64}$/.test(o.asset)&&!Object.hasOwn(window.ART_ASSETS,o.asset))return false;
  return o.kind!=='shape'||o.shape!=='path'||Array.isArray(o.paths);
}
function validate(data){
  if(data?.version!==4||!Array.isArray(data.deck)||!data.deck.length||data.deck.length>200)throw Error('不相容的專案格式');
  const pages=new Set();data.deck.forEach((s,i)=>{if(typeof s.id!=='string'||!/^[\w-]{1,40}$/.test(s.id)||pages.has(s.id)||typeof s.title!=='string')throw Error('頁面資料不完整');pages.add(s.id);if(!Number.isFinite(s.pos))s.pos=i;const b=seed.find(b=>b.id===s.id);s.reference=b?.reference;s.thumb=b?.thumb});
  for(const s of data.deck){const ids=new Set();if(!Array.isArray(s.objects)||!Array.isArray(s.guides))throw Error('頁面資料不完整');
    for(const o of s.objects){if(ids.has(o.id)||!validObject(o))throw Error('物件資料不完整');ids.add(o.id)}}
  return data;
}
function compare(on){
  finishText();comparing=on;if(on)$('reference').src=asset(current().reference);drawArt();document.body.classList.toggle('comparing',on);$('compareControls').hidden=!on;$('compare').setAttribute('aria-pressed',String(on));selected.clear();splitView();inspector();overlay();resize();
  for(const id of ['addImage','addText','addShape','guide'])$(id).disabled=on;
}
function splitView(){const v=$('split').value;$('refClip').style.clipPath='inset(0 '+(100-v)+'% 0 0)';$('seam').style.left=v+'%';$('split').setAttribute('aria-valuetext','原稿 '+v+'%')}
function showControls(){if(!playing)return;document.body.classList.add('controls');clearTimeout(controlTimer);controlTimer=setTimeout(()=>document.body.classList.remove('controls'),1800)}
function play(on){
  finishText();if(on&&comparing)compare(false);playing=on;selected.clear();document.body.classList.toggle('playing',on);$('playControls').hidden=!on;
  if(on){document.documentElement.requestFullscreen?.().catch(()=>{});showControls()}else if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
  if(!on)Motion.leave();render();if(on)Motion.arrived()
}
function key(e){
  if(e.isComposing||edit||$('dialog').open||e.target.closest('input,select,textarea,[contenteditable=true]'))return;
  const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();if([' ','enter'].includes(k)&&e.target.closest('#live,#playControls'))return;
  if(playing){if(['arrowright','arrowdown','pagedown',' ','arrowleft','arrowup','pageup','home','end','escape'].includes(k)){e.preventDefault();if(k==='escape')play(false);else if(k==='home'||k==='end')go(k==='home'?0:deck.length-1);else['arrowleft','arrowup','pageup'].includes(k)?Motion.prev():Motion.next()}return}
  if(comparing){if(k==='escape')compare(false);else if(k==='arrowright'||k==='arrowleft')go(page+(k==='arrowright'?1:-1));return}
  if(viewOnly){if(['arrowright','arrowdown','pagedown','arrowleft','arrowup','pageup'].includes(k)){e.preventDefault();go(page+(['arrowleft','arrowup','pageup'].includes(k)?-1:1))}return}
  if(mod){
    const actions={z:()=>historyStep(!e.shiftKey),y:()=>historyStep(false),d:()=>paste(chosen()),g:()=>groupObjects(!e.shiftKey),a:()=>{selected=new Set(objects().filter(o=>!o.locked&&!o.hidden).map(o=>o.id));refreshSelection()},s:exportProject};
    if(actions[k]){e.preventDefault();actions[k]()}return
  }
  if(k==='delete'||k==='backspace'){e.preventDefault();drop()}
  else if(k==='escape'){selected.clear();refreshSelection()}
  else if(k==='pageup'||k==='pagedown'){e.preventDefault();go(page+(k==='pageup'?-1:1))}
  else if(k==='enter'&&chosen().length===1)beginText(chosen()[0]);
  else if(['arrowleft','arrowright','arrowup','arrowdown'].includes(k)&&movable().length){e.preventDefault();const n=e.shiftKey?10:1;mutate(()=>movable().forEach(o=>{o.x+=k==='arrowleft'?-n:k==='arrowright'?n:0;o.y+=k==='arrowup'?-n:k==='arrowdown'?n:0}))}
}
$('sheet').addEventListener('pointerdown',startPointer);$('sheet').addEventListener('pointermove',movePointer);$('sheet').addEventListener('pointerup',endPointer);$('sheet').addEventListener('pointercancel',endPointer);
$('sheet').addEventListener('dblclick',e=>{if(!playing&&!comparing&&!edit){const o=hit(coord(e));if(o?.kind==='text')beginText(o)}});
$('sheet').addEventListener('click',e=>{if(!playing)return;const o=hit(coord(e));if(o?.action?.type==='toggle'){const el=$('art').querySelector('[data-id="'+CSS.escape(o.action.target)+'"]');if(el)el.style.display=el.style.display==='none'?'':'none'}else if(o?.action?.type==='prev')go(page-1);else if(o?.action?.type==='next')go(page+1);else Motion.next()});
document.addEventListener('keydown',key);
const busy=e=>viewOnly||playing||comparing||edit||$('dialog').open||e.target.closest?.('input,select,textarea');
for(const type of ['copy','cut'])document.addEventListener(type,e=>{if(busy(e)||!chosen().length)return;e.preventDefault();e.clipboardData.setData('text/plain','簡報物件');copySelected(type==='cut')});
document.addEventListener('paste',e=>{if(busy(e))return;const files=[...e.clipboardData.files].filter(f=>f.type.startsWith('image/'));e.preventDefault();if(files.length)insertImages(files);else paste()});
$('viewport').addEventListener('dragover',e=>{if(!viewOnly&&e.dataTransfer.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy'}});
$('viewport').addEventListener('drop',e=>{e.preventDefault();if(!viewOnly&&!playing&&!comparing)insertImages(e.dataTransfer.files,coord(e))});document.addEventListener('pointerdown',e=>{if(!e.target.closest('#popup,#file,#addShape'))$('popup').hidden=true});document.addEventListener('pointermove',showControls);
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&playing)play(false);else resize()});
$('undo').onclick=()=>historyStep(true);$('redo').onclick=()=>historyStep(false);$('pagesTab').onclick=()=>{tab='pages';$('pageTools').hidden=viewOnly;nav()};$('layersTab').onclick=()=>{tab='layers';$('pageTools').hidden=true;nav()};
$('file').onclick=()=>menu($('file'),[...(localStorage.getItem(storageKey)?[['載入這台電腦的舊草稿',loadDraft]]:[]),['匯出專案 JSON',exportProject],['開啟專案 JSON（取代共編內容）',()=>$('importFile').click()],['版本備份與還原',()=>Sync.history()],['還原 PDF 初始版本',()=>{const p=dialog('還原初始版本');note(p,'所有人看到的內容都會回到 13 頁 PDF 原稿，新增的頁面和圖片會移除。還原前會自動備份，也可以用復原取消。');p.append(btn('還原',()=>{$('dialog').close();mutate(()=>{deck=copy(seed);page=0;selected.clear()});Sync.queue('還原 PDF 初始版本前')}))}]]);
$('share').onclick=()=>{const p=dialog('分享');const line=(title,text,url)=>{const h=make('h3');h.textContent=title;p.append(h);note(p,text);const r=make('div','guideRow'),i=make('input','dialoginput');i.readOnly=true;i.value=url;i.setAttribute('aria-label',title);r.append(i,btn('複製',async()=>{try{await navigator.clipboard.writeText(url);say('已複製'+title)}catch{i.select()}}));p.append(r)};line('觀看網址','只能觀看，會即時看到最新內容。',Sync.viewUrl());line('編輯網址','拿到的人都能修改內容，只給需要編輯的組員。',Sync.editUrl())};
$('importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const raw=JSON.parse(await f.text()),data=validate(raw);for(const v of Object.values(raw.assets||{}))if(typeof v==='string'){say('上傳專案圖片中…');await Sync.upload(v)}mutate(()=>{deck=data.deck;sortPages();page=0;selected.clear()});Sync.queue('開啟專案檔前');say('已開啟專案')}catch(err){say('無法開啟：'+err.message)}e.target.value=''};
$('compare').onclick=()=>compare(!comparing);$('split').oninput=splitView;$('exitCompare').onclick=()=>compare(false);$('play').onclick=()=>play(true);$('exitPlay').onclick=()=>play(false);$('prev').onclick=()=>Motion.prev();$('next').onclick=()=>Motion.next();$('autoPlay').onclick=()=>Motion.toggleAuto();for(const t of ['click','dblclick','pointerdown'])$('live').addEventListener(t,e=>e.stopPropagation());
$('addText').onclick=createText;$('addImage').onclick=()=>$('imageFile').click();$('imageFile').onchange=e=>{insertImages([...e.target.files]);e.target.value=''};$('pageAdd').onclick=()=>addPage();$('pageCopy').onclick=()=>addPage(current());$('pageUp').onclick=()=>movePage(-1);$('pageDown').onclick=()=>movePage(1);$('pageDelete').onclick=deletePage;$('addShape').onclick=()=>menu($('addShape'),[['矩形',()=>createShape('rect')],['橢圓',()=>createShape('ellipse')],['直線',()=>createShape('line')],['箭頭',()=>createShape('arrow')]]);
$('guide').onclick=guideDialog;$('pointer').onclick=()=>{selected.clear();refreshSelection()};$('panels').onclick=()=>{document.body.classList.toggle('noSides');resize()};$('zoom').onchange=e=>{fitMode=e.target.value;resize()};$('closeDialog').onclick=()=>$('dialog').close();
$('help').onclick=()=>{const p=dialog('編輯器操作');for(const line of ['雙擊文字修改，點畫布外提交。Ctrl+Enter 完成，Esc 取消文字變更。','拖曳八個控制點調整大小，上方圓點可旋轉。按住 Shift 等比例縮放或每 15° 旋轉。','Shift 點選可多選，Alt 點選可選取群組成員。從空白處拖曳可框選。拖曳時按 Alt 暫停吸附。','Ctrl+C／X／V 複製、剪下及跨頁貼上。Ctrl+G 群組，Ctrl+Shift+G 解組。Ctrl+Z 復原，Ctrl+Shift+Z 重做。','頁面上方的按鈕可以新增、複製、移動或刪除頁面。按「圖片」、直接貼上或把圖片拖進畫布都能插入圖片。','播放時按滑鼠、空白鍵或方向鍵，物件會依步驟出現。播放列可切換逐步或自動播放。','第 11 頁的天平在播放和觀看時可以操作：點圓點改權重，或拖動秤盤。','選取多段文字後，右側可以一次修改字型、字級、顏色等樣式。','圖層面板可以選取隱藏物件及鎖定的底圖。方向鍵微調位置，Shift 加方向鍵每次移動 10 px。','修改會自動儲存並同步給所有人。復原只會復原自己的修改。從「檔案」可以查看版本備份，或匯出 JSON。','原稿比對的左側顯示 PDF，右側顯示目前編輯內容。頁面索引的小圖固定顯示原稿。'])note(p,line)};
try{const v=JSON.parse(localStorage.getItem(storageKey+'-view')||'null');if(v){page=Math.min(deck.length-1,Math.max(0,v.page|0));prefs={...prefs,...v.prefs}}}catch{}
render();new ResizeObserver(resize).observe($('viewport'));window.addEventListener('beforeunload',()=>{if(edit)finishText();flush()});
// nothing below may block the page for ever: every wait has a limit and late files simply refresh the view
const within=(p,ms)=>Promise.race([Promise.resolve(p).catch(()=>{}),new Promise(r=>setTimeout(r,ms))]);
document.fonts.addEventListener('loadingdone',refont);
const fontsReady=within(Promise.all(['OriginalTC','OriginalInter','OriginalRoboto'].map(f=>document.fonts.load('600 24px '+f,'元A'))),2500);
const synced0=Sync.start();
Promise.all([fontsReady,synced0]).then(()=>{measureCache.clear();render();warm();return within(loadPage(current()),4000)}).finally(()=>{window.editorReady=true;$('loading').remove()});
