'use strict';
/* The readers' version of the letter. Runs inside the editor and, unchanged, inside the downloaded HTML file.
   V = {title, theme, art, back, sections:[{title, words:[{h,r:[[text,kind]]}], main:[id]}], quotes:{title,main:[id],list:[{d,c,l:[[who,words,kind]]}]}, photos:{id:{s,w,h,cap,when,c:{r,x,y,w,h}}}, sets:{id:[ids]}}
   Every photo appears once: on the page, or in exactly one pile. */
const Reader=(()=>{
  const mk=(t,p={},...k)=>{const e=document.createElement(t);for(const[a,v]of Object.entries(p)){if(a==='class')e.className=v;else if(a==='style')Object.assign(e.style,v);else if(a.startsWith('on'))e.addEventListener(a.slice(2),v);else e.setAttribute(a,v)}e.append(...k.filter(x=>x!=null));return e};
  let V,dlg,felt,cards=[],hero=null,focus=-1,busy=0,isUp=false,later=null;
  const P=id=>V.photos[id],set=id=>V.sets[id]||[],calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches,small=()=>innerWidth<640;
  const seed=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return((h>>>0)%1000)/500-1}; // -1..1, always the same for one photo
  /* A photo from the letter keeps its crop from there on the page and in the spread (c: its shape, and the part shown as fractions). Enlarged, it is whole. */
  const ratio=id=>{const p=P(id);return p.c?.r||p.w/p.h};
  const frame=(id,full)=>{const c=!full&&P(id).c;return c?{left:-c.x/c.w*100+'%',top:-c.y/c.h*100+'%',width:100/c.w+'%',height:100/c.h+'%'}:{left:'0%',top:'0%',width:'100%',height:'100%'}};
  /* On the website V.load(id) fetches and unlocks one photo; it is asked for shortly before the photo comes into view */
  const near1=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){near1.unobserve(e.target);fill(e.target)}},{rootMargin:'900px 0px'}):null;
  const fill=i=>V.load(i._id).then(u=>{i.src=u},()=>{});
  function shot(id,a,now){if(!V.load)return mk('img',{src:P(id).s,...a});const i=mk('img',{src:'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E',...a});i._id=id;if(now||!near1)fill(i);else near1.observe(i);return i}
  const pic=(id,a,now)=>{const i=shot(id,a,now);if(!P(id).c)return i;Object.assign(i.style,frame(id));return mk('i',{class:'cut'},i)};
  /* Rows of photos, each in its own shape. */
  // least = {h,w}: no row is lower and no photo narrower than this, unless a photo already has a row to itself
  function rows(list,width,target,gap,least={h:target*.45,w:0},most=1.7){
    const r=list.map(ratio),n=r.length,best=[0],from=[0];
    for(let j=1;j<=n;j++){best[j]=1e18;let sum=0,slim=9;for(let i=j-1;i>=0;i--){sum+=r[i];slim=Math.min(slim,r[i]);const h=(width-gap*(j-i-1))/sum;if(j-i>1&&(h<least.h||h*slim<least.w))break;const o=Math.log(h/target)*(h<target?1.5:1),c=best[i]+o*o+(j-i<2?i*.002:0);if(c<best[j]){best[j]=c;from[j]=i}}}
    const out=[];for(let j=n;j>0;j=from[j]){const i=from[j],sum=r.slice(i,j).reduce((a,b)=>a+b,0);out.unshift({ids:list.slice(i,j),h:Math.min((width-gap*(j-i-1))/sum,small()?Math.max(target*1.7,innerHeight*.62):target*most)})}
    return out}

  const least=(w,t)=>small()?{h:w*.42,w:w*.3}:{h:t*.8,w:150};

  /* ---------- the pile on the page ---------- */
  // where the k-th print under a photo lies, relative to that photo's own box
  function under(id,k,w,h){const p=P(id),r=p.w/p.h,s=Math.min(w/r,h)*.97,W=s*r,Hh=s,dir=k%2?-1:1,rot=k<2?dir*(3.6+1.6*Math.abs(seed(id))):dir*1.5*seed(id);
    return{x:w/2+(k<2?dir*w*.022:0),y:h/2+(k<2?(k?.012:-.008)*h:0),w:W,h:Hh,r:rot}}
  const css=(q)=>({left:q.x-q.w/2+'px',top:q.y-q.h/2+'px',width:q.w+'px',height:q.h+'px'});
  function tile(id,h){const p=P(id),w=h*ratio(id),S=set(id);
    const t=mk('div',{class:'tile'+(S.length?' pile':''),'data-id':id,style:{width:w+'px',height:h+'px'}},
      ...S.slice(0,2).map((x,k)=>{const q=under(x,k,w,h),u=mk('div',{class:'print und','aria-hidden':'true',style:css(q)},shot(x,{alt:'',loading:'lazy',decoding:'async'}));u.style.setProperty('--r',q.r+'deg');return u}).reverse(),
      mk('button',{class:'print top','aria-label':(p.cap||'Photo')+(S.length?`. A stack with ${S.length} more photo${S.length>1?'s':''}. Tap to spread it out`:'. Tap to enlarge'),onclick:()=>open(id)},pic(id,{alt:p.cap||'',loading:'lazy',decoding:'async'}),p.cap?mk('span',{},p.cap.replace(/\s+/g,' ')):null));
    eye?.observe(t);return t}
  const eye=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){eye.unobserve(e.target);e.target.classList.add('seen');for(const x of set(e.target.dataset.id))V.load?V.load(x).catch(()=>{}):new Image().src=P(x).s}},{threshold:.35}):null;
  function gallery(host,list,split){const draw=()=>{const w=host.clientWidth;if(!w)return;const g=small()?16:24;host.style.setProperty('--g',g+'px');const t=small()?Math.max(170,innerWidth*.52):Math.max(210,Math.min(330,innerWidth*.26));host.replaceChildren(...rows(list,w-1,t,g,least(w-1,t),split?1.25:1.7).map(r=>mk('div',{class:'row-j'},...r.ids.map(id=>tile(id,r.h)))))};
    host.classList.add('gal');host._draw=draw;return host}
  const redraw=root=>{for(const g of root.querySelectorAll('.gal'))g._draw?.()};

  /* ---------- spreading it out ---------- */
  const spring='linear('+Array.from({length:41},(_,i)=>{const t=i/40;return(i===40?1:1-Math.exp(-7.2*t)*(Math.cos(4.6*t)+1.35*Math.sin(4.6*t))).toFixed(4)}).join(',')+')';
  const ease=(()=>{try{return CSS.supports('transition-timing-function',spring)?spring:'cubic-bezier(.2,1.05,.3,1)'}catch{return'ease-out'}})();
  function to(c,q,o={}){ // move a print from where it lies to q = {x,y,w,h,r}, centre based
    const f=c.q||q;c.q=q;Object.assign(c.e.style,css(q));c.e.style.rotate=q.r+'deg';const turn=P(c.id).c&&!f.full!==!q.full,im=turn&&c.e.querySelector('img');if(turn)Object.assign(im.style,frame(c.id,q.full));if(o.dur===0||calm())return Promise.resolve();
    const a={duration:o.dur||760,delay:o.delay||0,easing:o.ease||ease,fill:'backwards'};
    if(turn){a.easing='cubic-bezier(.2,.8,.2,1)';im.animate([frame(c.id,f.full),frame(c.id,q.full)],a);c.e.animate([css(f),css(q)],a)}
    else c.e.animate({translate:[`${f.x-q.x}px ${f.y-q.y}px`,'0px 0px'],scale:[`${f.w/q.w} ${f.h/q.h}`,'1 1']},a);
    return c.e.animate({rotate:[f.r+'deg',(o.swing?q.r+o.swing:q.r)+'deg',q.r+'deg']},{...a,duration:a.duration*1.12,easing:'cubic-bezier(.3,.6,.3,1)'}).finished.catch(()=>{})}
  const home=()=>document.querySelector(`#reader .tile[data-id="${CSS.escape(hero)}"]`);
  function pilePose(){const t=home(),b=t?.getBoundingClientRect(),on=b&&b.width?b:{left:innerWidth/2-90,top:innerHeight/2-120,width:180,height:240},y0=dlg.scrollTop;
    return cards.map((c,k)=>k?(q=>({...q,x:q.x+on.left,y:q.y+on.top+y0}))(under(c.id,k-1,on.width,on.height)):{x:on.left+on.width/2,y:on.top+on.height/2+y0,w:on.width,h:on.height,r:0})}
  function spreadPose(){const W=dlg.clientWidth,H=dlg.clientHeight,m=small()?14:Math.max(32,(W-1280)/2),g=small()?14:26,top=small()?104:112,w=W-2*m,ids=cards.map(c=>c.id),room=H-top-(small()?22:36);let R,tot,top1=-1;
    const read=t=>{const q=rows(ids,w,t,g);return[q,q.reduce((a,r)=>a+r.h,0)+g*(q.length-1)]},area=q=>q.reduce((a,r)=>a+r.h*r.h*r.ids.reduce((b,id)=>b+ratio(id),0),0);
    for(let t=Math.max(room,300);t>90;t*=.9){let[q,h]=read(t);if(h>room){const gs=g*(q.length-1),k=(room-gs)/(h-gs);if(k<.45)continue;q=q.map(r=>({ids:r.ids,h:r.h*k}));h=room}const z=area(q);if(z>top1){top1=z;R=q;tot=h}}
    const low=small()?w*.5:190,t=small()?W*.55:240;if(!R||Math.min(...R.map(r=>r.h))<low){R=rows(ids,w,t,g,least(w,t));tot=R.reduce((a,r)=>a+r.h,0)+g*(R.length-1)} // scroll rather than shrink too far
    const out=[];let y=top+Math.max(0,(room-tot)/2);for(const r of R){const ws=r.ids.map(id=>r.h*ratio(id)),sum=ws.reduce((a,b)=>a+b,0)+g*(ws.length-1);let x=(W-sum)/2;ws.forEach((v,i)=>{out.push({x:x+v/2,y:y+r.h/2,w:v,h:r.h,r:seed(r.ids[i]+'t')*(small()?1.1:1.5)});x+=v+g});y+=r.h+g}
    felt.style.height=Math.max(H,y-g+(small()?16:20))+'px';return out}
  function nearPose(i){const p=P(cards[i].id),W=dlg.clientWidth,H=dlg.clientHeight,px=small()?10:90,s=Math.min((W-2*px)/p.w,(H-(small()?150:120))/p.h);return{x:W/2,y:dlg.scrollTop+(H-(small()?20:34))/2,w:p.w*s,h:p.h*s,r:0,full:true}}
  const hold=async p=>{busy++;try{await Promise.race([p,new Promise(r=>setTimeout(r,1700))])}finally{busy--;if(!busy&&later){const f=later;later=null;f()}}};
  const act=f=>{if(busy)later=f;else f()};
  function words(){const p=P(cards[focus<0?0:focus].id),h=P(hero);dlg.querySelector('.head h2').textContent=(h.cap||h.title||'').replace(/\s+/g,' ');dlg.querySelector('.head p').textContent=span();
    dlg.querySelector('.note').textContent=focus<0?'':[p.cap?.replace(/\s+/g,' '),p.when].filter(Boolean).join('  ·  ');dlg.classList.toggle('near',focus>=0);dlg.classList.toggle('solo',cards.length<2)}
  const span=()=>{const w=[...new Set(cards.map(c=>P(c.id).when).filter(Boolean))];return cards.length<2?'':[w.length===1?w[0]:'',cards.length+' photos'].filter(Boolean).join('  ·  ')};
  function open(id){if(dlg.open)return;hero=id;focus=-1;const ids=[id,...set(id)];
    cards=ids.map((x,k)=>({id:x,e:mk('button',{class:'print card','aria-label':P(x).cap||P(x).when||'Photo',style:{zIndex:k?29-k:30},onclick:()=>act(()=>{const i=cards.findIndex(c=>c.id===x);focus===i?back():near(i)})},pic(x,{alt:P(x).cap||'',draggable:'false'},true))}));
    felt.replaceChildren(...cards.map(c=>c.e));felt.style.height='100%';dlg.classList.remove('out');dlg.showModal();dlg.scrollTop=0;isUp=true;if(V.back)try{history.pushState({pile:1},'')}catch{}
    pilePose().forEach((q,k)=>to(cards[k],q,{dur:0}));words();
    const ready=Promise.race([Promise.all(cards.map(c=>c.e.querySelector('img').decode().catch(()=>{}))),new Promise(r=>setTimeout(r,280))]);
    hold(ready.then(()=>{const t=home();if(t)t.style.visibility='hidden';dlg.classList.add('in');if(cards.length<2){focus=0;cards[0].e.classList.add('up');words();return to(cards[0],nearPose(0),{dur:520})}
      const q=spreadPose();return Promise.all(cards.map((c,k)=>to(c,q[k],{dur:820,delay:k?28*k:70,swing:k?seed(c.id)*7:0})))}));dlg.focus()}
  function near(i){if(i<0||i>=cards.length)return;const old=focus;focus=i;const c=cards[i];cards.forEach(x=>x.e.classList.remove('up'));c.e.classList.add('up');words();dlg.style.overflowY='hidden';const all=[to(c,nearPose(i),{dur:460,ease:'cubic-bezier(.2,.8,.2,1)'})];
    if(old>=0&&old!==i){cards[old].e.classList.add('up','under');all.push(to(cards[old],spreadPose()[old],{dur:420,ease:'cubic-bezier(.3,.7,.2,1)'}).then(()=>cards[old].e.classList.remove('up','under')))}hold(Promise.all(all))}
  function step(d){if(focus>=0&&cards.length>1)act(()=>near((focus+d+cards.length)%cards.length))}
  function back(){if(cards.length<2)return leave();const i=focus;focus=-1;words();dlg.style.overflowY='';hold(to(cards[i],spreadPose()[i],{dur:420,ease:'cubic-bezier(.3,.7,.2,1)'}).then(()=>cards[i]?.e.classList.remove('up')))}
  const leave=()=>{if(V.back&&history.state?.pile)history.back();else gather()};
  function gather(){if(!isUp)return;isUp=false;focus=-1;dlg.style.overflowY='';dlg.classList.remove('near');dlg.classList.add('out');dlg.classList.remove('in');const q=pilePose(),n=cards.length;
    hold(Promise.all(cards.map((c,k)=>to(c,q[k],{dur:n<2?380:520,delay:k?(n-k)*16:n*10,ease:'cubic-bezier(.45,.05,.15,1)'}))).then(()=>{const t=home();if(t){t.style.visibility='';t.classList.add('seen')}dlg.close();felt.replaceChildren();cards=[];t?.querySelector('.top')?.focus({preventScroll:true})}))}
  const up=()=>act(()=>focus>=0&&cards.length>1?back():leave());

  function dialogs(host){
    felt=mk('div',{class:'felt'});dlg=mk('dialog',{id:'spread',onscroll:()=>dlg.classList.toggle('moved',dlg.scrollTop>24),'aria-label':'Photos from this pile',tabindex:'-1'},mk('div',{class:'veil'}),felt,mk('div',{class:'head'},mk('div',{},mk('h2'),mk('p')),mk('button',{class:'x',onclick:up},'Close')),mk('p',{class:'note','aria-live':'polite'}),mk('button',{class:'arw l','aria-label':'Previous photo',onclick:()=>step(-1)},'‹'),mk('button',{class:'arw r','aria-label':'Next photo',onclick:()=>step(1)},'›'));host.append(dlg);
    dlg.addEventListener('cancel',e=>{e.preventDefault();up()});felt.addEventListener('click',e=>{if(e.target===felt)up()});
    dlg.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1)});
    dlg.addEventListener('wheel',e=>{if(focus>=0||dlg.scrollHeight<=dlg.clientHeight+1)e.preventDefault()},{passive:false});
    let s=null;dlg.addEventListener('pointerdown',e=>s=[e.clientX,e.clientY]);dlg.addEventListener('touchend',e=>{if(!s||focus<0||cards.length<2)return;const t=e.changedTouches[0],dx=t.clientX-s[0],dy=t.clientY-s[1];if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)){e.preventDefault();step(dx<0?1:-1)}else if(dy>80){e.preventDefault();up()}},{passive:false});
    addEventListener('popstate',()=>{if(!isUp||!V.back)return;act(()=>{if(focus>=0&&cards.length>1){try{history.pushState({pile:1},'')}catch{}back()}else gather()})})}
  const word=b=>{const e=mk(b.h?'h3':'p');for(const[t,k]of b.r)e.append(k?mk(k,{},...noted(t)):mk('span',{},...noted(t)));return e};
  /* ---------- a word with an explanation: point at it, tap it or tab to it ---------- */
  let tip,tipOf;const untip=()=>{tip?.remove();tipOf?.removeAttribute('aria-describedby');tipOf=null};
  function showTip(b,note){if(tipOf===b)return;untip();tipOf=b;tip=mk('div',{class:'tip',id:'tip',role:'tooltip'},note);b.closest('#reader').append(tip);b.setAttribute('aria-describedby','tip');
    const r=b.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight,W=document.documentElement.clientWidth;tip.style.left=Math.max(10,Math.min(W-w-10,r.left+r.width/2-w/2))+'px';tip.style.top=(r.top-h-8>stuck()+4?r.top-h-8:r.bottom+8)+'px'}
  function noted(t){for(const[w,note]of V.notes||[]){const i=t.toLowerCase().indexOf(w.toLowerCase());if(i<0)continue;const b=mk('button',{class:'term',type:'button'},t.slice(i,i+w.length));
      b.addEventListener('pointerenter',e=>e.pointerType==='mouse'&&showTip(b,note));b.addEventListener('pointerleave',e=>e.pointerType==='mouse'&&document.activeElement!==b&&untip());b.addEventListener('focus',()=>b.matches(':focus-visible')&&showTip(b,note));b.addEventListener('blur',untip);b.addEventListener('click',()=>showTip(b,note));
      return[...noted(t.slice(0,i)),b,...noted(t.slice(i+w.length))]}return[t]}
  addEventListener('pointerdown',e=>{if(tipOf&&!tipOf.contains(e.target))untip()});addEventListener('keydown',e=>{if(e.key==='Escape')untip()});addEventListener('scroll',untip,{passive:true,capture:true});
  /* ---------- the chapter bar ---------- */
  let bar,chs=[],trip=0,lit=-1;const line=()=>bar.getBoundingClientRect().bottom;
  const box=()=>{let e=bar.parentElement;while(e&&e!==document.body&&e!==document.documentElement){if(/auto|scroll/.test(getComputedStyle(e).overflowY)&&e.scrollHeight>e.clientHeight+1)return e;e=e.parentElement}return document.scrollingElement||document.documentElement};
  function jump(i){ // moves the page itself, step by step, so it does not rely on the browser's own smooth scrolling
    if(!chs[i])return;const b=box(),me=++trip,from=b.scrollTop,t0=performance.now(),there=()=>Math.min(b.scrollHeight-b.clientHeight,Math.max(0,b.scrollTop+chs[i].getBoundingClientRect().top-Math.min(line(),stuck()))),D=calm()?0:Math.min(750,320+Math.abs(there()-from)*.09);let over=false;light(i);if(b.scrollHeight<=b.clientHeight+1)return chs[i].scrollIntoView({behavior:'smooth'}); // shown at full height inside another page
   
    const land=()=>{if(over||me!==trip)return;over=true;trip++;b.scrollTo({top:there(),behavior:'instant'});if(Math.abs(b.scrollTop-there())>4)chs[i].scrollIntoView();light(i)};
    const go=now=>{if(over||me!==trip)return;const t=Math.min(1,(now-t0)/(D||1));if(t>=1)return land();const k=t<.5?4*t*t*t:1-(2-2*t)**3/2;b.scrollTo({top:from+(there()-from)*Math.max(0,k),behavior:'instant'});requestAnimationFrame(go)};
    if(D)requestAnimationFrame(go);else land();setTimeout(land,D+250)}
  const stuck=()=>(parseFloat(getComputedStyle(bar).top)||0)+bar.offsetHeight; // where the bar's lower edge sits once it sticks
  function light(i){if(i===lit||!bar)return;lit=i;[...bar.lastChild.children].forEach((x,k)=>k===i?x.setAttribute('aria-current','true'):x.removeAttribute('aria-current'));const x=bar.lastChild.children[Math.max(0,i)];if(x)bar.firstChild.firstChild.textContent=x.textContent}
  const drop=on=>{bar.classList.toggle('open',on);bar.firstChild.setAttribute('aria-expanded',on)};
  function fitBar(){if(!bar)return;drop(false);bar.classList.remove('tight');bar.classList.toggle('tight',small()||bar.offsetHeight>110)} // a menu on phones
  addEventListener('click',e=>{if(bar?.classList.contains('open')&&!bar.contains(e.target))drop(false)});addEventListener('keydown',e=>{if(e.key==='Escape'&&bar?.classList.contains('open')){drop(false);bar.firstChild.focus()}});
  let tick=0;addEventListener('scroll',()=>{if(tick||!bar?.isConnected)return;tick=requestAnimationFrame(()=>{tick=0;if(!bar?.offsetHeight)return;const y=stuck()+60;let n=-1;chs.forEach((s,i)=>{if(s.getBoundingClientRect().top<=y)n=i});if(!jumping())light(n)})},{passive:true,capture:true});
  let until=0;const jumping=()=>performance.now()<until;for(const e of['wheel','touchstart'])addEventListener(e,()=>{trip++;until=0},{passive:true});
  const said=q=>mk('figure',{class:'qq'},q.d||q.c?mk('figcaption',{},q.d||null,q.c?(q.d?'  ':'')+q.c:null):null,mk('blockquote',{},...q.l.map(([w,x,k])=>mk('p',{class:'q-'+k},w?mk('b',{},w+': '):null,x))));
  const half=s=>s.main.length>4&&!s.list&&s.words?.length?Math.ceil(s.main.length/2):s.main.length; // with five photos or more, the later half comes after the words; never in the quotes
  function render(root,view){V=view;if(!dlg)dialogs(document.body);
    for(const e of[root,document.documentElement]){e.style.setProperty('--a',V.theme.a);e.style.setProperty('--b',V.theme.b)}
    const art=n=>mk('img',{src:V.art[n],alt:''}),piles=Object.values(V.sets).some(s=>s.length);
    const all=[...V.sections,...(V.quotes?.list.length?[V.quotes]:[])],secs=all.map((s,n)=>mk('section',{class:'ch',id:'ch-'+(n+1)},mk('div',{},mk('h2',{},s.title),!n&&piles?mk('p',{class:'lead'},'Tap a stack of photos to spread it out.'):null,s.main.length?gallery(mk('div'),s.main.slice(0,half(s)),half(s)<s.main.length):null,s.list?mk('div',{class:'qs'},...s.list.map(said)):null,s.words?.length?mk('div',{class:'words'},...s.words.map(word)):null,half(s)<s.main.length?gallery(mk('div',{class:'low'}),s.main.slice(half(s)),true):null)));
    root.replaceChildren(mk('div',{class:'mast'},mk('div',{class:'yr'},mk('span',{},mk('b',{},'SEATTLE'),' | 2026'),art('library'),art('greenlake'),art('tree')),mk('h1',{},V.title,V.lead?mk('small',{},V.lead):null),mk('div',{class:'stamp'},V.art.stampIn?mk('img',{class:'in',src:V.art.stampIn,alt:''}):null,art('stamp'))),
      mk('nav',{class:'nav','aria-label':'Sections'},mk('button',{class:'now','aria-expanded':'false','aria-label':'Jump to a section',onclick:()=>drop(!bar.classList.contains('open'))},mk('span'),mk('i',{'aria-hidden':'true'})),mk('div',{class:'items'},...secs.map((s,i)=>mk('button',{onclick:()=>{until=performance.now()+1100;drop(false);jump(i)}},all[i].title)))),...secs,mk('div',{class:'sign'},art('signature')));
    bar=root.querySelector('.nav');chs=secs;lit=-2;redraw(root);fitBar();light(-1);document.fonts?.ready.then(fitBar)}
  let t,lw=innerWidth;addEventListener('resize',()=>{clearTimeout(t);t=setTimeout(()=>{if(innerWidth!==lw){lw=innerWidth;redraw(document);fitBar();if(isUp)home()&&(home().style.visibility='hidden')}if(isUp&&!busy){const q=spreadPose();cards.forEach((c,k)=>to(c,k===focus?nearPose(k):q[k],{dur:0}))}},120)});
  const blobUrl=async p=>URL.createObjectURL(await(await fetch(p.vid)).blob());
  return{render,open,blobUrl,isOpen:()=>!!dlg?.open}})();
