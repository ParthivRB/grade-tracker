"use strict";
/* ---------- Canvas: the browser extension hands readings to Tally; this file shows them ---------- */
const CV_KEY='tally-canvas';
const CV_ZIP='tally-canvas-extension.zip';
function cvCfg(){ try{ const c=JSON.parse(localStorage.getItem(CV_KEY)||'null'); return (c&&typeof c==='object')?c:null; }catch(e){ return null; } }
function cvSave(c){ try{ if(c) localStorage.setItem(CV_KEY,JSON.stringify(c)); else localStorage.removeItem(CV_KEY); }catch(e){} }
const cvAgo=function(t){ if(!t) return 'never'; const m=Math.round((Date.now()-t)/60000); return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' hr ago':Math.round(m/1440)+' days ago'; };

/* ---------- talking to the extension ---------- */
let cvExt=false, cvPending=null, cvLast=null, cvForce=false, cvForceT=null;
function cvPing(){ try{ window.postMessage({tallyExt:'ping'},location.origin); }catch(e){} }
window.addEventListener('message',function(e){
  if(e.source!==window||e.origin!==location.origin) return;
  const d=e.data; if(!d||typeof d!=='object') return;
  if(d.tallyExt==='pong'){ cvExt=true; const el=document.getElementById('cvState'); if(el) cvStateText(el); }
  else if(d.tallyExt==='canvas'){ cvLast=d; if(cvForce){ cvForce=false; clearTimeout(cvForceT); canvasIngest(d,{force:true}); } else canvasIngest(d); }
  else if(d.tallyExt==='prog') cvProg(d);
});

/* ---------- the connect step (inside setup) ---------- */
/* live progress pill while the extension reads Canvas */
let cvProgT=null;
function cvProg(d){
  const st=d.state; if(st!=='start'&&st!=='run'&&st!=='done'&&st!=='fail') return;
  const c=cvCfg(); if(c&&c.off) return;
  let el=document.getElementById('cvProg');
  if(!el){
    el=document.createElement('div'); el.id='cvProg'; el.className='cvprog'; el.setAttribute('role','status'); el.setAttribute('aria-live','polite');
    el.innerHTML='<b class="cvpt"></b><span class="cvpm"></span><i class="cvpb"><u></u></i>';
    document.body.appendChild(el); void el.offsetWidth;
  }
  const n=+d.n||0, i=+d.i||0, t=el.querySelector('.cvpt'), m=el.querySelector('.cvpm'), u=el.querySelector('u');
  el.classList.add('in'); el.classList.toggle('ok',st==='done'); el.classList.toggle('bad',st==='fail'); el.classList.toggle('ind',st==='start'||(st==='run'&&!n));
  if(st==='start'){ t.textContent='Syncing with Canvas'; m.textContent='Finding your classes…'; u.style.width='30%'; }
  else if(st==='run'){ t.textContent='Syncing with Canvas'; m.textContent='Class '+(i+1)+' of '+n+(d.name?' · '+d.name:''); u.style.width=Math.round((i+1)/n*100)+'%'; }
  else if(st==='done'){ t.textContent='Canvas synced'; m.textContent=n?(n+' class'+(n===1?'':'es')+' read'):'Done'; u.style.width='100%'; }
  else { t.textContent='Sync did not finish'; m.textContent='Reload your Canvas page and try again.'; }
  clearTimeout(cvProgT);
  cvProgT=setTimeout(function(){ el.classList.remove('in'); setTimeout(function(){ if(!el.classList.contains('in')) el.remove(); },350); },st==='done'?2200:st==='fail'?6000:25000);
}
function cvStateText(el){
  const cfg=cvCfg();
  el.innerHTML='<i></i><span>'+(cvExt?(cfg&&!cfg.off?'Extension connected. Open your Canvas and click its icon to refresh.':'Extension found. Open your Canvas, click the Tally icon, then press Sync with Tally.'):'Waiting for the extension…')+'</span>';
  el.classList.toggle('ok',cvExt);
}
function canvasStepHtml(){
  const cfg=cvCfg();
  if(cfg&&!cfg.off) return '<span class="tk">Canvas</span><h2>Canvas is connected.</h2>'
    +'<p class="slead">Tally is reading <b>'+esc(cfg.host||'your Canvas')+'</b> through the browser extension. Last update '+esc(cvAgo(cfg.last))+'. Visiting Canvas refreshes your grades automatically.</p>'
    +'<p class="slead" style="font-size:13.5px">New grades and assignments always ask for your approval first. Nothing changes until you tap Approve.</p>'
    +'<div class="cvwait" id="cvState"></div>'
    +'<div class="cvconn"><button type="button" class="btn danger" data-s="cvoff">Disconnect</button></div>';
  return '<span class="tk">Step 3 · Canvas</span><h2>Connect Canvas with the Tally extension.</h2>'
    +'<p class="slead">The extension reads your classes, sections, weights and grades from your own signed-in Canvas and keeps them up to date. No token, no password, and nothing leaves your browser. Works in Chrome, Edge, Brave and Arc on a computer.</p>'
    +'<ol class="ssteps">'
    +'<li><span class="sn">1</span><div><b>Download the extension</b><small>Unzip it somewhere you will keep it.</small></div><a class="btn pri sm" href="'+CV_ZIP+'" download>Download</a></li>'
    +'<li><span class="sn">2</span><div><b>Add it to your browser</b><small>Open <span class="cvcode">chrome://extensions</span>, turn on Developer mode, click Load unpacked, and choose the unzipped folder.</small></div><button type="button" class="btn sm" data-s="cvext">Copy address</button></li>'
    +'<li><span class="sn">3</span><div><b>Sync from Canvas</b><small>Open your Canvas, click the Tally icon in the toolbar, and press Sync with Tally. Your classes show up here.</small></div></li></ol>'
    +'<div class="cvwait" id="cvState"></div>'
    +'<details class="cvmore"><summary>Why an extension?</summary><p>Canvas does not let websites read it directly, to protect your data. An extension runs inside your Canvas tab, as you, so it can. It only reads your own classes and grades, and only sends them to Tally in your browser.</p></details>';
}
function canvasStepWire(body,ctl){
  const st=body.querySelector('#cvState'); if(st){ cvStateText(st); cvPing(); const t=setInterval(function(){ if(!document.body.contains(st)){ clearInterval(t); return; } if(!cvExt) cvPing(); },1500); }
  const auto=body.querySelector('#cvAuto');
  if(auto) auto.addEventListener('change',function(){ const c=cvCfg(); if(c){ c.auto=auto.checked; cvSave(c); } });
  body.querySelectorAll('[data-s=cvoff]').forEach(function(b){ b.addEventListener('click',function(){ if(confirm('Disconnect Canvas on this device? Your classes and grades stay in Tally. Updates from the extension will be ignored until you connect again.')){ const c=cvCfg()||{}; cvSave({off:true,id:c.id}); ctl.refresh(); } }); });
  body.querySelectorAll('[data-s=cvext]').forEach(function(b){ b.addEventListener('click',function(){ const done=function(){ b.textContent='Copied ✓'; setTimeout(function(){ b.textContent='Copy address'; },2000); }; if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText('chrome://extensions').then(done,function(){ fallbackCopy('chrome://extensions'); done(); }); else { fallbackCopy('chrome://extensions'); done(); } }); });
}

function canvasApply(rows,host){
  const sn=JSON.stringify(W), v0=view; let made=0, linked=0, scores=0;
  rows.forEach(function(r){
    let c=r.sel==='new'?null:S.courses.find(function(x){ return x.id===r.sel; });
    const isNew=!c;
    if(!c) c=normCourse({name:r.pc.name,code:r.pc.code,prof:r.pc.prof,credits:null,scale:'std',cats:[]});
    const st=canvasMerge(c,r.pc,host);
    if(isNew&&r.show==='pts'&&!c.pooled){ c.ptsMode=true; if(r.total>0&&r.total!==100) c.cats.forEach(function(k){ k.w=+((k.w||0)*r.total/100).toFixed(2); }); }
    if(isNew){ c.color=nextColor(); S.courses.push(c); syncColors(); made++; } else linked++;
    scores+=st.scores;
  });
  view='home'; editing=false; save(); setHash(); render(); window.scrollTo(0,0); cvRecheck();
  const msg=(made?made+' new class'+(made===1?'':'es'):'')+(made&&linked?' + ':'')+(linked?linked+' updated':'');
  cvLog('Imported: '+msg+(scores?' · '+scores+' grade'+(scores===1?'':'s'):''),'imp');
  showUndo('Imported from Canvas: '+msg+(scores?' · '+scores+' grade'+(scores===1?'':'s')+' filled in':''),sn,v0,true);
}

/* ---------- a new reading arrives ---------- */
function cvToast(msg,label,fn){
  let el=document.getElementById('undoBar'); if(el) el.remove();
  el=document.createElement('div'); el.id='undoBar'; el.className='undobar'; el.setAttribute('role','status'); el.setAttribute('aria-live','polite');
  el.innerHTML='<span>'+esc(msg)+'</span><button type="button">'+esc(label)+'</button><i class="uprog"></i>';
  document.body.appendChild(el); requestAnimationFrame(function(){ el.classList.add('in'); });
  const hide=function(){ el.classList.remove('in'); setTimeout(function(){ el.remove(); },300); };
  const t=setTimeout(hide,12000);
  el.querySelector('button').addEventListener('click',function(){ clearTimeout(t); hide(); fn(); });
}
const cvIdle=function(){ const a=document.activeElement; return !document.querySelector('.modal,.wio,.tour,.tpop,.dpop')&&!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
/* every change from Canvas waits for a tap on Approve; each step is written to a small activity log */
const CVLOG_KEY='tally-canvas-log';
function cvLogGet(){ try{ const a=JSON.parse(localStorage.getItem(CVLOG_KEY)||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function cvLog(msg,kind){ try{ const a=cvLogGet(); if(a[0]&&a[0].m===msg&&a[0].k===kind&&Date.now()-a[0].t<6*3600*1000) return; a.unshift({t:Date.now(),k:kind||'info',m:msg}); localStorage.setItem(CVLOG_KEY,JSON.stringify(a.slice(0,200))); }catch(e){} }
function cvBits(st){ const b=[]; if(st.scores) b.push(st.scores+' new grade'+(st.scores===1?'':'s')); if(st.items) b.push(st.items+' new assignment'+(st.items===1?'':'s')); if(st.cats) b.push(st.cats+' new section'+(st.cats===1?'':'s')); if(st.upd) b.push(st.upd+' changed'); return b; }
function cvAskClose(){ const el=document.getElementById('cvAsk'); if(el){ el.classList.remove('in'); setTimeout(function(){ el.remove(); },300); } }
function cvAsk(p,plan,any){
  let el=document.getElementById('cvAsk');
  if(!el){ el=document.createElement('div'); el.id='cvAsk'; el.className='cvask'; el.setAttribute('role','alertdialog'); el.setAttribute('aria-label','Canvas has updates'); document.body.appendChild(el); void el.offsetWidth; }
  const rows=plan.linked.filter(function(x){ return cvBits(x.stats).length; });
  el.innerHTML='<b class="cvat">Canvas has updates</b>'
    +'<ul class="cval">'+rows.slice(0,4).map(function(x){ return '<li><span>'+esc(x.course.name)+'</span><em>'+esc(cvBits(x.stats).join(' · '))+'</em></li>'; }).join('')+(rows.length>4?'<li><span>and '+(rows.length-4)+' more classes</span></li>':'')+'</ul>'
    +(plan.fresh.length?'<p class="cvan">'+plan.fresh.length+' new class'+(plan.fresh.length===1?'':'es')+' also showed up in Canvas.</p>':'')
    +'<div class="cvab">'+(any?'<button type="button" class="cvaok" data-q="ok">Approve</button>':'')+'<button type="button" data-q="walk">Choose…</button><button type="button" class="ghost" data-q="no">Not now</button></div>';
  requestAnimationFrame(function(){ el.classList.add('in'); });
  el.onclick=function(ev){
    const b=ev.target.closest('[data-q]'); if(!b) return; const q=b.dataset.q;
    if(q==='ok'){
      const sn=JSON.stringify(W), v0=view, t=plan.totals; canvasSync(W.sems,p,false); save(); render(true); cvRecheck();
      const msg=cvBits(t).join(' · '); cvLog('Approved: '+msg,'ok'); showUndo('Canvas updated: '+msg,sn,v0,true);
      if(!plan.fresh.length) cvAskClose(); else cvAsk(p,{linked:[],fresh:plan.fresh,totals:{items:0,scores:0,upd:0,cats:0}},0);
    }else if(q==='walk'||q==='new'){ cvAskClose(); canvasWalk(p); }
    else{ cvLog('Dismissed an update from Canvas','no'); cvAskClose(); }
  };
}
function canvasIngest(d,o){
  o=o||{};
  const cfg=cvCfg(); if(cfg&&cfg.off&&!o.force) return;
  const linked=W.sems.some(function(se){ return se.courses.some(function(c){ return c.cv; }); });
  if(!o.force&&cfg&&linked&&cfg.id===d.id){ cvRecheck(); return; }
  let p=canvasClean(d.payload); if(!p) return; p=o.force?cvDelFilter(p):cvSkipFilter(p); if(!p.courses.length){ if(o.force) cvToast('Nothing from Canvas to review','OK',function(){}); return; }
  if(o.force){ canvasWalk(p,{}); return; }
  if(!cfg||!linked){ canvasReview(p,{first:true,id:d.id,at:d.at}); return; }
  cfg.id=d.id; cfg.last=d.at||Date.now(); cfg.host=p.host||cfg.host; cvSave(cfg);
  const plan=canvasSync(W.sems,p,true), t=plan.totals, any=t.items+t.scores+t.upd+t.cats;
  cvFabSet(any+plan.fresh.length);
  if(!any&&!plan.fresh.length) return;
  cvLog('Canvas has '+(any?cvBits(t).join(' · '):'')+(any&&plan.fresh.length?' and ':'')+(plan.fresh.length?plan.fresh.length+' new class'+(plan.fresh.length===1?'':'es'):'')+', waiting for approval','found');
  cvAsk(p,plan,any);
}
/* Skip means "later": it stays in the Canvas review but stops nagging. Delete means gone until you bring it back. */
const CVDEL_KEY='tally-canvas-del';
function cvDelGet(){ try{ const o=JSON.parse(localStorage.getItem(CVDEL_KEY)||'null')||{}; return {c:new Set(o.c||[]),i:new Set(o.i||[])}; }catch(e){ return {c:new Set(),i:new Set()}; } }
function cvDelSave(s){ try{ localStorage.setItem(CVDEL_KEY,JSON.stringify({c:Array.from(s.c),i:Array.from(s.i)})); }catch(e){} }
function cvDelCount(){ const s=cvDelGet(); return s.c.size+s.i.size; }
function cvFilterBy(p,s){
  if(!p||(!s.c.size&&!s.i.size)) return p;
  const host=p.host;
  const courses=p.courses.filter(function(pc){ return !(s.c.has(host+'|'+pc.id)&&!canvasFindLinked(W.sems,pc,host)); }).map(function(pc){
    return Object.assign({},pc,{groups:pc.groups.map(function(g){ return Object.assign({},g,{items:g.items.filter(function(a){ return !s.i.has(host+'|'+a.id); })}); })});
  });
  return Object.assign({},p,{courses:courses});
}
/* only what you deleted is hidden: the Canvas button still shows everything you left for later */
function cvDelFilter(p){ return cvFilterBy(p,cvDelGet()); }
const CVSKIP_KEY='tally-canvas-skip';
function cvSkipGet(){ try{ const o=JSON.parse(localStorage.getItem(CVSKIP_KEY)||'null')||{}; return {c:new Set(o.c||[]),i:new Set(o.i||[])}; }catch(e){ return {c:new Set(),i:new Set()}; } }
function cvSkipSave(s){ try{ localStorage.setItem(CVSKIP_KEY,JSON.stringify({c:Array.from(s.c),i:Array.from(s.i)})); }catch(e){} }
function cvSkipCount(){ const s=cvSkipGet(); return s.c.size+s.i.size; }
function cvSkipFilter(p){
  const a=cvSkipGet(), d=cvDelGet();
  return cvFilterBy(p,{c:new Set(Array.from(a.c).concat(Array.from(d.c))),i:new Set(Array.from(a.i).concat(Array.from(d.i)))});
}
/* the hidden activity log */
function cvLogOpen(){
  const old=document.getElementById('cvLogOv'); if(old) old.remove();
  const ov=document.createElement('div'); ov.className='wio cvov'; ov.id='cvLogOv'; const rel=trapFocus(ov);
  const kinds={found:'Waiting',ok:'Approved',no:'Later',imp:'Imported',info:''};
  function draw(){
    const a=cvLogGet(), cfg=cvCfg();
    ov.innerHTML='<div class="cvc" role="dialog" aria-modal="true" aria-label="Canvas activity"><div class="cvh"><div><h3>Canvas activity</h3><small>'+(cfg&&!cfg.off?'Connected to <b>'+esc(cfg.host||'Canvas')+'</b> · last update '+esc(cvAgo(cfg.last)):'Not connected')+'. Kept on this device only.</small></div></div>'
      +'<div class="cvlist">'+(a.length?a.map(function(x){ return '<div class="cvlg"><span class="cvlk k-'+esc(x.k)+'">'+esc(kinds[x.k]||'Note')+'</span><b>'+esc(x.m)+'</b><small>'+esc(cvAgo(x.t))+'</small></div>'; }).join(''):'<div class="cvs" style="padding:18px 6px">Nothing yet. When Canvas has new grades or assignments, they show up here and in a small popup that waits for your approval.</div>')+'</div>'
      +'<div class="cva">'+(cvDelCount()?'<button type="button" class="wbtn ghost" data-lg="unskip">Bring back '+cvDelCount()+' deleted</button>':'')+(a.length?'<button type="button" class="wbtn ghost" data-lg="clear">Clear</button>':'')+'<button type="button" class="wbtn" data-lg="x">Done</button></div></div>';
  }
  function close(){ ov.classList.remove('open'); document.removeEventListener('keydown',kd,true); rel(); setTimeout(function(){ ov.remove(); },260); }
  const kd=function(e){ if(e.key==='Escape'){ e.stopPropagation(); close(); } };
  document.addEventListener('keydown',kd,true);
  ov.addEventListener('click',function(e){ if(e.target===ov){ close(); return; } const b=e.target.closest('[data-lg]'); if(!b) return; if(b.dataset.lg==='x') close(); else if(b.dataset.lg==='unskip'){ try{ localStorage.removeItem(CVDEL_KEY); }catch(x){} cvLog('Brought back everything you deleted','info'); cvRecheck(); draw(); } else if(b.dataset.lg==='clear'){ try{ localStorage.removeItem(CVLOG_KEY); }catch(x){} draw(); } });
  document.body.appendChild(ov); draw(); requestAnimationFrame(function(){ ov.classList.add('open'); });
}

/* ---------- the Canvas button that is always at the bottom ---------- */
let cvBadge=0;
function cvPendingNow(){
  if(!cvLast) return 0;
  const p=canvasClean(cvLast.payload); if(!p) return 0;
  const q=cvSkipFilter(p), plan=canvasSync(W.sems,q,true), t=plan.totals;
  return t.items+t.scores+t.upd+t.cats+plan.fresh.length;
}
function cvRecheck(){ try{ cvFabSet(cvPendingNow()); }catch(e){} }
function cvFabSet(n){
  cvBadge=n||0; const f=document.getElementById('cvFab'); if(!f) return;
  const b=f.querySelector('.cvfb'); b.textContent=cvBadge>99?'99+':String(cvBadge); b.hidden=!cvBadge;
  f.setAttribute('aria-label',cvBadge?'Canvas: '+cvBadge+' updates waiting. Open to review.':'Canvas. Open to review or sync.');
}
function cvReopen(){
  const cfg=cvCfg();
  if(!cfg||cfg.off){ if(typeof setupOpen==='function') setupOpen('canvas'); return; }
  if(cvLast){ canvasIngest(cvLast,{force:true}); return; }
  cvForce=true; cvPing(); clearTimeout(cvForceT);
  cvForceT=setTimeout(function(){ cvForce=false; cvToast('Open your Canvas and click the Tally icon to sync','OK',function(){}); },1500);
}
(function(){
  if(document.getElementById('cvFab')) return;
  const f=document.createElement('button'); f.type='button'; f.id='cvFab'; f.className='cvfab';
  f.innerHTML='<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 8A6.5 6.5 0 0 0 4.7 5.6M3.5 12A6.5 6.5 0 0 0 15.3 14.4M4.5 2.5v3.3h3.3M15.5 17.5v-3.3h-3.3"/></svg><span>Canvas</span><b class="cvfb" hidden></b>';
  f.title='Review what Canvas has. Approve what you want, whenever you want.';
  f.addEventListener('click',cvReopen);
  document.body.appendChild(f); cvFabSet(0);
  setTimeout(cvPing,800);
})();
