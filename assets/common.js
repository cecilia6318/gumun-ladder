// 구문 사다리 — 공통 함수 (학생용·교사용·편집기에서 함께 사용)
(function(){
const ROLES={S:'주어',V:'동사',O:'목적어',IO:'간접목적어',DO:'직접목적어',C:'주격보어',OC:'목적격보어',M:'수식어',RS:'진주어',RO:'진목적어'};
const RORDER=['S','V','O','IO','DO','C','OC','M','RS','RO'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const pad=n=>String(n).padStart(2,'0');
const CFG=Object.assign({API_URL:'',LEVELS:10},window.CONFIG||{});
const API=String(CFG.API_URL||'').trim();
/* 반별 기록 서버: config.js의 SERVERS {"학번 앞 세 자리": "웹 앱 주소"} */
const SERVERS={};Object.entries(CFG.SERVERS||{}).forEach(([k,v])=>{const u=String(v||'').trim();if(u)SERVERS[String(k).trim()]=u});
function serverFor(id){id=String(id||'');return SERVERS[id.slice(0,3)]||SERVERS[id.slice(0,1)]||API}
function allServers(){return [...new Set([API,...Object.values(SERVERS)].filter(Boolean))]}

/* "S:The baby=그 아기는|V:smiled=미소 지었다" → 덩어리 배열 */
function parseChunks(c){return String(c||'').split('|').map(s=>s.trim()).filter(Boolean).map(s=>{
  const a=s.indexOf(':'),r=a<0?'':s.slice(0,a).trim().toUpperCase(),rest=a<0?s:s.slice(a+1),k=rest.indexOf('=');
  return{r,en:(k<0?rest:rest.slice(0,k)).trim(),ko:(k<0?'':rest.slice(k+1)).trim()}})}
const joinEn=ch=>ch.map((c,i)=>(i&&!c.en.startsWith(',')?' ':'')+c.en).join('');
function sentence(ch){const s=joinEn(ch);return /[.?!]$/.test(s)?s:s+'.'}
function chunkErrors(ch){const e=[];if(ch.length<2)e.push('덩어리가 2개 이상이어야 해요.');
  ch.forEach((c,i)=>{if(!ROLES[c.r])e.push(`${i+1}번째 덩어리의 성분 "${c.r||'(없음)'}"을(를) 알 수 없어요.`);if(!c.en)e.push(`${i+1}번째 덩어리에 영어가 없어요.`);if(!c.ko)e.push(`${i+1}번째 덩어리에 뜻(= 뒤)이 없어요.`)});
  const s=new Set();ch.forEach(c=>{if(s.has(c.en))e.push(`"${c.en}" 덩어리가 두 번 나와요. 배열 문제를 위해 덩어리는 서로 달라야 해요.`);s.add(c.en)});return e}
function parseWord(s){const k=String(s).indexOf('=');return k<0?null:{w:s.slice(0,k).trim(),m:s.slice(k+1).trim()}}

function prepLevel(d,n){d.n=n;d.items=(d.items||[]).filter(it=>it&&it.c).map(it=>{it.ch=parseChunks(it.c);it.en=sentence(it.ch);it.a=(it.a||[]).slice(0,4);return it});
  d.W=(d.words||[]).map(parseWord).filter(w=>w&&w.w&&w.m);return d}
async function loadLevels(){const n=Math.max(+CFG.LEVELS||0,20),v=Math.floor(Date.now()/60000);
  const res=await Promise.allSettled(Array.from({length:n},(_,i)=>fetch(`data/level${pad(i+1)}.json?v=${v}`).then(r=>{if(!r.ok)throw new Error('level'+pad(i+1));return r.json()})));
  const out=[];for(const r of res){if(r.status!=='fulfilled')break;out.push(r.value)}
  if(!out.length)throw new Error('data/level01.json');
  return out.map((d,i)=>prepLevel(d,i+1))}

/* 구글 Apps Script 통신 */
async function apiGet(params,url){url=url||API;const u=url+(url.includes('?')?'&':'?')+new URLSearchParams(params);const r=await fetch(u,{redirect:'follow'});if(!r.ok)throw new Error('http '+r.status);return r.json()}
async function apiPost(body,url){const r=await fetch(url||API,{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)});if(!r.ok)throw new Error('http '+r.status);return r.json()}

/* 학생 기록 요약 (시트의 열로 저장) */
function summary(P,L){const prac=Object.values(P.prac||{}).reduce((a,v)=>a+(Array.isArray(v)?v.length:0),0),ts=P.tests||[],lt=ts[ts.length-1];
  const voc=Object.keys(P.voc||{}).filter(k=>P.voc[k]&&P.voc[k].quiz).length;
  return{cur:(+P.cur||0)+1,passed:Object.values(P.passed||{}).filter(x=>x==='test'||x==='place').length,vocab:voc,prac,acc:P.ans?Math.round(P.cor/P.ans*100):0,
    last_test:lt?`${lt.lv+1}단계 ${lt.s}/${lt.n}${lt.ok?' 통과':''}`:'',wrong:(P.wrong||[]).length,last:P.last||0}}

function ann(ch,o={}){return '<div class="sent">'+ch.map((c,k)=>{const r=o.hide?'x':(ROLES[c.r]?c.r:'M');
  return (k?'<span class="sl" aria-hidden="true">/</span>':'')+`<span class="ck r-${r}"><span class="en">${esc(c.en)}</span><span class="tag">${o.hide?'':esc(c.r)}</span>${o.ko?`<span class="ko">${esc(c.ko)}</span>`:''}</span>`}).join('')+'</div>'}
const legend=rs=>'<div class="legend">'+rs.map(r=>`<span class="r-${r}"><b>${r}</b> ${ROLES[r]}</span>`).join('')+'</div>';
function fmtTime(t){if(!t)return '-';const d=new Date(+t);if(isNaN(d))return '-';return `${d.getMonth()+1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`}
function speak(w){try{const u=new SpeechSynthesisUtterance(w);u.lang='en-US';u.rate=.9;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}}

window.G={ROLES,RORDER,esc,shuf,pad,CFG,API,SERVERS,serverFor,allServers,parseChunks,joinEn,sentence,chunkErrors,parseWord,prepLevel,loadLevels,apiGet,apiPost,summary,ann,legend,fmtTime,speak};
})();
