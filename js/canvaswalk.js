"use strict";
/* Tally: walk through what Canvas found, one class at a time.
   For each class you choose where it goes, which assignments you want, and which section each one lands in.
   Nothing is written until the last screen. Skip leaves things for later; the trash button deletes them until you bring them back. */

function canvasReview(p,opts){ return canvasWalk(p,opts); }

/* what would happen to one Canvas assignment if it were synced into this class */
function walkState(tgt,g,a){
  if(!tgt) return 'new';
  let it=null;
  tgt.cats.forEach(function(k){ k.items.forEach(function(x){ if(!it&&x.cid===a.id) it=x; }); });
  if(!it){
    const k=tgt.cats.find(function(x){ return x.cid===g.id; })||tgt.cats.find(function(x){ return !x.cid&&cvKey(x.name)===cvKey(g.name); });
    if(k) it=k.items.find(function(x){ return !x.cid&&cvKey(x.n)===cvKey(a.n); })||null;
  }
  if(!it) return 'new';
  if(a.e!=null&&it.e!==a.e){ if(it.e!=null&&it.cs==null) return 'same'; return it.e==null?'grade':'changed'; }
  if(a.e==null&&it.cs!=null) return 'changed';
  return 'same';
}
const WALK_LABEL={new:'new',grade:'new grade',changed:'changed'};

/* the Canvas reading with this step's choices applied: skipped assignments removed, moved ones placed in their section */
function walkPc(st){
  const pc=st.pc, groups=pc.groups.map(function(g){ return Object.assign({},g,{items:[]}); }), byKey={};
  groups.forEach(function(g){ byKey[cvKey(g.name)]=g; });
  pc.groups.forEach(function(g,gi){
    g.items.forEach(function(a){
      if(!cvUsable(a)){ groups[gi].items.push(a); return; }
      if(st.ex.has(a.id)) return;
      const want=st.place[a.id];
      if(want&&cvKey(want)!==cvKey(g.name)){
        let t=byKey[cvKey(want)];
        if(!t){ t={id:'mv:'+cvKey(want),name:want,w:0,drop:0,dropHi:0,items:[]}; groups.push(t); byKey[cvKey(want)]=t; }
        t.items.push(Object.assign({},a,{mv:1}));
      }else groups[gi].items.push(a);
    });
  });
  return Object.assign({},pc,{groups:groups});
}

const TRASH='<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h12M8 6V4h4v2M6 6l.8 10h6.4L14 6M8.5 9v4M11.5 13V9"/></svg>';
const GRIP='<svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor" aria-hidden="true"><circle cx="7" cy="5" r="1.6"/><circle cx="13" cy="5" r="1.6"/><circle cx="7" cy="10" r="1.6"/><circle cx="13" cy="10" r="1.6"/><circle cx="7" cy="15" r="1.6"/><circle cx="13" cy="15" r="1.6"/></svg>';
/* sections as the user sees them: every section name, each holding the assignments currently placed in it */
function layout(st,vis,names){
  const out=names.map(function(n){ const g=st.pc.groups.find(function(x){ return cvKey(x.name)===cvKey(n); }); return {name:n,key:cvKey(n),w:g?g.w:0,its:[]}; });
  vis.forEach(function(v){ v.its.forEach(function(x){ const want=st.place[x.a.id]||v.g.name, L=out.find(function(o){ return o.key===cvKey(want); })||out.find(function(o){ return o.key===cvKey(v.g.name); }); if(L) L.its.push(x); }); });
  return out;
}
function canvasWalk(p,opts){
  opts=opts||{};
  if(typeof tourClose==='function') tourClose(true);
  const old=document.getElementById('cvOv'); if(old) old.remove();
  const host=p.host||'Canvas';
  const used=new Set(), gone=new Set(), LATER=cvSkipGet();
  let steps=p.courses.map(function(pc){
    const lk=canvasFindLinked(W.sems,pc,host);
    const sug=lk?lk.id:canvasSuggest(S.courses,pc,host,used);
    const real=pc.groups.some(function(g){ return g.items.some(cvUsable); });
    const ex=new Set(), later=new Set(); pc.groups.forEach(function(g){ g.items.forEach(function(a){ if(cvUsable(a)&&LATER.i.has(host+'|'+a.id)){ ex.add(a.id); later.add(a.id); } }); });
    return {pc:pc,sel:sug||'new',fixed:!!lk,real:real,ex:ex,later:later,laterClass:!lk&&LATER.c.has(host+'|'+pc.id),place:{},on:null};
  });
  const target=function(st){ return st.sel==='new'?null:(S.courses.find(function(c){ return c.id===st.sel; })||null); };
  const visible=function(st){
    const tgt=target(st), out=[];
    st.pc.groups.forEach(function(g,gi){
      const its=[]; g.items.forEach(function(a){ if(!cvUsable(a)||gone.has(a.id)) return; const s=walkState(tgt,g,a); if(s!=='same') its.push({a:a,s:s}); });
      if(its.length) out.push({g:g,gi:gi,its:its});
    });
    return out;
  };
  /* drop classes with nothing to decide (everything already in Tally) */
  steps=steps.filter(function(st){ return !st.real?!st.fixed:visible(st).length>0; });
  if(!steps.length){ if(typeof cvToast==='function') cvToast('Everything from Canvas is already in Tally','OK',function(){}); return; }

  const ov=document.createElement('div'); ov.className='wio cvov'; ov.id='cvOv';
  const rel=trapFocus(ov);
  let idx=0, done=false;
  const f1=function(x){ return trim(String(+(+x).toFixed(2))); };
  const dots=function(){ return '<div class="cwdots" aria-hidden="true">'+steps.map(function(st,i){ return '<i class="'+(i<idx?'d':i===idx?'c':'')+(st.on===false?' sk':'')+'"></i>'; }).join('')+'</div>'; };
  function sectionNames(st){
    const names=[], seen=new Set();
    const add=function(n){ const k=cvKey(n); if(n&&!seen.has(k)){ seen.add(k); names.push(n); } };
    st.pc.groups.forEach(function(g){ if(g.items.some(cvUsable)) add(g.name); });
    const t=target(st); if(t) t.cats.forEach(function(k){ add(k.name); });
    return names;
  }
  function stepHtml(st){
    const tgt=target(st), vis=visible(st), names=sectionNames(st);
    let total=0, chosen=0;
    vis.forEach(function(v){ v.its.forEach(function(x){ total++; if(!st.ex.has(x.a.id)) chosen++; }); });
    const hidden=st.pc.groups.reduce(function(n,g){ return n+g.items.filter(function(a){ return cvUsable(a)&&walkState(tgt,g,a)==='same'; }).length; },0);
    const cands=S.courses.filter(function(c){ return !c.cv||c.id===st.sel||(c.cv&&c.cv.id===st.pc.id); });
    const where=st.fixed
      ?'<div class="cwto">Updating <b>'+esc(tgt?tgt.name:st.pc.name)+'</b></div>'
      :'<label class="cwto">Put it in <select data-w="sel" aria-label="Where to put '+esc(st.pc.name)+'"><option value="new"'+(st.sel==='new'?' selected':'')+'>A new class</option>'+cands.map(function(c){ return '<option value="'+c.id+'"'+(st.sel===c.id?' selected':'')+'>Update “'+esc(c.name)+'”</option>'; }).join('')+'</select></label>';
    const showRow=(!tgt&&st.pc.weighted)?'<div class="cwto">Sections shown in <select data-w="show" aria-label="Sections shown in"><option value="pct"'+(st.show==='pts'?'':' selected')+'>Percent</option><option value="pts"'+(st.show==='pts'?' selected':'')+'>Points</option></select>'+(st.show==='pts'?'<span>out of</span><input type="number" step="any" min="1" data-w="total" value="'+(st.total||100)+'" aria-label="Total points" style="max-width:90px">':'')+'</div>':'';
    const warn=(st.pc.cs!=null&&st.real&&!vis.some(function(v){ return v.its.some(function(x){ return x.a.e!=null; }); })&&!tgt&&st.pc.groups.reduce(function(n,g){ return n+g.items.filter(cvUsable).length; },0)>0)?'<div class="cvwarn">Canvas shows a grade for this class, but none of the individual scores could be read. Your school may hide them.</div>':'';
    const lay=layout(st,vis,names);
    const body=!vis.length
      ?'<div class="cvs" style="padding:14px 4px">'+(st.real?'Nothing new here.':'No graded work in Canvas yet. You can still add the class and fill it in yourself.')+'</div>'
      :'<div class="cwhint">Drag <span class="cwgi">'+GRIP+'</span> to put an assignment in any section.</div>'+lay.map(function(L){
        const cnt=L.its.filter(function(x){ return !st.ex.has(x.a.id); }).length, all=L.its.length&&cnt===L.its.length;
        return '<div class="cwg'+(L.its.length?'':' empty')+'" data-sec="'+esc(L.name)+'"><label class="cwgh">'+(L.its.length?'<input type="checkbox" class="cwc" data-w="grp" data-sec="'+esc(L.name)+'"'+(all?' checked':'')+'>':'')+'<b>'+esc(L.name)+'</b>'+(st.pc.weighted&&L.w?'<em>'+f1(L.w)+'%</em>':'')+'<span>'+(L.its.length?cnt+' of '+L.its.length:'')+'</span></label>'
          +(L.its.length?L.its.map(function(x){
            const a=x.a, off=st.ex.has(a.id);
            return '<div class="cwr'+(off?' off':'')+'" data-id="'+esc(a.id)+'"><button type="button" class="cwgrip" data-w="grip" data-a="'+esc(a.id)+'" aria-label="Drag '+esc(a.n)+' to another section" title="Drag to another section">'+GRIP+'</button><label class="cwi"><input type="checkbox" class="cwc" data-w="it" data-a="'+esc(a.id)+'"'+(off?'':' checked')+'><span class="cwn"><b>'+esc(a.n)+'</b><small>'+(a.e!=null?f1(a.e):'–')+' / '+(a.p!=null?f1(a.p):'–')+' <i class="cwb b-'+x.s+'">'+WALK_LABEL[x.s]+'</i></small></span></label>'
              +'<span class="cwsd"><select data-w="pl" data-a="'+esc(a.id)+'" aria-label="Section for '+esc(a.n)+'">'+names.map(function(n){ return '<option value="'+esc(n)+'"'+(cvKey(n)===cvKey(L.name)?' selected':'')+'>'+esc(n)+'</option>'; }).join('')+'</select><button type="button" class="cwdel" data-w="del" data-a="'+esc(a.id)+'" aria-label="Delete '+esc(a.n)+'" title="Delete (Cmd/Ctrl+Z to undo)">'+TRASH+'</button></span></div>';
          }).join(''):'<div class="cwdrop">Drop here</div>')+'</div>';
      }).join('');
    const canAdd=true;
    const none=total>0&&chosen===0;
    const verb=none?(tgt?'Leave these out':'Add class, no assignments'):(tgt?'Update this class':'Add this class');
    return '<div class="cvc cwc2" role="dialog" aria-modal="true" aria-label="Review Canvas class '+(idx+1)+' of '+steps.length+'">'
      +'<div class="cwtop">'+dots()+'<button type="button" class="cwx" data-w="x" aria-label="Close">×</button></div>'
      +'<div class="cvh"><div><small class="cwk">Class '+(idx+1)+' of '+steps.length+'</small><h3>'+esc(st.pc.name)+'</h3><small>'+esc(st.pc.code)+(st.pc.term?' · '+esc(st.pc.term):'')+(st.pc.cs!=null?' · Canvas shows <b>'+f1(st.pc.cs)+'%</b>':'')+'</small></div></div>'
      +(st.laterClass?'<div class="cwnote">You left this class for later.</div>':'')+where+showRow+warn
      +'<div class="cwlist">'+body+'</div>'
      +(!tgt?'<div class="cwlinks"><button type="button" class="cwlink" data-w="classonly">Add this class, leave its assignments for later</button>'+(steps.filter(function(x){ return !x.fixed; }).length>1?'<button type="button" class="cwlink" data-w="allclasses">Add every new class without assignments</button>':'')+'</div>':'')
      +(st.later.size?'<div class="cwnote">'+st.later.size+' left for later, unchecked. Check what you want, or press the trash to delete.</div>':'')
      +(hidden?'<div class="cwnote">'+hidden+' assignment'+(hidden===1?'':'s')+' already in Tally, left as is.</div>':'')
      +'<div class="cva">'+(idx>0?'<button type="button" class="wbtn ghost" data-w="back">Back</button>':'')+'<button type="button" class="wbtn ghost cwdc" data-w="delclass" title="Delete this class (Cmd/Ctrl+Z to undo)">Delete</button><button type="button" class="wbtn ghost" data-w="skip">'+(st.fixed?'Later':'Skip for now')+'</button><button type="button" class="wbtn" data-w="add"'+(canAdd?'':' disabled')+'>'+verb+(total&&!none?' · '+chosen:'')+'</button></div></div>';
  }
  function summaryHtml(){
    const yes=steps.filter(function(s){ return s.on; });
    return '<div class="cvc cwc2" role="dialog" aria-modal="true" aria-label="Review your choices">'
      +'<div class="cwtop">'+dots()+'<button type="button" class="cwx" data-w="x" aria-label="Close">×</button></div>'
      +'<div class="cvh"><div><h3>'+(yes.length?'Ready to add':'Nothing chosen')+'</h3><small>'+(yes.length?'Check it over. You can go back to change anything, and Undo works after.':'You left every class for later. They stay under the Canvas button until you add or delete them.')+'</small></div></div>'
      +'<div class="cwlist">'+steps.map(function(st,i){
        const tgt=target(st), pc=walkPc(st), s=canvasPreview(tgt,pc,host), bits=st.on?cvBits(s):[];
        return '<div class="cwsum'+(st.on?'':' off')+'"><div><b>'+esc(st.pc.name)+'</b><small>'+(st.on?(tgt?'Update “'+esc(tgt.name)+'”':'New class')+(bits.length?' · '+esc(bits.join(' · ')):''):'Left for later')+'</small></div><button type="button" class="cwe" data-w="edit" data-i="'+i+'">Change</button></div>';
      }).join('')+'</div>'
      +'<div class="cva"><button type="button" class="wbtn ghost" data-w="back">Back</button><button type="button" class="wbtn" data-w="apply">'+(yes.length?'Add '+yes.length+' class'+(yes.length===1?'':'es'):'Done')+'</button></div></div>';
  }
  function draw(){
    const l=ov.querySelector('.cwlist'), top=l?l.scrollTop:0;
    ov.innerHTML=idx<steps.length?stepHtml(steps[idx]):summaryHtml();
    const n=ov.querySelector('.cwlist'); if(n) n.scrollTop=top;
  }
  function close(skipped){
    ov.classList.remove('open'); document.removeEventListener('keydown',kd,true); rel(); setTimeout(function(){ ov.remove(); },260);
    if(skipped&&!done&&opts.first&&!cvCfg()) cvSave({auto:false,host:host,last:opts.at||Date.now(),id:opts.id});
  }
  const undos=[];
  const kd=function(e){
    if(e.key==='Escape'){ e.stopPropagation(); close(true); return; }
    if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='z'){
      const t=e.target; if(t&&/^(INPUT|TEXTAREA)$/.test(t.tagName)&&t.type!=='checkbox') return;
      e.preventDefault(); e.stopPropagation(); const u=undos.pop(); if(u) u();
    }
  };
  document.addEventListener('keydown',kd,true);
  ov.addEventListener('change',function(e){
    const t=e.target, st=steps[idx]; if(!st||!t.dataset.w) return;
    if(t.dataset.w==='sel'){ st.sel=t.value; st.place={}; st.ex=new Set(st.later); }
    else if(t.dataset.w==='show'){ st.show=t.value; if(t.value==='pts'&&!st.total) st.total=100; }
    else if(t.dataset.w==='total'){ const v=+t.value; if(v>0) st.total=v; return; }
    else if(t.dataset.w==='it'){ if(t.checked) st.ex.delete(t.dataset.a); else st.ex.add(t.dataset.a); }
    else if(t.dataset.w==='pl'){ st.place[t.dataset.a]=t.value; }
    else if(t.dataset.w==='grp'){ const L=layout(st,visible(st),sectionNames(st)).find(function(o){ return o.key===cvKey(t.dataset.sec); }); if(L) L.its.forEach(function(x){ if(t.checked) st.ex.delete(x.a.id); else st.ex.add(x.a.id); }); }
    draw();
  });
  /* assignments left out of a class are remembered right away, so later syncs only bring the new ones */
  const keepStep=function(st){
    const k=cvSkipGet();
    visible(st).forEach(function(v){ v.its.forEach(function(x){ const key=host+'|'+x.a.id; if(st.ex.has(x.a.id)) k.i.add(key); else k.i['delete'](key); }); });
    cvSkipSave(k);
  };
  ov.addEventListener('click',function(e){
    if(e.target===ov){ close(true); return; }
    const b=e.target.closest('[data-w]'); if(!b||b.tagName==='INPUT'||b.tagName==='SELECT') return; const a=b.dataset.w, st=steps[idx];
    if(a==='x') close(true);
    else if(a==='del'){
      const id=b.dataset.a, key=host+'|'+id, wasEx=st.ex.has(id), d=cvDelGet(), k=cvSkipGet(), wasLater=k.i.has(key), wasStep=idx;
      d.i.add(key); cvDelSave(d); if(wasLater){ k.i['delete'](key); cvSkipSave(k); }
      gone.add(id); st.ex.add(id); cvLog('Deleted an assignment from Canvas','no'); cvRecheck();
      const adv=!visible(st).length&&st.real; if(adv){ st.on=false; idx++; }
      undos.push(function(){
        const d2=cvDelGet(); d2.i['delete'](key); cvDelSave(d2);
        if(wasLater){ const k2=cvSkipGet(); k2.i.add(key); cvSkipSave(k2); }
        gone['delete'](id); if(!wasEx) st.ex['delete'](id); if(adv){ st.on=null; } idx=wasStep; cvRecheck(); draw();
      });
      draw();
    }
    else if(a==='delclass'){
      const d=cvDelGet(), ckey=host+'|'+st.pc.id, k=cvSkipGet(), wasLater=k.c.has(ckey), added=[], at=idx, step=st;
      if(!d.c.has(ckey)){ d.c.add(ckey); added.push(['c',ckey]); }
      visible(st).forEach(function(v){ v.its.forEach(function(x){ const ik=host+'|'+x.a.id; if(!d.i.has(ik)){ d.i.add(ik); added.push(['i',ik]); } }); });
      cvDelSave(d); if(wasLater){ k.c['delete'](ckey); cvSkipSave(k); }
      cvLog('Deleted '+st.pc.name+' from the Canvas review','no'); steps.splice(idx,1); cvRecheck();
      undos.push(function(){
        const d2=cvDelGet(); added.forEach(function(x){ d2[x[0]]['delete'](x[1]); }); cvDelSave(d2);
        if(wasLater){ const k2=cvSkipGet(); k2.c.add(ckey); cvSkipSave(k2); }
        steps.splice(at,0,step); idx=at; cvRecheck(); draw();
      });
      if(idx>steps.length) idx=steps.length; draw();
    }
    else if(a==='skip'){ st.on=false; { const k=cvSkipGet(); if(!st.fixed) k.c.add(host+'|'+st.pc.id); else visible(st).forEach(function(v){ v.its.forEach(function(x){ k.i.add(host+'|'+x.a.id); }); }); cvSkipSave(k); } idx++; draw(); }
    else if(a==='add'){ st.on=true; { const k=cvSkipGet(); if(k.c.delete(host+'|'+st.pc.id)) cvSkipSave(k); } keepStep(st); if(st.fixed&&!visible(st).some(function(v){ return v.its.some(function(x){ return !st.ex.has(x.a.id); }); })) st.on=false; idx++; draw(); }
    else if(a==='classonly'){ visible(st).forEach(function(v){ v.its.forEach(function(x){ st.ex.add(x.a.id); }); }); st.on=true; keepStep(st); idx++; draw(); }
    else if(a==='allclasses'){
      steps.forEach(function(s){
        if(s.fixed){ s.on=false; return; }
        visible(s).forEach(function(v){ v.its.forEach(function(x){ s.ex.add(x.a.id); }); }); s.on=true; keepStep(s);
      });
      idx=steps.length; draw();
    }
    else if(a==='back'){ if(idx>0) idx--; draw(); }
    else if(a==='edit'){ idx=+b.dataset.i; draw(); }
    else if(a==='apply'){
      const c=cvCfg(); const next=Object.assign({},c&&!c.off?c:{},{auto:false,host:host,last:opts.at||Date.now()}); if(opts.id) next.id=opts.id; delete next.off; cvSave(next);
      const rows=steps.filter(function(s){ return s.on; }).map(function(s){ return {pc:walkPc(s),sel:s.sel,show:s.show,total:s.total}; });
      const sk=cvSkipGet(); let nc=0, ni=0;
      steps.forEach(function(s){ if(s.on){ sk.c['delete'](host+'|'+s.pc.id); visible(s).forEach(function(v){ v.its.forEach(function(x){ if(!s.ex.has(x.a.id)) sk.i['delete'](host+'|'+x.a.id); }); }); } });
      steps.forEach(function(s){
        if(s.on===false&&!s.fixed){ sk.c.add(host+'|'+s.pc.id); nc++; }
        else if(s.on===false){ visible(s).forEach(function(v){ v.its.forEach(function(x){ sk.i.add(host+'|'+x.a.id); ni++; }); }); }
        else if(s.on){ s.ex.forEach(function(id){ if(gone.has(id)) return; sk.i.add(host+'|'+id); ni++; }); }
      });
      cvSkipSave(sk);
      if(nc||ni) cvLog('Left '+(nc?nc+' class'+(nc===1?'':'es'):'')+(nc&&ni?' and ':'')+(ni?ni+' assignment'+(ni===1?'':'s'):'')+' for later. They stay under the Canvas button.','no');
      done=true; close(false);
      if(rows.length) canvasApply(rows,host);
    }
  });
  /* drag an assignment onto any section (pointer based, so it works with a finger too) */
  let dg=null;
  const secAt=function(x,y){ const el=document.elementFromPoint(x,y); return el&&el.closest?el.closest('#cvOv .cwg'):null; };
  ov.addEventListener('pointerdown',function(e){
    const g=e.target.closest&&e.target.closest('.cwgrip'); if(!g||(e.button&&e.button>0)) return;
    dg={id:g.dataset.a,row:g.closest('.cwr'),x:e.clientX,y:e.clientY,on:false,pid:e.pointerId,g:g};
  });
  ov.addEventListener('pointermove',function(e){
    if(!dg) return;
    if(!dg.on){
      if(Math.hypot(e.clientX-dg.x,e.clientY-dg.y)<5) return;
      dg.on=true; const r=dg.row.getBoundingClientRect(); dg.off=dg.y-r.top;
      const gh=dg.row.cloneNode(true); gh.className='cwr cwghost'; gh.style.width=r.width+'px'; gh.style.left=r.left+'px'; document.body.appendChild(gh); dg.gh=gh;
      dg.row.classList.add('src'); ov.classList.add('cwdragging'); try{ dg.g.setPointerCapture(dg.pid); }catch(x){}
    }
    e.preventDefault(); dg.gh.style.top=(e.clientY-dg.off)+'px';
    const list=ov.querySelector('.cwlist'); if(list){ const lr=list.getBoundingClientRect(); if(e.clientY<lr.top+40) list.scrollTop-=12; else if(e.clientY>lr.bottom-40) list.scrollTop+=12; }
    ov.querySelectorAll('.cwg.over').forEach(function(x){ x.classList.remove('over'); }); const s=secAt(e.clientX,e.clientY); if(s) s.classList.add('over');
  });
  const endDrag=function(e,drop){
    if(!dg) return; const d=dg; dg=null;
    if(d.gh) d.gh.remove(); ov.classList.remove('cwdragging'); ov.querySelectorAll('.cwg.over,.cwr.src').forEach(function(x){ x.classList.remove('over','src'); });
    if(!d.on) return;
    const s=drop?secAt(e.clientX,e.clientY):null, st=steps[idx];
    if(s&&st){ st.place[d.id]=s.dataset.sec; st.ex.delete(d.id); draw(); }
  };
  ov.addEventListener('pointerup',function(e){ endDrag(e,true); });
  ov.addEventListener('pointercancel',function(e){ endDrag(e,false); });
  document.body.appendChild(ov); draw(); requestAnimationFrame(function(){ ov.classList.add('open'); });
}
