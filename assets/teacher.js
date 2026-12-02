// 구문 사다리 — 교사용 현황
{
const {esc,API,fmtTime,apiGet}=G;
const $=s=>document.querySelector(s);
const STK=['slides','meaning','spelling','match','quiz'],STN=['카드','뜻','고르기','짝','퀴즈'];
let L=[],rows=null,key='',err='',loading=false,f={g:'',c:'',q:''},sort={k:'id',d:1},sel=null,loadedAt=0;
try{key=sessionStorage.getItem('gubun:tkey')||''}catch(e){}

function stat(r){const P=r.data||{},prac=Object.values(P.prac||{}).reduce((a,v)=>a+(Array.isArray(v)?v.length:0),0),ts=Array.isArray(P.tests)?P.tests:[];
  return{id:String(r.id),name:String(r.name||P.name||''),g:String(r.id)[0]||'',c:String(r.id).slice(1,3),cur:Math.min(+P.cur||0,L.length-1)+1,
    passed:Object.values(P.passed||{}).filter(x=>x==='test'||x==='place').length,voc:Object.keys(P.voc||{}).filter(k=>P.voc[k]&&P.voc[k].quiz).length,prac,
    acc:P.ans?Math.round(P.cor/P.ans*100):null,rd:Object.values(P.rd||{}).reduce((a,v)=>a+Object.values(v||{}).filter(x=>x&&x.ok).length,0),lt:ts[ts.length-1],tests:ts,wrong:(P.wrong||[]).length,last:+P.last||0,P}}
async function load(){if(!key)return;loading=true;err='';render();
  try{const r=await apiGet({action:'list',key});if(!r||!r.ok){err=r&&r.error==='bad_key'?'교사용 비밀번호가 맞지 않아요.':'불러오지 못했어요: '+(r&&r.error||'알 수 없는 오류');rows=null;if(r&&r.error==='bad_key'){key='';try{sessionStorage.removeItem('gubun:tkey')}catch(e){}}}
    else{rows=(r.rows||[]).map(stat);loadedAt=Date.now();try{sessionStorage.setItem('gubun:tkey',key)}catch(e){}}}
  catch(e){err='기록 저장 서버에 연결하지 못했어요. config.js의 API_URL과 Apps Script 배포 설정(액세스: 모든 사용자)을 확인하세요.'}
  loading=false;render()}

function render(){const a=$('#app');
  if(!API){a.innerHTML=`<h1>학생 현황</h1><div class="card"><p class="err" style="margin-top:0">기록 저장 서버가 아직 설정되지 않았어요.</p><p style="margin-bottom:0">README의 2단계(구글 시트와 Apps Script 연결)를 마친 뒤 <b>config.js</b>의 <code>API_URL</code>에 웹 앱 주소를 넣으면 학생 기록이 이 화면에 모입니다.</p></div>`;return}
  if(!key||(!rows&&!loading)){a.innerHTML=`<h1>학생 현황</h1><div class="card" style="max-width:520px"><form id="fk"><label for="k" style="margin-top:0">교사용 비밀번호</label><input id="k" type="password" autocomplete="current-password"><p class="sub" style="margin:8px 0 0">Apps Script의 TEACHER_KEY에 적은 값이에요.</p>${err?`<p class="err">${esc(err)}</p>`:''}<div class="row" style="margin-top:14px"><button class="btn pri" type="submit">들어가기</button></div></form></div>`;return}
  if(loading&&!rows){a.innerHTML='<h1>학생 현황</h1><p class="sub">학생 기록을 불러오는 중…</p>';return}
  if(sel){a.innerHTML=detail(rows.find(r=>r.id===sel));window.scrollTo({top:0});return}
  const gs=[...new Set(rows.map(r=>r.g))].sort(),cs=[...new Set(rows.filter(r=>!f.g||r.g===f.g).map(r=>r.c))].sort();
  let list=rows.filter(r=>(!f.g||r.g===f.g)&&(!f.c||r.c===f.c)&&(!f.q||r.name.includes(f.q)||r.id.includes(f.q)));
  const K=sort.k;list.sort((x,y)=>{const a=x[K]??-1,b=y[K]??-1;return (typeof a==='string'?a.localeCompare(b,'ko',{numeric:true}):a-b)*sort.d});
  const dist=L.map((_,i)=>list.filter(r=>r.cur===i+1).length),mx=Math.max(1,...dist);
  const th=(k,t)=>`<th><button class="nb" style="min-height:36px;padding:4px 6px;font-size:13px" data-sort="${k}">${t}${sort.k===k?(sort.d>0?' ▲':' ▼'):''}</button></th>`;
  a.innerHTML=`<div class="row" style="justify-content:space-between"><h1 style="margin:0">학생 현황</h1><div class="row"><button class="btn sm" data-act="reload">${loading?'불러오는 중…':'새로고침'}</button><button class="btn sm" data-act="csv">CSV 내려받기</button><button class="btn sm" data-act="out">잠그기</button></div></div>
<p class="sub">불러온 시각 ${fmtTime(loadedAt)} · 학생을 누르면 단계별 기록을 볼 수 있어요.${err?` <span class="err">${esc(err)}</span>`:''}</p>
<div class="row" style="align-items:flex-end"><div style="width:120px"><label for="fg">학년</label><select id="fg"><option value="">전체</option>${gs.map(g=>`<option ${f.g===g?'selected':''} value="${esc(g)}">${esc(g)}학년</option>`).join('')}</select></div>
<div style="width:120px"><label for="fc">반</label><select id="fc"><option value="">전체</option>${cs.map(c=>`<option ${f.c===c?'selected':''} value="${esc(c)}">${+c}반</option>`).join('')}</select></div>
<div style="flex:1;min-width:180px"><label for="fq">이름·학번 검색</label><input id="fq" type="text" value="${esc(f.q)}"></div></div>
<div class="stats"><div class="st"><b>${list.length}</b><span>학생 수</span></div><div class="st"><b>${list.length?(list.reduce((a,r)=>a+r.cur,0)/list.length).toFixed(1):'-'}</b><span>평균 현재 단계</span></div><div class="st"><b>${list.filter(r=>r.last&&Date.now()-r.last<7*864e5).length}</b><span>최근 7일 학습</span></div><div class="st"><b>${list.filter(r=>r.last&&Date.now()-r.last>=14*864e5).length}</b><span>2주 이상 미접속</span></div></div>
<div class="card"><p class="lab">현재 단계별 학생 수</p>${dist.map((c,i)=>`<div style="display:grid;grid-template-columns:11em minmax(0,1fr) 2.5em;gap:8px;align-items:center;margin:5px 0;font-size:14px"><span>${i+1}. ${esc(L[i].title)}</span><span class="bar" style="height:14px;border-radius:4px"><i style="width:${c/mx*100}%"></i></span><span style="text-align:right">${c}</span></div>`).join('')}</div>
<h2>학생별 기록</h2><div class="scroll"><table class="stack"><thead><tr>${th('id','학번')}${th('name','이름')}${th('cur','현재 단계')}${th('passed','통과')}${th('voc','어휘 완료')}${th('prac','학습 문장')}${th('rd','독해 통과')}${th('acc','정답률')}<th>최근 테스트</th>${th('wrong','오답')}${th('last','마지막 학습')}</tr></thead><tbody>
${list.map(r=>`<tr class="click" data-id="${esc(r.id)}" tabindex="0"><td>${esc(r.id)}</td><td>${esc(r.name)}</td><td class="n">${r.cur}</td><td class="n">${r.passed}</td><td class="n">${r.voc}</td><td class="n">${r.prac}</td><td class="n">${r.rd}</td><td class="n">${r.acc==null?'-':r.acc+'%'}</td><td class="n">${r.lt?`${+r.lt.lv+1}단계 ${+r.lt.s}/${+r.lt.n}${r.lt.ok?' ✓':''}`:'-'}</td><td class="n">${r.wrong}</td><td class="n">${fmtTime(r.last)}</td></tr>`).join('')||'<tr><td colspan="11">조건에 맞는 학생이 없어요.</td></tr>'}
</tbody></table></div>`}

function detail(r){if(!r)return '<p class="sub">학생을 찾을 수 없어요.</p>';const P=r.P;
  return `<button class="btn sm" data-act="back">← 목록으로</button><h1 style="margin-top:14px">${esc(r.name)} <span class="sub" style="font-size:20px">${esc(r.id)}</span></h1>
<p class="sub">진단 테스트 ${P.placed?'완료':'안 봄'} · 마지막 학습 ${fmtTime(r.last)}</p>
<div class="stats"><div class="st"><b>${r.cur}</b><span>현재 단계</span></div><div class="st"><b>${r.passed}</b><span>통과한 단계</span></div><div class="st"><b>${r.acc==null?'-':r.acc+'%'}</b><span>구문 연습 정답률</span></div><div class="st"><b>${r.wrong}</b><span>오답노트 문장</span></div></div>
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

document.addEventListener('submit',e=>{if(e.target.id==='fk'){e.preventDefault();key=$('#k').value.trim();if(key)load()}});
document.addEventListener('change',e=>{if(e.target.id==='fg'){f.g=e.target.value;f.c='';render()}if(e.target.id==='fc'){f.c=e.target.value;render()}});
document.addEventListener('input',e=>{if(e.target.id==='fq'){f.q=e.target.value.trim();const p=e.target.selectionStart;render();const i=$('#fq');i.focus();i.setSelectionRange(p,p)}});
document.addEventListener('click',e=>{const s=e.target.closest('[data-sort]');if(s){const k=s.dataset.sort;sort=sort.k===k?{k,d:-sort.d}:{k,d:['id','name'].includes(k)?1:-1};render();return}
  const tr=e.target.closest('tr[data-id]');if(tr){sel=tr.dataset.id;render();return}
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
  if(a==='reload')load();if(a==='csv')csv();if(a==='back'){sel=null;render()}if(a==='out'){key='';rows=null;try{sessionStorage.removeItem('gubun:tkey')}catch(e){}render()}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('tr[data-id]')){sel=e.target.dataset.id;render()}});
(async()=>{try{L=await G.loadLevels()}catch(e){$('#app').innerHTML='<p class="err">학습 자료를 불러오지 못했어요.</p>';return}render();if(key)load()})();
}
