#!/usr/bin/env python3
"""frontend-check.yml 裡「detect frontend changes」那一段的測試（D-129）。

把那一段從 workflow 原樣取出（不是另抄一份），在臨時建立的 git repo 上做出
「base → PR → 合併提交」，帶著 EVENT_NAME 執行，讀它寫到 GITHUB_OUTPUT 的值，
與每個情境應該的結果比對。有一個不符就以非 0 結束。

用法（repo 根目錄）：python3 .github/workflows/frontend_scope_cases.py
frontend-check 的「detect frontend changes (self-test)」那一步每次都會跑。
不修改 repo；臨時 repo 建在系統暫存目錄，跑完刪除。

這個檔案不是 workflow（GitHub 只讀 .yml、.yaml）；放在這裡是因為這個目錄是律法路徑，
改它與改 workflow 一樣要核准。
"""
import os, re, shutil, subprocess, sys, tempfile

WORKFLOW = os.path.join(os.path.dirname(os.path.abspath(__file__)), "frontend-check.yml")


def detect_script():
    """取出 id: scope 那一步的 run 區塊（不解析 YAML，照縮排取）。"""
    lines = open(WORKFLOW, encoding="utf-8").read().split("\n")
    start = next(i for i, l in enumerate(lines) if l.strip() == "id: scope")
    run = next(i for i in range(start, len(lines)) if lines[i].strip() == "run: |")
    indent = len(lines[run]) - len(lines[run].lstrip()) + 2
    body = []
    for l in lines[run + 1:]:
        if l.strip() and len(l) - len(l.lstrip()) < indent:
            break
        body.append(l[indent:])
    return "\n".join(body)


def git(cwd, *args):
    subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", *args],
                   cwd=cwd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def write(repo, path, text="x\n"):
    full = os.path.join(repo, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, "w", encoding="utf-8").write(text)


def make_pr(tmp, change):
    """建立 base → PR 分支 → 合併提交（HEAD^1 是 base），與 pull_request 的簽出相同。"""
    repo = tempfile.mkdtemp(dir=tmp)
    git(repo, "init", "-q", "-b", "main")
    write(repo, "README.md")
    write(repo, "frontends/app/src/a.ts", "export const a = 1;\n" * 20)
    write(repo, "frontends/app/src/b.ts", "export const b = 2;\n" * 20)
    write(repo, "docs/x.md")
    write(repo, ".github/workflows/frontend-check.yml")
    write(repo, ".github/workflows/backend-check.yml")
    git(repo, "add", "-A"); git(repo, "commit", "-qm", "base")
    git(repo, "checkout", "-qb", "pr")
    change(repo)
    git(repo, "add", "-A"); git(repo, "commit", "-qm", "pr")
    git(repo, "checkout", "-q", "main")
    git(repo, "merge", "-q", "--no-ff", "-m", "merge", "pr")
    return repo


def run(repo, script, event):
    out = os.path.join(repo, ".gh_output")
    open(out, "w").close()
    env = dict(os.environ, EVENT_NAME=event, GITHUB_OUTPUT=out)
    # GitHub 的 run 預設是 bash -e
    subprocess.run(["bash", "-e", "-c", script], cwd=repo, env=env,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    m = re.search(r"^e2e=(\w+)$", open(out).read(), re.M)
    os.remove(out)
    return m.group(1) if m else "(沒有輸出)"


def shallow(repo, tmp):
    """fetch-depth 1 的簽出：沒有 HEAD^1。"""
    dst = tempfile.mkdtemp(dir=tmp)
    subprocess.run(["git", "clone", "-q", "--depth", "1", "file://" + repo, dst], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return dst


CASES = [
    # (編號, 說明, 事件, 修改, 應該的結果, 簽出方式)
    ("S01", "只改文件", "pull_request", lambda r: write(r, "docs/x.md", "y\n"), "false", None),
    ("S02", "只改後端與規格", "pull_request",
     lambda r: (write(r, "services/a.java"), write(r, "specs/http.yaml")), "false", None),
    ("S03", "改前端的檔案", "pull_request", lambda r: write(r, "frontends/app/src/a.ts", "y\n"), "true", None),
    ("S04", "前端與文件一起改", "pull_request",
     lambda r: (write(r, "frontends/app/src/a.ts", "y\n"), write(r, "docs/x.md", "y\n")), "true", None),
    ("S05", "只改 frontend-check.yml", "pull_request",
     lambda r: write(r, ".github/workflows/frontend-check.yml", "y\n"), "true", None),
    ("S06", "只改別的 workflow", "pull_request",
     lambda r: write(r, ".github/workflows/backend-check.yml", "y\n"), "false", None),
    ("S07", "刪掉前端的檔案", "pull_request", lambda r: os.remove(os.path.join(r, "frontends/app/src/a.ts")), "true", None),
    ("S08", "前端新增檔案", "pull_request", lambda r: write(r, "frontends/app/src/c.ts"), "true", None),
    ("S09", "main 的 push（內容只有文件）", "push", lambda r: write(r, "docs/x.md", "y\n"), "true", None),
    ("S10", "比不出差異（簽出只有一層）", "pull_request", lambda r: write(r, "docs/x.md", "y\n"), "true", "shallow"),
    ("S11", "路徑只是開頭像（xfrontends/、docs/frontends/）", "pull_request",
     lambda r: (write(r, "xfrontends/a.ts"), write(r, "docs/frontends/a.md")), "false", None),
    ("S12", "把前端的檔案搬到前端以外（內容不變）", "pull_request",
     lambda r: (os.makedirs(os.path.join(r, "archive")),
                os.rename(os.path.join(r, "frontends/app/src/a.ts"), os.path.join(r, "archive/a.ts"))), "true", None),
    ("S13", "前端新增中文檔名的檔案", "pull_request", lambda r: write(r, "frontends/app/src/說明.ts"), "true", None),
    ("S14", "前端新增檔名有空白的檔案", "pull_request", lambda r: write(r, "frontends/app/src/a b.ts"), "true", None),
]


def main():
    script = detect_script()
    tmp = tempfile.mkdtemp(prefix="d105-")
    wrong = 0
    try:
        print("| 編號 | 情境 | 事件 | 應該 | 實際 | 結果 |\n|---|---|---|---|---|---|")
        for cid, desc, event, change, want, mode in CASES:
            repo = make_pr(tmp, change)
            if mode == "shallow":
                repo = shallow(repo, tmp)
            got = run(repo, script, event)
            ok = got == want
            wrong += 0 if ok else 1
            print(f"| {cid} | {desc} | {event} | e2e={want} | e2e={got} | {'相符' if ok else '**不符**'} |")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print(f"\n不符：{wrong} / {len(CASES)}")
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
