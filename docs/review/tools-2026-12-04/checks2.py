# -*- coding: utf-8 -*-
"""補查：雙角色的人在複審案件上讀到的分數欄位；同一個人能不能同時當同一案的初審與複審醫師。"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from api import call, MGR
st = json.load(open(os.path.join(HERE, 'state.json')))
DUAL = ('reviewer-1', 'reviewer+rereviewer')
for n in ('A', 'B'):
    s, b = call('GET', '/review-cases/%s' % st[n], DUAL); d = b['data']
    print(n, s, {k: d.get(k) for k in ('actorRole', 'status', 'initialReviewScore', 'finalScore', 'reviewerId', 'rereviewerId')})
    print('   submissions', json.dumps(d.get('submissions'), ensure_ascii=False)[:500])
    print('   rereviewContext.initial*', {k: v for k, v in (d.get('rereviewContext') or {}).items() if k.startswith('initial')})
s, b = call('POST', '/review-cases/%s/assign-rereviewer' % st['A'], MGR, {'rereviewerId': 'reviewer-1', 'dueAt': '2027-01-15T23:59:59Z'})
print('assign the reviewer of A as its rereviewer ->', s, json.dumps(b, ensure_ascii=False)[:300])
s, b = call('GET', '/review-cases/%s/assignment-candidates?role=REREVIEWER' % st['A'], MGR)
print('rereviewer candidates of A ->', s, [(c['userId'], c['selectable'], c['blockedReason']) for c in b['data']])