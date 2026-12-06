# 草稿 90：前端納入問題側（縮小版）與頁面行為範例的試寫

狀態：**已裁決（D-141，2026-12-06）**。負責人對 Y-1～Y-8 全部照建議裁決。本文件不是律法。

來源：題目清單「還沒做完的題目」第 21 題（原「還沒有立題」第 8 項）：D-060 第 2 點「前端規格也屬於問題側，待後端 harness 完成後再納入」；漏網紀錄 E-04、E-05 的回應之一。負責人 2026-12-06 選方向：**縮小版 A（只納入權限與可見性相關的前端檔案，擋新增）加上試寫一頁 B（頁面行為寫成可執行的範例）**。

## 查到的事實（2026-12-06，`main` = `2793daa`）

| 項目 | 現況 | 怎麼查的 |
|---|---|---|
| 問題側的邊界 | `law/coverage.txt` 的 `@problem-side` 只有後端四個目錄，262 行全部是後端 | `law/coverage.txt` |
| 判決程式 | `law_check.py` 支援任意多行 `@problem-side`；`legislated` 的列要指向存在的規格目錄 | `harness-core/law_check.py`、`harness-core/README.md` |
| 前端的大小 | `src/app` 88 個程式檔（不含測試）、19 個 html | `git ls-files` |
| 已經有的前端閘門 | 回應型別由 `http.yaml` 產生（D-099）、落後清單（D-113）、假回應經過契約、`frontend-check`（typecheck、約 450 個單元測試、E2E） | `.github/workflows/frontend-check.yml` |
| E-04、E-05 的偵測器回應 | 已由 D-099、D-113 回應（`12-escaped-defects.md` 第 56、58 行）；第 57 行「修訂律法：前端納入問題側」未排期 | 漏網紀錄 |
| 頁面行為的漏網 | E-12（候選人被擋的原因畫面直接顯示英文代碼）：契約與型別都對，畫面錯 | 漏網紀錄 |
| 頁面規格 | `docs/05-ui/` 是文件，不是律法；頁面行為只由前端自己寫的單元測試守 | `law/manifest.txt` |
| 試寫的對象 | UI-009 §4.2.2「每一列的按鈕」：`resolveCaseRowWorkAction`（純函式）與 `CaseRowActionSetComponent.showAssign`、`showBusinessCommands`；現有單元測試 108 行 | `case-row-action-set.component.ts` |

### 權限與可見性相關的前端檔案（縮小版 A 的候選，15 個）

| 群組 | 檔案 | 做什麼 |
|---|---|---|
| 路由守衛 | `guards/role.guard.ts`、`guards/scope.guard.ts`、`guards/projection.guard.ts` | 誰能進哪一頁 |
| 路由設定 | `app-routing.module.ts`、`features/cases/cases-routing.module.ts`、`features/reports/reports-routing.module.ts`、`features/sampling/sampling-routing.module.ts` | 每一頁要求的角色 |
| 權限判斷 | `shared/access/access-control.service.ts`、`access-control.model.ts`、`can-access.directive.ts`、`has-permission.directive.ts`、`has-role.directive.ts` | 角色與權限的共用判斷 |
| 角色來源 | `core/actor-context/actor-role.resolver.ts`、`actor-context.service.ts` | 主要角色、多角色 |
| 每一列的按鈕 | `features/cases/cases-worklist/components/case-row-action-set/case-row-action-set.component.ts` | UI-009 §4.2.2（試寫 B 的對象） |

頁面元件本身（案件詳情、作業頁、報表頁）也有可見性的判斷，但混著版面與流程；這一輪不列，見 Y-3。

### 對照權威文件（D-128）

不是照程式立規則。依據：D-060 第 2 點；`12-escaped-defects.md` E-04、E-05、E-12；UI-009 §4.2.2；`permission-matrix.md`。

## 建議

| 題號 | 內容 | 建議 |
|---|---|---|
| Y-1 | 問題側加前端 | `coverage.txt` 加 `@problem-side`：上表 15 個檔案逐一列出（同 D-127 一個檔案一行），不放整個目錄。15 個裡 14 個標 `grandfathered`；`case-row-action-set.component.ts` 在試寫的修法合併後改 `legislated` |
| Y-2 | 效果 | 改到這 15 個檔案：`law-check` 報告列為「未立法範圍的修改」，AI 照 D-060 第 4 點先停下來問。`guards/`、`shared/access/` 裡**新增**檔案：不在清單裡，`law-check` 未通過，要先修法。其他前端檔案不受影響 |
| Y-3 | 這一輪不納入的 | 頁面元件裡的可見性判斷（`showBusinessCommands`、`showProjectFilter`、`isSystemAdmin` 等）。要納入得先把判斷抽成可以單獨執行的函式，另立題目 |
| Y-4 | 頁面行為範例的格式（試寫 B） | 新的規格種類 `kind: ui-rules`，放在 `specs-ui/<頁面>/rules.yaml`（不放 `specs/`：`spec_lint` 把 `specs/` 底下每個目錄當 aggregate 檢查）。內容：規則（`id`、`text`、`source`）與矩陣範例（輸入：登入者與案件的關係、狀態、`awaitingMyAction`、角色；輸出：動作按鈕的字與頁面、是否顯示「指派」、是否只有「查看」）。見附錄 |
| Y-5 | 執行 | 前端的 Karma 單元測試讀這份規則（建置時由 YAML 轉成 JSON，`resolveJsonModule` 匯入），逐列餵給 `resolveCaseRowWorkAction` 與元件；現有手寫的 108 行測試保留到範例全綠之後再刪重複的部分。`frontend-check` 照常跑 |
| Y-6 | 判決程式的配合 | `law_check.py` 的 `legislated` 目前要求指向 `specs/` 的目錄；改成「存在的規格目錄」，`specs-ui/` 也算。`spec_lint` 不檢查 `specs-ui/`；`specs-ui/` 的格式檢查由 Y-5 的轉換腳本做（不認得的欄位、缺欄位就失敗）。`law/manifest.txt` 把 `specs-ui/` 列為 `spec`（改它要修法） |
| Y-7 | 試寫之後怎麼決定 | 修法與建構合併後，記錄實際成本（行數、多出來的工具、CI 時間），負責人決定要不要擴大到其他頁面；不擴大時 `specs-ui/` 只有這一頁，照樣守 |
| Y-8 | 分批 | **修法 PR 1**（裁決、`coverage.txt` 的 15 行、`manifest.txt` 的 `specs-ui/`、`specs-ui/case-list/rules.yaml`、`law_check.py` 的 Y-6 與測試、`12-escaped-defects.md` 第 57 行的回應）→ **建構 PR**（Y-5 的轉換腳本與 Karma 執行器）→ **修法 PR 2**（`case-row-action-set` 改 `legislated`；執行器屬於閘門的話併在建構 PR 一起修法，起草修法 PR 時查 `law/manifest.txt` 決定） |

## 守不到的

- 15 個檔案以外的前端可見性判斷（Y-3）。
- 暫准範圍裡的行為：只提醒，不擋。
- 範例只守 UI-009 §4.2.2 這一張表；畫面上的樣式與文字以外的呈現不在內。

## 附錄：`specs-ui/case-list/rules.yaml` 的試寫

```yaml
spec_version: 1
kind: ui-rules
page: UI-009
component: case-row-action-set
sources: [{ doc: docs/05-ui/ui-page-spec-ui009案件列表頁.md, section: "§4.2.2" }, { decision: D-109 }, { decision: D-135 }]

rules:
  - { id: UI009-ROW-01, text: 「查看」永遠顯示, source: [{ decision: D-109 }] }
  - { id: UI009-ROW-02, text: 輪到登入者時才有動作按鈕，字寫出按下去做什麼, source: [{ decision: D-109 }] }
  - { id: UI009-ROW-03, text: 初審完成時看 awaitingMyAction，是 true 才顯示「繼續初審」, source: [{ decision: D-135 }] }
  - { id: UI009-ROW-04, text: 「指派」只給持有 HOSPITAL_MANAGER 的人，案件是待分派或待初審, source: [{ decision: D-109 }] }
  - { id: UI009-ROW-05, text: metadata 模式只有「查看」, source: [{ decision: D-100 }] }

examples:
  columns: [me, status, awaiting, manager, metadata, action, page, assign]
  # me：reviewer（我是初審醫師）、rereviewer（我是複審醫師）、other（都不是）
  rows:
    - [reviewer,   PENDING_INITIAL_REVIEW,      false, false, false, 開始初審, initial-review, false]
    - [reviewer,   INITIAL_REVIEW_IN_PROGRESS,  false, false, false, 繼續初審, initial-review, false]
    - [reviewer,   INITIAL_REVIEW_COMPLETED,    true,  false, false, 繼續初審, initial-review, false]
    - [reviewer,   INITIAL_REVIEW_COMPLETED,    false, false, false, null,     null,           false]
    - [rereviewer, PENDING_REREVIEW,            false, false, false, 開始複審, rereview,       false]
    - [rereviewer, REREVIEW_IN_PROGRESS,        false, false, false, 繼續複審, rereview,       false]
    - [other,      INITIAL_REVIEW_IN_PROGRESS,  false, false, false, null,     null,           false]
    - [other,      SELECTED_PENDING_ASSIGNMENT, false, true,  false, null,     null,           true]
    - [other,      PENDING_INITIAL_REVIEW,      false, true,  false, null,     null,           true]
    - [other,      INITIAL_REVIEW_IN_PROGRESS,  false, true,  false, null,     null,           false]
    - [reviewer,   PENDING_INITIAL_REVIEW,      false, true,  true,  null,     null,           false]
```

估計：規則 5 條、範例 11 列；轉換腳本約 80 行（含格式檢查與它自己的 node 測試）；Karma 執行器約 60 行。
