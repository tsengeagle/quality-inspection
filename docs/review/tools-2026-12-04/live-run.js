// 對執行中的後端實測，有斷言的版本（2026-12-04）。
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

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok || detail === undefined ? '' : '\n         ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 500)));
}
const eq = (name, actual, expected) => check(name, JSON.stringify(actual) === JSON.stringify(expected), `得到 ${JSON.stringify(actual)}，預期 ${JSON.stringify(expected)}`);

async function api(method, path, [uid, role], body) {
  const r = await fetch(API + path, {
    method, headers: { 'api-key': token(uid, role), 'Content-Type': 'application/json' },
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
async function as([uid, role], fn) {
  const s = await open(role, uid);
  const lastList = () => [...s.log.api].reverse().find(a => a.m === 'GET' && /^\/review-cases\?/.test(a.u));
  const query = () => new URLSearchParams((lastList() || { u: '?' }).u.split('?')[1]);
  const calls = (m, re) => s.log.api.filter(a => a.m === m && re.test(a.u));
  const text = async () => (await s.page.locator('body').innerText());
  const has = async sel => (await s.page.locator(sel).count()) > 0;
  const click = async (sel, wait = 900) => { await s.page.locator(sel).first().click({ timeout: 5000 }); await s.settle(wait); };
  try { await fn({ ...s, query, calls, text, has, click }); } finally { await s.page.context().close(); }
}
const MY_QUEUE_TAB = '[data-testid=case-list-tab-my-queue]';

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
  const due = '2099-12-31T23:59:59Z';
  await must('A 指派', api('POST', `/review-cases/${A}/assign-reviewer`, MGR, { reviewerId: DUAL[0], dueAt: due }));
  await must('B 指派', api('POST', `/review-cases/${B}/assign-reviewer`, MGR, { reviewerId: REV2[0], dueAt: due }));
  await must('C 指派', api('POST', `/review-cases/${C}/assign-reviewer`, MGR, { reviewerId: REV3[0], dueAt: due }));
  const bInitial = (await must('B 開始初審', api('POST', `/review-cases/${B}/initial-review/start`, REV2))).submissionId;
  await must('B 草稿', api('POST', `/review-cases/${B}/initial-review/draft`, REV2, { answers: [{ itemId: 'I1', answerValue: '20' }, { itemId: 'I2', answerValue: '25' }, { itemId: 'I3', answerValue: 'true' }], comment: 'SECRET-INITIAL-COMMENT' }));
  await must('B 提交', api('POST', `/review-cases/${B}/initial-review/submit`, REV2, {}));
  await must('B 固定', api('POST', `/review-cases/${B}/initial-review/submissions/${bInitial}/fix`, REV2, {}));
  await must('B 指派複審', api('POST', `/review-cases/${B}/assign-rereviewer`, MGR, { rereviewerId: DUAL[0], dueAt: due }));
  const mine = ids => ids.filter(id => sampled.includes(id)); // 只看這次建立的案件，同一個後端可以重複跑

  // ---------- 我的佇列（D-108） ----------
  console.log('\n我的佇列（D-108）');
  await as(DUAL, async s => {
    await s.goto('/cases');
    check('雙角色：看得到「我的佇列」的頁籤', await s.has(MY_QUEUE_TAB));
    eq('雙角色：預設的請求帶 assignedToMe=true', s.query().get('assignedToMe'), 'true');
    eq('雙角色：預設的請求不帶 status（D-108 第 7 點）', s.query().get('status'), null);
    const t = await s.text();
    check('雙角色：畫面列出 A 與 B，沒有 C', t.includes(A) && t.includes(B) && !t.includes(C));
    await s.click('button:has-text("待複審")');
    eq('雙角色：按「待複審」之後帶 status=PENDING_REREVIEW', [s.query().get('status'), s.query().get('assignedToMe')], ['PENDING_REREVIEW', 'true']);
    const t2 = await s.text();
    check('雙角色：按「待複審」之後只剩 B', t2.includes(B) && !t2.includes(A));
    await s.click('button:has-text("所有案件")');
    eq('雙角色：「所有案件」不帶 assignedToMe', s.query().get('assignedToMe'), null);
  });
  await as(REV3, async s => {
    await s.goto('/cases');
    eq('初審醫師：預設的請求', [s.query().get('assignedToMe'), s.query().get('status')], ['true', 'PENDING_INITIAL_REVIEW']);
    const t = await s.text();
    check('初審醫師：畫面只有自己的 C', t.includes(C) && !t.includes(A) && !t.includes(B));
  });
  for (const [label, actor] of [['稽核', AUD], ['管理者', MGR], ['系統管理者', ADMIN]]) {
    await as(actor, async s => {
      await s.goto('/cases');
      check(`${label}：沒有「我的佇列」的頁籤`, !(await s.has(MY_QUEUE_TAB)));
      eq(`${label}：預設的請求不帶 assignedToMe`, s.query().get('assignedToMe'), null);
    });
    eq(`${label}：帶 assignedToMe=true 得到空的一頁`, await listIds(actor, 'assignedToMe=true').then(r => [r.status, r.total]), [200, 0]);
  }
  eq('API 雙角色：assignedToMe=true 是 A 與 B', mine((await listIds(DUAL, 'assignedToMe=true')).ids).sort(), [A, B].sort());
  eq('API 初審醫師 reviewer-3：assignedToMe=true 是 C', mine((await listIds(REV3, 'assignedToMe=true')).ids), [C]);
  eq('API：assignedToMe=false 不篩選（看得到 C）', mine((await listIds(DUAL, 'assignedToMe=false')).ids).includes(C), true);
  eq('API：assignedToMe=abc 回 400（現況，沒有立法）', (await listIds(DUAL, 'assignedToMe=abc')).status, 400);

  // ---------- 題目區（D-101）與雙角色的讀取（D-107）：A 的初審 ----------
  console.log('\nA：雙角色的人當初審醫師');
  await as(DUAL, async s => {
    await s.goto(`/cases/${A}/initial-review`);
    const t = await s.text();
    check('初審作業頁列出三題的名稱', ['病歷完整性', '診斷品質', '時效內完成'].every(x => t.includes(x)), t.slice(0, 300));
    check('開始之前不能作答', await s.page.locator('[data-testid=initial-review-item-I2-input]').isDisabled());
    await s.click('button:has-text("開始初審")', 1200);
    eq('開始初審：201', s.calls('POST', /initial-review\/start$/).map(a => a.s), [201]);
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
    await s.click('button:has-text("固定初審")', 1500);
    eq('固定初審：200', s.calls('POST', /\/fix$/).map(a => a.s), [200]);
    await s.goto(`/cases/${A}/initial-review`);
    eq('固定之後提交的人重開：看得到自己的答案與評語', [await s.page.locator('[data-testid=initial-review-item-I2-input]').inputValue(), await s.page.locator('textarea').first().inputValue()], ['24', '初審評語']);
    check('固定之後是唯讀', await s.page.locator('[data-testid=initial-review-item-I2-input]').isDisabled());
  });
  const a = (await api('GET', `/review-cases/${A}`, DUAL)).data;
  eq('A：身分、狀態、初審分數（20 + 24 + 10）', [a.actorRole, a.status, a.initialReviewScore], ['REVIEWER', 'PENDING_REREVIEW', 54]);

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

  // ---------- 種子資料（Y-05） ----------
  console.log('\n種子資料');
  const seed = await api('GET', '/review-cases/CASE-011/score-sheet', MGR);
  check('種子案件 CASE-011 讀得到評分表（Y-05）', seed.status === 200 && seed.data.sections.length > 0, seed);

  // ---------- 現況：之後要改的（D-109 生效之後這兩項要跟著翻） ----------
  console.log('\n現況（已裁決要改，還沒有立法）');
  const end = mine((await listIds(DUAL, 'assignedToMe=true')).ids).sort();
  eq('Y-01 現況：雙角色的人做完之後，A（輪到別人）與 B（已結案）還在佇列', end, [A, B].sort());

  await close();
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length} 項檢查，${failed.length} 項不符`);
  failed.forEach(f => console.log('  FAIL ' + f.name));
  process.exit(failed.length ? 1 : 0);
})().catch(async e => { console.error('中斷：' + (e && e.stack || e)); try { await close(); } catch { /* 忽略 */ } process.exit(2); });
