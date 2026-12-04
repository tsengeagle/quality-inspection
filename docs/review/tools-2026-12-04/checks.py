# -*- coding: utf-8 -*-
"""2026-12-04 實測的 API 檢查（讀取、遮罩、我的佇列的邊界）。用法：python -I checks.py"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from api import call, MGR  # noqa: E402

st = json.load(open(os.path.join(HERE, 'state.json')))
DUAL = ('reviewer-1', 'reviewer+rereviewer')
REV2 = ('reviewer-2', 'reviewer')
REV3 = ('reviewer-3', 'reviewer')
AUD = ('aud-1', 'auditor')
ADMIN = ('admin-1', 'system_admin')
A, B, C = st['A'], st['B'], st['C']


def show(label, result, cut=700):
    status, body = result
    data = body.get('data') if isinstance(body, dict) and body.get('success') else body
    print('== %s -> %s' % (label, status))
    print('   ', json.dumps(data, ensure_ascii=False)[:cut])
    return data


def ids(label, result):
    status, body = result
    if status != 200:
        print('== %s -> %s %s' % (label, status, json.dumps(body, ensure_ascii=False)[:300]))
        return
    names = {A: 'A', B: 'B', C: 'C'}
    got = [names.get(c['caseId'], c['caseId'][:8]) + ':' + c['status'] for c in body['data']['content']]
    print('== %s -> %s total=%s %s' % (label, status, body['data']['totalElements'], got[:6]))


print('--- 我的佇列')
ids('dual assignedToMe=true', call('GET', '/review-cases?assignedToMe=true&size=50', DUAL))
ids('dual assignedToMe=true status=PENDING_REREVIEW', call('GET', '/review-cases?assignedToMe=true&status=PENDING_REREVIEW&size=50', DUAL))
ids('reviewer-2 assignedToMe=true', call('GET', '/review-cases?assignedToMe=true&size=50', REV2))
ids('reviewer-3 assignedToMe=true', call('GET', '/review-cases?assignedToMe=true&size=50', REV3))
ids('manager assignedToMe=true', call('GET', '/review-cases?assignedToMe=true&size=50', MGR))
ids('auditor assignedToMe=true', call('GET', '/review-cases?assignedToMe=true&size=50', AUD))
ids('admin assignedToMe=true', call('GET', '/review-cases?assignedToMe=true&size=50', ADMIN))
ids('dual assignedToMe=false', call('GET', '/review-cases?assignedToMe=false&size=50', DUAL))
ids('dual assignedToMe=abc', call('GET', '/review-cases?assignedToMe=abc&size=50', DUAL))
ids('dual assignedToMe= (empty)', call('GET', '/review-cases?assignedToMe=&size=50', DUAL))

print('--- 讀取（D-107）')
for name, cid in (('A', A), ('B', B), ('C', C)):
    d = show('dual detail %s' % name, call('GET', '/review-cases/%s' % cid, DUAL), 0)
    if isinstance(d, dict):
        print('    actorRole=%s status=%s keys=%s' % (d.get('actorRole'), d.get('status'), sorted(d.keys())))
        for k in ('initialReviewContext', 'rereviewContext', 'initialReviewSummary', 'rereviewSummary'):
            if d.get(k) is not None:
                print('    %s=%s' % (k, json.dumps(d[k], ensure_ascii=False)[:420]))
show('dual reads B initial submission (should be masked)', call('GET', '/review-submissions/%s' % st['B_initial_submission'], DUAL), 900)
show('reviewer-2 reads own B initial submission', call('GET', '/review-submissions/%s' % st['B_initial_submission'], REV2), 500)
show('dual history B', call('GET', '/review-cases/%s/revision-history' % B, DUAL), 1500)
show('dual history A', call('GET', '/review-cases/%s/revision-history' % A, DUAL), 900)
show('dual score sheet C', call('GET', '/review-cases/%s/score-sheet' % C, DUAL), 300)
show('reviewer-3 detail A (not theirs)', call('GET', '/review-cases/%s' % A, REV3), 300)
show('reviewer-3 start initial review of A (not theirs)', call('POST', '/review-cases/%s/initial-review/start' % A, REV3), 300)
show('manager detail B', call('GET', '/review-cases/%s' % B, MGR), 900)
