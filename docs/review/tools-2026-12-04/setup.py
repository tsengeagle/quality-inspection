# -*- coding: utf-8 -*-
"""2026-12-04 實測的資料準備：一個專案、一份三題的評分表、抽選，然後把三個案件排成
A = 雙角色的醫師當初審醫師；B = 別人初審完、雙角色的醫師當複審醫師；C = 別人的案件。
用法：python -I setup.py    （後端要先跑起來）。結果寫到同目錄的 state.json。"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from api import call, MGR  # noqa: E402

# 人員目錄裡的 id（GET /review-cases/{id}/assignment-candidates）。
DUAL = ('reviewer-1', 'reviewer+rereviewer')   # 同時是初審與複審醫師
REV2 = ('reviewer-2', 'reviewer')
REV3 = ('reviewer-3', 'reviewer')


def step(label, result, expect=(200, 201)):
    status, body = result
    ok = status in expect
    print('%s %s %s' % ('ok ' if ok else '!! ', status, label))
    if not ok:
        print('   ', json.dumps(body, ensure_ascii=False)[:600])
        raise SystemExit(1)
    return body.get('data') if isinstance(body, dict) else body


p = step('create project', call('POST', '/review-projects', MGR, {
    'name': '實測 2026-12-04', 'description': 'D-101、D-107、D-108 的實測',
    'medicalRecordTypes': ['OUTPATIENT'], 'qualityThreshold': 5}))['projectId']
s = step('create score sheet', call('POST', '/score-sheets', MGR, {'projectId': p}))['scoreSheetId']
step('add items', call('PUT', '/score-sheets/%s' % s, MGR, {'addSections': [
    {'sectionId': 'S1', 'title': '完整性', 'items': [
        {'itemId': 'I1', 'code': 'record-complete', 'title': '病歷完整性', 'scoreType': 'FIXED',
         'maxScore': '20', 'weight': '1', 'requiredRule': 'ALWAYS_REQUIRED'},
        {'itemId': 'I2', 'code': 'diagnosis-quality', 'title': '診斷品質', 'scoreType': 'RANGE',
         'maxScore': '30', 'weight': '1', 'requiredRule': 'ALWAYS_REQUIRED'}]},
    {'sectionId': 'S2', 'title': '時效', 'items': [
        {'itemId': 'I3', 'code': 'on-time', 'title': '時效內完成', 'scoreType': 'BOOLEAN',
         'maxScore': '10', 'weight': '1', 'requiredRule': 'ALWAYS_REQUIRED'}]}]}))
sv = step('publish score sheet', call('POST', '/score-sheets/%s/publish' % s, MGR))['scoreSheetVersionId']
step('bind', call('POST', '/review-projects/%s/bind-score-sheet' % p, MGR, {'scoreSheetVersionId': sv}))
step('publish project', call('POST', '/review-projects/%s/publish' % p, MGR))
step('activate', call('POST', '/review-projects/%s/activate' % p, MGR))
b = step('execute sampling', call('POST', '/review-projects/%s/sampling/execute' % p, MGR))['batchId']
cases = step('list cases', call('GET', '/review-cases?batchId=%s&size=100' % b, MGR))['content']
print('   sampled', len(cases))
A, B, C = [c['caseId'] for c in cases[:3]]

due = '2026-12-31T23:59:59Z'
step('A: assign the dual-role doctor as reviewer',
     call('POST', '/review-cases/%s/assign-reviewer' % A, MGR, {'reviewerId': DUAL[0], 'dueAt': due}))
step('B: assign reviewer-2', call('POST', '/review-cases/%s/assign-reviewer' % B, MGR, {'reviewerId': REV2[0], 'dueAt': due}))
step('C: assign reviewer-3', call('POST', '/review-cases/%s/assign-reviewer' % C, MGR, {'reviewerId': REV3[0], 'dueAt': due}))

sub = step('B: start initial review', call('POST', '/review-cases/%s/initial-review/start' % B, REV2))['submissionId']
step('B: save draft', call('POST', '/review-cases/%s/initial-review/draft' % B, REV2, {
    'answers': [{'itemId': 'I1', 'answerValue': '20'}, {'itemId': 'I2', 'answerValue': '25'},
                {'itemId': 'I3', 'answerValue': 'true'}],
    'comment': 'SECRET-INITIAL-COMMENT 初審評語'}))
step('B: submit', call('POST', '/review-cases/%s/initial-review/submit' % B, REV2, {}))
step('B: fix', call('POST', '/review-cases/%s/initial-review/submissions/%s/fix' % (B, sub), REV2, {}))
step('B: assign the dual-role doctor as rereviewer',
     call('POST', '/review-cases/%s/assign-rereviewer' % B, MGR, {'rereviewerId': DUAL[0], 'dueAt': '2027-01-15T23:59:59Z'}))

state = {'projectId': p, 'scoreSheetId': s, 'scoreSheetVersionId': sv, 'batchId': b,
         'A': A, 'B': B, 'C': C, 'B_initial_submission': sub, 'sampled': len(cases)}
with open(os.path.join(HERE, 'state.json'), 'w') as f:
    json.dump(state, f, indent=1)
print(json.dumps(state))
