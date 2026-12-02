// 구문 사다리 — 문장·어휘 편집기
// 편집한 내용은 levelNN.json 파일로 내려받아 GitHub의 data 폴더에 덮어 올리면 학생 화면에 반영됩니다.
{
const {esc,pad,CFG,parseChunks,chunkErrors,sentence,ann,parseWord,ROLES}=G;
const $=s=>document.querySelector(s);
let N=+CFG.LEVELS||10;
let lv=1,D=null,open=null,openR=null,openL=null,dirty=false,msg='',tm=null;
const dkey=n=>'gubun:draft:'+pad(n);

function toLines(c){return parseChunks(c).map(x=>`${x.r}: ${x.en} = ${x.ko}`).join('\n')}
function fromLines(t){return String(t||'').split(/\n|\|/).map(s=>s.trim()).filter(Boolean).map(s=>{const ch=parseChunks(s)[0];return `${ch.r}:${ch.en}=${ch.ko}`}).join('|')}
function fromFile(d){return{title:d.title||'',goal:d.goal||'',tip:d.tip||'',words:(d.words||[]).map(w=>{const x=parseWord(w);return x?`${x.w} = ${x.m}`:w}).join('\n'),
  items:(d.items||[]).map(it=>{const a=(it.a||[]).slice(0,4);while(a.length<4)a.push('');return{id:it.id,lines:toLines(it.c),t:it.t||'',q:it.q||'',a,x:it.x||''}}),
  lessons:(d.lessons||[]).map(c=>{const a=((c.check||{}).a||[]).slice(0,4);while(a.length<4)a.push('');return{id:c.id,title:c.title||'',body:c.body||'',tip:c.tip||'',ex:(c.ex||[]).map(e=>({lines:toLines(e.c),t:e.t||''})),q:(c.check||{}).q||'',a,x:(c.check||{}).x||''}}),
  readings:(d.readings||[]).map(r=>({id:r.id,title:r.title||'',text:r.text||'',qs:(r.qs||[]).map(q=>{const a=(q.a||[]).slice(0,4);while(a.length<4)a.push('');return{q:q.q||'',a,x:q.x||''}})}))}}
function toFile(){return{title:D.title.trim(),goal:D.goal.trim(),tip:D.tip.trim(),
  words:D.words.split('\n').map(s=>s.trim()).filter(Boolean).map(s=>{const w=parseWord(s);return w?`${w.w}=${w.m}`:s}),
  items:D.items.map(it=>({id:it.id,c:fromLines(it.lines),t:it.t.trim(),q:it.q.trim(),a:it.a.map(s=>s.trim()),x:it.x.trim()})),
  lessons:(D.lessons||[]).map(c=>{const o={id:c.id,title:c.title.trim(),body:c.body.trim(),ex:c.ex.filter(e=>e.lines.trim()).map(e=>({c:fromLines(e.lines),t:e.t.trim()})),tip:c.tip.trim()};
    const a=c.a.map(x=>x.trim()).filter(Boolean);if(c.q.trim()&&a.length>=2)o.check={q:c.q.trim(),a,x:c.x.trim()};return o}),
  readings:(D.readings||[]).map(r=>({id:r.id,title:r.title.trim(),text:r.text.trim(),qs:r.qs.map(q=>({q:q.q.trim(),a:q.a.map(s=>s.trim()),x:q.x.trim()}))}))}}
function itemErrs(it){const ch=parseChunks(fromLines(it.lines)),e=chunkErrors(ch);if(!it.t.trim())e.push('해석이 비어 있어요.');if(!it.q.trim())e.push('질문이 비어 있어요.');
  if(it.a.some(s=>!s.trim()))e.push('정답과 오답 3개를 모두 채워 주세요.');else if(new Set(it.a.map(s=>s.trim())).size<4)e.push('보기 4개가 서로 달라야 해요.');return e}
function lsErrs(c){const e=[];if(!c.title.trim())e.push('제목이 비어 있어요.');if(!c.body.trim())e.push('설명이 비어 있어요.');
  c.ex.forEach((x,j)=>{if(!x.lines.trim())return;const er=chunkErrors(parseChunks(fromLines(x.lines)));if(er.length)e.push(`예문 ${j+1}: ${er[0]}`);if(!x.t.trim())e.push(`예문 ${j+1}의 해석이 비어 있어요.`)});
  const a=c.a.map(x=>x.trim()).filter(Boolean);if(c.q.trim()&&a.length<2)e.push('확인 문제에는 정답과 오답이 1개 이상 있어야 해요.');if(c.q.trim()&&c.a[0].trim()==='')e.push('확인 문제의 정답이 비어 있어요.');if(new Set(a).size<a.length)e.push('확인 문제 보기가 서로 달라야 해요.');return e}
function rdErrs(r){const e=[];if(!r.title.trim())e.push('제목이 비어 있어요.');if(!r.text.trim())e.push('지문이 비어 있어요.');
  if((r.text.match(/\{\{/g)||[]).length!==(r.text.match(/\}\}/g)||[]).length)e.push('밑줄 표시 {{ }}의 짝이 맞지 않아요.');
  if(!r.qs.length)e.push('문제가 하나 이상 있어야 해요.');
  r.qs.forEach((q,j)=>{if(!q.q.trim())e.push(`${j+1}번 문제의 질문이 비어 있어요.`);if(q.a.some(s=>!s.trim()))e.push(`${j+1}번 문제의 보기 4개를 모두 채워 주세요.`);else if(new Set(q.a.map(s=>s.trim())).size<4)e.push(`${j+1}번 문제의 보기가 서로 달라야 해요.`)});return e}
function wordErrs(){const ls=D.words.split('\n').map(s=>s.trim()).filter(Boolean),e=[],seen=new Set();
  ls.forEach((s,i)=>{const w=parseWord(s);if(!w||!w.w||!w.m)e.push(`${i+1}번째 줄: "단어 = 뜻" 형식이 아니에요.`);else{if(seen.has(w.w))e.push(`"${w.w}"가 두 번 있어요.`);seen.add(w.w)}});
  if(ls.length<24)e.push(`어휘가 ${ls.length}개예요. 짝 맞추기 4판을 위해 24개 이상 넣어 주세요.`);return{n:ls.length,e}}

async function loadLevel(n,fromServer){openR=null;openL=null;lv=n;open=null;msg='';
  let draft=null;try{draft=JSON.parse(localStorage.getItem(dkey(n))||'null')}catch(e){}
  if(draft&&!fromServer){D=draft;if(!D.readings||!D.lessons){try{const r=await fetch(`data/level${pad(n)}.json?v=${Date.now()}`);const f=fromFile(await r.json());if(!D.readings)D.readings=f.readings;if(!D.lessons)D.lessons=f.lessons}catch(e){D.readings=D.readings||[];D.lessons=D.lessons||[]}}dirty=true;msg='편집하던 임시 저장본을 불러왔어요. 아직 GitHub에 올리지 않았다면 내려받아 올려 주세요.';render();return}
  try{const r=await fetch(`data/level${pad(n)}.json?v=${Date.now()}`);if(!r.ok)throw 0;D=fromFile(await r.json());dirty=false}
  catch(e){D={title:'',goal:'',tip:'',words:'',items:[],readings:[],lessons:[]};dirty=false;msg=`새 단계(${n}단계)예요. 내용을 채운 뒤 파일 내려받기로 level${pad(n)}.json을 받아 GitHub의 data 폴더에 올리면 학생 화면에 ${n}단계가 자동으로 나타나요. (앞 번호 단계가 모두 있어야 해요)`}
  if(fromServer)try{localStorage.removeItem(dkey(n))}catch(e){}
  render()}
function touch(){dirty=true;clearTimeout(tm);tm=setTimeout(()=>{try{localStorage.setItem(dkey(lv),JSON.stringify(D))}catch(e){}},400);const s=$('#st');if(s)s.textContent='변경됨 · 이 브라우저에 임시 저장 중'}

function focusKey(el){if(!el||!el.dataset)return null;const d=el.dataset;if(el.id)return '#'+el.id;if(d.f)return `[data-f="${d.f}"]`;if(d.l!==undefined)return d.lk?`[data-l="${d.l}"][data-lk="${d.lk}"]`:d.la!==undefined?`[data-l="${d.l}"][data-la="${d.la}"]`:`[data-l="${d.l}"][data-j="${d.j}"][data-ek="${d.ek}"]`;if(d.r!==undefined)return d.rk?`[data-r="${d.r}"][data-rk="${d.rk}"]`:d.qa!==undefined?`[data-r="${d.r}"][data-j="${d.j}"][data-qa="${d.qa}"]`:`[data-r="${d.r}"][data-j="${d.j}"][data-qk="${d.qk}"]`;if(d.i!==undefined)return d.a!==undefined?`[data-i="${d.i}"][data-a="${d.a}"]`:`[data-i="${d.i}"][data-k="${d.k}"]`;return null}
function render(){const fk=focusKey(document.activeElement),fe=document.activeElement,ss=fe&&fe.selectionStart,se=fe&&fe.selectionEnd;_render();if(fk){const n=document.querySelector(fk);if(n&&n.focus){n.focus({preventScroll:true});try{if(ss!=null)n.setSelectionRange(ss,se)}catch(e){}}}}
function _render(){const a=$('#app'),y=window.scrollY,we=wordErrs(),bad=D.items.map(itemErrs),nb=bad.filter(e=>e.length).length,nr=(D.readings||[]).filter(r=>rdErrs(r).length).length,nl=(D.lessons||[]).filter(c=>lsErrs(c).length).length;
  a.innerHTML=`<h1>문장·어휘 편집</h1>
<details ${D.items.length?'':'open'} style="margin-top:0"><summary>편집 방법 보기</summary><div class="card" style="margin-bottom:10px"><ol style="margin:0;padding-left:1.2em">
<li>위에서 단계를 고르고 단계 정보, 어휘, 문장을 고칩니다. 고치는 동안 이 브라우저에 자동으로 임시 저장돼요.</li>
<li><b>파일 내려받기</b>를 누르면 <code>level${pad(lv)}.json</code> 파일이 내려받아집니다.</li>
<li>GitHub 저장소의 <code>data</code> 폴더 → <b>Add file → Upload files</b> → 내려받은 파일을 끌어 놓기 → <b>Commit changes</b>. 같은 이름의 파일이 새 내용으로 바뀝니다.</li>
<li>1~2분 뒤 학생 화면을 새로고침하면 반영돼요.</li></ol>
<p class="sub" style="margin:10px 0 0">문장 구조는 한 줄에 덩어리 하나씩 <code>성분: 영어 = 뜻</code> 형식으로 씁니다. 성분은 ${Object.keys(ROLES).map(r=>`<code>${r}</code>`).join(' ')} 중 하나예요. 문장마다 붙은 번호(id)는 학생 기록과 연결되므로 문장을 지우면 그 문장의 기록도 사라집니다. 학기 중에는 지우기보다 고치기를 권해요.</p></div></details>
<div class="bar2"><div class="row" style="justify-content:space-between"><div class="row"><label for="lv" style="margin:0">단계</label><select id="lv" style="width:auto">${Array.from({length:Math.max(N,lv)},(_,i)=>`<option value="${i+1}" ${i+1===lv?'selected':''}>${i+1}단계${i+1>N?' (새 단계)':''}</option>`).join('')}<option value="${Math.max(N,lv)+1}">+ 새 단계 만들기 (${Math.max(N,lv)+1}단계)</option></select>
<span id="st" class="sub" style="margin:0">${dirty?'변경됨 · 이 브라우저에 임시 저장 중':'저장된 파일과 같음'}</span></div>
<div class="row"><button class="btn sm pri" data-act="dl">파일 내려받기</button><button class="btn sm" data-act="copy">JSON 복사</button><label class="btn sm" style="margin:0">파일 열기<input id="up" type="file" accept=".json,application/json" hidden></label><button class="btn sm" data-act="reset">되돌리기</button></div></div>
${msg?`<p class="sub" style="margin:8px 0 0">${esc(msg)}</p>`:''}${nb||nr||nl||we.e.length?`<p class="err" style="margin:8px 0 0">확인이 필요한 곳: ${nl?`개념 카드 ${nl}장, `:''}문장 ${nb}개${nr?`, 독해 지문 ${nr}개`:''}${we.e.length?`, 어휘 ${we.e.length}건`:''}</p>`:''}</div>
<h2 style="margin-top:0">단계 정보</h2><div class="card">
<label for="t" style="margin-top:0">단계 이름</label><input id="t" type="text" data-f="title" value="${esc(D.title)}">
<label for="g">학습 목표</label><input id="g" type="text" data-f="goal" value="${esc(D.goal)}">
<label for="p">읽기 요령</label><textarea id="p" rows="3" data-f="tip">${esc(D.tip)}</textarea></div>
<div class="row" style="justify-content:space-between;margin-top:28px"><h2 style="margin:0">개념 카드 <span class="sub" style="font-size:15px;font-weight:400">· ${(D.lessons||[]).length}장 (구문 문장 연습 전에 보는 설명)</span></h2><button class="btn sm" data-act="addL">+ 새 카드 추가</button></div>
<p class="sub" style="margin:6px 0 0">설명에서 <code>**굵게**</code>로 강조하고, 줄 앞에 <code>- </code>를 쓰면 목록이 됩니다. 확인 문제는 보기 2개(OX형)~4개까지 쓸 수 있어요.</p>
<div>${(D.lessons||[]).map((c,i)=>lcard(c,i,lsErrs(c))).join('')}</div>
<h2>어휘 <span class="sub" style="font-size:15px;font-weight:400">· ${we.n}개 (권장 40~50개)</span></h2><div class="card">
<label for="w" style="margin-top:0">한 줄에 하나씩 <code>단어 = 뜻</code></label><textarea id="w" class="mono" rows="12" data-f="words">${esc(D.words)}</textarea>
${we.e.length?`<ul class="err" style="margin:8px 0 0">${we.e.slice(0,8).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}</div>
<div class="row" style="justify-content:space-between;margin-top:28px"><h2 style="margin:0">문장 <span class="sub" style="font-size:15px;font-weight:400">· ${D.items.length}개 (권장 30개)</span></h2><button class="btn sm" data-act="add">+ 새 문장 추가</button></div>
<div>${D.items.map((it,i)=>card(it,i,bad[i])).join('')}</div>
<div class="row" style="margin-top:12px"><button class="btn" data-act="add">+ 새 문장 추가</button></div>
<div class="row" style="justify-content:space-between;margin-top:32px"><h2 style="margin:0">독해 지문 <span class="sub" style="font-size:15px;font-weight:400">· ${(D.readings||[]).length}개 (권장 3개, 지문당 3문제)</span></h2><button class="btn sm" data-act="addR">+ 새 지문 추가</button></div>
<p class="sub" style="margin:6px 0 0">밑줄을 칠 문장은 <code>{{</code>와 <code>}}</code>로 감싸세요. 예: <code>{{He looked happy.}}</code> 학생은 지문마다 3문제 중 2문제 이상 맞히면 통과합니다.</p>
<div>${(D.readings||[]).map((r,i)=>rcard(r,i,rdErrs(r))).join('')}</div>`;
  window.scrollTo({top:y})}
function lcard(c,i,e){const isOpen=openL===c.id;
  return `<div class="ed${isOpen?' open':''}${e.length?' bad':''}" id="ls-${esc(c.id)}"><button class="top" data-act="toggleL" data-id="${esc(c.id)}"><span class="num">${i+1}</span><span class="s" style="font-family:inherit;font-size:16px;font-weight:600">${esc(c.title||'(새 카드)')}</span>${e.length?'<span class="pill r">확인 필요</span>':''}<span class="sub" style="margin:0;font-size:12px">${esc(c.id)} · 예문 ${c.ex.length}</span></button>
${isOpen?`<div class="body"><label>제목</label><input type="text" data-l="${i}" data-lk="title" value="${esc(c.title)}">
<label>설명</label><textarea rows="6" data-l="${i}" data-lk="body">${esc(c.body)}</textarea>
${c.ex.map((x,j)=>{const xs=parseChunks(fromLines(x.lines));return `<div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between"><p class="lab" style="margin:0">예문 ${j+1}</p><button class="btn sm" data-act="delLE" data-l="${i}" data-j="${j}" style="color:var(--red)">예문 삭제</button></div>${xs.length>1?ann(xs,{ko:true}):''}
<label>구조 (한 줄에 <code>성분: 영어 = 뜻</code>)</label><textarea class="mono" rows="${Math.max(3,xs.length+1)}" data-l="${i}" data-j="${j}" data-ek="lines">${esc(x.lines)}</textarea>
<label>해석</label><input type="text" data-l="${i}" data-j="${j}" data-ek="t" value="${esc(x.t)}"></div>`}).join('')}
<div class="row" style="margin-top:10px"><button class="btn sm" data-act="addLE" data-l="${i}">+ 예문 추가</button></div>
<label>자주 하는 실수</label><input type="text" data-l="${i}" data-lk="tip" value="${esc(c.tip)}">
<label>확인 문제</label><input type="text" data-l="${i}" data-lk="q" value="${esc(c.q)}">
<div class="g2"><div><label>정답</label><input type="text" data-l="${i}" data-la="0" value="${esc(c.a[0])}"></div>${[1,2,3].map(k=>`<div><label>오답 ${k}${k>1?' (선택)':''}</label><input type="text" data-l="${i}" data-la="${k}" value="${esc(c.a[k])}"></div>`).join('')}</div>
<label>해설</label><input type="text" data-l="${i}" data-lk="x" value="${esc(c.x)}">
${e.length?`<ul class="err">${e.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
<div class="row" style="margin-top:12px"><button class="btn sm" data-act="upL" data-i="${i}" ${i?'':'disabled'}>↑ 위로</button><button class="btn sm" data-act="downL" data-i="${i}" ${i<D.lessons.length-1?'':'disabled'}>↓ 아래로</button><button class="btn sm" data-act="delL" data-i="${i}" style="color:var(--red)">카드 삭제</button><button class="btn sm" data-act="toggleL" data-id="${esc(c.id)}">접기</button></div></div>`:''}</div>`}
function rcard(r,i,e){const isOpen=openR===r.id;
  return `<div class="ed${isOpen?' open':''}${e.length?' bad':''}" id="rd-${esc(r.id)}"><button class="top" data-act="toggleR" data-id="${esc(r.id)}"><span class="num">${i+1}</span><span class="s">${esc(r.title||'(새 지문)')}</span>${e.length?'<span class="pill r">확인 필요</span>':''}<span class="sub" style="margin:0;font-size:12px">${esc(r.id)} · ${r.qs.length}문제</span></button>
${isOpen?`<div class="body"><label>제목 (영어)</label><input type="text" data-r="${i}" data-rk="title" value="${esc(r.title)}">
<label>지문 (밑줄 문장은 {{ }}로 감싸기)</label><textarea rows="8" data-r="${i}" data-rk="text" style="font-family:Newsreader,serif;font-size:18px">${esc(r.text)}</textarea>
${r.qs.map((q,j)=>`<div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between"><p class="lab" style="margin:0">문제 ${j+1}</p><button class="btn sm" data-act="delQ" data-r="${i}" data-j="${j}" style="color:var(--red)">문제 삭제</button></div>
<label>질문</label><input type="text" data-r="${i}" data-j="${j}" data-qk="q" value="${esc(q.q)}">
<div class="g2"><div><label>정답</label><input type="text" data-r="${i}" data-j="${j}" data-qa="0" value="${esc(q.a[0])}"></div>${[1,2,3].map(k=>`<div><label>오답 ${k}</label><input type="text" data-r="${i}" data-j="${j}" data-qa="${k}" value="${esc(q.a[k])}"></div>`).join('')}</div>
<label>해설</label><textarea rows="2" data-r="${i}" data-j="${j}" data-qk="x">${esc(q.x)}</textarea></div>`).join('')}
${e.length?`<ul class="err">${e.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
<div class="row" style="margin-top:12px"><button class="btn sm" data-act="addQ" data-r="${i}">+ 문제 추가</button><button class="btn sm" data-act="upR" data-i="${i}" ${i?'':'disabled'}>↑ 위로</button><button class="btn sm" data-act="downR" data-i="${i}" ${i<D.readings.length-1?'':'disabled'}>↓ 아래로</button><button class="btn sm" data-act="delR" data-i="${i}" style="color:var(--red)">지문 삭제</button><button class="btn sm" data-act="toggleR" data-id="${esc(r.id)}">접기</button></div></div>`:''}</div>`}
function card(it,i,e){const ch=parseChunks(fromLines(it.lines)),isOpen=open===it.id;
  return `<div class="ed${isOpen?' open':''}${e.length?' bad':''}" id="ed-${esc(it.id)}"><button class="top" data-act="toggle" data-id="${esc(it.id)}"><span class="num">${i+1}</span><span class="s">${esc(ch.length?sentence(ch):'(새 문장)')}</span>${e.length?'<span class="pill r">확인 필요</span>':''}<span class="sub" style="margin:0;font-size:12px">${esc(it.id)}</span></button>
${isOpen?`<div class="body">${ch.length?ann(ch,{ko:true}):''}
<label>문장 구조 (한 줄에 덩어리 하나: <code>성분: 영어 = 뜻</code>)</label><textarea class="mono" rows="${Math.max(3,ch.length+1)}" data-i="${i}" data-k="lines">${esc(it.lines)}</textarea>
<label>전체 해석</label><input type="text" data-i="${i}" data-k="t" value="${esc(it.t)}">
<label>구조 확인 질문</label><input type="text" data-i="${i}" data-k="q" value="${esc(it.q)}">
<div class="g2"><div><label>정답</label><input type="text" data-i="${i}" data-a="0" value="${esc(it.a[0])}"></div>${[1,2,3].map(j=>`<div><label>오답 ${j}</label><input type="text" data-i="${i}" data-a="${j}" value="${esc(it.a[j])}"></div>`).join('')}</div>
<label>해설</label><textarea rows="2" data-i="${i}" data-k="x">${esc(it.x)}</textarea>
${e.length?`<ul class="err">${e.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
<div class="row" style="margin-top:12px"><button class="btn sm" data-act="up" data-i="${i}" ${i?'':'disabled'}>↑ 위로</button><button class="btn sm" data-act="down" data-i="${i}" ${i<D.items.length-1?'':'disabled'}>↓ 아래로</button><button class="btn sm" data-act="del" data-i="${i}" style="color:var(--red)">삭제</button><button class="btn sm" data-act="toggle" data-id="${esc(it.id)}">접기</button></div></div>`:''}</div>`}

function json(){return JSON.stringify(toFile(),null,1)}
document.addEventListener('input',e=>{const t=e.target;if(!D)return;
  if(t.dataset.f){D[t.dataset.f]=t.value;touch();return}
  if(t.dataset.l!==undefined){const c=D.lessons[+t.dataset.l];if(t.dataset.lk)c[t.dataset.lk]=t.value;else if(t.dataset.la!==undefined)c.a[+t.dataset.la]=t.value;else c.ex[+t.dataset.j][t.dataset.ek]=t.value;touch();return}
  if(t.dataset.r!==undefined){const r=D.readings[+t.dataset.r];if(t.dataset.rk)r[t.dataset.rk]=t.value;else{const q=r.qs[+t.dataset.j];if(t.dataset.qa!==undefined)q.a[+t.dataset.qa]=t.value;else q[t.dataset.qk]=t.value}touch();return}
  if(t.dataset.i!==undefined){const it=D.items[+t.dataset.i];if(t.dataset.a!==undefined)it.a[+t.dataset.a]=t.value;else it[t.dataset.k]=t.value;touch()}});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='lv'){loadLevel(+t.value);return}
  if(t.id==='up'&&t.files[0]){const r=new FileReader();r.onload=()=>{try{D=fromFile(JSON.parse(r.result));touch();msg=`"${t.files[0].name}" 파일을 불러왔어요.`;render()}catch(x){msg='JSON 파일을 읽을 수 없어요.';render()}};r.readAsText(t.files[0])}
  if(t.dataset.i!==undefined||t.dataset.f||t.dataset.r!==undefined||t.dataset.l!==undefined)setTimeout(render,0)});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const a=b.dataset.act,i=+b.dataset.i;
  if(a==='toggle'){open=open===b.dataset.id?null:b.dataset.id;render();const el=document.getElementById('ed-'+b.dataset.id);if(el&&open)el.scrollIntoView({block:'start',behavior:'smooth'});return}
  if(a==='add'){const mx=D.items.reduce((m,it)=>Math.max(m,parseInt(String(it.id).replace(/\D/g,''))||0),0);const id='s'+pad(mx+1);
    D.items.push({id,lines:'S: \nV: ',t:'',q:'',a:['','','',''],x:''});open=id;touch();render();document.getElementById('ed-'+id).scrollIntoView({block:'start'});return}
  if(a==='toggleL'){openL=openL===b.dataset.id?null:b.dataset.id;render();const el=document.getElementById('ls-'+b.dataset.id);if(el&&openL)el.scrollIntoView({block:'start',behavior:'smooth'});return}
  if(a==='addL'){D.lessons=D.lessons||[];const mx=D.lessons.reduce((m,c)=>Math.max(m,parseInt(String(c.id).replace(/\D/g,''))||0),0);const id='c'+(mx+1);
    D.lessons.push({id,title:'',body:'',tip:'',ex:[{lines:'S: \nV: ',t:''}],q:'',a:['','','',''],x:''});openL=id;touch();render();document.getElementById('ls-'+id).scrollIntoView({block:'start'});return}
  if(a==='addLE'){D.lessons[+b.dataset.l].ex.push({lines:'S: \nV: ',t:''});touch();render();return}
  if(a==='delLE'){D.lessons[+b.dataset.l].ex.splice(+b.dataset.j,1);touch();render();return}
  if(a==='upL'||a==='downL'){const j=a==='upL'?i-1:i+1;[D.lessons[i],D.lessons[j]]=[D.lessons[j],D.lessons[i]];touch();render();return}
  if(a==='delL'){if(b.dataset.sure){D.lessons.splice(i,1);openL=null;touch();render()}else{b.dataset.sure='1';b.textContent='한 번 더 누르면 삭제'}return}
  if(a==='toggleR'){openR=openR===b.dataset.id?null:b.dataset.id;render();const el=document.getElementById('rd-'+b.dataset.id);if(el&&openR)el.scrollIntoView({block:'start',behavior:'smooth'});return}
  if(a==='addR'){D.readings=D.readings||[];const mx=D.readings.reduce((m,r)=>Math.max(m,parseInt(String(r.id).replace(/\D/g,''))||0),0);const id='r'+(mx+1);
    D.readings.push({id,title:'',text:'',qs:[0,1,2].map(()=>({q:'',a:['','','',''],x:''}))});openR=id;touch();render();document.getElementById('rd-'+id).scrollIntoView({block:'start'});return}
  if(a==='addQ'){D.readings[+b.dataset.r].qs.push({q:'',a:['','','',''],x:''});touch();render();return}
  if(a==='delQ'){if(b.dataset.sure){D.readings[+b.dataset.r].qs.splice(+b.dataset.j,1);touch();render()}else{b.dataset.sure='1';b.textContent='한 번 더 누르면 삭제'}return}
  if(a==='upR'||a==='downR'){const j=a==='upR'?i-1:i+1;[D.readings[i],D.readings[j]]=[D.readings[j],D.readings[i]];touch();render();return}
  if(a==='delR'){if(b.dataset.sure){D.readings.splice(i,1);openR=null;touch();render()}else{b.dataset.sure='1';b.textContent='한 번 더 누르면 삭제'}return}
  if(a==='up'||a==='down'){const j=a==='up'?i-1:i+1;[D.items[i],D.items[j]]=[D.items[j],D.items[i]];touch();render();return}
  if(a==='del'){if(b.dataset.sure){D.items.splice(i,1);open=null;touch();render()}else{b.dataset.sure='1';b.textContent='한 번 더 누르면 삭제'}return}
  if(a==='reset'){if(b.dataset.sure){loadLevel(lv,true)}else{b.dataset.sure='1';b.textContent='편집 내용을 버릴까요? 한 번 더'}return}
  if(a==='dl'){const blob=new Blob([json()],{type:'application/json'}),l=document.createElement('a');l.href=URL.createObjectURL(blob);l.download=`level${pad(lv)}.json`;document.body.appendChild(l);l.click();l.remove();
    dirty=false;try{localStorage.removeItem(dkey(lv))}catch(x){}msg=`level${pad(lv)}.json 파일을 내려받았어요. GitHub의 data 폴더에 올리면 반영됩니다. (파일 열기로 언제든 다시 불러와 고칠 수 있어요.)`;render();return}
  if(a==='copy'){try{await navigator.clipboard.writeText(json());msg='JSON을 복사했어요. GitHub에서 파일 편집(연필) 화면에 붙여 넣어도 됩니다.'}catch(x){msg='복사하지 못했어요. 파일 내려받기를 이용하세요.'}render()}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
(async()=>{try{N=(await G.loadLevels()).length}catch(e){}loadLevel(1)})();
}
