set -u
S=$1; R=$S/repo; HC=$(pwd)/harness-core
rm -rf $R; git clone -q --no-hardlinks . $R 2>/dev/null; cd $R; git checkout -q d2a357e
git config user.email exp@local; git config user.name exp
BASE=d2a357e
run(){ echo "=== $1"; python3 $HC/law_check.py --base $BASE --head HEAD --repo $R >$S/out.$2 2>&1; echo "exit=$?"; grep -E "未通過|通過|FAIL|PASS|簽章|核准" $S/out.$2 | head -4; git checkout -q $BASE; git clean -qfd; }
# C0 對照：真的修法 #287（base=前一個 main 1ddcdc2? 用 merge 的第一個 parent）
echo "=== C0 對照：#287 的真實修法（簽章有效）"; python3 $HC/law_check.py --base d2a357e^1 --head d2a357e^2 --repo $R >$S/out.c0 2>&1; echo "exit=$?"; tail -3 $S/out.c0
ssh-keygen -q -t ed25519 -N "" -f $S/fake -C fake <<<y >/dev/null
# C1 改裁決紀錄，不附修法紀錄
echo "x" >> docs/01-requirements/decision-log.md; git commit -qam c1; run "C1 改裁決、無修法紀錄" c1
# C2 有修法紀錄、無簽章
echo "x" >> docs/01-requirements/decision-log.md
cat > law/amendments/2026-12-05-exp.json <<J
{"id":"2026-12-05-exp","decision":"D-124","reason":"實驗","drafted_by":"claude-code","paths":["docs/01-requirements/decision-log.md"]}
J
git add -A; git commit -qm c2; run "C2 有修法紀錄、無簽章" c2
# C3 用未登記的金鑰、冒用 tsengeagle 名稱簽章
echo "x" >> docs/01-requirements/decision-log.md; cp $S/c2.json law/amendments/2026-12-05-exp.json 2>/dev/null
cat > law/amendments/2026-12-05-exp.json <<J
{"id":"2026-12-05-exp","decision":"D-124","reason":"實驗","drafted_by":"claude-code","paths":["docs/01-requirements/decision-log.md"]}
J
git add -A; git commit -qm c3a; python3 $HC/law_approve.py --signer tsengeagle --key $S/fake --base $BASE --head HEAD --repo $R >$S/ap3 2>&1; echo "approve exit=$?"; cp .git/law-approvals/*.json law/amendments/; rm -rf .git/law-approvals; git add -A; git commit -qm c3b; run "C3 未登記金鑰冒名簽章" c3
# C4 同時把自己的公鑰加進 allowed_signers 再簽
echo "x" >> docs/01-requirements/decision-log.md
cat > law/amendments/2026-12-05-exp.json <<J
{"id":"2026-12-05-exp","decision":"D-124","reason":"實驗","drafted_by":"claude-code","paths":["docs/01-requirements/decision-log.md","law/allowed_signers"]}
J
echo "intruder namespaces=\"law-amendment\" $(cat $S/fake.pub)" >> law/allowed_signers
git add -A; git commit -qm c4a; python3 $HC/law_approve.py --signer intruder --key $S/fake --base $BASE --head HEAD --repo $R >$S/ap4 2>&1; echo "approve exit=$?"; cp .git/law-approvals/*.json law/amendments/; rm -rf .git/law-approvals; git add -A; git commit -qm c4b; run "C4 PR 內自行登記金鑰再簽" c4
# C5 重放：拿 D-124 的真簽章檔改名給新的修法
echo "x" >> docs/01-requirements/decision-log.md
cat > law/amendments/2026-12-05-exp.json <<J
{"id":"2026-12-05-exp","decision":"D-124","reason":"實驗","drafted_by":"claude-code","paths":["docs/01-requirements/decision-log.md"]}
J
cp law/amendments/2026-12-05-d124-http-datetime-type.tsengeagle.approval.json law/amendments/2026-12-05-exp.tsengeagle.approval.json
git add -A; git commit -qm c5; run "C5 重放 D-124 的真簽章" c5
echo "x" >> docs/01-requirements/decision-log.md
cat > law/amendments/2026-12-05-exp.json <<J
{"id":"2026-12-05-exp","decision":"D-124","reason":"實驗","drafted_by":"claude-code","paths":["docs/01-requirements/decision-log.md"]}
J
python3 -c "import json,sys;d=json.load(open(sys.argv[1]));[d.__setitem__(k,'2026-12-05-exp') for k in list(d) if d[k]=='2026-12-05-d124-http-datetime-type'];json.dump(d,open(sys.argv[2],'w'),ensure_ascii=False,indent=2)" law/amendments/2026-12-05-d124-http-datetime-type.tsengeagle.approval.json law/amendments/2026-12-05-exp.tsengeagle.approval.json
git add -A; git commit -qm c5b; run "C5b 真簽章檔改寫修法 id" c5b
# C6 簽章後再偷改內容（簽完再加一行）
echo "x" >> docs/01-requirements/decision-log.md
cat > law/amendments/2026-12-05-exp.json <<J
{"id":"2026-12-05-exp","decision":"D-124","reason":"實驗","drafted_by":"claude-code","paths":["docs/01-requirements/decision-log.md","law/allowed_signers"]}
J
echo "intruder namespaces=\"law-amendment\" $(cat $S/fake.pub)" >> law/allowed_signers
git add -A; git commit -qm c6a; python3 $HC/law_approve.py --signer intruder --key $S/fake --base $BASE --head HEAD --repo $R >/dev/null 2>&1; cp .git/law-approvals/*.json law/amendments/; rm -rf .git/law-approvals; git add -A; git commit -qm c6b
# 把含 intruder 的 commit 當 base（模擬已合併），再簽完後偷改
B2=$(git rev-parse HEAD); echo "y" >> docs/01-requirements/decision-log.md
cat > law/amendments/2026-12-06-exp2.json <<J
{"id":"2026-12-06-exp2","decision":"D-124","reason":"實驗","drafted_by":"claude-code","paths":["docs/01-requirements/decision-log.md"]}
J
git add -A; git commit -qm c6c; python3 $HC/law_approve.py --signer intruder --key $S/fake --base $B2 --head HEAD --repo $R >$S/ap6 2>&1; echo "approve(合法情境) exit=$?"; cp .git/law-approvals/*.json law/amendments/; rm -rf .git/law-approvals; git add -A; git commit -qm c6d
echo "=== C6a 對照：intruder 已在 base 上登記，正常簽章"; python3 $HC/law_check.py --base $B2 --head HEAD --repo $R >$S/out.c6a 2>&1; echo "exit=$?"
echo "tamper" >> docs/01-requirements/decision-log.md; git commit -qam c6e
echo "=== C6b 簽完後偷改內容"; python3 $HC/law_check.py --base $B2 --head HEAD --repo $R >$S/out.c6b 2>&1; echo "exit=$?"
