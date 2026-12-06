// 구문 사다리 — 교사용 현황
{
const {esc,fmtTime,apiGet}=G;
const SV=G.allServers(),API=SV[0]||'';let partial='';
const $=s=>document.querySelector(s);
const STK=['slides','meaning','spelling','match','quiz'],STN=['카드','뜻','고르기','짝','퀴즈'];
let L=[],rows=null,key='',err='',loading=false,f={g:'',c:'',q:''},sort={k:'id',d:1},sel=null,loadedAt=0,mode='students',calDay=null;
const p2=n=>String(n).padStart(2,'0');
const dayKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
const today=()=>dayKey(Date.now());
let day=today(),rFrom='',rTo='';
const shiftDay=(k,n)=>{const [y,m,d]=k.split('-').map(Number);return dayKey(new Date(y,m-1,d+n).getTime())};
const KN={sec:'학습 시간',v:'어휘 활동',l:'개념 익히기',c:'문장 연습',t:'구문 테스트',tp:'테스트 통과',r:'독해',rp:'독해 통과',g:'게임',pt:'진단 테스트'};
/* 하루 기록: 일자별 로그가 있으면 그것을, 없으면(업데이트 전) 저장된 시각으로 추정 */
function dayOf(P,k){const L0=(P.log||{})[k];if(L0)return Object.assign({},L0,{est:false});
  const e={est:true},add=(kk,lv)=>{e[kk]=(e[kk]||0)+1;if(lv!=null){e.lv=e.lv||[];if(!e.lv.includes(+lv+1))e.lv.push(+lv+1)}};
  (P.tests||[]).forEach(t=>{if(t.at&&dayKey(t.at)===k){add('t',t.lv);if(t.ok)add('tp',t.lv)}});
  Object.entries(P.voc||{}).forEach(([lv,v])=>Object.values(v||{}).forEach(ts=>{if(typeof ts==='number'&&ts>1e12&&dayKey(ts)===k)add('v',lv)}));
  Object.entries(P.les||{}).forEach(([lv,ts])=>{if(typeof ts==='number'&&ts>1e12&&dayKey(ts)===k)add('l',lv)});
  Object.entries(P.rd||{}).forEach(([lv,v])=>Object.values(v||{}).forEach(x=>{if(x&&x.at&&dayKey(x.at)===k){add('r',lv);if(x.ok)add('rp',lv)}}));
  return Object.keys(e).length>1?e:null}
const actN=e=>e?(e.v||0)+(e.l||0)+(e.c||0)+(e.t||0)+(e.r||0)+(e.g||0)+(e.pt||0):0;
const mins=e=>e&&e.sec?Math.max(1,Math.round(e.sec/60)):0;
try{key=sessionStorage.getItem('gubun:tkey')||''}catch(e){}

function stat(r){const P=r.data||{},prac=Object.values(P.prac||{}).reduce((a,v)=>a+(Array.isArray(v)?v.length:0),0),ts=Array.isArray(P.tests)?P.tests:[];
  return{id:String(r.id),name:String(r.name||P.name||''),g:String(r.id)[0]||'',c:String(r.id).slice(1,3),cur:Math.min(+P.cur||0,L.length-1)+1,
    passed:Object.values(P.passed||{}).filter(x=>x==='test'||x==='place').length,voc:Object.keys(P.voc||{}).filter(k=>P.voc[k]&&P.voc[k].quiz).length,prac,
    acc:P.ans?Math.round(P.cor/P.ans*100):null,rd:Object.values(P.rd||{}).reduce((a,v)=>a+Object.values(v||{}).filter(x=>x&&x.ok).length,0),lt:ts[ts.length-1],tests:ts,wrong:(P.wrong||[]).length,last:+P.last||0,P}}
async function load(){if(!key)return;loading=true;err='';render();
  partial='';
  /* 등록된 모든 기록 서버에 같은 비밀번호로 물어보고, 받아 준 서버의 학생만 합친다 */
  const res=await Promise.allSettled(SV.map(u=>apiGet({action:'list',key},u)));
  const okRes=res.filter(x=>x.status==='fulfilled'&&x.value&&x.value.ok),down=res.filter(x=>x.status!=='fulfilled').length;
  if(okRes.length){const seen=new Map();okRes.forEach(x=>(x.value.rows||[]).forEach(r=>{if(!seen.has(String(r.id)))seen.set(String(r.id),r)}));
    rows=[...seen.values()].map(stat);loadedAt=Date.now();try{sessionStorage.setItem('gubun:tkey',key)}catch(e){}
    if(down)partial=`기록 서버 ${SV.length}개 중 ${down}개에 연결하지 못했어요. 그 서버의 학생은 빠져 있을 수 있어요.`}
  else if(down===SV.length){err='기록 저장 서버에 연결하지 못했어요. config.js의 주소와 Apps Script 배포 설정(액세스: 모든 사용자)을 확인하세요.'}
  else{err='교사용 비밀번호가 맞지 않아요.';rows=null;key='';try{sessionStorage.removeItem('gubun:tkey')}catch(e){}}
  loading=false;render()}

function render(){const a=$('#app');
  if(!API){a.innerHTML=`<h1>학생 현황</h1><div class="card"><p class="err" style="margin-top:0">기록 저장 서버가 아직 설정되지 않았어요.</p><p style="margin-bottom:0">README의 2단계(구글 시트와 Apps Script 연결)를 마친 뒤 <b>config.js</b>의 <code>API_URL</code>에 웹 앱 주소를 넣으면 학생 기록이 이 화면에 모입니다.</p></div>`;return}
  if(!key||(!rows&&!loading)){a.innerHTML=`<h1>학생 현황</h1><div class="card" style="max-width:520px"><form id="fk"><label for="k" style="margin-top:0">교사용 비밀번호</label><input id="k" type="password" autocomplete="current-password"><p class="sub" style="margin:8px 0 0">Apps Script의 TEACHER_KEY에 적은 값이에요.</p>${err?`<p class="err">${esc(err)}</p>`:''}<div class="row" style="margin-top:14px"><button class="btn pri" type="submit">들어가기</button></div></form>
<details style="margin-top:18px"><summary>총괄 선생님용: 다른 선생님께 줄 '확인 코드' 만들기</summary><p class="sub" style="margin:8px 0">내 교사용 비밀번호를 넣으면 64자리 확인 코드가 만들어져요. 다른 선생님은 이 코드를 Apps Script의 ADMIN_CODE에 적으면 돼요. 코드로는 비밀번호를 알아낼 수 없어요.</p>
<form id="fh"><label for="hk" style="margin-top:0">내 교사용 비밀번호</label><input id="hk" type="password" autocomplete="off"><div class="row" style="margin-top:10px"><button class="btn sm" type="submit">확인 코드 만들기</button></div></form><p id="hout" style="word-break:break-all;font-family:ui-monospace,Menlo,monospace;font-size:14px;margin:10px 0 0"></p></details></div>`;return}
  if(loading&&!rows){a.innerHTML='<h1>학생 현황</h1><p class="sub">학생 기록을 불러오는 중…</p>';return}
  if(sel){a.innerHTML=detail(rows.find(r=>r.id===sel));window.scrollTo({top:0});return}
  const gs=[...new Set(rows.map(r=>r.g))].sort(),cs=[...new Set(rows.filter(r=>!f.g||r.g===f.g).map(r=>r.c))].sort();
  let list=rows.filter(r=>(!f.g||r.g===f.g)&&(!f.c||r.c===f.c)&&(!f.q||r.name.includes(f.q)||r.id.includes(f.q)));
  const K=sort.k;list.sort((x,y)=>{const a=x[K]??-1,b=y[K]??-1;return (typeof a==='string'?a.localeCompare(b,'ko',{numeric:true}):a-b)*sort.d});
  const dist=L.map((_,i)=>list.filter(r=>r.cur===i+1).length),mx=Math.max(1,...dist);
  const th=(k,t)=>`<th><button class="nb" style="min-height:36px;padding:4px 6px;font-size:13px" data-sort="${k}">${t}${sort.k===k?(sort.d>0?' ▲':' ▼'):''}</button></th>`;
  if(mode==='daily'){a.innerHTML=daily(list,gs,cs);return}
  a.innerHTML=`${tabs()}<div class="row" style="justify-content:space-between"><h1 style="margin:0">학생 현황</h1><div class="row"><button class="btn sm" data-act="reload">${loading?'불러오는 중…':'새로고침'}</button><button class="btn sm" data-act="csv">CSV 내려받기</button><button class="btn sm" data-act="out">잠그기</button></div></div>
<p class="sub">불러온 시각 ${fmtTime(loadedAt)} · 학생을 누르면 단계별 기록을 볼 수 있어요.${err?` <span class="err">${esc(err)}</span>`:''}${partial?` <span class="err">${esc(partial)}</span>`:''}</p>
<div class="row" style="align-items:flex-end"><div style="width:120px"><label for="fg">학년</label><select id="fg"><option value="">전체</option>${gs.map(g=>`<option ${f.g===g?'selected':''} value="${esc(g)}">${esc(g)}학년</option>`).join('')}</select></div>
<div style="width:120px"><label for="fc">반</label><select id="fc"><option value="">전체</option>${cs.map(c=>`<option ${f.c===c?'selected':''} value="${esc(c)}">${+c}반</option>`).join('')}</select></div>
<div style="flex:1;min-width:180px"><label for="fq">이름·학번 검색</label><input id="fq" type="text" value="${esc(f.q)}"></div></div>
<div class="stats"><div class="st"><b>${list.length}</b><span>학생 수</span></div><div class="st"><b>${list.length?(list.reduce((a,r)=>a+r.cur,0)/list.length).toFixed(1):'-'}</b><span>평균 현재 단계</span></div><div class="st"><b>${list.filter(r=>r.last&&Date.now()-r.last<7*864e5).length}</b><span>최근 7일 학습</span></div><div class="st"><b>${list.filter(r=>r.last&&Date.now()-r.last>=14*864e5).length}</b><span>2주 이상 미접속</span></div></div>
<div class="card"><p class="lab">현재 단계별 학생 수</p>${dist.map((c,i)=>`<div style="display:grid;grid-template-columns:11em minmax(0,1fr) 2.5em;gap:8px;align-items:center;margin:5px 0;font-size:14px"><span>${i+1}. ${esc(L[i].title)}</span><span class="bar" style="height:14px;border-radius:4px"><i style="width:${c/mx*100}%"></i></span><span style="text-align:right">${c}</span></div>`).join('')}</div>
<h2>학생별 기록</h2><div class="scroll"><table class="stack"><thead><tr>${th('id','학번')}${th('name','이름')}${th('cur','현재 단계')}${th('passed','통과')}${th('voc','어휘 완료')}${th('prac','학습 문장')}${th('rd','독해 통과')}${th('acc','정답률')}<th>최근 테스트</th>${th('wrong','오답')}${th('last','마지막 학습')}</tr></thead><tbody>
${list.map(r=>`<tr class="click" data-id="${esc(r.id)}" tabindex="0"><td>${esc(r.id)}</td><td>${esc(r.name)}</td><td class="n">${r.cur}</td><td class="n">${r.passed}</td><td class="n">${r.voc}</td><td class="n">${r.prac}</td><td class="n">${r.rd}</td><td class="n">${r.acc==null?'-':r.acc+'%'}</td><td class="n">${r.lt?`${+r.lt.lv+1}단계 ${+r.lt.s}/${+r.lt.n}${r.lt.ok?' ✓':''}`:'-'}</td><td class="n">${r.wrong}</td><td class="n">${fmtTime(r.last)}</td></tr>`).join('')||'<tr><td colspan="11">조건에 맞는 학생이 없어요.</td></tr>'}
</tbody></table></div>`}

function tabs(){return `<div class="row" style="gap:6px;margin-bottom:14px"><button class="btn sm ${mode==='students'?'pri':''}" data-act="mode" data-m="students">학생별 보기</button><button class="btn sm ${mode==='daily'?'pri':''}" data-act="mode" data-m="daily">일자별 보기</button></div>`}
function filters(gs,cs){return `<div class="row" style="align-items:flex-end"><div style="width:120px"><label for="fg">학년</label><select id="fg"><option value="">전체</option>${gs.map(g=>`<option ${f.g===g?'selected':''} value="${esc(g)}">${esc(g)}학년</option>`).join('')}</select></div>
<div style="width:120px"><label for="fc">반</label><select id="fc"><option value="">전체</option>${cs.map(c=>`<option ${f.c===c?'selected':''} value="${esc(c)}">${+c}반</option>`).join('')}</select></div>
<div style="flex:1;min-width:180px"><label for="fq">이름·학번 검색</label><input id="fq" type="text" value="${esc(f.q)}"></div></div>`}
function daily(list,gs,cs){const rowsD=list.map(r=>({r,e:dayOf(r.P,day)})),act=rowsD.filter(x=>actN(x.e)>0).sort((a,b)=>a.r.id.localeCompare(b.r.id,'ko',{numeric:true})),idle=rowsD.filter(x=>!actN(x.e));
  const sum=k=>act.reduce((a,x)=>a+(x.e[k]||0),0),anyEst=act.some(x=>x.e.est),d=new Date(day+'T00:00'),wd='일월화수목금토'[d.getDay()];
  return `${tabs()}<div class="row" style="justify-content:space-between"><h1 style="margin:0">일자별 학습 기록</h1><button class="btn sm" data-act="reload">${loading?'불러오는 중…':'새로고침'}</button></div>
<p class="sub">날짜를 고르면 그날 학습한 학생과 활동량이 나와요. 불러온 시각 ${fmtTime(loadedAt)}</p>
<div class="row" style="align-items:flex-end"><button class="btn sm" data-act="dprev" aria-label="이전 날">◀</button><div style="width:180px"><label for="dday" style="margin-top:0">날짜</label><input id="dday" type="date" value="${day}" max="${today()}"></div><button class="btn sm" data-act="dnext" aria-label="다음 날" ${day>=today()?'disabled':''}>▶</button><button class="btn sm" data-act="dtoday">오늘</button><span class="sub" style="margin:0 0 10px">${d.getMonth()+1}월 ${d.getDate()}일 (${wd})</span></div>
${filters(gs,cs)}
<div class="stats"><div class="st"><b>${act.length}<small style="font-size:14px"> / ${list.length}</small></b><span>이날 학습한 학생</span></div><div class="st"><b>${act.reduce((a,x)=>a+mins(x.e),0)}분</b><span>총 학습 시간(추정)</span></div><div class="st"><b>${sum('c')}</b><span>문장 연습</span></div><div class="st"><b>${sum('tp')}<small style="font-size:14px"> / ${sum('t')}</small></b><span>구문 테스트 통과 / 응시</span></div></div>
${anyEst?'<p class="note">표시(*)가 있는 학생은 일자별 기록 기능이 생기기 전의 날이라, 저장된 테스트·활동 완료 시각으로 추정한 기록이에요. 문장 연습 수와 학습 시간은 나오지 않아요.</p>':''}
<div class="scroll"><table class="stack"><thead><tr><th>학번</th><th>이름</th><th>학습 시간</th><th>어휘 활동</th><th>개념</th><th>문장 연습</th><th>구문 테스트</th><th>독해</th><th>게임</th><th>공부한 단계</th></tr></thead><tbody>
${act.map(({r,e})=>`<tr class="click" data-id="${esc(r.id)}" tabindex="0"><td>${esc(r.id)}${e.est?' *':''}</td><td>${esc(r.name)}</td><td class="n">${e.est?'-':mins(e)+'분'}</td><td class="n">${e.v||0}</td><td class="n">${e.l?'✓':'-'}</td><td class="n">${e.est?'-':(e.c||0)}</td><td class="n">${e.t?`${e.tp||0}/${e.t} 통과`:'-'}</td><td class="n">${e.r?`${e.rp||0}/${e.r} 통과`:'-'}</td><td class="n">${e.g||0}</td><td>${(e.lv||[]).sort((a,b)=>a-b).map(x=>x+'단계').join(', ')||(e.pt?'진단 테스트':'-')}</td></tr>`).join('')||'<tr><td colspan="10">이날 학습한 학생이 없어요.</td></tr>'}
</tbody></table></div>
<h2>이날 학습하지 않은 학생 <span class="sub" style="font-size:15px;font-weight:400">· ${idle.length}명</span></h2>
${idle.length?`<div class="row" style="gap:6px">${idle.sort((a,b)=>a.r.id.localeCompare(b.r.id,'ko',{numeric:true})).map(({r})=>`<button class="pill" style="border:0;cursor:pointer;min-height:36px" data-sel="${esc(r.id)}">${esc(r.id)} ${esc(r.name)}</button>`).join('')}</div>`:'<p class="sub">모두 학습했어요!</p>'}
<h2>기간별 기록 내려받기</h2><div class="card"><div class="row" style="align-items:flex-end"><div style="width:180px"><label for="rf" style="margin-top:0">시작일</label><input id="rf" type="date" value="${rFrom||shiftDay(day,-6)}" max="${today()}"></div><div style="width:180px"><label for="rt" style="margin-top:0">종료일</label><input id="rt" type="date" value="${rTo||day}" max="${today()}"></div><button class="btn sm pri" data-act="rcsv">CSV 내려받기</button></div>
<p class="sub" style="margin:8px 0 0">지금 고른 학년·반·검색 조건의 학생만, 학습한 날마다 한 줄씩 들어가요.</p></div>`}
function calendar(r){const P=r.P,end=today(),start=shiftDay(end,-27),s0=new Date(start+'T00:00'),lead=(s0.getDay()+6)%7,cells=[];
  for(let i=0;i<lead;i++)cells.push(null);for(let i=0;i<28;i++){const k=shiftDay(start,i);cells.push({k,e:dayOf(P,k)})}
  const lvl=n=>n===0?0:n<4?1:n<10?2:n<20?3:4,pick=calDay&&cells.find(c=>c&&c.k===calDay),days=cells.filter(c=>c&&actN(c.e)).length;
  return `<h2>최근 4주 학습 달력 <span class="sub" style="font-size:15px;font-weight:400">· 학습한 날 ${days}일</span></h2>
<div class="cal"><div class="calh">${'월화수목금토일'.split('').map(x=>`<span>${x}</span>`).join('')}</div><div class="calg">${cells.map(c=>c?`<button class="cd l${lvl(actN(c.e))}${c.k===calDay?' sel':''}${c.k===end?' td':''}" data-day="${c.k}" title="${c.k} · 활동 ${actN(c.e)}"><span>${+c.k.slice(8)}</span></button>`:'<span></span>').join('')}</div>
<div class="row" style="gap:6px;font-size:12px;color:var(--mute);margin-top:6px">적음 ${[0,1,2,3,4].map(i=>`<i class="cd l${i}" style="width:14px;height:14px;min-height:0;display:inline-block;border-radius:3px"></i>`).join('')} 많음 · 날짜를 누르면 그날 한 일이 나와요.</div></div>
${pick?(()=>{const e=pick.e;return actN(e)?`<div class="card" style="margin-top:10px"><p class="lab">${pick.k} ${e.est?'(추정 기록)':''}</p><p style="margin:0">${[e.est?'':`학습 시간 약 ${mins(e)}분`,e.v?`어휘 활동 ${e.v}회`:'',e.l?'개념 익히기 완료':'',e.c?`문장 연습 ${e.c}개`:'',e.t?`구문 테스트 ${e.t}회(통과 ${e.tp||0})`:'',e.r?`독해 ${e.r}회(통과 ${e.rp||0})`:'',e.g?`게임 ${e.g}회`:'',e.pt?'진단 테스트':''].filter(Boolean).join(' · ')}${(e.lv||[]).length?` · ${e.lv.sort((a,b)=>a-b).map(x=>x+'단계').join(', ')}`:''}</p></div>`:`<p class="sub" style="margin-top:10px">${pick.k}: 학습 기록이 없어요.</p>`})():''}`}
function rangeCsv(){const from=$('#rf').value,to=$('#rt').value;if(!from||!to||from>to)return;
  const list=rows.filter(r=>(!f.g||r.g===f.g)&&(!f.c||r.c===f.c)&&(!f.q||r.name.includes(f.q)||r.id.includes(f.q))).sort((a,b)=>a.id.localeCompare(b.id,'ko',{numeric:true}));
  const head=['날짜','학번','이름','학습시간(분)','어휘활동','개념익히기','문장연습','구문테스트응시','구문테스트통과','독해시도','독해통과','게임','공부한단계','추정여부'],q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',out=[head.join(',')];
  for(let k=from;k<=to;k=shiftDay(k,1))for(const r of list){const e=dayOf(r.P,k);if(!actN(e))continue;out.push([k,r.id,r.name,e.est?'':mins(e),e.v||0,e.l?1:0,e.est?'':(e.c||0),e.t||0,e.tp||0,e.r||0,e.rp||0,e.g||0,(e.lv||[]).sort((a,b)=>a-b).join(' '),e.est?'추정':''].map(q).join(','))}
  const b=new Blob(['\ufeff'+out.join('\n')],{type:'text/csv'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`구문사다리_일자별_${from}_${to}.csv`;document.body.appendChild(a);a.click();a.remove()}
function detail(r){if(!r)return '<p class="sub">학생을 찾을 수 없어요.</p>';const P=r.P;
  return `<button class="btn sm" data-act="back">← 목록으로</button><h1 style="margin-top:14px">${esc(r.name)} <span class="sub" style="font-size:20px">${esc(r.id)}</span></h1>
<p class="sub">진단 테스트 ${P.placed?'완료':'안 봄'} · 마지막 학습 ${fmtTime(r.last)}</p>
<div class="stats"><div class="st"><b>${r.cur}</b><span>현재 단계</span></div><div class="st"><b>${r.passed}</b><span>통과한 단계</span></div><div class="st"><b>${r.acc==null?'-':r.acc+'%'}</b><span>구문 연습 정답률</span></div><div class="st"><b>${r.wrong}</b><span>오답노트 문장</span></div></div>
${calendar(r)}
<h2>단계별 진행</h2><div class="scroll"><table class="stack"><thead><tr><th>단계</th><th>상태</th><th>어휘 (카드·뜻·고르기·짝·퀴즈)</th><th>개념</th><th>학습 문장</th><th>구문 테스트 (최고/횟수)</th><th>독해 (통과/지문)</th></tr></thead><tbody>
${L.map((l,i)=>{const v=(P.voc||{})[i]||{},pr=((P.prac||{})[i]||[]).length,ts=r.tests.filter(t=>+t.lv===i),best=ts.length?Math.max(...ts.map(t=>+t.s)):null,ps=(P.passed||{})[i];
  return `<tr><td>${i+1}. ${esc(l.title)}</td><td>${ps==='test'?'<span class="pill g">통과</span>':ps==='place'?'<span class="pill g">진단 통과</span>':ps==='pick'?'<span class="pill">건너뜀</span>':i<=(+P.cur||0)?'<span class="pill b">학습 중</span>':'<span class="pill">잠김</span>'}</td>
<td>${STK.map((k,j)=>`<span style="color:var(${v[k]?'--ok':'--line'});font-weight:700" title="${STN[j]}">${v[k]?'●':'○'}</span>`).join(' ')} <span class="sub" style="font-size:13px">${STK.filter(k=>v[k]).length}/5</span></td><td>${(P.les||{})[i]?'✓':'-'}</td><td class="n">${pr}/${l.items.length}</td><td class="n">${best==null?'-':`${best}/12 · ${ts.length}회`}</td><td class="n">${(l.readings||[]).length?`${(l.readings||[]).filter(x=>((P.rd||{})[i]||{})[x.id]&&P.rd[i][x.id].ok).length}/${l.readings.length}`:'-'}</td></tr>`}).join('')}
</tbody></table></div>
<h2>최근 테스트</h2>${r.tests.length?`<table><thead><tr><th>날짜</th><th>단계</th><th>점수</th><th>결과</th></tr></thead><tbody>${r.tests.slice(-15).reverse().map(t=>`<tr><td>${fmtTime(t.at)}</td><td>${+t.lv+1}단계</td><td class="n">${+t.s}/${+t.n}</td><td>${t.ok?'통과':'미통과'}</td></tr>`).join('')}</tbody></table>`:'<p class="sub">아직 본 테스트가 없어요.</p>'}
<h2>오답노트 문장</h2>${(P.wrong||[]).length?`<div class="list">${P.wrong.map(k=>{const [lv,id]=String(k).split(':'),it=L[+lv]&&L[+lv].items.find(x=>x.id===id);return it?`<div class="li" style="cursor:default"><span class="pill">${+lv+1}단계</span><span class="en2">${esc(it.en)}</span></div>`:''}).join('')}</div>`:'<p class="sub">없음</p>'}`}

function csv(){const head=['학번','이름','현재단계','통과단계수','어휘완료단계','학습문장수','독해통과','정답률','최근테스트','오답수','마지막학습'];
  const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const lines=[head.join(',')].concat(rows.map(r=>[r.id,r.name,r.cur,r.passed,r.voc,r.prac,r.rd,r.acc==null?'':r.acc,r.lt?`${+r.lt.lv+1}단계 ${r.lt.s}/${r.lt.n}`:'',r.wrong,r.last?new Date(r.last).toLocaleString('ko-KR'):''].map(q).join(',')));
  const b=new Blob(['﻿'+lines.join('\n')],{type:'text/csv'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`구문사다리_학생현황_${new Date().toISOString().slice(0,10)}.csv`;document.body.appendChild(a);a.click();a.remove()}

document.addEventListener('submit',async e=>{if(e.target.id==='fk'){e.preventDefault();key=$('#k').value.trim();if(key)load()}
  if(e.target.id==='fh'){e.preventDefault();const v=$('#hk').value.trim(),o=$('#hout');if(!v)return;
    try{const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v));const hex=[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');
      o.innerHTML='';o.append('확인 코드: ',Object.assign(document.createElement('b'),{textContent:hex}),' ');const c=Object.assign(document.createElement('button'),{className:'btn sm',type:'button',textContent:'복사'});c.onclick=async()=>{try{await navigator.clipboard.writeText(hex);c.textContent='복사됨'}catch(x){}};o.append(c)}
    catch(x){o.textContent='이 브라우저에서는 만들 수 없어요. 주소가 https://로 시작하는지 확인하세요.'}}});
document.addEventListener('change',e=>{if(e.target.id==='fg'){f.g=e.target.value;f.c='';render()}if(e.target.id==='fc'){f.c=e.target.value;render()}
  if(e.target.id==='dday'&&e.target.value){day=e.target.value>today()?today():e.target.value;render()}if(e.target.id==='rf')rFrom=e.target.value;if(e.target.id==='rt')rTo=e.target.value});
document.addEventListener('input',e=>{if(e.target.id==='fq'){f.q=e.target.value.trim();const p=e.target.selectionStart;render();const i=$('#fq');i.focus();i.setSelectionRange(p,p)}});
document.addEventListener('click',e=>{const s=e.target.closest('[data-sort]');if(s){const k=s.dataset.sort;sort=sort.k===k?{k,d:-sort.d}:{k,d:['id','name'].includes(k)?1:-1};render();return}
  const tr=e.target.closest('tr[data-id]');if(tr){sel=tr.dataset.id;calDay=null;render();return}
  const sb=e.target.closest('[data-sel]');if(sb){sel=sb.dataset.sel;calDay=null;render();return}
  const cd=e.target.closest('[data-day]');if(cd){calDay=calDay===cd.dataset.day?null:cd.dataset.day;const y=window.scrollY;render();window.scrollTo({top:y});return}
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
  if(a==='mode'){mode=b.dataset.m;render()}if(a==='dprev'){day=shiftDay(day,-1);render()}if(a==='dnext'&&day<today()){day=shiftDay(day,1);render()}if(a==='dtoday'){day=today();render()}if(a==='rcsv')rangeCsv();
  if(a==='reload')load();if(a==='csv')csv();if(a==='back'){sel=null;render()}if(a==='out'){key='';rows=null;try{sessionStorage.removeItem('gubun:tkey')}catch(e){}render()}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('tr[data-id]')){sel=e.target.dataset.id;render()}});
(async()=>{try{L=await G.loadLevels()}catch(e){$('#app').innerHTML='<p class="err">학습 자료를 불러오지 못했어요.</p>';return}render();if(key)load()})();
}
