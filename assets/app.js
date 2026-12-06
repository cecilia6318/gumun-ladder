// 구문 사다리 — 학생용 앱
{
const {ROLES,RORDER,esc,shuf,ann,legend,speak,summary,apiGet,apiPost}=G;
let API=G.allServers()[0]||'';
const PASS=10,NQ=12,PRAC_MIN=8,RETRY=4;
const STAGES=[
 {k:'slides',t:'단어 카드',d:'카드를 모두 넘겨 보기'},
 {k:'meaning',t:'뜻 맞추기',d:'20문제 중 16개 이상',n:20,pass:16,types:['m']},
 {k:'spelling',t:'단어 고르기',d:'15문제 중 12개 이상',n:15,pass:12,types:['w']},
 {k:'match',t:'짝 맞추기',d:'4판 · 실수 8번 이하',rounds:4,size:6,maxMiss:8},
 {k:'quiz',t:'최종 퀴즈',d:'25문제 중 20개 이상',n:25,pass:20,mix:{m:13,w:12}}];
const $=s=>document.querySelector(s);
const def=()=>({id:'',name:'',placed:false,cur:0,passed:{},voc:{},prac:{},wrong:[],tests:[],need:{},syn:{},rd:{},les:{},gm:{},ans:0,cor:0,last:0});
let L=[],P=null,V='login',lvSel=0,C=null,Q=null,VQ=null,VM=null,VS=null,VR=null,RQ=null,LQ=null,warn='',syncState='',loginErr='',busy=false;
let saving=Promise.resolve(),pendingSave=false;

/* ---------- 저장 ---------- */
const lkey=id=>'gubun:'+id;
function loadLocal(id){try{return JSON.parse(localStorage.getItem(lkey(id))||'null')}catch(e){return null}}
function saveLocal(){try{localStorage.setItem(lkey(P.id),JSON.stringify(P));localStorage.setItem('gubun:last',JSON.stringify({id:P.id,name:P.name}))}catch(e){}}
const p2=n=>String(n).padStart(2,'0');
const dayKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
function logAct(kind,lv){try{const now=Date.now();P.log=P.log||{};const k=dayKey(now),e=P.log[k]=P.log[k]||{};e[kind]=(e[kind]||0)+1;
  if(lv!=null){e.lv=e.lv||[];if(!e.lv.includes(lv+1))e.lv.push(lv+1)}
  const gap=now-(+P.la||0);e.sec=(e.sec||0)+(gap>0&&gap<10*60e3?Math.round(gap/1000):60);P.la=now;
  const ks=Object.keys(P.log).sort();while(ks.length>180)delete P.log[ks.shift()]}catch(x){}}
function save(){P.last=Date.now();saveLocal();if(!API)return;
  if(pendingSave)return;pendingSave=true;
  saving=saving.then(async()=>{pendingSave=false;setSync('저장 중…');
    const body={action:'save',id:P.id,name:P.name,summary:summary(P,L),data:JSON.parse(JSON.stringify(P))};
    for(let t=0;t<2;t++){try{const r=await apiPost(body,API);if(r&&r.ok){setSync('저장됨 ✓');return}
        if(r&&r.error==='name_mismatch'){setSync('저장 실패: 학번과 이름이 맞지 않아요',1);return}throw new Error(r&&r.error)}
      catch(e){if(t)setSync('저장 실패 · 다음 활동 때 다시 저장해요',1);else await new Promise(r=>setTimeout(r,1500))}}})}
function setSync(t,bad){syncState=t;const el=$('#sync');if(el){el.textContent=t;el.className='sync'+(bad?' bad':'')}}

/* ---------- 공통 ---------- */
const roleSet=lv=>{const s=new Set(['S','V','O','C','M']);L[lv].items.forEach(it=>it.ch.forEach(c=>{if(ROLES[c.r])s.add(c.r)}));return RORDER.filter(r=>s.has(r))};
const pracIds=lv=>P.prac[lv]||[];
const wkey=(lv,id)=>lv+':'+id;
const itemById=(lv,id)=>L[lv]&&L[lv].items.find(it=>it.id===id);
const skipped=lv=>P.passed[lv]==='place'||P.passed[lv]==='pick';
const curSel=()=>Math.min(L.length-1,(P.sel!=null&&P.sel<=P.cur)?P.sel:P.cur);
const vocabDone=lv=>skipped(lv)||!!(P.voc[lv]&&P.voc[lv].quiz);
const stageDone=(lv,s)=>!!(P.voc[lv]&&P.voc[lv][STAGES[s].k]);
const stageOpen=(lv,s)=>skipped(lv)||s===0||stageDone(lv,s-1);
const RD=lv=>L[lv].readings||[];
const rdRec=(lv,id)=>(P.rd[lv]||{})[id];
const rdOk=(lv,id)=>!!(rdRec(lv,id)&&rdRec(lv,id).ok);
const readingDone=lv=>RD(lv).every(r=>rdOk(lv,r.id));
const synDone=lv=>!!P.syn[lv]||!!P.passed[lv];
function tryPass(lv){if(P.passed[lv]!=='test'&&P.syn[lv]&&readingDone(lv)){P.passed[lv]='test';if(lv+1<L.length){P.cur=Math.max(P.cur,lv+1);if(P.sel==null||P.sel===lv)P.sel=lv+1}return true}return false}
const RD_PASS=n=>Math.ceil(n*2/3);
const LSN=lv=>L[lv].lessons||[];
const lessonDone=lv=>!LSN(lv).length||!!(P.les||{})[lv]||synDone(lv)||pracIds(lv).length>0;
const nextStage=lv=>{for(let s=0;s<STAGES.length;s++)if(!stageDone(lv,s))return s;return -1};

function nav(){const n=$('#nav');if(!P){n.innerHTML='';return}
  const it=[['home','학습'],['review','오답노트'+(P.wrong.length?' '+P.wrong.length:'')]];
  const on=v=>V===v||(v==='home'&&!['review','pick'].includes(V));
  n.innerHTML=it.map(([v,t])=>`<button class="nb${on(v)?' on':''}" data-act="${v}">${esc(t)}</button>`).join('')+`<button class="nb${V==='pick'?' on':''}" data-act="pickView">단계 다시 선택</button>`+
   `<span class="who">${esc(P.name)} · ${esc(P.id)}</span><button class="nb" data-act="logout">나가기</button>`+(API?`<span id="sync" class="sync">${esc(syncState)}</span>`:'')}
const VIEWS={};
function render(keep){nav();if(V!=='game'&&typeof gStop==='function')gStop();const y=window.scrollY;const f=VIEWS[V]||VIEWS.home;
  $('#app').innerHTML=(warn&&!['card','test','vq','match','slides','read','lesson','game'].includes(V)?`<div class="note">${esc(warn)}</div>`:'')+f();
  window.scrollTo({top:keep?y:0})}
const rr=()=>render(true);

/* ---------- 로그인 ---------- */
VIEWS.login=()=>{let last=null;try{last=JSON.parse(localStorage.getItem('gubun:last')||'null')}catch(e){}
  return `<div class="card pop"><h1>구문 사다리</h1><p class="sub">이름과 학번을 입력하고 시작하세요. 다음에도 같은 이름과 학번으로 들어오면 이어서 학습할 수 있어요.</p>
${ann(G.parseChunks('S:Every step=한 걸음 한 걸음이|V:takes=데려간다|O:you=너를|M:higher=더 높이'),{ko:true})}
<form id="fl"><label for="nm">이름</label><input id="nm" type="text" maxlength="20" required autocomplete="off" value="${last?esc(last.name):''}">
<label for="sid">학번 (다섯 자리, 예: 10101)</label><input id="sid" type="text" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" required autocomplete="off" value="${last?esc(last.id):''}">
${loginErr?`<p class="err">${esc(loginErr)}</p>`:''}
<div class="row" style="margin-top:18px"><button class="btn pri" type="submit" ${busy?'disabled':''}>${busy?'불러오는 중…':'시작하기'}</button></div></form>
${API?'':'<p class="sub" style="margin-top:16px">※ 기록 저장 서버가 설정되지 않아 학습 기록이 이 기기에만 저장됩니다.</p>'}</div>`};
async function doLogin(name,id){loginErr='';busy=true;render();
  let local=loadLocal(id);if(local&&local.name!==name)local=null;
  API=G.serverFor(id);
  let remote=null,ok=!API;
  if(API){try{const r=await apiGet({action:'load',id,name},API);
      if(r&&r.ok){remote=r.data;ok=true}else if(r&&r.error==='name_mismatch'){busy=false;loginErr='이 학번은 다른 이름으로 등록되어 있어요. 이름을 확인하거나 선생님께 문의하세요.';render();return}
      else throw new Error(r&&r.error)}
    catch(e){warn='기록 저장 서버에 연결하지 못했어요. 지금은 이 기기에 저장하고, 연결되면 다시 저장합니다.'}}
  let p=remote&&(!local||(+remote.last||0)>=(+local.last||0))?remote:local;
  P=Object.assign(def(),p||{});P.id=id;P.name=name;busy=false;P.syn=P.syn||{};P.rd=P.rd||{};P.les=P.les||{};(P.tests||[]).forEach(t=>{if(t.ok)P.syn[t.lv]=1});
  if(!p){P.last=Date.now();save();V='placeIntro'}else{saveLocal();if(API&&ok&&local&&(!remote||(+local.last||0)>(+remote.last||0)))save();V='home'}
  render()}

/* ---------- 진단 ---------- */
VIEWS.placeIntro=()=>`<div class="card pop"><h1>${esc(P.name)}님, 어디서부터 시작할까요?</h1>
<p class="sub">진단 테스트는 ${L.length}개 단계에서 2문제씩, 모두 ${L.length*2}문제예요(약 10분). 결과에 따라 시작 단계가 정해지고, 그 아래 단계는 통과한 것으로 처리돼요. 통과 처리된 단계도 언제든 들어가 복습할 수 있어요.</p>
<div class="row"><button class="btn pri" data-act="placeStart">진단 테스트 보기</button><button class="btn" data-act="placeSkip">1단계부터 시작</button><button class="btn" data-act="pickView">직접 단계 선택</button></div></div>`;
const BANDS=[[0,2,'기초','문장의 뼈대'],[3,6,'중급','문장 성분의 확장'],[7,9,'심화','수식과 특수 구문'],[10,99,'수능','고난도 구문 해석']];
VIEWS.pick=()=>{const cs=curSel();
  return `<div class="row" style="justify-content:space-between;align-items:flex-end"><div><h1>단계 선택</h1><p class="sub" style="margin:0">단계마다 무엇을 배우는지 살펴보고 골라 보세요. 너무 쉽거나 어려우면 위쪽 '단계 다시 선택'으로 언제든 바꿀 수 있어요.</p></div>
<button class="btn" data-act="placeStart">진단평가로 정하기</button></div>
${BANDS.map(([a,b,name,sub])=>{const lvs=L.map((l,i)=>i).filter(i=>i>=a&&i<=b);if(!lvs.length)return '';
  return `<div class="sec"><span class="pill b">${name}</span><h2 style="font-size:18px">${sub} <span class="sub" style="font-size:14px;font-weight:400">· ${a+1}~${Math.min(b,L.length-1)+1}단계</span></h2></div>
<div class="pickgrid">${lvs.map(i=>{const l=L[i],ex=l.items[0],st=P.passed[i];
  return `<div class="pk${i===cs?' now':''}"><div class="row" style="justify-content:space-between;align-items:baseline"><span class="no">${i+1}</span>${i===cs?'<span class="pill b">지금 단계</span>':st==='test'?'<span class="pill g">통과 ✓</span>':st==='place'?'<span class="pill g">진단 통과</span>':st==='pick'?'<span class="pill">건너뜀</span>':''}</div>
<h3>${esc(l.title)}</h3><p class="sub" style="margin:2px 0 8px;font-size:14px">${esc(l.goal)}</p>
${(l.lessons||[]).length?`<p class="lab" style="margin:0 0 4px">배우는 내용</p><ul class="pkl">${l.lessons.map(c=>`<li>${esc(c.title)}</li>`).join('')}</ul>`:''}
${ex?`<p class="lab" style="margin:8px 0 2px">예문</p><p class="pkex">${esc(ex.en)}</p>`:''}
<p class="sub" style="margin:8px 0 10px;font-size:13px">어휘 ${l.W.length} · 개념 ${(l.lessons||[]).length}장 · 문장 ${l.items.length} · 독해 ${(l.readings||[]).length}</p>
<button class="btn ${i===cs?'':'pri'} sm" data-act="pickLevel" data-lv="${i}">${i===cs?'이 단계 이어 하기':'이 단계 선택'}</button></div>`}).join('')}</div>`}).join('')}`};

/* ---------- 홈 ---------- */
VIEWS.home=()=>{const passed=Object.values(P.passed).filter(x=>x==='test'||x==='place').length,acc=P.ans?Math.round(P.cor/P.ans*100):0,cur=curSel(),vd=vocabDone(cur),ns=nextStage(cur);
  const nx=L[cur].items.find(it=>it.id===nextId(cur))||L[cur].items[0];
  return `<h1>${esc(P.name)}님의 구문 사다리</h1><p class="sub">학번 ${esc(P.id)} · 지금 단계: ${cur+1}. ${esc(L[cur].title)}</p>
<div class="card pop">${vd&&!lessonDone(cur)?`<p class="lab">${cur+1}단계 개념 익히기 · ${LSN(cur).length}장</p><p class="qm" style="margin:4px 0 12px">${esc(L[cur].title)}</p>
<div class="row"><button class="btn pri" data-act="lesson" data-lv="${cur}">개념 익히기 시작</button><button class="btn" data-act="level" data-lv="${cur}">단계 보기</button></div>`:vd&&synDone(cur)&&!P.passed[cur]&&!readingDone(cur)?`<p class="lab">${cur+1}단계 독해 · 지문 ${RD(cur).filter(r=>rdOk(cur,r.id)).length}/${RD(cur).length} 통과</p><p class="qm" style="margin:4px 0 12px;font-family:Newsreader,serif">${esc((RD(cur).find(r=>!rdOk(cur,r.id))||RD(cur)[0]).title)}</p>
<div class="row"><button class="btn pri" data-act="readNext" data-lv="${cur}">독해 이어 하기</button><button class="btn" data-act="level" data-lv="${cur}">단계 보기</button></div>`:vd?`<p class="lab">다음에 읽을 문장 · ${cur+1}단계</p>${ann(nx.ch,{hide:true})}
<div class="row" style="margin-top:12px"><button class="btn pri" data-act="practice" data-lv="${cur}">구문 학습 이어 하기</button><button class="btn" data-act="level" data-lv="${cur}">단계 보기</button></div>`:
`<p class="lab">${cur+1}단계 어휘부터 익혀요</p><p class="qm" style="margin:4px 0 12px">${esc(STAGES[ns<0?0:ns].t)} <span class="sub" style="font-size:15px;font-weight:400">· 어휘 ${L[cur].W.length}개</span></p>
<div class="row"><button class="btn pri" data-act="stage" data-lv="${cur}" data-s="${ns<0?0:ns}">어휘 학습 이어 하기</button><button class="btn" data-act="level" data-lv="${cur}">단계 보기</button></div>`}</div>
<div class="stats"><div class="st"><b>${cur+1}<small style="font-size:14px"> / ${L.length}</small></b><span>현재 단계</span></div><div class="st"><b>${passed}</b><span>통과한 단계</span></div><div class="st"><b>${acc}%</b><span>구문 연습 정답률</span></div><div class="st"><b>${P.wrong.length}</b><span>오답노트 문장</span></div></div>
${!P.placed?`<div class="note">아직 시작 단계를 정하지 않았어요. <button class="btn sm" style="margin-left:6px" data-act="placeIntro">시작 단계 정하기</button></div>`:''}
<h2>단계</h2><div class="ladder">${L.map((l,i)=>{const lock=i>P.cur,done=!!P.passed[i],n=pracIds(i).length,vs=STAGES.filter((_,s)=>stageDone(i,s)).length,best=Math.max(0,...P.tests.filter(t=>t.lv===i).map(t=>t.s));
  const pill=done?(P.passed[i]==='pick'?'<span class="pill">건너뜀</span>':`<span class="pill g">${P.passed[i]==='place'?'진단 통과':'통과 ✓'}</span>`):lock?'<span class="pill">잠김</span>':`<span class="pill b">${!vocabDone(i)?`어휘 ${vs}/5`:!synDone(i)?`구문 학습 중${best?` · 최고 ${best}/${NQ}`:''}`:`독해 ${RD(i).filter(r=>rdOk(i,r.id)).length}/${RD(i).length}`}</span>`;
  return `<button class="lv${lock?' lock':''}${done?' done':''}${i===cur&&P.passed[i]!=='test'?' now':''}" ${lock?'disabled':`data-act="level" data-lv="${i}"`}><span class="no">${i+1}</span><span><h3>${esc(l.title)}</h3><p>${esc(l.goal)}</p><span class="bar" title="어휘 ${vs}/5 · 문장 ${n}/${l.items.length}"><i style="width:${(vs/5*0.3+Math.min(1,n/l.items.length)*0.7)*100}%"></i></span></span>${pill}</button>`}).join('')}</div>`};

/* ---------- 단계 화면 ---------- */
VIEWS.level=()=>{const lv=lvSel,l=L[lv],n=pracIds(lv).length,need=P.need[lv]||0,done=!!P.passed[lv],vd=vocabDone(lv);
  const can=vd&&n>=PRAC_MIN&&!need,why=!vd?'어휘 최종 퀴즈를 통과하면 구문 학습이 열려요.':!lessonDone(lv)?'개념 익히기를 마치면 문장 연습이 열려요.':synDone(lv)?'구문 테스트를 통과했어요. 아래 독해 지문을 모두 통과하면 다음 단계가 열려요.':n<PRAC_MIN?`문장을 ${PRAC_MIN}개 이상 학습하면 통과 테스트를 볼 수 있어요 (지금 ${n}개).`:need?`지난 테스트를 통과하지 못했어요. 문장 ${need}개를 더 학습하면 다시 도전할 수 있어요.`:`${NQ}문제 중 ${PASS}문제 이상 맞히면 통과, 다음 단계가 열려요.`;
  const tests=P.tests.filter(t=>t.lv===lv).slice(-5).reverse();
  return `<p class="lab">${lv+1}단계</p><h1>${esc(l.title)}</h1><p class="sub">${esc(l.goal)}</p>
<div class="sec"><span class="num">1</span><h2>어휘 익히기 <span class="sub" style="font-size:15px;font-weight:400">· ${l.W.length}개</span></h2></div>
<p class="sub" style="margin:4px 0 0">다섯 활동을 차례로 통과하면 구문 학습이 열려요. 통과한 활동은 언제든 다시 할 수 있어요.</p>
<div class="track">${STAGES.map((s,i)=>{const d=stageDone(lv,i),open=stageOpen(lv,i),nx=!d&&open;
  return `<button class="tk${d?' done':''}${nx?' next':''}" data-act="stage" data-lv="${lv}" data-s="${i}" ${open?'':'disabled'}><b>${i+1}. ${s.t}</b><span>${d?'통과 ✓':open?esc(s.d):'잠김'}</span></button>`}).join('')}</div>
<div class="games"><p class="lab" style="margin:0 0 6px">게임으로 놀면서 익히기 · 통과 조건 없음, 언제든 자유롭게</p><div class="grow">${gamesFor(lv).map(g=>{const best=(P.gm&&P.gm[lv]&&P.gm[lv][g])||0;return `<button class="gcard g-${g}" data-act="gStart" data-lv="${lv}" data-g="${g}"><span class="gic">${GAMES[g].ic}</span><span><b>${GAMES[g].t}</b><small>${esc(GAMES[g].d)}</small>${best?`<small class="gbest">최고 ${best}점</small>`:''}</span></button>`}).join('')}</div></div>
<div class="sec"><span class="num">2</span><h2>구문 학습</h2></div>
<div class="${vd?'':'locked'}">${LSN(lv).length?`<div class="card" style="margin-top:8px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;justify-content:space-between"><div><p class="lab" style="margin:0">먼저 · 개념 익히기</p><p style="margin:2px 0 0;font-weight:600">${LSN(lv).map(x=>esc(x.title)).slice(0,3).join(' · ')}${LSN(lv).length>3?' …':''}</p><p class="sub" style="margin:2px 0 0;font-size:14px">설명 카드 ${LSN(lv).length}장 · 카드마다 확인 문제 1개${(P.les||{})[lv]?' · <b class="o">완료 ✓</b>':''}</p></div><button class="btn ${lessonDone(lv)?'':'pri'}" data-act="lesson" data-lv="${lv}" ${vd?'':'disabled'}>${(P.les||{})[lv]||lessonDone(lv)?'개념 다시 보기':'개념 익히기 시작'}</button></div>`:''}
<div class="card" style="margin-top:8px"><p class="lab">읽기 요령</p><p style="margin:0">${esc(l.tip)}</p>${legend(roleSet(lv))}</div>
<div class="row" style="margin:18px 0"><button class="btn pri" data-act="practice" data-lv="${lv}" ${vd&&lessonDone(lv)?'':'disabled'}>${n<l.items.length?'다음 문장 학습':'복습하기 (무작위)'}</button>
<button class="btn" data-act="testStart" data-lv="${lv}" ${can?'':'disabled'}>${synDone(lv)?'구문 테스트 다시 보기':'구문 통과 테스트'}</button></div>
<p class="sub">${esc(why)}</p>
${tests.length?`<p class="lab">최근 테스트</p><p class="sub">${tests.map(t=>`${t.s}/${t.n}${t.ok?' 통과':''}`).join(' · ')}</p>`:''}
<h2>이 단계의 문장 ${n}/${l.items.length}</h2><div class="list">${l.items.map(it=>{const did=pracIds(lv).includes(it.id),w=P.wrong.includes(wkey(lv,it.id));
  return `<button class="li" data-act="practice" data-lv="${lv}" data-id="${esc(it.id)}" ${vd&&lessonDone(lv)?'':'disabled'}><span class="ck2">${did?'✓':''}</span><span class="en2">${esc(it.en)}</span>${w?'<span class="pill r">오답</span>':''}</button>`}).join('')}</div></div>
${RD(lv).length?`<div class="sec"><span class="num">3</span><h2>독해 <span class="sub" style="font-size:15px;font-weight:400">· 지문 ${RD(lv).length}개</span></h2></div>
<p class="sub" style="margin:4px 0 0">${synDone(lv)?`지문마다 ${RD_PASS(3)}문제 이상 맞히면 통과예요. ${P.passed[lv]?'':'모든 지문을 통과하면 다음 단계가 열려요.'}`:'구문 통과 테스트를 통과하면 독해가 열려요.'}</p>
<div class="list" style="margin-top:12px">${RD(lv).map((r,i)=>{const rec=rdRec(lv,r.id),open=synDone(lv);
  return `<button class="li" data-act="readStart" data-lv="${lv}" data-r="${i}" ${open?'':'disabled'} style="${open?'':'opacity:.55'}"><span class="ck2">${rec&&rec.ok?'✓':''}</span><span class="en2">${i+1}. ${esc(r.title)}</span>${rec?`<span class="pill ${rec.ok?'g':'r'}">${rec.ok?'통과':'다시 도전'} · 최고 ${rec.best}/${rec.n}</span>`:open?'<span class="pill b">시작</span>':'<span class="pill">잠김</span>'}</button>`}).join('')}</div>`:''}`};
function nextId(lv){const p=pracIds(lv),items=L[lv].items;const f=items.find(it=>!p.includes(it.id));if(f)return f.id;
  const w=items.filter(it=>P.wrong.includes(wkey(lv,it.id)));const pool=w.length?w:items;return pool[Math.random()*pool.length|0].id}

/* ---------- 어휘: 단어 카드 ---------- */
VIEWS.slides=()=>{const W=L[VS.lv].W,w=W[VS.i],all=VS.seen.size>=W.length;
  return `${vhead(VS.lv,0)}<div class="card"><p class="lab">카드를 눌러 뜻을 확인하세요 · ${VS.i+1}/${W.length} · 본 카드 ${VS.seen.size}개</p>
<button class="flash pop" data-act="flip">${VS.flip?`<span><span class="w" style="font-size:clamp(28px,5vw,40px)">${esc(w.w)}</span><br><span class="m">${esc(w.m)}</span></span>`:`<span><span class="w">${esc(w.w)}</span><span class="h">눌러서 뜻 보기</span></span>`}</button>
<div class="row" style="justify-content:space-between;margin-top:12px"><button class="btn" data-act="slide" data-d="-1" ${VS.i?'':'disabled'}>← 이전</button><button class="spk" data-act="say">🔊 발음 듣기</button><button class="btn ${VS.flip?'pri':''}" data-act="slide" data-d="1" ${VS.i<W.length-1?'':'disabled'}>다음 →</button></div>
<div class="bar" style="margin-top:14px"><i style="width:${VS.seen.size/W.length*100}%"></i></div>
<div class="row" style="margin-top:16px"><button class="btn pri" data-act="slidesDone" ${all?'':'disabled'}>${all?'단어 카드 완료':`카드를 모두 보면 완료할 수 있어요 (${W.length-VS.seen.size}개 남음)`}</button></div></div>
<details><summary>전체 단어 목록 보기</summary><table><tbody>${W.map(x=>`<tr><td style="font-family:Newsreader,serif;font-size:18px">${esc(x.w)}</td><td>${esc(x.m)}</td></tr>`).join('')}</tbody></table></details>`};
function vhead(lv,s){return `<div class="row" style="justify-content:space-between"><p class="lab" style="margin:0">${lv+1}단계 어휘 · ${s+1}. ${STAGES[s].t}</p><button class="btn sm" data-act="level" data-lv="${lv}">나가기</button></div>
<div class="steps" aria-hidden="true">${STAGES.map((_,i)=>`<span class="${i<=s?'on':''}"></span>`).join('')}</div>`}

/* ---------- 어휘: 문제형 (뜻 맞추기 / 단어 고르기 / 최종 퀴즈) ---------- */
function distract(W,k,field){const used=new Set([W[k][field]]),out=[];for(const j of shuf(W.map((_,j)=>j))){if(j===k||used.has(W[j][field]))continue;used.add(W[j][field]);out.push(j);if(out.length===3)break}return shuf([k,...out])}
function startVQ(lv,s){const st=STAGES[s],W=L[lv].W;let types=[];
  if(st.mix){for(const t in st.mix)for(let i=0;i<st.mix[t];i++)types.push(t);types=shuf(types)}else types=Array(st.n).fill(st.types[0]);
  const n=Math.min(types.length,W.length);const ks=shuf(W.map((_,i)=>i)).slice(0,n);
  const pass=Math.ceil(st.pass*n/st.n);
  VQ={lv,s,pos:0,score:0,pass,list:ks.map((k,i)=>({t:types[i],k,o:types[i]==='s'?null:distract(W,k,types[i]==='m'?'m':'w'),ans:null,ok:null}))};V='vq';render()}
const norm=s=>String(s||'').toLowerCase().replace(/[’`]/g,"'").replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim();
function hintOf(w){return w.split('').map((c,i)=>i===0?c:/[a-z]/i.test(c)?'_':c===' '?'\u00a0\u00a0':c).join('')}
VIEWS.vq=()=>{const W=L[VQ.lv].W,q=VQ.list[VQ.pos],w=W[q.k],done=q.ans!==null,n=VQ.list.length;let body='';
  if(q.t==='m')body=`<p class="lab">알맞은 뜻을 고르세요</p><div class="qw">${esc(w.w)} <button class="spk" data-act="sayw" data-w="${esc(w.w)}" aria-label="발음 듣기">🔊</button></div>
<div class="opts two">${q.o.map(j=>`<button class="opt${done?(j===q.k?' ok':j===q.ans?' no':''):''}" data-act="vAns" data-j="${j}" ${done?'disabled':''}>${esc(W[j].m)}</button>`).join('')}</div>`;
  else if(q.t==='w')body=`<p class="lab">뜻에 알맞은 단어를 고르세요</p><div class="qm">${esc(w.m)}</div>
<div class="opts two">${q.o.map(j=>`<button class="opt${done?(j===q.k?' ok':j===q.ans?' no':''):''}" data-act="vAns" data-j="${j}" ${done?'disabled':''} style="font-family:Newsreader,serif;font-size:20px">${esc(W[j].w)}</button>`).join('')}</div>`;
  else body=`<p class="lab">뜻을 보고 영어 단어를 쓰세요</p><div class="qm">${esc(w.m)}</div><p class="hint" aria-label="${w.w.length}글자, ${esc(w.w[0])}로 시작">${esc(hintOf(w.w))}</p>
<form id="fsp"><input id="sp" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" ${done?'disabled':''} value="${done?esc(q.ans):''}" aria-label="영어 단어"><div class="row" style="margin-top:10px">${done?'':'<button class="btn pri" type="submit">확인</button>'}</div></form>
${done&&!q.ok?`<div class="ex">정답: <b style="font-family:Newsreader,serif;font-size:20px">${esc(w.w)}</b></div>`:''}`;
  return `${vhead(VQ.lv,VQ.s)}<div class="row" style="justify-content:space-between"><p class="lab" style="margin:0">${VQ.pos+1}/${n} · 통과 기준 ${VQ.pass}개</p><span class="pill b">맞힌 문제 ${VQ.score}</span></div>
<div class="card" style="margin-top:8px">${body}${done?`<div class="row" style="margin-top:10px"><b class="${q.ok?'o':'x'}">${q.ok?'정답':'오답'}</b><button class="btn pri" data-act="vNext" id="vnext">${VQ.pos+1<n?'다음 문제':'결과 보기'}</button></div>`:''}</div>`};
function vGrade(ok,ans){const q=VQ.list[VQ.pos];q.ans=ans;q.ok=ok;if(ok)VQ.score++;rr();const b=$('#vnext');if(b)b.focus({preventScroll:true})}
function vEnd(){const ok=VQ.score>=VQ.pass,st=STAGES[VQ.s];logAct('v',VQ.lv);if(ok)markStage(VQ.lv,VQ.s);else save();
  VR={lv:VQ.lv,s:VQ.s,ok,line:`${VQ.score} / ${VQ.list.length}`,msg:ok?'통과!':`통과 기준은 ${VQ.pass}개예요. 새 문제로 다시 도전해요.`,wrong:VQ.list.filter(q=>!q.ok).map(q=>L[VQ.lv].W[q.k])};V='vres';render()}
function markStage(lv,s){P.voc[lv]=P.voc[lv]||{};P.voc[lv][STAGES[s].k]=Date.now();save()}
VIEWS.vres=()=>{const r=VR,last=r.s===STAGES.length-1;
  return `<div class="card pop" style="text-align:center"><p class="lab">${r.lv+1}단계 어휘 · ${STAGES[r.s].t}</p><div class="big" style="color:var(${r.ok?'--ok':'--red'})">${esc(r.line)}</div>
<h1 style="margin-top:12px">${r.ok?(last?'어휘 통과! 이제 구문 학습이 열렸어요':'통과! 다음 활동으로 가요'):'조금만 더 익혀요'}</h1><p class="sub">${esc(r.ok?'':r.msg)}</p>
<div class="row" style="justify-content:center">${r.ok?(last?`<button class="btn pri" data-act="practice" data-lv="${r.lv}">구문 학습 시작</button>`:`<button class="btn pri" data-act="stage" data-lv="${r.lv}" data-s="${r.s+1}">${STAGES[r.s+1].t}</button>`):`<button class="btn pri" data-act="stage" data-lv="${r.lv}" data-s="${r.s}">다시 도전</button><button class="btn" data-act="stage" data-lv="${r.lv}" data-s="0">단어 카드 복습</button>`}<button class="btn" data-act="level" data-lv="${r.lv}">단계로</button></div></div>
${r.wrong&&r.wrong.length?`<h2>틀린 단어</h2><table><tbody>${r.wrong.map(x=>`<tr><td style="font-family:Newsreader,serif;font-size:18px">${esc(x.w)}</td><td>${esc(x.m)}</td></tr>`).join('')}</tbody></table>`:''}`};

/* ---------- 어휘: 짝 맞추기 ---------- */
function startMatch(lv){const st=STAGES[3],W=L[lv].W,size=st.size,rounds=Math.max(1,Math.min(st.rounds,Math.floor(W.length/size)));
  const ks=shuf(W.map((_,i)=>i)).slice(0,rounds*size);VM={lv,rounds:Array.from({length:rounds},(_,r)=>ks.slice(r*size,r*size+size)),r:0,miss:0,sel:null,gone:new Set(),bad:null};newRound();V='match';render()}
function newRound(){const ks=VM.rounds[VM.r];VM.Lc=shuf(ks);VM.Rc=shuf(ks);VM.gone=new Set();VM.sel=null;VM.bad=null}
VIEWS.match=()=>{const W=L[VM.lv].W,mx=STAGES[3].maxMiss;
  return `${vhead(VM.lv,3)}<div class="row" style="justify-content:space-between"><p class="lab" style="margin:0">${VM.r+1}/${VM.rounds.length}판 · 단어와 뜻을 차례로 눌러 짝을 지으세요</p><span class="pill ${VM.miss>mx?'r':'b'}">실수 ${VM.miss} / 최대 ${mx}</span></div>
<div class="mgrid"><div class="mcol">${VM.Lc.map(k=>`<button class="mc en${VM.gone.has(k)?' gone':''}${VM.sel&&VM.sel.side==='L'&&VM.sel.k===k?' sel':''}${VM.bad&&VM.bad.L===k?' bad':''}" data-act="mPick" data-side="L" data-k="${k}">${esc(W[k].w)}</button>`).join('')}</div>
<div class="mcol">${VM.Rc.map(k=>`<button class="mc${VM.gone.has(k)?' gone':''}${VM.sel&&VM.sel.side==='R'&&VM.sel.k===k?' sel':''}${VM.bad&&VM.bad.R===k?' bad':''}" data-act="mPick" data-side="R" data-k="${k}">${esc(W[k].m)}</button>`).join('')}</div></div>`};
function mPick(side,k){if(VM.gone.has(k))return;VM.bad=null;
  if(!VM.sel||VM.sel.side===side){VM.sel={side,k};rr();return}
  const a=VM.sel;VM.sel=null;
  if(a.k===k){VM.gone.add(k);if(VM.gone.size===VM.rounds[VM.r].length){if(VM.r+1<VM.rounds.length){VM.r++;newRound()}else return mEnd()}}
  else{VM.miss++;VM.bad=side==='L'?{L:k,R:a.k}:{L:a.k,R:k}}
  rr()}
function mEnd(){const ok=VM.miss<=STAGES[3].maxMiss;logAct('v',VM.lv);if(ok)markStage(VM.lv,3);else save();
  VR={lv:VM.lv,s:3,ok,line:`실수 ${VM.miss}번`,msg:`실수는 ${STAGES[3].maxMiss}번까지 괜찮아요. 단어 카드를 한 번 더 보고 다시 도전해요.`,wrong:[]};V='vres';render()}

/* ---------- 개념 익히기 ---------- */
function richText(t){const lines=String(t||'').split('\n');let h='',list=null;
  const inl=x=>esc(x).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
  const close=()=>{if(list){h+=`</${list}>`;list=null}};
  lines.forEach(ln=>{const b=ln.match(/^\s*-\s+(.*)/),n=ln.match(/^\s*\d+[.)]\s+(.*)/);
    if(b){if(list!=='ul'){close();h+='<ul>';list='ul'}h+=`<li>${inl(b[1])}</li>`}
    else if(n){if(list!=='ol'){close();h+='<ol>';list='ol'}h+=`<li>${inl(n[1])}</li>`}
    else{close();if(ln.trim())h+=`<p>${inl(ln)}</p>`}});close();return h}
function startLesson(lv){LQ={lv,i:0,ans:{},ord:LSN(lv).map(c=>shuf((c.check&&c.check.a||[]).map((_,k)=>k)))};V='lesson';render()}
VIEWS.lesson=()=>{const cards=LSN(LQ.lv),n=cards.length,c=cards[LQ.i],ch=c.check,ans=LQ.ans[LQ.i],done=ans!==undefined||!ch;
  return `<div class="row" style="justify-content:space-between"><p class="lab" style="margin:0">${LQ.lv+1}단계 · 개념 익히기 · ${LQ.i+1}/${n}</p><button class="btn sm" data-act="level" data-lv="${LQ.lv}">나가기</button></div>
<div class="steps" aria-hidden="true">${cards.map((_,j)=>`<span class="${j<=LQ.i?'on':''}"></span>`).join('')}</div>
<article class="card lesson pop"><h1 style="font-size:clamp(24px,3.6vw,30px)">${esc(c.title)}</h1><div class="lbody">${richText(c.body)}</div>
${(c.ex||[]).length?`<p class="lab" style="margin-top:18px">예문</p>${c.ex.map(e=>{const xs=G.parseChunks(e.c);return `<div class="exbox">${ann(xs,{ko:true})}<p class="ko-t" style="margin:8px 0 0">${esc(e.t)}</p></div>`}).join('')}`:''}
${c.tip?`<div class="tipbox"><b>자주 하는 실수</b> ${esc(c.tip)}</div>`:''}</article>
${ch?`<div class="card" style="margin-top:12px"><p class="lab">확인 문제</p><p class="qq" style="margin-top:0">${esc(ch.q)}</p>
<div class="opts ${ch.a.length<=2?'two':''}">${LQ.ord[LQ.i].map(o=>`<button class="opt${done?(o===0?' ok':o===ans?' no':''):''}" data-act="lAns" data-o="${o}" ${done?'disabled':''}>${esc(ch.a[o])}</button>`).join('')}</div>
${done?`<div class="ex"><b class="${ans===0?'o':'x'}">${ans===0?'정답!':'다시 확인해요.'}</b> ${esc(ch.x)}</div>`:''}</div>`:''}
<div class="row" style="justify-content:space-between;margin-top:14px"><button class="btn" data-act="lMove" data-d="-1" ${LQ.i?'':'disabled'}>← 이전 카드</button>
${LQ.i<n-1?`<button class="btn pri" data-act="lMove" data-d="1" ${done?'':'disabled'}>${done?'다음 카드 →':'확인 문제를 풀면 넘어갈 수 있어요'}</button>`:`<button class="btn pri" data-act="lDone" ${done?'':'disabled'}>개념 익히기 완료</button>`}</div>`};
VIEWS.ldone=()=>`<div class="card pop" style="text-align:center"><p class="lab">${LQ.lv+1}단계 개념 익히기</p><h1>개념 익히기를 마쳤어요</h1><p class="sub">확인 문제 ${Object.values(LQ.ans).filter(a=>a===0).length}/${LSN(LQ.lv).filter(c=>c.check).length}개 정답. 이제 문장으로 연습해 봐요.</p>
<div class="row" style="justify-content:center"><button class="btn pri" data-act="practice" data-lv="${LQ.lv}">문장 연습 시작</button><button class="btn" data-act="lesson" data-lv="${LQ.lv}">개념 다시 보기</button><button class="btn" data-act="level" data-lv="${LQ.lv}">단계로</button></div></div>`;

/* ---------- 어휘 게임 (통과 조건 없는 자유 연습) ---------- */
const GAMES={
 meteor:{t:'단어 별똥별',d:'뜻에 맞는 단어 별똥별을 땅에 닿기 전에 터치! 맞힐수록 빨라져요.',ic:'★'},
 spell:{t:'철자 블록',d:'뜻을 보고 흩어진 알파벳 블록을 순서대로 눌러 단어를 완성해요. 60초!',ic:'Aa'},
 memory:{t:'짝꿍 카드 뒤집기',d:'카드를 두 장씩 뒤집어 단어와 뜻의 짝을 모두 찾아요.',ic:'▦'},
 ox:{t:'스피드 O/X',d:'단어와 뜻이 맞으면 O, 틀리면 X! 60초 동안 최대한 많이.',ic:'OX'}};
const GKEYS=Object.keys(GAMES);
const gamesFor=lv=>[GKEYS[lv%4],GKEYS[(lv+2)%4]];
let GS=null,gTimer=null,gRaf=null,actx=null,gSound=true;
try{gSound=localStorage.getItem('gubun:sound')!=='off'}catch(e){}
function beep(ok){if(!gSound)return;try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const o=actx.createOscillator(),g=actx.createGain();o.type=ok?'triangle':'sawtooth';
  const t=actx.currentTime,f=ok?[660,990]:[220,150];o.frequency.setValueAtTime(f[0],t);o.frequency.exponentialRampToValueAtTime(f[1],t+.12);
  g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.22);o.connect(g);g.connect(actx.destination);o.start(t);o.stop(t+.24)}catch(e){}}
function gStop(){if(gTimer){clearInterval(gTimer);gTimer=null}if(gRaf){cancelAnimationFrame(gRaf);gRaf=null}}
const gW=()=>L[GS.lv].W;
function gPick(n,excl){const W=gW();const pool=shuf(W.map((_,i)=>i)).filter(i=>!excl||!excl.includes(i));return pool.slice(0,n)}
function gDistract(k,n,field){const W=gW(),used=new Set([W[k][field]]),out=[];for(const j of shuf(W.map((_,i)=>i))){if(j===k||used.has(W[j][field]))continue;used.add(W[j][field]);out.push(j);if(out.length===n)break}return out}
function startGame(lv,type){gStop();GS={lv,type,phase:'play',score:0,combo:0,maxCombo:0,hits:0,miss:[],t0:Date.now()};
  try{actx=actx||new (window.AudioContext||window.webkitAudioContext)()}catch(e){}
  if(type==='meteor'){GS.lives=3;gNewWave()}
  if(type==='spell'){GS.left=60;GS.queue=shuf(gW().map((_,i)=>i).filter(i=>/^[a-z]{3,10}$/i.test(gW()[i].w)));gNewSpell();gTick()}
  if(type==='ox'){GS.left=60;gNewOX();gTick()}
  if(type==='memory'){GS.moves=0;GS.round=1;gNewMemory();GS.elapsed=0;gTimer=setInterval(()=>{if(V!=='game'||GS.phase!=='play'){gStop();return}GS.elapsed++;const e=$('#gTime');if(e)e.textContent=GS.elapsed+'초'},1000)}
  V='game';render();if(type==='meteor')gLoop()}
function gTick(){gTimer=setInterval(()=>{if(V!=='game'||!GS||GS.phase!=='play'){gStop();return}GS.left-=.1;const e=$('#gTime');if(e)e.textContent=Math.max(0,Math.ceil(GS.left))+'초';const b=$('#gTbar');if(b)b.style.width=Math.max(0,GS.left/60*100)+'%';if(GS.left<=0)gOver()},100)}
function gAdd(ok,k){if(ok){GS.combo++;GS.maxCombo=Math.max(GS.maxCombo,GS.combo);GS.hits++;GS.score+=10*Math.min(5,GS.combo)}else{GS.combo=0;if(k!=null&&!GS.miss.includes(k))GS.miss.push(k)}beep(ok)}
function gOver(){gStop();if(!GS||GS.phase==='over')return;GS.phase='over';logAct('g',GS.lv);P.gm=P.gm||{};P.gm[GS.lv]=P.gm[GS.lv]||{};const prev=P.gm[GS.lv][GS.type]||0;GS.newBest=GS.score>prev;
  if(GS.newBest)P.gm[GS.lv][GS.type]=GS.score;save();render()}
/* 별똥별 */
function gNewWave(){const k=gPick(1)[0],opts=shuf([k,...gDistract(k,3,'w')]);GS.wave={k,opts,start:performance.now(),dur:Math.max(2600,6500-GS.hits*160),lock:false,bad:[]}}
function gLoop(){gRaf=requestAnimationFrame(t=>{if(V!=='game'||!GS||GS.phase!=='play'||GS.type!=='meteor'){gRaf=null;return}
  const w=GS.wave,f=$('#gf'),g=$('#gw');if(f&&g&&!w.lock){const p=Math.min(1,(t-w.start)/w.dur);g.style.transform=`translateY(${p*(f.clientHeight-g.offsetHeight-8)}px)`;
    if(p>=1){w.lock=true;GS.lives--;gAdd(false,w.k);f.classList.add('hurt');setTimeout(()=>{if(GS.phase!=='play')return;if(GS.lives<=0)gOver();else{gNewWave();render()}},450)}}
  gLoop()})}
VIEWS.game=()=>{const lv=GS.lv,G=GAMES[GS.type],W=gW();
  const head=`<div class="row" style="justify-content:space-between"><p class="lab" style="margin:0">${lv+1}단계 어휘 게임 · ${G.t}</p><div class="row" style="gap:6px"><button class="btn sm" data-act="gSound">${gSound?'소리 끄기':'소리 켜기'}</button><button class="btn sm" data-act="gQuit" data-lv="${lv}">나가기</button></div></div>`;
  if(GS.phase==='over'){const best=(P.gm&&P.gm[lv]&&P.gm[lv][GS.type])||0,other=gamesFor(lv).find(x=>x!==GS.type);
    return head+`<div class="card pop" style="text-align:center;margin-top:12px"><p class="lab">${G.t} 결과</p><div class="big" style="color:var(--blue)">${GS.score}<span style="font-size:.4em;color:var(--mute)"> 점</span></div>
<h1 style="margin-top:8px">${GS.newBest?'최고 기록 달성!':'잘했어요!'}</h1><p class="sub">맞힌 수 ${GS.hits}개 · 최대 콤보 ${GS.maxCombo}${GS.type==='memory'?` · 뒤집은 횟수 ${GS.moves}번 · ${GS.elapsed}초`:''} · 이 게임 최고 점수 ${best}점</p>
<div class="row" style="justify-content:center"><button class="btn pri" data-act="gStart" data-lv="${lv}" data-g="${GS.type}">다시 하기</button>${other?`<button class="btn" data-act="gStart" data-lv="${lv}" data-g="${other}">${GAMES[other].t}</button>`:''}<button class="btn" data-act="level" data-lv="${lv}">단계로</button></div></div>
${GS.miss.length?`<h2>헷갈린 단어</h2><table><tbody>${GS.miss.map(k=>`<tr><td style="font-family:Newsreader,serif;font-size:18px">${esc(W[k].w)}</td><td>${esc(W[k].m)}</td></tr>`).join('')}</tbody></table>`:''}`}
  const hud=(extra)=>`<div class="ghud">${extra}<span>점수 <b id="gScore">${GS.score}</b></span><span class="gcombo">${GS.combo>1?`콤보 ×${Math.min(5,GS.combo)}`:''}</span></div>`;
  if(GS.type==='meteor'){const w=GS.wave;
    return head+hud(`<span class="hearts">${'♥'.repeat(GS.lives)}<i>${'♥'.repeat(3-GS.lives)}</i></span>`)+`<div class="gtarget">${esc(W[w.k].m)}</div>
<div class="gfield night" id="gf"><div class="gwave" id="gw">${w.opts.map(j=>`<button class="meteor${w.bad.includes(j)?' bad':''}" data-act="gHit" data-j="${j}" ${w.bad.includes(j)?'disabled':''}>${esc(W[j].w)}</button>`).join('')}</div><div class="ground"></div></div>
<p class="sub" style="margin-top:8px">뜻에 맞는 단어를 터치하세요. 땅에 닿거나 틀리면 하트가 줄어요.</p>`}
  if(GS.type==='spell'){const s=GS.sp,w=W[s.k].w;
    return head+hud(`<span>남은 시간 <b id="gTime">${Math.ceil(GS.left)}초</b></span>`)+`<div class="tbar"><i id="gTbar" style="width:${GS.left/60*100}%"></i></div><div class="gtarget">${esc(W[s.k].m)}</div>
<div class="slots">${w.split('').map((c,i)=>`<span class="slot${i<s.typed.length?' on':''}">${i<s.typed.length?esc(w[i]):''}</span>`).join('')}</div>
<div class="tiles">${s.tiles.map((c,i)=>`<button class="tile${s.used.includes(i)?' used':''}${s.bad===i?' bad':''}" data-act="gLetter" data-i="${i}" ${s.used.includes(i)?'disabled':''}>${esc(c)}</button>`).join('')}</div>
<div class="row" style="justify-content:center;margin-top:12px"><button class="btn sm" data-act="gSkip">건너뛰기</button></div>`}
  if(GS.type==='ox'){const o=GS.ox;
    return head+hud(`<span>남은 시간 <b id="gTime">${Math.ceil(GS.left)}초</b></span>`)+`<div class="tbar"><i id="gTbar" style="width:${GS.left/60*100}%"></i></div>
<div class="oxcard${o.flash?' '+o.flash:''}"><div class="w">${esc(W[o.k].w)}</div><div class="eq">=</div><div class="m">${esc(W[o.mk].m)}</div></div>
<div class="oxbtns"><button class="oxb o" data-act="gOX" data-v="1">O<small>맞아요</small></button><button class="oxb x" data-act="gOX" data-v="0">X<small>틀려요</small></button></div>`}
  if(GS.type==='memory'){const M=GS.mem;
    return head+hud(`<span>${GS.round}판 · 시간 <b id="gTime">${GS.elapsed||0}초</b></span><span>뒤집기 ${GS.moves}</span>`)+`<div class="mem">${M.cards.map((c,i)=>{const open=M.open.includes(i)||M.done.includes(c.k);
  return `<button class="mcard${open?' open':''}${M.done.includes(c.k)?' got':''}${c.s==='w'?' en':''}" data-act="gFlip" data-i="${i}" ${open?'disabled':''}><span>${open?esc(c.s==='w'?W[c.k].w:W[c.k].m):'?'}</span></button>`}).join('')}</div>
<div class="row" style="justify-content:center;margin-top:12px"><button class="btn sm" data-act="gMemEnd">그만하고 결과 보기</button></div>`}
  return ''};
/* 철자 블록 */
function gNewSpell(){if(!GS.queue.length)GS.queue=shuf(gW().map((_,i)=>i).filter(i=>/^[a-z]{3,10}$/i.test(gW()[i].w)));const k=GS.queue.shift();const w=gW()[k].w.toLowerCase();
  let tiles=shuf(w.split(''));if(tiles.join('')===w&&w.length>1)tiles=tiles.reverse();GS.sp={k,tiles,used:[],typed:[],bad:null}}
/* O/X */
function gNewOX(){const k=gPick(1)[0],truth=Math.random()<.5;GS.ox={k,mk:truth?k:gDistract(k,1,'m')[0],truth,flash:''}}
/* 카드 */
function gNewMemory(){const ks=gPick(6);GS.mem={cards:shuf([...ks.map(k=>({k,s:'w'})),...ks.map(k=>({k,s:'m'}))]),open:[],done:[],lock:false}}
const GA={
 gStart(d){startGame(Math.min(+d.lv,P.cur),d.g)},
 gQuit(d){gStop();if(GS&&GS.phase==='play'&&GS.score>0){gOver();return}lvSel=+d.lv;V='level';render()},
 gSound(){gSound=!gSound;try{localStorage.setItem('gubun:sound',gSound?'on':'off')}catch(e){}rr()},
 gHit(d,b){const w=GS.wave;if(w.lock||GS.phase!=='play')return;const j=+d.j;
  if(j===w.k){w.lock=true;gAdd(true);b.classList.add('boom');const s=$('#gScore');if(s)s.textContent=GS.score;setTimeout(()=>{if(GS.phase!=='play')return;gNewWave();render()},260)}
  else{w.bad.push(j);GS.lives--;gAdd(false,w.k);b.classList.add('bad');b.disabled=true;const h=document.querySelector('.hearts');if(h)h.innerHTML='♥'.repeat(Math.max(0,GS.lives))+'<i>'+'♥'.repeat(3-Math.max(0,GS.lives))+'</i>';if(GS.lives<=0){w.lock=true;setTimeout(gOver,350)}}},
 gLetter(d){const s=GS.sp,i=+d.i,w=gW()[s.k].w.toLowerCase(),need=w[s.typed.length];if(s.used.includes(i)||GS.phase!=='play')return;
  if(s.tiles[i]===need){s.used.push(i);s.typed.push(i);s.bad=null;if(s.typed.length===w.length){gAdd(true);rr();setTimeout(()=>{if(GS.phase!=='play')return;gNewSpell();rr()},350);return}beep(true)}
  else{s.bad=i;GS.combo=0;if(!GS.miss.includes(s.k))GS.miss.push(s.k);beep(false)}rr()},
 gSkip(){if(GS.phase!=='play')return;GS.combo=0;if(!GS.miss.includes(GS.sp.k))GS.miss.push(GS.sp.k);gNewSpell();rr()},
 gOX(d){const o=GS.ox;if(GS.phase!=='play'||o.flash)return;const ok=(d.v==='1')===o.truth;gAdd(ok,o.k);if(!ok)GS.left=Math.max(0,GS.left-3);o.flash=ok?'ok':'no';rr();setTimeout(()=>{if(GS.phase!=='play')return;gNewOX();rr()},ok?220:600)},
 gFlip(d){const M=GS.mem,i=+d.i;if(M.lock||GS.phase!=='play'||M.open.includes(i))return;M.open.push(i);
  if(M.open.length===2){GS.moves++;const [a,b]=M.open.map(x=>M.cards[x]);
   if(a.k===b.k&&a.s!==b.s){M.done.push(a.k);M.open=[];gAdd(true);if(M.done.length===6){GS.score+=Math.max(10,120-GS.elapsed);rr();setTimeout(()=>{if(GS.phase!=='play')return;if(GS.round>=3){gOver()}else{GS.round++;gNewMemory();rr()}},500);return}}
   else{M.lock=true;gAdd(false,a.k);rr();setTimeout(()=>{M.open=[];M.lock=false;rr()},750);return}}
  rr()},
 gMemEnd(){gOver()}
};

/* ---------- 구문 학습 카드 ---------- */
const SPLITW=new Set(['who','whom','whose','which','that','what','where','when','why','how','to','in','on','at','for','with','of','from','by','about','near','under','after','before','during','than','as','if','because','although','while','until','so','along','across','over','into','through','around','behind','without','but','and','or','since','unless','whether','whatever','whoever','however','whenever','wherever']);
function pieces(ch){const out=[];ch.forEach(c=>{const w=c.en.split(/\s+/).filter(Boolean);let cur=[];
  w.forEach((x,i)=>{const k=x.toLowerCase().replace(/[^a-z]/g,'');if(i>0&&cur.length&&SPLITW.has(k)&&!(cur.length===1&&/^[,]/.test(cur[0]))){out.push(cur.join(' '));cur=[]}cur.push(x)});if(cur.length)out.push(cur.join(' '))});
  const fin=[];out.forEach(seg=>{const w=seg.split(' ');if(w.length<=4){fin.push(seg);return}for(let i=0;i<w.length;){const left=w.length-i,take=left<=4?left:3;fin.push(w.slice(i,i+take).join(' '));i+=take}});return fin}
const shufNot=n=>{let a=shuf(Array.from({length:n},(_,i)=>i));if(n>1&&a.every((v,k)=>v===k))a.reverse();return a};
function startCard(lv,id,src='level',queue=[]){const it=itemById(lv,id);if(!it){V='level';lvSel=lv;render();return}
  const pc=pieces(it.ch);
  C={lv,id,src,queue,step:1,sel:0,lab:{},checked:false,err:0,err1:0,fo:shuf([0,1,2,3]),fa:null,gpick:[],gpool:shufNot(it.ch.length),gok:null,pc,pick:[],pool:shufNot(pc.length),oc:null};
  V='card';render()}
const STEPN=['성분 표시','끊어 해석','구조 확인','어구 배열','정리'];
VIEWS.card=()=>{const it=itemById(C.lv,C.id),ch=it.ch,num=L[C.lv].items.indexOf(it)+1;
  const head=`<div class="row" style="justify-content:space-between"><p class="lab" style="margin:0">${C.src==='review'?'오답 복습 · ':''}${C.lv+1}단계 · ${esc(L[C.lv].title)} · 문장 ${num}</p><button class="btn sm" data-act="${C.src==='review'?'review':'level'}" data-lv="${C.lv}">나가기</button></div>
<div class="steps" aria-hidden="true">${[1,2,3,4,5].map(s=>`<span class="${s<=C.step?'on':''}" title="${STEPN[s-1]}"></span>`).join('')}</div>`;
  if(C.step===1){const rs=roleSet(C.lv);
    return head+`<div class="card"><p class="lab">1단계 · 성분 표시하기</p><p class="sub" style="margin:0 0 8px">덩어리를 누르고, 아래에서 알맞은 성분을 고르세요.</p>
<div class="sent">${ch.map((c,k)=>{const a=C.lab[k],bad=C.checked&&a!==c.r;
  return (k?'<span class="sl" aria-hidden="true">/</span>':'')+`<button class="ck r-${C.checked?c.r:(a||'x')}${!C.checked&&C.sel===k?' sel':''}${bad?' bad':''}" data-act="pickChunk" data-k="${k}" ${C.checked?'disabled':''}><span class="en">${esc(c.en)}</span><span class="tag">${a?esc(a):'?'}</span>${bad?`<span class="fix">정답 ${esc(c.r)}</span>`:''}</button>`}).join('')}</div>
${C.checked?`<div class="ex">${C.err1?`<b class="x">${C.err1}개를 고쳐야 해요.</b> 색깔 밑줄이 정답이에요.`:'<b class="o">모두 맞았어요!</b>'}</div><button class="btn pri" data-act="step" data-s="2">다음: 끊어 해석하기</button>`:
`<div class="pal">${rs.map(r=>`<button class="rb r-${r}" data-act="setRole" data-r="${r}">${r}<small>${ROLES[r]}</small></button>`).join('')}</div>
<button class="btn pri" data-act="checkRoles" ${Object.keys(C.lab).length===ch.length?'':'disabled'}>확인</button>`}</div>`}
  if(C.step===2){const done=C.gok!==null;
    return head+`<div class="card"><p class="lab">2단계 · 끊어 읽고 해석하기</p><p class="sub" style="margin:0 0 8px">영어 덩어리 순서대로, 아래에서 알맞은 뜻을 차례로 누르세요.</p>
<div class="sent">${ch.map((c,k)=>{const g=C.gpick[k],bad=done&&g!==k;
  return (k?'<span class="sl" aria-hidden="true">/</span>':'')+`<span class="ck r-${c.r}"><span class="en">${esc(c.en)}</span><span class="tag">${esc(c.r)}</span><span class="ko" style="min-height:1.4em;${bad?'color:var(--red);text-decoration:line-through':g!==undefined?'color:var(--ink);font-weight:600':''}">${g!==undefined?esc(ch[g].ko):(k===C.gpick.length&&!done?'▢ ?':'▢')}</span>${bad?`<span class="fix">${esc(c.ko)}</span>`:''}</span>`}).join('')}</div>
<div class="row" style="margin-top:14px">${C.gpool.map(k=>`<button class="chip ko${C.gpick.includes(k)?' used':''}" data-act="gPick" data-k="${k}" ${done?'disabled':''}>${esc(ch[k].ko)}</button>`).join('')}</div>
${done?`<div class="ex"><b class="${C.gok?'o':'x'}">${C.gok?'정확해요!':'뜻을 다시 확인해요.'}</b> 전체 해석: ${esc(it.t)}</div><button class="btn pri" data-act="step" data-s="3">다음: 구조 확인</button>`:
`<div class="row" style="margin-top:14px"><button class="btn pri" data-act="checkGloss" ${C.gpick.length===ch.length?'':'disabled'}>확인</button><button class="btn" data-act="gUndo" ${C.gpick.length?'':'disabled'}>하나 지우기</button><button class="btn" data-act="gClear">다시 놓기</button></div>`}</div>`}
  if(C.step===3)return head+`<div class="card"><p class="lab">3단계 · 구조 확인</p>${ann(ch)}<p class="qq">${esc(it.q)}</p>
<div class="opts">${C.fo.map(o=>{const cls=C.fa===null?'':o===0?' ok':o===C.fa?' no':'';return `<button class="opt${cls}" data-act="focus" data-o="${o}" ${C.fa!==null?'disabled':''}>${esc(it.a[o])}</button>`}).join('')}</div>
${C.fa!==null?`<div class="ex"><b class="${C.fa===0?'o':'x'}">${C.fa===0?'정답!':'아쉬워요.'}</b> ${esc(it.x)}</div><button class="btn pri" data-act="step" data-s="4">다음: 어구 배열하기</button>`:''}</div>`;
  if(C.step===4)return head+`<div class="card"><p class="lab">4단계 · 뜻에 맞게 어구를 배열해 문장 완성하기</p><p class="ko-t">${esc(it.t)}</p>
${orderUI(C.pc,C.pick,C.pool,C.oc!==null,'pick','unpick')}
${C.oc===null?`<div class="row" style="margin-top:14px"><button class="btn pri" data-act="checkOrder" ${C.pick.length===C.pc.length?'':'disabled'}>확인</button><button class="btn" data-act="clearPick">다시 놓기</button></div>`:
`<div class="ex"><b class="${C.oc?'o':'x'}">${C.oc?'정확해요!':'순서가 달라요.'}</b> 정답: <span style="font-family:Newsreader,serif;font-size:18px">${esc(it.en)}</span></div><button class="btn pri" data-act="step" data-s="5">정리 보기</button>`}</div>`;
  const more=C.src==='review'?C.queue.length:1;
  return head+`<div class="card pop"><p class="lab">정리 · 끊어 읽고 앞에서부터 해석하기</p>${ann(ch,{ko:true})}<p class="ko-t">${esc(it.t)}</p>
<div class="ex">${C.err?`<b class="x">${C.err}곳에서 실수했어요.</b> 이 문장은 오답노트에 담겼어요.`:`<b class="o">완벽해요!</b>${C.src==='review'?' 오답노트에서 지웠어요.':''}`}</div>
${C.src==='review'?`<div class="row">${more?`<button class="btn pri" data-act="nextCard">다음 문장</button>`:''}<button class="btn" data-act="review">오답노트로</button></div>`:(()=>{
  const tot=L[C.lv].items.length,n=pracIds(C.lv).length,need=P.need[C.lv]||0,left=Math.max(0,PRAC_MIN-n),canTest=!left&&!need,sd=synDone(C.lv);
  const msg=sd?(n<tot?`구문 테스트는 이미 통과했어요. 남은 문장은 원할 때 더 연습해도 돼요.`:`이 단계 문장을 모두 학습했어요.`):need?`문장 ${need}개를 더 학습하면 통과 테스트에 다시 도전할 수 있어요.`:left?`문장 ${left}개를 더 학습하면 통과 테스트를 볼 수 있어요.`:`통과 테스트를 볼 수 있어요! 더 연습하고 싶으면 다음 문장을 계속해도 돼요.`;
  return `<div class="progbox"><div class="row" style="justify-content:space-between"><b>이 단계 학습 문장 ${n} / ${tot}</b><span class="sub" style="margin:0;font-size:14px">이번에 ${sessN}문장 학습</span></div>
<span class="bar" style="margin:8px 0"><i style="width:${n/tot*100}%"></i></span><p style="margin:0">${esc(msg)}</p></div>
<div class="row">${canTest&&!sd?`<button class="btn pri" data-act="testStart" data-lv="${C.lv}">통과 테스트 보기</button><button class="btn" data-act="nextCard">다음 문장 더 연습</button>`:`<button class="btn ${sd?'':'pri'}" data-act="nextCard">다음 문장</button>${sd&&!P.passed[C.lv]?`<button class="btn pri" data-act="readNext" data-lv="${C.lv}">독해 하러 가기</button>`:''}`}<button class="btn" data-act="level" data-lv="${C.lv}">그만하고 단계로</button></div>`})()}</div>`};
function orderUI(pc,pick,pool,done,pa,ua){return `<div class="tray" aria-label="내가 만든 문장">${pick.map((k,j)=>`<button class="chip" data-act="${ua}" data-j="${j}" ${done?'disabled':''}>${esc(pc[k])}</button>`).join('')||'<span class="sub" style="margin:0 6px">아래 어구를 문장 순서대로 누르세요. 잘못 놓은 어구는 다시 누르면 빠져요.</span>'}</div>
<div class="row">${pool.map(k=>`<button class="chip${pick.includes(k)?' used':''}" data-act="${pa}" data-k="${k}" ${done?'disabled':''}>${esc(pc[k])}</button>`).join('')}</div>`}
const sameOrder=(pc,pick)=>pick.length===pc.length&&pick.every((k,j)=>pc[k]===pc[j]);
let sessN=0;
function finishCard(){sessN++;logAct('c',C.lv);const k=wkey(C.lv,C.id);P.prac[C.lv]=P.prac[C.lv]||[];if(!P.prac[C.lv].includes(C.id))P.prac[C.lv].push(C.id);
  P.wrong=P.wrong.filter(x=>x!==k);if(C.err)P.wrong.push(k);if(P.need[C.lv])P.need[C.lv]--;save()}

/* ---------- 구문 테스트 · 진단 ---------- */
function mkQ(lv,it,type){const q={lv,id:it.id,type,ans:null};
  if(type==='focus')q.o=shuf([0,1,2,3]);
  else if(type==='role'||type==='gloss'){const ks=it.ch.map((_,k)=>k),pref=ks.filter(k=>it.ch[k].r!=='M');const pool=pref.length?pref:ks;q.k=pool[Math.random()*pool.length|0];
    if(type==='role'){const right=it.ch[q.k].r;q.o=shuf([right,...shuf(roleSet(lv).filter(r=>r!==right)).slice(0,3)])}
    else{const right=it.ch[q.k].ko,seen=new Set([right]),others=[];
      for(const c of shuf(it.ch))if(!seen.has(c.ko)){seen.add(c.ko);others.push(c.ko)}
      for(const x of shuf(L[lv].items))for(const c of x.ch)if(others.length<3&&c.r===it.ch[q.k].r&&!seen.has(c.ko)){seen.add(c.ko);others.push(c.ko)}
      q.o=shuf([right,...others.slice(0,3)])}}
  else{q.pc=pieces(it.ch);q.pool=shufNot(q.pc.length);q.pick=[]}
  return q}
function startTest(lv){const items=shuf(L[lv].items).slice(0,NQ),types=shuf(Array.from({length:items.length},(_,i)=>['focus','role','gloss','order'][i%4]));
  Q={kind:'test',lv,list:items.map((it,n)=>mkQ(lv,it,types[n])),pos:0,score:0};V='test';render()}
function startPlace(){const list=[];L.forEach((l,lv)=>shuf(l.items).slice(0,2).forEach(it=>list.push(mkQ(lv,it,'focus'))));Q={kind:'place',list,pos:0,score:0};V='test';render()}
const markSent=(ch,k)=>`<div class="sent">${ch.map((c,j)=>(j?'<span class="sl" aria-hidden="true">/</span>':'')+`<span class="ck ${j===k?'r-V':'r-x'}"><span class="en">${esc(c.en)}</span><span class="tag">${j===k?'▲':''}</span></span>`).join('')}</div>`;
VIEWS.test=()=>{const q=Q.list[Q.pos],it=itemById(q.lv,q.id),ch=it.ch,n=Q.list.length,done=q.ans!==null;let body='';
  if(q.type==='focus')body=`${ann(ch)}<p class="qq">${esc(it.q)}</p><div class="opts">${q.o.map(o=>`<button class="opt${done?(o===0?' ok':o===q.ans?' no':''):''}" data-act="tAns" data-v="${o}" ${done?'disabled':''}>${esc(it.a[o])}</button>`).join('')}</div>${done?`<div class="ex">${esc(it.x)}</div>`:''}`;
  else if(q.type==='role'){const right=ch[q.k].r;body=`${markSent(ch,q.k)}
<p class="qq">표시된 덩어리(▲)의 문장 성분은?</p><div class="opts two">${q.o.map(r=>`<button class="opt${done?(r===right?' ok':r===q.ans?' no':''):''}" data-act="tAns" data-v="${r}" ${done?'disabled':''}>${r} · ${ROLES[r]}</button>`).join('')}</div>${done?ann(ch):''}`}
  else if(q.type==='gloss'){const right=ch[q.k].ko;body=`${markSent(ch,q.k)}
<p class="qq">표시된 덩어리(▲)를 이 문장에 맞게 해석한 것은?</p><div class="opts two">${q.o.map((g,j)=>`<button class="opt${done?(g===right?' ok':g===q.ans?' no':''):''}" data-act="tAns" data-v="${esc(g)}" ${done?'disabled':''}>${esc(g)}</button>`).join('')}</div>${done?`${ann(ch,{ko:true})}<p class="ko-t">${esc(it.t)}</p>`:''}`}
  else body=`<p class="lab">해석에 맞게 어구를 배열해 문장을 완성하세요</p><p class="ko-t">${esc(it.t)}</p>${orderUI(q.pc,q.pick,q.pool,done,'tPick','tUnpick')}
${done?`<div class="ex">정답: <span style="font-family:Newsreader,serif;font-size:18px">${esc(it.en)}</span></div>`:`<div class="row" style="margin-top:14px"><button class="btn pri" data-act="tOrder" ${q.pick.length===q.pc.length?'':'disabled'}>확인</button><button class="btn" data-act="tClear">다시 놓기</button></div>`}`;
  return `<div class="row" style="justify-content:space-between"><p class="lab" style="margin:0">${Q.kind==='place'?'진단 테스트':`${Q.lv+1}단계 통과 테스트 · 기준 ${PASS}/${NQ}`} · ${Q.pos+1}/${n}</p><span class="pill b">맞힌 문제 ${Q.score}</span></div>
<div class="steps" aria-hidden="true">${Q.list.map((x,j)=>`<span class="${x.ans!==null?(x.ok?'on':'x'):''}"></span>`).join('')}</div>
<div class="card">${body}${done?`<div class="row" style="margin-top:10px"><b class="${q.ok?'o':'x'}">${q.ok?'정답':'오답'}</b><button class="btn pri" data-act="tNext">${Q.pos+1<n?'다음 문제':'결과 보기'}</button></div>`:''}</div>`};
function grade(q,ok){q.ok=ok;if(ok)Q.score++;rr()}
function endTest(){const res={kind:Q.kind};if(Q.kind==='place')logAct('pt',null);else{logAct('t',Q.lv);if(Q.score>=PASS)logAct('tp',Q.lv)}
  if(Q.kind==='place'){const per=L.map((_,lv)=>Q.list.filter(q=>q.lv===lv&&q.ok).length);let start=per.findIndex(c=>c<2);if(start<0)start=L.length-1;
    P.placed=true;for(const k in P.passed)if(P.passed[k]==='place'||P.passed[k]==='pick')delete P.passed[k];for(let j=0;j<start;j++)if(!P.passed[j])P.passed[j]='place';P.cur=Math.max(P.cur,start);P.sel=start;res.per=per;res.start=start}
  else{const ok=Q.score>=PASS;P.tests.push({lv:Q.lv,s:Q.score,n:Q.list.length,ok,at:Date.now()});if(P.tests.length>60)P.tests=P.tests.slice(-60);
    Q.list.filter(q=>!q.ok).forEach(q=>{const k=wkey(q.lv,q.id);if(!P.wrong.includes(k))P.wrong.push(k)});
    if(ok){P.syn[Q.lv]=1;P.need[Q.lv]=0;res.lvPass=tryPass(Q.lv)||!!P.passed[Q.lv];res.rdLeft=RD(Q.lv).filter(r=>!rdOk(Q.lv,r.id)).length}else P.need[Q.lv]=RETRY;
    Object.assign(res,{lv:Q.lv,s:Q.score,n:Q.list.length,ok,wrong:Q.list.filter(q=>!q.ok).length})}
  save();Q.res=res;V='result';render()}
VIEWS.result=()=>{const r=Q.res;
  if(r.kind==='place')return `<div class="card pop"><p class="lab">진단 결과</p><h1>${r.start+1}단계부터 시작해요</h1><p class="sub">${r.start?`1~${r.start}단계는 통과한 것으로 처리했어요. ${r.start+1}단계 어휘부터 익히고 구문으로 넘어가요.`:'1단계 어휘부터 차근차근 올라가 봐요.'}</p>
<table class="stack"><thead><tr><th>단계</th><th>내용</th><th>맞힌 문제</th></tr></thead><tbody>${L.map((l,i)=>`<tr><td>${i+1}</td><td>${esc(l.title)}</td><td class="n">${r.per[i]}/2</td></tr>`).join('')}</tbody></table>
<div class="row" style="margin-top:18px"><button class="btn pri" data-act="level" data-lv="${r.start}">${r.start+1}단계로 가기</button><button class="btn" data-act="pickView">다른 단계 직접 고르기</button></div></div>`;
  const last=r.lv+1>=L.length;
  return `<div class="card pop" style="text-align:center"><p class="lab">${r.lv+1}단계 통과 테스트</p><div class="big" style="color:var(${r.ok?'--ok':'--red'})">${r.s}<span style="font-size:.45em;color:var(--mute)"> / ${r.n}</span></div>
<h1 style="margin-top:12px">${r.ok?(!r.lvPass?`구문 통과! 이제 독해 ${r.rdLeft}개가 남았어요`:last?'마지막 단계까지 통과했어요!':'통과! 다음 단계가 열렸어요'):'조금만 더 연습해요'}</h1>
<p class="sub">${r.ok?(r.wrong?`틀린 ${r.wrong}문장은 오답노트에 담았어요.`:'한 문제도 틀리지 않았어요.'):`통과 기준은 ${PASS}문제예요. 틀린 ${r.wrong}문장을 오답노트에 담았어요. 이 단계 문장을 ${RETRY}개 더 학습하면 다시 도전할 수 있어요.`}</p>
<div class="row" style="justify-content:center">${r.ok&&!r.lvPass?`<button class="btn pri" data-act="readNext" data-lv="${r.lv}">독해 하러 가기</button>`:''}${r.ok&&r.lvPass&&!last?`<button class="btn pri" data-act="level" data-lv="${r.lv+1}">${r.lv+2}단계로 (어휘부터)</button>`:''}${!r.ok?`<button class="btn pri" data-act="review">오답 복습하기</button><button class="btn" data-act="practice" data-lv="${r.lv}">이 단계 더 학습</button>`:''}<button class="btn" data-act="home">사다리로</button></div></div>`};

/* ---------- 독해 ---------- */
const passageHtml=t=>esc(t).replace(/\{\{([\s\S]*?)\}\}/g,'<u class="ul">$1</u>');
function startRead(lv,i){const r=RD(lv)[i];if(!r)return;RQ={lv,i,pos:0,score:0,done:false,list:r.qs.map(q=>({o:shuf([0,1,2,3]),ans:null}))};V='read';render()}
VIEWS.read=()=>{const r=RD(RQ.lv)[RQ.i],n=r.qs.length,need=RD_PASS(n);
  const head=`<div class="row" style="justify-content:space-between"><p class="lab" style="margin:0">${RQ.lv+1}단계 독해 · 지문 ${RQ.i+1}/${RD(RQ.lv).length} · ${need}/${n} 이상 통과</p><button class="btn sm" data-act="level" data-lv="${RQ.lv}">나가기</button></div>
<div class="card" style="margin-top:10px"><p class="lab">${esc(r.title)}</p><p class="passage">${passageHtml(r.text)}</p></div>`;
  if(RQ.done){const ok=RQ.score>=need,nx=RD(RQ.lv).findIndex(x=>!rdOk(RQ.lv,x.id));
    return head+`<div class="card pop" style="margin-top:12px;text-align:center"><div class="big" style="color:var(${ok?'--ok':'--red'})">${RQ.score}<span style="font-size:.45em;color:var(--mute)"> / ${n}</span></div>
<h1 style="margin-top:10px">${ok?(RQ.lvPass?(RQ.lv+1>=L.length?'모든 단계를 통과했어요!':'독해 통과! 다음 단계가 열렸어요'):'통과!'):'한 번 더 읽고 도전해요'}</h1>
<p class="sub">${ok?(RQ.lvPass?'':nx>=0?`남은 지문 ${RD(RQ.lv).filter(x=>!rdOk(RQ.lv,x.id)).length}개를 마저 통과해요.`:''):`${need}문제 이상 맞히면 통과예요. 밑줄 친 문장의 구조를 다시 살펴보세요.`}</p>
<div class="row" style="justify-content:center">${!ok?`<button class="btn pri" data-act="readStart" data-lv="${RQ.lv}" data-r="${RQ.i}">다시 풀기</button>`:''}${ok&&!RQ.lvPass&&nx>=0?`<button class="btn pri" data-act="readStart" data-lv="${RQ.lv}" data-r="${nx}">다음 지문</button>`:''}${ok&&RQ.lvPass&&RQ.lv+1<L.length?`<button class="btn pri" data-act="level" data-lv="${RQ.lv+1}">${RQ.lv+2}단계로 (어휘부터)</button>`:''}<button class="btn" data-act="level" data-lv="${RQ.lv}">단계로</button></div></div>`}
  const q=r.qs[RQ.pos],st=RQ.list[RQ.pos],done=st.ans!==null;
  return head+`<div class="steps" style="margin-top:14px" aria-hidden="true">${RQ.list.map(x=>`<span class="${x.ans!==null?(x.ans===0?'on':'x'):''}"></span>`).join('')}</div>
<div class="card"><p class="lab">문제 ${RQ.pos+1}/${n}</p><p class="qq" style="margin-top:0">${esc(q.q)}</p>
<div class="opts">${st.o.map(o=>`<button class="opt${done?(o===0?' ok':o===st.ans?' no':''):''}" data-act="rAns" data-o="${o}" ${done?'disabled':''}>${esc(q.a[o])}</button>`).join('')}</div>
${done?`<div class="ex"><b class="${st.ans===0?'o':'x'}">${st.ans===0?'정답!':'아쉬워요.'}</b> ${esc(q.x)}</div><button class="btn pri" data-act="rNext">${RQ.pos+1<n?'다음 문제':'결과 보기'}</button>`:''}</div>`};
function endRead(){const r=RD(RQ.lv)[RQ.i],n=r.qs.length,ok=RQ.score>=RD_PASS(n);logAct('r',RQ.lv);if(ok)logAct('rp',RQ.lv);P.rd[RQ.lv]=P.rd[RQ.lv]||{};const prev=P.rd[RQ.lv][r.id]||{};
  P.rd[RQ.lv][r.id]={ok:!!prev.ok||ok,best:Math.max(prev.best||0,RQ.score),n,tries:(prev.tries||0)+1,at:Date.now()};
  RQ.lvPass=ok&&tryPass(RQ.lv);RQ.done=true;save();render()}

/* ---------- 오답노트 ---------- */
const wrongList=()=>P.wrong.map(k=>{const [lv,id]=k.split(':');return[+lv,id]}).filter(([lv,id])=>itemById(lv,id));
VIEWS.review=()=>{const ws=wrongList();
  return `<h1>오답노트</h1><p class="sub">구문 학습이나 테스트에서 틀린 문장이 모여요. 다시 풀어서 실수 없이 끝내면 목록에서 빠집니다.</p>
${ws.length?`<div class="row" style="margin-bottom:16px"><button class="btn pri" data-act="reviewStart">오답 복습 시작 (${ws.length}문장)</button></div>
<div class="list">${ws.map(([lv,id])=>`<button class="li" data-act="reviewOne" data-lv="${lv}" data-id="${esc(id)}"><span class="pill">${lv+1}단계</span><span class="en2">${esc(itemById(lv,id).en)}</span></button>`).join('')}</div>`:
`<div class="card"><p style="margin:0">오답노트가 비어 있어요. 잘하고 있어요!</p></div>`}`};

/* ---------- 동작 ---------- */
const A={
 home(){V='home';render()},
 logout(){P=null;C=Q=VQ=VM=VS=VR=null;warn='';syncState='';V='login';render()},
 placeIntro(){V='placeIntro';render()},
 placeStart(){startPlace()},
 placeSkip(){P.placed=true;P.sel=0;save();lvSel=0;V='level';render()},
 pickView(){V='pick';render()},
 pickLevel(d){const lv=+d.lv;P.placed=true;if(lv>P.cur){for(let j=0;j<lv;j++)if(!P.passed[j])P.passed[j]='pick';P.cur=lv}P.sel=lv;save();lvSel=lv;V='level';render()},
 level(d){sessN=0;lvSel=Math.min(+d.lv||0,P.cur);V='level';render()},
 stage(d){const lv=Math.min(+d.lv,P.cur),s=+d.s;if(!stageOpen(lv,s))return;
   if(s===0){VS={lv,i:0,flip:false,seen:new Set([0])};V='slides';render()}else if(s===3)startMatch(lv);else startVQ(lv,s)},
 flip(){VS.flip=!VS.flip;rr()},
 slide(d){const n=L[VS.lv].W.length;VS.i=Math.max(0,Math.min(n-1,VS.i+ +d.d));VS.flip=false;VS.seen.add(VS.i);rr()},
 say(){speak(L[VS.lv].W[VS.i].w)},
 sayw(d){speak(d.w)},
 slidesDone(){logAct('v',VS.lv);markStage(VS.lv,0);VR={lv:VS.lv,s:0,ok:true,line:`${L[VS.lv].W.length}개`,msg:'',wrong:[]};V='vres';render()},
 vAns(d){const q=VQ.list[VQ.pos];if(q.ans!==null)return;vGrade(+d.j===q.k,+d.j)},
 vNext(){if(VQ.pos+1<VQ.list.length){VQ.pos++;render();const i=$('#sp');if(i)i.focus()}else vEnd()},
 mPick(d){mPick(d.side,+d.k)},
 practice(d){const lv=Math.min(+d.lv,P.cur);if(!vocabDone(lv)){lvSel=lv;V='level';render();return}if(!lessonDone(lv)){startLesson(lv);return}startCard(lv,d.id||nextId(lv))},
 lesson(d){const lv=Math.min(+d.lv,P.cur);if(!vocabDone(lv)||!LSN(lv).length){lvSel=lv;V='level';render();return}startLesson(lv)},
 lAns(d){if(LQ.ans[LQ.i]!==undefined)return;LQ.ans[LQ.i]=+d.o;rr()},
 lMove(d){LQ.i=Math.max(0,Math.min(LSN(LQ.lv).length-1,LQ.i+ +d.d));render()},
 lDone(){logAct('l',LQ.lv);P.les=P.les||{};if(!P.les[LQ.lv])P.les[LQ.lv]=Date.now();save();V='ldone';render()},
 pickChunk(d){C.sel=+d.k;rr()},
 setRole(d){C.lab[C.sel]=d.r;const n=itemById(C.lv,C.id).ch.length;for(let j=1;j<=n;j++){const k=(C.sel+j)%n;if(!C.lab[k]){C.sel=k;break}}rr()},
 checkRoles(){const ch=itemById(C.lv,C.id).ch;C.err1=ch.filter((c,k)=>C.lab[k]!==c.r).length;C.checked=true;P.ans++;if(!C.err1)P.cor++;else C.err++;rr()},
 step(d){C.step=+d.s;if(C.step===5)finishCard();rr()},
 gPick(d){if(!C.gpick.includes(+d.k))C.gpick.push(+d.k);rr()},
 gUndo(){C.gpick.pop();rr()},
 gClear(){C.gpick=[];rr()},
 checkGloss(){const ch=itemById(C.lv,C.id).ch;C.gok=C.gpick.every((g,k)=>ch[g].ko===ch[k].ko);P.ans++;if(C.gok)P.cor++;else C.err++;rr()},
 focus(d){C.fa=+d.o;P.ans++;if(C.fa===0)P.cor++;else C.err++;rr()},
 pick(d){if(!C.pick.includes(+d.k))C.pick.push(+d.k);rr()},
 unpick(d){C.pick.splice(+d.j,1);rr()},
 clearPick(){C.pick=[];rr()},
 checkOrder(){C.oc=sameOrder(C.pc,C.pick);P.ans++;if(C.oc)P.cor++;else C.err++;rr()},
 nextCard(){if(C.src==='review'){const q=C.queue;if(!q.length){V='review';render();return}startCard(q[0][0],q[0][1],'review',q.slice(1))}else startCard(C.lv,nextId(C.lv))},
 testStart(d){startTest(+d.lv)},
 tAns(d){const q=Q.list[Q.pos];if(q.ans!==null)return;const it=itemById(q.lv,q.id);q.ans=q.type==='focus'?+d.v:d.v;grade(q,q.type==='focus'?q.ans===0:q.type==='gloss'?q.ans===it.ch[q.k].ko:q.ans===it.ch[q.k].r)},
 tPick(d){const q=Q.list[Q.pos];if(!q.pick.includes(+d.k))q.pick.push(+d.k);rr()},
 tUnpick(d){Q.list[Q.pos].pick.splice(+d.j,1);rr()},
 tClear(){Q.list[Q.pos].pick=[];rr()},
 tOrder(){const q=Q.list[Q.pos];q.ans=q.pick.slice();grade(q,sameOrder(q.pc,q.pick))},
 tNext(){if(Q.pos+1<Q.list.length){Q.pos++;render()}else endTest()},
 review(){V='review';render()},
 readStart(d){const lv=Math.min(+d.lv,P.cur);if(!synDone(lv))return;startRead(lv,+d.r)},
 readNext(d){const lv=Math.min(+d.lv,P.cur);const i=RD(lv).findIndex(r=>!rdOk(lv,r.id));if(i<0){lvSel=lv;V='level';render()}else startRead(lv,i)},
 rAns(d){const st=RQ.list[RQ.pos];if(st.ans!==null)return;st.ans=+d.o;if(st.ans===0)RQ.score++;rr()},
 rNext(){if(RQ.pos+1<RQ.list.length){RQ.pos++;rr()}else endRead()},
 reviewStart(){const ws=shuf(wrongList());if(ws.length)startCard(ws[0][0],ws[0][1],'review',ws.slice(1))},
 reviewOne(d){startCard(+d.lv,d.id,'review',[])}
};
Object.assign(A,GA);
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const f=A[b.dataset.act];if(f){e.preventDefault();f(b.dataset,b)}});
document.addEventListener('submit',e=>{e.preventDefault();
  if(e.target.id==='fl'){const nm=$('#nm').value.trim().slice(0,20),id=$('#sid').value.trim();
    if(!nm){loginErr='이름을 입력하세요.';render();return}if(!/^\d{5}$/.test(id)){loginErr='학번은 숫자 다섯 자리로 입력하세요. (예: 10101)';render();return}doLogin(nm,id)}
  if(e.target.id==='fsp'){const q=VQ.list[VQ.pos];if(q.ans!==null)return;const v=$('#sp').value;if(!v.trim())return;vGrade(norm(v)===norm(L[VQ.lv].W[q.k].w),v)}});
document.addEventListener('keydown',e=>{if(V==='slides'){if(e.key==='ArrowRight')A.slide({d:1});else if(e.key==='ArrowLeft')A.slide({d:-1});else if(e.key===' '&&e.target===document.body){e.preventDefault();A.flip()}}});

/* ---------- 시작 ---------- */
(async()=>{try{L=await G.loadLevels()}catch(e){$('#app').innerHTML=`<div class="card"><p class="err">학습 자료(data 폴더)를 불러오지 못했어요.</p><p class="sub">${esc(e.message)} 파일이 있는지 확인하고 새로고침하세요.</p></div>`;return}
  V='login';render()})();
}
