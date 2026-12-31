/* draws the list and the person page (copied from the existing family tree app) */
export let P=[], BY={};
export function setPeople(list){P=list;BY=Object.fromEntries(P.map(p=>[p.id,p]))}
/* only the owner can open a tree for now, so years are shown */
const adminYears=p=>[p.born!=null&&p.showBorn!==false?'Born '+p.born:'',p.died!=null?'Died '+p.died:''].filter(Boolean).join(' · ');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kids=id=>P.filter(c=>c.parents.includes(id));
const isAdopted=p=>!!p.adoptedBy?.length;
const famKey=p=>JSON.stringify([p.parents,p.adoptedBy||[],p.birth||[]].map(l=>[...l].sort()));
const birthKids=id=>P.filter(c=>(c.birth||[]).includes(id));
const siblings=p=>P.filter(o=>o.id!==p.id&&o.parents.some(x=>p.parents.includes(x)));
const gone=p=>p.deceased;
const isEx=(a,b)=>!!a&&!!b&&!!(a.ex||[]).includes(b.id);
const isApart=p=>p.parents.length===2&&isEx(BY[p.parents[0]],BY[p.parents[1]]);
const rowSibs=p=>siblings(p).filter(o=>{
  if(isAdopted(p))return !!p.birth?.length&&famKey(o)===famKey(p);   /* same parents, same adoption, same birth parents */
  const all=p.parents.every(x=>o.parents.includes(x));
  if(isApart(p))return all&&o.parents.length===p.parents.length;
  return !isApart(o)||all;
});
const first=p=>p.name.split(' ')[0];
function genMap(){
  const g={};
  const get=(p,seen)=>{
    if(g[p.id]!=null) return g[p.id];
    if(seen.has(p.id)) return 0; seen.add(p.id);
    const ps=p.parents.map(i=>BY[i]).filter(Boolean);
    let v;
    if(ps.length) v=Math.max(...ps.map(x=>get(x,seen)))+1;
    else{const sp=[...p.spouses,...(p.ex||[])].map(i=>BY[i]).find(s=>s&&s.parents.length); v=sp?get(sp,seen):0}
    return g[p.id]=v;
  };
  P.forEach(p=>get(p,new Set()));
  return g;
}
const byBorn=(a,b)=>(a.born??9999)-(b.born??9999)||a.name.localeCompare(b.name);
const rootId=()=>{if(!P.length)return null;const g=genMap();return [...P].sort((a,b)=>g[a.id]-g[b.id]||byBorn(a,b))[0].id};
function avatar(p,size){
  const cls='av'+(gone(p)?' gone':'');
  const st=size?` style="--s:${size}px"`:'';
  const dot='<span class="dot"></span>';
  const m=p.g==='m';
  const bg=m?'#7FA3C8':'#D98BAE', fg='#FFFFFF';
  const hair=m?'':`<path d="M30 47c0-17 8-26 20-26s20 9 20 26c0 9 2 15 5 20H25c3-5 5-11 5-20z" fill="#F7D5E4"/>`;
  return `<span class="${cls}"${st}><svg viewBox="0 0 100 100" role="img" aria-label="${m?'Male':'Female'} placeholder portrait">
    <rect width="100" height="100" fill="${bg}"/>${hair}
    <path d="M18 100c0-17 12-26 32-26s32 9 32 26z" fill="${fg}" ${m?'':`stroke="${bg}" stroke-width="2.500"`}/>
    <circle cx="50" cy="${m?40:43}" r="${m?15:13}" fill="${fg}"/>
  </svg>${dot}</span>`;
}
export function listRel(p){
  const nm=i=>BY[i]?BY[i].name:'',pa=p.parents.filter(i=>BY[i]);
  if(pa.length>1) return 'Parents: '+pa.map(nm).join(' and ');
  if(pa.length===1) return 'Parent: '+nm(pa[0]);
  const sp=p.spouses.filter(i=>BY[i]);
  if(sp.length) return (p.g==='f'?'Husband: ':'Wife: ')+sp.map(nm).join(', ');
  return '';
}
const head=(t,btn)=>`<div class="sec-head"><h3 class="sec-title">${t}</h3>${btn||''}</div>`;
const sub=p=>[gone(p)?'Passed away':'',adminYears(p)].filter(Boolean).join(' · ');
const fnode=(p,me,tag,cls)=>`<button class="ft-node${me?' me':''}${cls?' '+cls:''}" ${me?'disabled aria-current="true"':`data-id="${p.id}"`} aria-label="${esc(p.name)}${tag?', '+tag:''}${me?' (this person)':''}">${avatar(p,44)}<span class="n">${esc(p.name)}</span>${tag?`<span class="tag">${tag}</span>`:''}</button>`;
function treeHTML(p,par,sps,sib,ch){
  const link='<span class="ft-link" aria-hidden="true"></span>';
  const couple=html=>`<div class="ft-couple">${html}</div>`;
  const tile=x=>fnode(x);
  const apart=par.length===2&&isApart(p);
  const parents=apart?`<div class="ft-apart"><div class="ft-apart-pair">${par.map(tile).join('')}</div><div class="ft-apart-brace"></div></div><span class="ft-stem"></span>`:par.length?couple(par.map(x=>fnode(x)).join(link))+'<span class="ft-stem"></span>':'';
  const ord=['First','Second','Third','Fourth','Fifth'];
  const spNode=(x,i)=>fnode(x,false,sps.length>1?ord[i]+(x.g==='m'?' husband':' wife'):'','sp');
  const meNode=fnode(p,true);
  const parts=sps.length>1?[spNode(sps[0],0),meNode,...sps.slice(1).map((x,i)=>spNode(x,i+1))]:[meNode,...sps.map(spNode)];
  const unit=`<div class="ft-item">${sps.length?couple(parts.join(link)):`<div class="ft-row">${meNode}</div>`}</div>`;
  const older=sib.filter(x=>byBorn(x,p)<0), younger=sib.filter(x=>byBorn(x,p)>=0);
  const item=x=>`<div class="ft-item">${fnode(x,false,(x.birth||[]).includes(p.id)?'Birth child':(x.adoptedBy||[]).includes(p.id)?'Adopted child':'')}</div>`;
  const born=(p.birth||[]).map(i=>BY[i]).filter(Boolean);
  /* adopted: the two sets of parents side by side, same height, each with its own line down; no Father or Mother tags */
  const bare=x=>fnode(x);
  const col=html=>`<div class="ft-col">${html}<i></i></div>`;
  const raised=par.length?col(apart?`<div class="ft-row">${par.map(bare).join('')}</div>`:couple(par.map(bare).join(link))):'';
  const birthBox=born.length?col(`<div class="ft-birth"><div class="ft-row">${born.map(bare).join('')}</div><small>${born.length>1?'Birth parents':born[0].g==='m'?'Birth father':'Birth mother'}</small></div>`):'';
  const two=born.length?`<div class="ft-two">${birthBox}${raised}</div><span class="ft-stem"></span>`:'';
  const kidsRow=ch.length?`<div class="ft-kids"><span class="ft-stem"></span><div class="ft-row">${ch.map(item).join('')}</div></div>`:'';
  return `<div class="ftwrap" id="ftwrap"><div class="ft"><div class="ft-top">${two||parents}<div class="ft-row">${older.map(item).join('')}${unit}${younger.map(item).join('')}</div></div>${kidsRow}</div></div>`;
}
function alignKids(){
  const fw=document.getElementById('ftwrap'),top=fw&&fw.querySelector('.ft-top'),kb=fw&&fw.querySelector('.ft-kids');
  if(!kb||!fw.clientWidth)return;
  top.style.marginLeft=kb.style.marginLeft='0px';
  const t=top.getBoundingClientRect(),u=top.querySelector('.me').closest('.ft-item').getBoundingClientRect(),k=kb.getBoundingClientRect().width;
  const c=u.left+u.width/2-t.left, left=Math.min(0,c-k/2), right=Math.max(t.width,c+k/2);
  const s=getComputedStyle(fw), room=fw.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight);
  const x=Math.max(0,(room-(right-left))/2)-left;
  top.style.marginLeft=x+'px';kb.style.marginLeft=(x+c-k/2)+'px';
}
export function renderList(cur,query){
  const q=query.trim().toLowerCase(), g=genMap(), rows=[];
  for(let n=0;n<=Math.max(...Object.values(g));n++){
    const ppl=P.filter(p=>g[p.id]===n&&p.name.toLowerCase().includes(q)).sort(byBorn);
    if(ppl.length)rows.push(`<section class="gen"><h2>Generation ${n+1}</h2>${ppl.map(p=>`<button class="row" data-id="${p.id}" ${p.id===cur?'aria-current="true"':''}>${avatar(p,48)}<span class="meta"><div class="nm">${esc(p.name)}</div><div class="sub rel">${esc(listRel(p))}</div><div class="sub">${esc(sub(p))}</div></span></button>`).join('')}</section>`);
  }
  return rows.join('')||'<p class="empty">No one matches. Check the spelling or clear the search.</p>';
}
export function renderPerson(p){
  const list=ids=>ids.map(i=>BY[i]).filter(Boolean), ch=kids(p.id).sort(byBorn);
  return `<div class="hero">${avatar(p)}<h2>${esc(p.name)}</h2>${adminYears(p)?`<p class="yrs">${adminYears(p)}</p>`:''}</div>
  <div class="sheet"><div class="inner">
    ${treeHTML(p,list(p.parents),list(p.spouses),rowSibs(p).sort(byBorn),[...ch,...birthKids(p.id).filter(c=>!ch.includes(c))])}
    <div class="addrow"><button class="btn ghost" type="button" data-add-menu aria-label="Add family member">+ Family member</button><button class="btn ghost" type="button" data-act="edit">Edit details</button></div>
    ${head('About '+esc(p.name))}
    <div class="bio">${p.bio?`<p>${esc(p.bio)}</p>`:`<p class="none">No bio has been written for ${esc(p.name)} yet.</p>`}</div>
    <div class="actions"><div class="sharebar" hidden><button class="btn wa" type="button" data-share><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.7 10.6l6.6-4.1M8.7 13.4l6.6 4.1"/></svg>Share</button></div></div>
  </div></div>`;
}
export {rootId, gone, alignKids};
