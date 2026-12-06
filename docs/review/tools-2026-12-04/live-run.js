// 對執行中的後端實測，有斷言的版本（2026-12-04；2026-12-05 改成 D-109 的行為，並補上 D-110 的截止日、#252 的前端修正、Y-06 與逐題得分；再補 D-111 詳情與作業頁的截止日；2026-12-06 補 D-114～D-122）。
// 用法：node live-run.js      後端在 :8080、前端（套了 standalone-actor-switch.patch）在 :4200；Node 18 以上。
// 每次都自己建立一個新的專案與案件，所以可以對同一個後端重複跑。有任何一項不符就以 1 結束。
const { open, close, BE, token } = require('./lib');

const API = BE + '/api/quality-inspection';
const MGR = ['demo-manager', 'HOSPITAL_MANAGER'];
const AUD = ['aud-1', 'AUDITOR'];
const ADMIN = ['admin-1', 'SYSTEM_ADMIN'];
const DUAL = ['reviewer-1', ['REVIEWER', 'REREVIEWER']]; // 同時是初審與複審醫師
const REV2 = ['reviewer-2', 'REVIEWER'];
const REV3 = ['reviewer-3', 'REVIEWER'];
const MGR_H002 = ['mgr-h002', 'HOSPITAL_MANAGER', 'H002']; // 別院的管理者

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok || detail === undefined ? '' : '\n         ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 500)));
}
const eq = (name, actual, expected) => check(name, JSON.stringify(actual) === JSON.stringify(expected), `得到 ${JSON.stringify(actual)}，預期 ${JSON.stringify(expected)}`);

async function api(method, path, [uid, role, hosp], body) {
  const r = await fetch(API + path, {
    method, headers: { 'api-key': token(uid, role, hosp), 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null; try { json = await r.json(); } catch { /* 沒有內容 */ }
  return { status: r.status, data: json && json.data, code: json && json.error && json.error.code };
}
async function must(label, p) {
  const r = await p;
  if (r.status !== 200 && r.status !== 201) throw new Error(`準備步驟失敗：${label} -> ${r.status} ${r.code}`);
  return r.data;
}
const listIds = async (actor, query) => {
  const r = await api('GET', '/review-cases?size=100' + (query ? '&' + query : ''), actor);
  return { status: r.status, code: r.code, ids: r.data ? r.data.content.map(c => c.caseId) : null, total: r.data && r.data.totalElements };
};

// 一個角色開一個分頁；fn 結束後關掉。
async function as([uid, role, hosp], fn) {
  const s = await open(role, uid, hosp);
  const lastList = () => [...s.log.api].reverse().find(a => a.m === 'GET' && /^\/review-cases\?/.test(a.u));
  const query = () => new URLSearchParams((lastList() || { u: '?' }).u.split('?')[1]);
  const calls = (m, re) => s.log.api.filter(a => a.m === m && re.test(a.u));
  const text = async () => (await s.page.locator('body').innerText());
  const has = async sel => (await s.page.locator(sel).count()) > 0;
  const click = async (sel, wait = 900) => { await s.page.locator(sel).first().click({ timeout: 5000 }); await s.settle(wait); };
  try { await fn({ ...s, query, calls, text, has, click }); } finally { await s.page.context().close(); }
}
const MY_QUEUE_TAB = '[data-testid=case-list-tab-my-queue]';
// 列表上某個案件那一列的狀態欄、動作按鈕、指派按鈕（沒有按鈕時是 null）。
async function row(s, caseId) {
  const tr = s.page.locator(`tr:has-text("${caseId}")`);
  if (await tr.count() === 0) return null;
  const textOf = async sel => (await tr.locator(sel).count()) ? (await tr.locator(sel).first().innerText()).trim() : null;
  return { status: await textOf('[data-testid=case-row-status]'), action: await textOf('[data-testid=case-row-work-action]'), assign: await textOf('[data-testid=case-row-assign]') };
}
const queueOf = async actor => { let q; await as(actor, async s => { await s.goto('/cases'); q = { A: await row(s, QA), B: await row(s, QB), C: await row(s, QC) }; }); return q; };
let QA, QB, QC;
// 案件列表 API 回的 dueAt（D-110：目前階段的期限）；用 batchId 只看這次建立的案件。
let BATCH;
const dueOf = async (actor, caseId) => {
  const r = await api('GET', `/review-cases?batchId=${BATCH}&size=100`, actor);
  const c = r.data && r.data.content.find(x => x.caseId === caseId);
  return c ? c.dueAt : `找不到 ${caseId}（${r.status} ${r.code}）`;
};
const effectiveDueOf = async caseId => { const r = await api('GET', `/review-cases/${caseId}/assignment-context`, MGR); return r.data ? r.data.effectiveDueAt : `${r.status} ${r.code}`; };
// 案件詳情 API 回的 dueAt（D-111：目前階段的期限）。
const detailDueOf = async (actor, caseId) => { const r = await api('GET', `/review-cases/${caseId}`, actor); return r.data ? r.data.dueAt : `${r.status} ${r.code}`; };
// 詳情頁、作業頁頁首的「截止日」那一格（沒有這一格時是 null）。
const DUE_AT_CELL = '[data-testid=case-summary-due-at]';
async function headerDue(s, path) {
  await s.goto(path);
  return (await s.has(DUE_AT_CELL)) ? (await s.page.locator(DUE_AT_CELL).first().innerText()).trim() : null;
}
// 列表畫面上某個案件那一列「截止日」欄的文字（沒有這一列時是 null）。
async function dueCell(s, caseId) {
  const tr = s.page.locator(`tr:has-text("${caseId}")`);
  if (await tr.count() === 0) return null;
  const heads = await s.page.locator('table thead th').allInnerTexts();
  const i = heads.findIndex(h => h.trim() === '截止日');
  return i < 0 ? '找不到「截止日」欄' : (await tr.first().locator('td').nth(i).innerText()).trim();
}

(async () => {
  // ---------- 準備：專案、評分表（三種題型）、抽選、三個案件 ----------
  console.log('準備資料');
  const p = (await must('專案', api('POST', '/review-projects', MGR, { name: '實測 ' + new Date().toISOString(), description: 'live-run.js', medicalRecordTypes: ['OUTPATIENT'], qualityThreshold: 5 }))).projectId;
  const ss = (await must('評分表', api('POST', '/score-sheets', MGR, { projectId: p }))).scoreSheetId;
  await must('題目', api('PUT', '/score-sheets/' + ss, MGR, { addSections: [
    { sectionId: 'S1', title: '完整性', items: [
      { itemId: 'I1', code: 'record-complete', title: '病歷完整性', scoreType: 'FIXED', maxScore: '20', weight: '1', requiredRule: 'ALWAYS_REQUIRED' },
      { itemId: 'I2', code: 'diagnosis-quality', title: '診斷品質', scoreType: 'RANGE', maxScore: '30', weight: '1', requiredRule: 'ALWAYS_REQUIRED' }] },
    { sectionId: 'S2', title: '時效', items: [
      { itemId: 'I3', code: 'on-time', title: '時效內完成', scoreType: 'BOOLEAN', maxScore: '10', weight: '1', requiredRule: 'ALWAYS_REQUIRED' }] }] }));
  const sv = (await must('發布評分表', api('POST', `/score-sheets/${ss}/publish`, MGR))).scoreSheetVersionId;
  await must('綁定', api('POST', `/review-projects/${p}/bind-score-sheet`, MGR, { scoreSheetVersionId: sv }));
  await must('發布專案', api('POST', `/review-projects/${p}/publish`, MGR));
  await must('啟用', api('POST', `/review-projects/${p}/activate`, MGR));
  const batch = (await must('抽選', api('POST', `/review-projects/${p}/sampling/execute`, MGR))).batchId;
  const sampled = (await must('案件', api('GET', `/review-cases?batchId=${batch}&size=100`, MGR))).content.map(c => c.caseId);
  const [A, B, C] = sampled; // A：雙角色的人初審；B：別人初審、雙角色的人複審；C：別人的案件
  [QA, QB, QC] = [A, B, C];
  BATCH = batch;
  // 初審與複審的期限刻意不同，才分得出列表給的是哪一個（D-110）。畫面顯示台北時間。
  const due = '2099-12-31T04:00:00Z', dueText = '2099-12-31 12:00';
  const dueRe = '2099-06-30T04:00:00Z', dueReText = '2099-06-30 12:00';
  await must('A 指派', api('POST', `/review-cases/${A}/assign-reviewer`, MGR, { reviewerId: DUAL[0], dueAt: due }));
  await must('B 指派', api('POST', `/review-cases/${B}/assign-reviewer`, MGR, { reviewerId: REV2[0], dueAt: due }));
  await must('C 指派', api('POST', `/review-cases/${C}/assign-reviewer`, MGR, { reviewerId: REV3[0], dueAt: due }));
  const bInitial = (await must('B 開始初審', api('POST', `/review-cases/${B}/initial-review/start`, REV2))).submissionId;
  await must('B 草稿', api('POST', `/review-cases/${B}/initial-review/draft`, REV2, { answers: [{ itemId: 'I1', answerValue: '20' }, { itemId: 'I2', answerValue: '25' }, { itemId: 'I3', answerValue: 'true' }], comment: 'SECRET-INITIAL-COMMENT' }));
  await must('B 提交', api('POST', `/review-cases/${B}/initial-review/submit`, REV2, {}));
  await must('B 固定', api('POST', `/review-cases/${B}/initial-review/submissions/${bInitial}/fix`, REV2, {}));
  await must('B 指派複審', api('POST', `/review-cases/${B}/assign-rereviewer`, MGR, { rereviewerId: DUAL[0], dueAt: dueRe }));
  const mine = ids => ids.filter(id => sampled.includes(id)); // 只看這次建立的案件，同一個後端可以重複跑

  // ---------- 截止日是目前階段的期限（D-110） ----------
  console.log('\n截止日（D-110）');
  eq('初審階段的 A、C：列表的 dueAt 是初審期限（RC-LST-08）', [await dueOf(MGR, A), await dueOf(MGR, C)], [due, due]);
  eq('待複審、已指派複審醫師的 B：列表的 dueAt 是複審期限', await dueOf(MGR, B), dueRe);
  eq('B 的複審醫師與系統管理者看到的也是複審期限', [await dueOf(DUAL, B), await dueOf(ADMIN, B)], [dueRe, dueRe]);
  eq('分派頁的 effectiveDueAt：A 是初審期限、B 是複審期限（RC-ACX-06）', [await effectiveDueOf(A), await effectiveDueOf(B)], [due, dueRe]);
  await as(MGR, async s => {
    await s.goto('/cases?tab=ALL_CASES');
    eq('管理者的列表畫面：「截止日」欄 A 是初審期限、B 是複審期限（台北時間）', [await dueCell(s, A), await dueCell(s, B)], [dueText, dueReText]);
  });
  await as(DUAL, async s => {
    await s.goto('/cases');
    eq('雙角色的佇列畫面：A 是初審期限、B 是複審期限', [await dueCell(s, A), await dueCell(s, B)], [dueText, dueReText]);
  });

  // ---------- 案件詳情與作業頁的截止日（D-111） ----------
  console.log('\n詳情與作業頁的截止日（D-111）');
  eq('詳情的 dueAt：初審階段的 A 是初審期限，待複審已指派的 B 是複審期限（RC-DTV-05）', [await detailDueOf(MGR, A), await detailDueOf(MGR, B)], [due, dueRe]);
  eq('B 的複審醫師讀詳情：拿到的是複審期限', await detailDueOf(DUAL, B), dueRe);
  await as(MGR, async s => {
    eq('管理者的詳情頁：A 顯示初審期限、B 顯示複審期限（台北時間）', [await headerDue(s, `/cases/${A}`), await headerDue(s, `/cases/${B}`)], [`截止日：${dueText}`, `截止日：${dueReText}`]);
  });
  await as(ADMIN, async s => {
    eq('系統管理者的詳情頁（metadata 形狀）：沒有「截止日」這一格', await headerDue(s, `/cases/${B}`), null);
  });
  await as(DUAL, async s => {
    eq('初審作業頁（A，初審階段）顯示初審期限；複審作業頁（B，待複審）顯示複審期限', [await headerDue(s, `/cases/${A}/initial-review`), await headerDue(s, `/cases/${B}/rereview`)], [`截止日：${dueText}`, `截止日：${dueReText}`]);
  });
  await as(REV2, async s => {
    eq('B 的初審醫師開初審作業頁：案件已在複審階段，截止日是「—」', await headerDue(s, `/cases/${B}/initial-review`), '截止日：—');
  });

  // ---------- 我的佇列（D-108、D-109） ----------
  console.log('\n我的佇列（D-108、D-109）');
  await as(DUAL, async s => {
    await s.goto('/cases');
    check('雙角色：看得到「我的佇列」的頁籤', await s.has(MY_QUEUE_TAB));
    eq('雙角色：預設的請求是 awaitingMyAction=true，沒有 status、沒有 assignedToMe（D-109 第 1、6 點）',
      [s.query().get('awaitingMyAction'), s.query().get('status'), s.query().get('assignedToMe')], ['true', null, null]);
    eq('雙角色：A 那一列是「待初審」與按鈕「開始初審」，沒有「指派」（D-109 第 7～9 點）', await row(s, A), { status: '待初審', action: '開始初審', assign: null });
    eq('雙角色：B 那一列是「待複審」與按鈕「開始複審」', await row(s, B), { status: '待複審', action: '開始複審', assign: null });
    eq('雙角色：佇列裡沒有 C', await row(s, C), null);
    await s.click('button:has-text("待複審")');
    eq('雙角色：按「待複審」之後改送 assignedToMe=true 加 status（D-109 第 6 點）',
      [s.query().get('status'), s.query().get('assignedToMe'), s.query().get('awaitingMyAction')], ['PENDING_REREVIEW', 'true', null]);
    eq('雙角色：按「待複審」之後有 B、沒有 A', [!!(await row(s, B)), await row(s, A)], [true, null]);
    await s.click('button:has-text("待複審")');
    eq('雙角色：再按一次「待複審」取消篩選，回到等我處理的', [s.query().get('awaitingMyAction'), s.query().get('status')], ['true', null]);
    await s.click('button:has-text("所有案件")');
    eq('雙角色：「所有案件」兩個參數都不帶', [s.query().get('assignedToMe'), s.query().get('awaitingMyAction')], [null, null]);
    eq('雙角色：「所有案件」裡別人的 C 沒有動作按鈕', await row(s, C), { status: '待初審', action: null, assign: null });
    await s.click('button:has-text("我的佇列")');
    await s.page.locator(`tr:has-text("${B}") [data-testid=case-row-work-action]`).click();
    await s.settle();
    check('雙角色：按「開始複審」進到 B 的複審作業頁', s.page.url().endsWith(`/cases/${B}/rereview`), s.page.url());
  });
  await as(REV3, async s => {
    await s.goto('/cases');
    eq('初審醫師：預設的請求', [s.query().get('awaitingMyAction'), s.query().get('status')], ['true', null]);
    eq('初審醫師：自己的 C 有「開始初審」', await row(s, C), { status: '待初審', action: '開始初審', assign: null });
    eq('初審醫師：佇列裡沒有 A、B', [await row(s, A), await row(s, B)], [null, null]);
  });
  for (const [label, actor] of [['稽核', AUD], ['管理者', MGR], ['系統管理者', ADMIN]]) {
    await as(actor, async s => {
      await s.goto('/cases');
      check(`${label}：沒有「我的佇列」的頁籤`, !(await s.has(MY_QUEUE_TAB)));
      eq(`${label}：預設的請求不帶 assignedToMe、awaitingMyAction`, [s.query().get('assignedToMe'), s.query().get('awaitingMyAction')], [null, null]);
      await s.goto('/cases?tab=ALL_CASES');
      check(`${label}：任何一列都沒有動作按鈕`, !(await s.has('[data-testid=case-row-work-action]')));
      eq(`${label}：「指派」按鈕${label === '管理者' ? '有' : '沒有'}（D-109 第 8 點）`, await s.has('[data-testid=case-row-assign]'), label === '管理者');
    });
    eq(`${label}：帶 assignedToMe=true 得到空的一頁`, await listIds(actor, 'assignedToMe=true').then(r => [r.status, r.total]), [200, 0]);
    eq(`${label}：帶 awaitingMyAction=true 得到空的一頁`, await listIds(actor, 'awaitingMyAction=true').then(r => [r.status, r.total]), [200, 0]);
  }
  eq('API 雙角色：assignedToMe=true 是 A 與 B', mine((await listIds(DUAL, 'assignedToMe=true')).ids).sort(), [A, B].sort());
  eq('API 初審醫師 reviewer-3：assignedToMe=true 是 C', mine((await listIds(REV3, 'assignedToMe=true')).ids), [C]);
  eq('API：assignedToMe=false 不篩選（看得到 C）', mine((await listIds(DUAL, 'assignedToMe=false')).ids).includes(C), true);
  eq('API：assignedToMe=abc 回 400（現況，沒有立法）', (await listIds(DUAL, 'assignedToMe=abc')).status, 400);
  eq('API 雙角色：awaitingMyAction=true 是 A 與 B', mine((await listIds(DUAL, 'awaitingMyAction=true')).ids).sort(), [A, B].sort());
  eq('API：awaitingMyAction=false 不篩選（看得到 C）', mine((await listIds(DUAL, 'awaitingMyAction=false')).ids).includes(C), true);
  eq('API：awaitingMyAction=abc 回 400（現況，沒有立法）', (await listIds(DUAL, 'awaitingMyAction=abc')).status, 400);

  // ---------- 題目區（D-101）與雙角色的讀取（D-107）：A 的初審 ----------
  console.log('\nA：雙角色的人當初審醫師');
  await as(DUAL, async s => {
    await s.goto(`/cases/${A}/initial-review`);
    const t = await s.text();
    check('初審作業頁列出三題的名稱', ['病歷完整性', '診斷品質', '時效內完成'].every(x => t.includes(x)), t.slice(0, 300));
    check('開始之前不能作答', await s.page.locator('[data-testid=initial-review-item-I2-input]').isDisabled());
    await s.click('button:has-text("開始初審")', 1200);
    eq('開始初審：201', s.calls('POST', /initial-review\/start$/).map(a => a.s), [201]);
    eq('初審中的 A 還在佇列，按鈕是「繼續初審」（D-109 第 1 點）', (await queueOf(DUAL)).A, { status: '初審中', action: '繼續初審', assign: null });
    check('沒有答完時「提交初審」停用', await s.page.locator('button:has-text("提交初審")').isDisabled());
    await s.page.locator('[data-testid=initial-review-item-I1-input]').check();
    await s.page.locator('[data-testid=initial-review-item-I2-input]').fill('24');
    await s.page.locator('input[type=radio]').nth(0).check();
    await s.page.locator('textarea').first().fill('初審評語');
    await s.click('button:has-text("保存草稿")');
    const draft = s.calls('POST', /initial-review\/draft$/)[0];
    eq('保存草稿：200', draft && draft.s, 200);
    eq('保存草稿送出的答案', draft && JSON.parse(draft.req).answers, [{ itemId: 'I1', answerValue: '20' }, { itemId: 'I2', answerValue: '24' }, { itemId: 'I3', answerValue: 'true' }]);
    await s.click('button:has-text("提交初審")', 1500);
    eq('提交初審：200', s.calls('POST', /initial-review\/submit$/).map(a => a.s), [200]);
    eq('提交但還沒固定的 A 還在佇列，按鈕是「繼續初審」', (await queueOf(DUAL)).A, { status: '初審完成', action: '繼續初審', assign: null });
    await s.click('button:has-text("固定初審")', 1500);
    eq('固定初審：200', s.calls('POST', /\/fix$/).map(a => a.s), [200]);
    await s.goto(`/cases/${A}/initial-review`);
    eq('固定之後提交的人重開：看得到自己的答案與評語', [await s.page.locator('[data-testid=initial-review-item-I2-input]').inputValue(), await s.page.locator('textarea').first().inputValue()], ['24', '初審評語']);
    check('固定之後是唯讀', await s.page.locator('[data-testid=initial-review-item-I2-input]').isDisabled());
  });
  const a = (await api('GET', `/review-cases/${A}`, DUAL)).data;
  eq('A：身分、狀態、初審分數（20 + 24 + 10）', [a.actorRole, a.status, a.initialReviewScore], ['REVIEWER', 'PENDING_REREVIEW', 54]);
  eq('固定之後 A 不在佇列（實測的 Y-01），B 還在', await queueOf(DUAL).then(q => [q.A, q.B && q.B.action]), [null, '開始複審']);
  eq('A 固定之後待複審、還沒指派複審醫師：列表的 dueAt 是 null，effectiveDueAt 也是（D-110）', [await dueOf(MGR, A), await effectiveDueOf(A)], [null, null]);
  await as(MGR, async s => {
    await s.goto('/cases?tab=ALL_CASES');
    eq('管理者的列表畫面：A 的「截止日」欄是「—」', await dueCell(s, A), '—');
    eq('詳情的 dueAt 也是 null，管理者的詳情頁顯示「—」（D-111）', [await detailDueOf(MGR, A), await headerDue(s, `/cases/${A}`)], [null, '截止日：—']);
  });
  await as(DUAL, async s => {
    await s.goto('/cases?tab=MY_QUEUE&status=PENDING_REREVIEW');
    eq('按「待複審」找得回 A，但沒有動作按鈕（實測的 Y-02）', await row(s, A), { status: '待複審', action: null, assign: null });
  });

  // ---------- B 的複審 ----------
  console.log('\nB：雙角色的人當複審醫師');
  const masked = (await api('GET', `/review-submissions/${bInitial}`, DUAL)).data;
  eq('B：複審醫師讀初審的提交，答案、評語、分數被遮罩', [masked.answers, masked.comment, masked.totalScore], [null, null, null]);
  const own = (await api('GET', `/review-submissions/${bInitial}`, REV2)).data;
  eq('B：初審醫師讀自己的提交，看得到', [own.totalScore, own.comment], [55, 'SECRET-INITIAL-COMMENT']);
  await as(DUAL, async s => {
    await s.goto(`/cases/${B}/rereview`);
    const t = await s.text();
    check('複審作業頁列出三題的名稱', ['病歷完整性', '診斷品質', '時效內完成'].every(x => t.includes(x)));
    check('複審作業頁沒有出現初審的評語', !t.includes('SECRET-INITIAL-COMMENT'));
    await s.click('button:has-text("開始複審")', 1200);
    eq('複審中的 B：列表的 dueAt 與 effectiveDueAt 都是複審期限（D-110）', [await dueOf(MGR, B), await dueOf(ADMIN, B), await effectiveDueOf(B)], [dueRe, dueRe, dueRe]);
    await s.page.locator('[data-testid=rereview-item-I1-input]').check();
    await s.page.locator('[data-testid=rereview-item-I2-input]').fill('18');
    await s.page.locator('input[type=radio]').nth(1).check();
    await s.page.locator('textarea').first().fill('複審評語');
    await s.click('button:has-text("提交複審")', 1500);
    const submit = s.calls('POST', /rereview\/submit$/)[0];
    eq('提交複審：200', submit && submit.s, 200);
    eq('提交複審送出的答案', submit && JSON.parse(submit.req).answers, [{ itemId: 'I1', answerValue: '20' }, { itemId: 'I2', answerValue: '18' }, { itemId: 'I3', answerValue: 'false' }]);
    await s.click('button:has-text("結案")', 1500);
    eq('結案：200', s.calls('POST', /\/close$/).map(x => x.s), [200]);
    check('整段沒有讓初審的評語出現在畫面或回應裡', !s.log.api.some(x => (x.body || '').includes('SECRET-INITIAL-COMMENT')));
  });
  const b = (await api('GET', `/review-cases/${B}`, DUAL)).data;
  eq('B：身分、狀態', [b.actorRole, b.status], ['REREVIEWER', 'CLOSED']);
  eq('結案之後的 B：列表的 dueAt 回到初審期限（D-110，複審階段以外）', await dueOf(MGR, B), due);
  const hist = (await api('GET', `/review-cases/${B}/revision-history`, DUAL)).data.submissions;
  eq('B 的修正歷史：初審那一筆沒有分數與評語，複審是 38 分（20 + 18 + 0）',
    hist.map(h => [h.stage, h.totalScore, h.comment]), [['INITIAL', null, null], ['REREVIEW', 38, '複審評語']]);

  // ---------- 別人的案件、同一案不能兼任 ----------
  console.log('\n授權的邊界');
  eq('雙角色的人讀 C 的詳情：403', await api('GET', `/review-cases/${C}`, DUAL).then(r => [r.status, r.code]), [403, 'ACCESS_DENIED']);
  eq('雙角色的人讀 C 的評分表：403', await api('GET', `/review-cases/${C}/score-sheet`, DUAL).then(r => [r.status, r.code]), [403, 'ACCESS_DENIED']);
  eq('雙角色的人開始 C 的初審：403', (await api('POST', `/review-cases/${C}/initial-review/start`, DUAL)).status, 403);
  eq('別的醫師讀 A 的詳情：403', (await api('GET', `/review-cases/${A}`, REV3)).status, 403);
  eq('把 A 的初審醫師指派成 A 的複審醫師：422', await api('POST', `/review-cases/${A}/assign-rereviewer`, MGR, { rereviewerId: DUAL[0], dueAt: due }).then(r => [r.status, r.code]), [422, 'REREVIEWER_SAME_AS_REVIEWER']);

  // ---------- #252 的前端修正（Y-03、Y-04、Y-08、X-06） ----------
  console.log('\n前端修正（#252）');
  const answersOf = async (s, prefix) => ({
    score: (await s.page.locator(`[data-testid=${prefix}-total-score]`).innerText()).trim(),
    comment: (await s.page.locator(`[data-testid=${prefix}-comment]`).innerText()).trim(),
    i2: await s.page.locator(`[data-testid=${prefix}-item-I2-input]`).inputValue(),
    readOnly: await s.page.locator(`[data-testid=${prefix}-item-I2-input]`).isDisabled(),
  });
  for (const [label, actor] of [['管理者', MGR], ['稽核', AUD]]) {
    await as(actor, async s => {
      await s.goto(`/cases/${B}`);
      eq(`${label}：B 的詳情頁看得到初審的逐題作答（Y-03）`, await answersOf(s, 'case-detail-initial-answers').catch(e => String(e).slice(0, 200)), { score: '55', comment: 'SECRET-INITIAL-COMMENT', i2: '25', readOnly: true });
      eq(`${label}：B 的詳情頁看得到複審的逐題作答`, await answersOf(s, 'case-detail-rereview-answers').catch(e => String(e).slice(0, 200)), { score: '38', comment: '複審評語', i2: '18', readOnly: true });
      await s.goto(`/cases/${C}`);
      check(`${label}：還沒提交的 C 顯示「尚未提交」`, await s.has('[data-testid=case-detail-initial-answers-none]'));
    });
  }
  await as(DUAL, async s => {
    await s.goto(`/cases/${B}`);
    check('B 的複審醫師：詳情頁沒有逐題作答的區塊，也沒有初審的評語', !(await s.has('[data-testid=case-detail-initial-answers]')) && !(await s.text()).includes('SECRET-INITIAL-COMMENT'));
    for (const [page, path] of [['詳情頁', `/cases/${C}`], ['初審作業頁', `/cases/${C}/initial-review`], ['複審作業頁', `/cases/${C}/rereview`]]) {
      await s.goto(path);
      const t = await s.text();
      check(`雙角色的人開別人的 C 的${page}：顯示無權限，不是「已取消」（Y-04）`, t.includes('無權限') && !t.includes('已取消'), t.slice(0, 200));
    }
  });
  await as(AUD, async s => {
    await s.goto(`/cases/${C}/assign`);
    check('稽核開分派頁：路由守衛不讓進（不是管理者）', !s.page.url().includes('/assign') && s.calls('GET', /assignment-context/).length === 0, s.page.url());
  });
  await as(MGR_H002, async s => {
    await s.goto(`/cases/${C}/assign`);
    const t = await s.text();
    eq('別院的管理者開分派頁：後端回 403', s.calls('GET', /assignment-context$/).map(x => x.s), [403]);
    check('別院的管理者開分派頁：顯示「無權限分派此案件。」，沒有分派區塊（X-06）', t.includes('無權限分派此案件。') && !(await s.has('[data-testid=assignment-mode-banner]')), t.slice(0, 200));
  });
  for (const [label, actor, expected] of [['管理者', MGR, true], ['系統管理者', ADMIN, false], ['稽核', AUD, false], ['雙角色', DUAL, false]]) {
    await as(actor, async s => {
      await s.goto('/cases');
      eq(`${label}：「我管理的專案」頁籤${expected ? '有' : '沒有'}（Y-08）`, await s.has('[data-testid=case-list-tab-managed-projects]'), expected);
    });
  }

  // ---------- Y-06：畫面與已載入的草稿相同時，提交不再先保存一次（UI-012 §12.3） ----------
  console.log('\nC：保存草稿之後重開再提交（Y-06）');
  await as(REV3, async s => {
    await s.goto(`/cases/${C}/initial-review`);
    await s.click('button:has-text("開始初審")', 1200);
    await s.page.locator('[data-testid=initial-review-item-I1-input]').check();
    await s.page.locator('[data-testid=initial-review-item-I2-input]').fill('11');
    await s.page.locator('input[type=radio]').nth(0).check();
    await s.click('button:has-text("保存草稿")');
    await s.goto(`/cases/${C}/initial-review`);
    eq('重開之後畫面是保存的草稿', await s.page.locator('[data-testid=initial-review-item-I2-input]').inputValue(), '11');
    await s.click('button:has-text("提交初審")', 1500);
    eq('提交初審：200', s.calls('POST', /initial-review\/submit$/).map(a => a.s), [200]);
    eq('整段只有「保存草稿」那一次草稿請求，提交時沒有多保存一次（Y-06）', s.calls('POST', /initial-review\/draft$/).map(a => a.s), [200]);
  });
  const c = (await api('GET', `/review-cases/${C}`, REV3)).data;
  eq('C：狀態與初審分數（20 + 11 + 10）', [c.status, c.initialReviewScore], ['INITIAL_REVIEW_COMPLETED', 41]);
  await as(MGR, async s => {
    await s.goto(`/cases/${C}`);
    eq('管理者：C 的詳情頁顯示每一題的得分（UI-010 §4.5.1）', await Promise.all(['I1', 'I2', 'I3'].map(i => s.page.locator(`[data-testid=case-detail-initial-answers-item-${i}-score]`).innerText().then(t => t.trim()))).catch(e => String(e).slice(0, 200)), ['得分 20', '得分 11', '得分 10']);
  });

  // ---------- 草稿的可見性（D-119、D-122）與契約的列舉（D-114、D-115、D-118） ----------
  // 第四個案件 D：reviewer-3 初審（先只存草稿）→ 送出、固定 → 雙角色的人複審（只存草稿）。
  console.log('\nD：草稿的可見性（D-119、D-122）');
  const D = sampled[3];
  await must('D 指派', api('POST', `/review-cases/${D}/assign-reviewer`, MGR, { reviewerId: REV3[0], dueAt: due }));
  const dInitial = (await must('D 開始初審', api('POST', `/review-cases/${D}/initial-review/start`, REV3))).submissionId;
  await must('D 初審草稿', api('POST', `/review-cases/${D}/initial-review/draft`, REV3, { answers: [{ itemId: 'I1', answerValue: '20' }, { itemId: 'I2', answerValue: '15' }, { itemId: 'I3', answerValue: 'true' }], comment: 'SECRET-DRAFT-INITIAL' }));
  const histOf = async actor => { const r = await api('GET', `/review-cases/${D}/revision-history`, actor); return r.data ? [r.status, r.data.submissions.map(h => [h.stage, h.status])] : [r.status, r.code]; };
  eq('只有初審草稿的 D：管理者讀修訂歷程是 200、空的清單（D-119 第 3 點，RC-RVH-06）', await histOf(MGR), [200, []]);
  eq('作者本人讀修訂歷程也不列自己的草稿（D-119 第 1 點）', await histOf(REV3), [200, []]);
  const subOf = async (actor, id) => { const r = await api('GET', `/review-submissions/${id}`, actor); return [r.status, r.code || (r.data && r.data.totalScore)]; };
  eq('初審草稿的提交明細：作者本人 200，看得到分數（20 + 15 + 10）', await subOf(REV3, dInitial), [200, 45]);
  eq('初審草稿的提交明細：管理者、稽核 403 ACCESS_DENIED（D-122 第 1、2 點，RC-SBD-04）', [await subOf(MGR, dInitial), await subOf(AUD, dInitial)], [[403, 'ACCESS_DENIED'], [403, 'ACCESS_DENIED']]);
  eq('初審草稿的提交明細：系統管理者 200（D-122 第 4 點，白名單欄位）', (await api('GET', `/review-submissions/${dInitial}`, ADMIN)).status, 200);
  const rowsOf = async actor => (await api('GET', `/review-cases/${D}`, actor)).data.submissions.map(x => [x.stage, x.status, x.totalScore]);
  eq('案件詳情的 submissions：管理者看得到草稿那一列，totalScore 是 null（D-122 第 3 點，RC-DTV-06）', await rowsOf(MGR), [['INITIAL', 'DRAFT', null]]);
  eq('案件詳情的 submissions：作者本人看得到自己草稿的分數', await rowsOf(REV3), [['INITIAL', 'DRAFT', 45]]);
  await as(MGR, async s => {
    await s.goto(`/cases/${D}`);
    check('管理者的詳情頁：初審只有草稿時顯示「尚未提交」，畫面與回應都沒有草稿的評語', (await s.has('[data-testid=case-detail-initial-answers-none]')) && !s.log.api.some(x => (x.body || '').includes('SECRET-DRAFT-INITIAL')) && !(await s.text()).includes('SECRET-DRAFT-INITIAL'));
  });
  await must('D 提交', api('POST', `/review-cases/${D}/initial-review/submit`, REV3, {}));
  await must('D 固定', api('POST', `/review-cases/${D}/initial-review/submissions/${dInitial}/fix`, REV3, {}));
  await must('D 指派複審', api('POST', `/review-cases/${D}/assign-rereviewer`, MGR, { rereviewerId: DUAL[0], dueAt: dueRe }));
  await must('D 開始複審', api('POST', `/review-cases/${D}/start-rereview`, DUAL));
  const dReStarted = (await must('D 複審的草稿 id', api('GET', `/review-cases/${D}`, DUAL))).rereviewContext.editableSubmission.submissionId;
  const dRe = (await must('D 複審草稿', api('POST', `/review-cases/${D}/rereview/draft`, DUAL, { submissionId: dReStarted, answers: [{ itemId: 'I1', answerValue: '20' }, { itemId: 'I2', answerValue: '9' }, { itemId: 'I3', answerValue: 'false' }], comment: 'SECRET-DRAFT-REREVIEW' }))).submissionId;
  const hD = (await api('GET', `/review-cases/${D}/revision-history`, MGR)).data.submissions;
  eq('有複審草稿時，修訂歷程只列送出過的初審（D-119）', hD.map(h => [h.stage, h.status]), [['INITIAL', 'SUBMITTED']]);
  check('修訂歷程每一筆都有送出時間（D-114、D-119 第 4 點：submittedAt 是 datetime）', hD.every(h => typeof h.submittedAt === 'string' && /Z|[+-]\d\d:\d\d$/.test(h.submittedAt)), hD);
  eq('複審草稿的提交明細：作者 200（20 + 9 + 0）；初審醫師、管理者 403（D-122 第 5 點）', [await subOf(DUAL, dRe), await subOf(REV3, dRe), await subOf(MGR, dRe)], [[200, 29], [403, 'ACCESS_DENIED'], [403, 'ACCESS_DENIED']]);
  eq('案件詳情的 submissions（管理者）：初審 45，複審草稿那一列 totalScore 是 null', await rowsOf(MGR), [['INITIAL', 'SUBMITTED', 45], ['REREVIEW', 'DRAFT', null]]);
  const dd = (await api('GET', `/review-cases/${D}`, DUAL)).data;
  eq('複審醫師讀詳情：actorRole、projectionType、rereviewContext 的 pageMode 與草稿（D-115、D-118）',
    [dd.actorRole, dd.projectionType, dd.rereviewContext.pageMode, dd.rereviewContext.hasDraft, dd.rereviewContext.editableSubmission && dd.rereviewContext.editableSubmission.submittedAt],
    ['REREVIEWER', 'FULL', 'EDIT_DRAFT', true, null]);
  const RA = ['START_REREVIEW', 'SAVE_REREVIEW_DRAFT', 'SUBMIT_REREVIEW', 'REVISE_REREVIEW', 'CLOSE_REREVIEW'];
  check('rereviewContext.allowedActions 的每個值都在 RereviewAction 裡，且有 SAVE_REREVIEW_DRAFT、SUBMIT_REREVIEW（D-118 第 1 點）',
    dd.rereviewContext.allowedActions.every(x => RA.includes(x)) && ['SAVE_REREVIEW_DRAFT', 'SUBMIT_REREVIEW'].every(x => dd.rereviewContext.allowedActions.includes(x)), dd.rereviewContext.allowedActions);
  const di = (await api('GET', `/review-cases/${D}`, REV3)).data;
  eq('初審醫師在複審階段讀詳情：initialReviewContext 擋下，blockedReason 是 InitialReviewBlockedReason 的值（D-118 第 4 點）',
    [di.actorRole, di.initialReviewContext.blocked, di.initialReviewContext.blockedReason], ['REVIEWER', true, 'INITIAL_REVIEW_FIXED']);
  await as(REV3, async s => {
    await s.goto(`/cases/${D}/initial-review`);
    const t = await s.text();
    check('初審醫師開已固定的初審作業頁：畫面顯示訊息，沒有出現列舉的原文（D-118 第 7 點）', !/INITIAL_REVIEW_FIXED|CASE_NOT_IN_INITIAL_REVIEW_STAGE/.test(t), t.slice(0, 300));
  });

  // ---------- 專案的選擇器（D-117） ----------
  console.log('\n專案的選擇器（D-117）');
  const projectName = (await api('GET', `/review-projects/${p}`, MGR)).data.name;
  await as(MGR, async s => {
    await s.goto('/cases?tab=ALL_CASES');
    check('管理者的案件列表有專案的下拉選單', await s.has('[data-testid=case-list-project-filter] [data-testid=project-select]'));
    const labels = await s.page.locator('[data-testid=case-list-project-filter] option').allInnerTexts();
    check('選單的第一項是「全部專案」，選項裡有這次的專案名稱', /全部/.test(labels[0]) && labels.some(l => l.trim() === projectName), labels.slice(0, 5));
    await s.page.locator('[data-testid=case-list-project-filter] select').selectOption(p);
    await s.settle(900);
    eq('選了專案之後，列表的請求帶 projectId（D-117 第 2 點）', s.query().get('projectId'), p);
    const shown = await s.page.locator('tbody tr').allInnerTexts();
    check('選了專案之後，列表只剩這次建立的案件', shown.length > 0 && shown.every(t => sampled.some(id => t.includes(id))), shown.slice(0, 3));
  });
  await as(DUAL, async s => {
    await s.goto('/cases?tab=ALL_CASES');
    check('醫師的案件列表沒有專案的篩選，也沒有呼叫 GET /review-projects（D-117 第 3 點）', !(await s.has('[data-testid=case-list-project-filter]')) && s.calls('GET', /^\/review-projects(\?|$)/).length === 0, s.calls('GET', /review-projects/));
  });
  await as(MGR, async s => {
    await s.goto('/reports/dashboard');
    const labels = await s.page.locator('[data-testid=project-select] option').allInnerTexts().catch(() => []);
    check('儀表板的專案是下拉選單，選項裡有這次的專案名稱（D-117 第 1 點）', labels.some(l => l.trim() === projectName), labels.slice(0, 5));
  });

  // ---------- 抽選（D-121） ----------
  console.log('\n抽選（D-121）');
  const ctx = (await api('GET', `/review-projects/${p}/sampling/execute-context`, MGR)).data;
  eq('執行脈絡的 projectStatus 是 ProjectStatus 的值（D-121 第 4 點）', ctx && ctx.projectStatus, 'ACTIVE');
  const bd = (await api('GET', `/sampling-batches/${batch}`, MGR)).data;
  check('完成的批次有 finishedAt（D-121 第 1 點：只有進行中的才是 null）', bd && bd.status === 'COMPLETED' && typeof bd.finishedAt === 'string', bd && [bd.status, bd.finishedAt]);
  await as(MGR, async s => {
    await s.goto(`/sampling/${p}`);
    const t = await s.text();
    check('抽選執行頁的專案狀態顯示「啟用中」，不是 ACTIVE（D-121 第 5 點）', t.includes('啟用中') && !/\bACTIVE\b/.test(t), t.slice(0, 300));
  });

  // ---------- 種子資料（Y-05） ----------
  console.log('\n種子資料');
  const seed = await api('GET', '/review-cases/CASE-011/score-sheet', MGR);
  check('種子案件 CASE-011 讀得到評分表（Y-05）', seed.status === 200 && seed.data.sections.length > 0, seed);

  // ---------- 做完之後的佇列（D-109） ----------
  console.log('\n做完之後');
  eq('雙角色的人做完之後，佇列裡沒有 A（輪到別人）也沒有 B（已結案）', await queueOf(DUAL).then(q => [q.A, q.B]), [null, null]);
  // D（雙角色的人是複審醫師、草稿還沒送出）是上面 D-119、D-122 那一段加的，這裡不看它。
  eq('API：awaitingMyAction=true 沒有 A、B', mine((await listIds(DUAL, 'awaitingMyAction=true')).ids).filter(id => id !== D), []);
  eq('API：assignedToMe=true 仍然列出 A、B（RC-LST-06 不變）', mine((await listIds(DUAL, 'assignedToMe=true')).ids).filter(id => id !== D).sort(), [A, B].sort());
  await as(DUAL, async s => {
    await s.goto('/cases?tab=MY_QUEUE&status=CLOSED');
    eq('按「已結案」找得回 B', await row(s, B), { status: '已結案', action: null, assign: null });
  });

  await close();
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length} 項檢查，${failed.length} 項不符`);
  failed.forEach(f => console.log('  FAIL ' + f.name));
  process.exit(failed.length ? 1 : 0);
})().catch(async e => { console.error('中斷：' + (e && e.stack || e)); try { await close(); } catch { /* 忽略 */ } process.exit(2); });
