/**
 * 구문 사다리 — 학습 기록 저장용 Google Apps Script
 *
 * 사용 방법 (자세한 내용은 README.md 2단계)
 * 1. 구글 시트를 새로 만들고 [확장 프로그램] → [Apps Script]를 엽니다.
 * 2. 기본으로 있던 코드를 모두 지우고 이 파일 내용을 붙여 넣습니다.
 * 3. 아래 TEACHER_KEY를 선생님만 아는 비밀번호로 바꿉니다.
 *    ※ 이 비밀번호는 Apps Script 안에만 적으세요. GitHub의 이 파일에는 적지 마세요.
 * 4. [배포] → [새 배포] → 유형: 웹 앱 / 실행 사용자: 나 / 액세스 권한: 모든 사용자 → [배포]
 * 5. 나온 '웹 앱 URL'을 GitHub의 config.js에 있는 API_URL에 붙여 넣습니다.
 */

const TEACHER_KEY = '여기에-교사용-비밀번호를-적으세요';

// (선택) 여러 선생님이 기록 서버를 나눠 쓸 때, 총괄 선생님이 알려 준 '확인 코드'(영문·숫자 64자리).
// 이 코드를 적어 두면 총괄 선생님이 자기 비밀번호로 이 서버의 학생 목록도 볼 수 있어요.
// 확인 코드로는 총괄 선생님의 비밀번호를 알아낼 수 없어요. 쓰지 않으면 '' 그대로 두세요.
const ADMIN_CODE = '';

function sha256_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

const SHEET_NAME = '학습기록';
const HEAD = ['학번', '이름', '현재단계', '통과단계수', '어휘완료단계', '학습문장수', '정답률(%)', '최근테스트', '오답수', '마지막학습', '기록(수정 금지)'];

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEAD);
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('@');
    sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold');
  }
  return sh;
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function findRow_(sh, id) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return -1;
  const ids = sh.getRange(2, 1, n, 1).getDisplayValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]).trim() === String(id)) return i + 2;
  return -1;
}

function validId_(id) { return /^\d{5}$/.test(String(id || '')); }
function cleanName_(s) { return String(s || '').trim().slice(0, 20); }

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.action === 'load') return out_(load_(p.id, p.name));
    if (p.action === 'list') {
      const k = String(p.key || '');
      const code = String(ADMIN_CODE || '').trim().toLowerCase();
      if (!(k === TEACHER_KEY || (code && sha256_(k) === code))) return out_({ ok: false, error: 'bad_key' });
      return out_(list_());
    }
    return out_({ ok: true, service: 'gubun-ladder' });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (b.action === 'save') return out_(save_(b));
    return out_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}

function load_(id, name) {
  if (!validId_(id)) return { ok: false, error: 'bad_id' };
  const sh = sheet_();
  const row = findRow_(sh, id);
  if (row < 0) return { ok: true, data: null };
  const v = sh.getRange(row, 1, 1, HEAD.length).getValues()[0];
  if (cleanName_(v[1]) !== cleanName_(name)) return { ok: false, error: 'name_mismatch' };
  let data = null;
  try { data = JSON.parse(v[HEAD.length - 1] || 'null'); } catch (x) { data = null; }
  return { ok: true, data: data };
}

function save_(b) {
  const id = String(b.id || ''), name = cleanName_(b.name);
  if (!validId_(id) || !name) return { ok: false, error: 'bad_id' };
  const json = JSON.stringify(b.data || {});
  if (json.length > 45000) return { ok: false, error: 'too_large' };
  const s = b.summary || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = sheet_();
    const row = findRow_(sh, id);
    if (row > 0) {
      const old = sh.getRange(row, 2).getValue();
      if (cleanName_(old) !== name) return { ok: false, error: 'name_mismatch' };
    }
    const last = s.last ? new Date(Number(s.last)) : new Date();
    const vals = [id, name, s.cur || 1, s.passed || 0, s.vocab || 0, s.prac || 0, s.acc || 0, s.last_test || '', s.wrong || 0, last, json];
    if (row > 0) sh.getRange(row, 1, 1, vals.length).setValues([vals]);
    else { sh.appendRow(vals); sh.getRange(sh.getLastRow(), 1).setNumberFormat('@').setValue(id); }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function list_() {
  const sh = sheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return { ok: true, rows: [] };
  const vals = sh.getRange(2, 1, n, HEAD.length).getValues();
  const rows = [];
  vals.forEach(v => {
    if (!v[0]) return;
    let data = {};
    try { data = JSON.parse(v[HEAD.length - 1] || '{}'); } catch (x) {}
    rows.push({ id: String(v[0]), name: String(v[1]), data: data });
  });
  return { ok: true, rows: rows };
}

/** Apps Script 편집기에서 실행해 보는 연결 확인용 함수 (선택) */
function testSetup() {
  sheet_();
  Logger.log('시트 준비 완료: ' + SHEET_NAME);
}
