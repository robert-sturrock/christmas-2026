'use strict';
/* Opens the locked letter: the password (typed, or after the # in the link) makes the key that unlocks letter.bin and each photo. */
(()=>{
  const $=s=>document.querySelector(s),get=async u=>{const r=await fetch(u);if(!r.ok)throw Error('fetch');return new Uint8Array(await r.arrayBuffer())};
  const clean=s=>s.trim().toLowerCase(),TURNS=1000000;let bin;
  const keep=v=>{try{v?localStorage.setItem('letter2026',v):localStorage.removeItem('letter2026')}catch{}},kept=()=>{try{return localStorage.getItem('letter2026')||''}catch{return''}};
  const open=(k,b)=>crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12)},k,b.subarray(12));
  async function unlock(word){
    bin??=await get('letter.bin');
    const raw=await crypto.subtle.importKey('raw',new TextEncoder().encode(word),'PBKDF2',false,['deriveKey']);
    const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:bin.subarray(0,16),iterations:TURNS},raw,{name:'AES-GCM',length:256},false,['decrypt']);
    let text;try{text=new TextDecoder().decode(await open(key,bin.subarray(16)))}catch{throw Error('word')}
    const V=JSON.parse(text),got={};
    const one=async id=>{const u=V.photos[id].s,b=await get(u).catch(()=>new Promise(r=>setTimeout(r,1200)).then(()=>get(u)));return URL.createObjectURL(new Blob([await open(key,b)],{type:'image/jpeg'}))};
    V.load=id=>got[id]??=one(id).catch(e=>{delete got[id];throw e});
    keep(word);$('#lock').remove();$('#reader').hidden=false;Reader.render($('#reader'),V)}
  const say=t=>{$('#said').textContent=t},form=$('#lock'),box=$('#word'),go=$('#lock button');
  async function attempt(word,quiet){if(!word)return;form.classList.add('busy');go.disabled=true;say(quiet?'':'Opening…');
    try{await unlock(word)}catch(e){form.classList.remove('busy');go.disabled=false;if(e.message==='word'){keep('');say(quiet?'':"That password didn't work. Please try again.");box.select()}else say("The letter couldn't load. Check your connection and try again.")}}
  form.addEventListener('submit',e=>{e.preventDefault();attempt(clean(box.value))});
  let hash='';try{hash=decodeURIComponent(location.hash.slice(1))}catch{}
  const start=clean(hash)||kept();if(start)attempt(start,true);else form.classList.remove('busy');
})();
