# 工作交接：2026-12-06 深夜 D-141（前端納入問題側，進行中）

> 交接負責人：Claude Code（2026-12-06 的 session）。
> 事實的權威來源依序是：`docs/01-requirements/decision-log.md`、GitHub PR 與 CI 紀錄、`docs/harness/25-topic-backlog.md`。本文件與它們衝突時，以它們為準。
> 寫的時候 `main` = `dc7865b`（#349）。本文件接在 `2026-12-06-d136-to-d140.md`（停在 #345）之後，那一份的 D、F 節仍然有效。

## A. 一眼看完

- **D-141 做到一半**：修法 PR 1、2 與建構 PR 已合併，**還差修法 PR 3**（見 E 節）。沒有開著的 PR。
- 主表：第 1 題（母體來源）照舊等定案；第 21 題（前端納入問題側）進行中。
- **負責人 2026-12-06 說：「前端還是需要在某個時間點開始做 spec」**。修法 PR 3 合併後回報試寫成本時，要把「前端頁面全面寫 spec」直接提成下一個題目，附每頁的估計成本（D-141 第 7 點）。

## B. 合併的 PR（#346～#349）

| PR | 內容 | 類別 |
|---|---|---|
| #346 | 草稿 90（Y-1～Y-8，全部照建議） | 文件 |
| #347 | D-141 修法 PR 1：`coverage.txt` 加前端 15 個檔案（暫准）與 `@problem-side`；`manifest.txt` 的 `specs-ui/`；`specs-ui/README.md`；E-04、E-05 改部分回應。第一版夾帶 `rules.yaml` 被 P4 擋下，拿掉後重簽 | 修法 |
| #348 | D-141 修法 PR 2：`specs-ui/case-list/rules.yaml`（UI009-ROW-01～05、11 列範例） | 修法 |
| #349 | D-141 建構：`tools/ui-rules/`（讀 YAML、檢查格式、產生 `src/app/contract/ui-rules.generated.ts`，`--check` 比對；node 測試 6 個）；`case-row-action-set.ui-rules.spec.ts` 逐列畫元件比對 | 建構 |

## C. D-141 的現況

- **前端的問題側**：`guards/*.guard.ts`、`shared/access/` 的 `*.service.ts`、`*.model.ts`、`*.directive.ts`，加上逐一列出的路由設定 4、角色來源 2、`case-row-action-set` 1，共 15 個檔案，全部 `grandfathered`。改到它們 `law-check` 會提醒，AI 要先停下來問；在 `guards/`、`shared/access/` 新增那幾種檔案會被擋。測試檔不在問題側。
- **頁面行為範例**：`specs-ui/case-list/rules.yaml` 已經被 Karma 執行（每一列一個測試，465 個單元測試裡的 11 個）。改了 YAML 要執行 `node tools/ui-rules/generate.js` 重新產生。
- **還沒有守的**：CI 不會檢查產生的檔案與 YAML 是否同步，`ui-rules.test.js` 也還沒在 CI 執行（要改閘門檔案，見 E 節）。

## D. 試寫的成本（D-141 第 7 點，給負責人決定要不要擴大用）

| 項目 | 規模 |
|---|---|
| 規格（一頁） | 約 40 行 YAML |
| 一次性的工具 | 產生器約 90 行、它的測試約 40 行 |
| 執行器（一頁） | 約 50 行 Karma spec |
| PR | 這一頁用了 4 張（草稿、修法 1、修法 2、建構），加上還沒開的修法 3。多出來的兩張修法是因為 `manifest.txt` 讀 base、修法 PR 不能夾帶非律法檔案（P4） |

之後每加一頁：規格 + 執行器兩個檔案，一張修法 PR（規格）＋一張建構 PR（執行器），涵蓋清單改 `legislated` 可以併在下一頁的修法 PR。

## E. 下一步：修法 PR 3（要簽章）

1. CI 接上：`frontends/quality-inspection-frontend/package.json` 的 `test:contract` 加 `tools/ui-rules/ui-rules.test.js`，`contract:check`（或 `verify:frontend`）加 `node tools/ui-rules/generate.js --check`。兩個都是閘門檔案；`tools/ui-rules/` 本身要不要也列進 `manifest.txt` 的 gate，一併決定（建議列）。
2. `law/coverage.txt`：`case-row-action-set.component.ts` 改 `legislated  specs-ui/case-list/`。
3. **等負責人決定**：`specs-ui/README.md` 寫「`rules` 沒有被任何範例用到時，轉換腳本判為失敗」，但範例的列沒有規則編號，做不到。選項：拿掉這句（建議），或範例加一欄規則編號並實作檢查。
4. 合併後：題目清單第 21 題寫明試寫完成；回報 D 節的成本，提出「前端頁面全面寫 spec」題目。

## F. 流程上學到的（這一段新增的）

- **新增律法路徑（例如 `specs-ui/`）時，那個目錄的第一個檔案不能放在同一張修法 PR**：`manifest.txt` 讀 base，合併前它還不是律法，`law-check` P4 判為夾帶。先合併 manifest，再開下一張放內容。
- **前端的閘門檔案**（`package.json`、`tools/contract/`、`tsconfig*.json`、`karma.conf.js` 等）改動是修法，不能和 `src/` 的程式放在同一張 PR。新工具先放在非閘門的目錄、程式放建構 PR，接 CI 再開修法 PR。
- 合併仍要負責人逐張指名（「處理 #N」不算）。
