# tools/contract：由 HTTP 契約產生前端的型別，並檢查前端有沒有跟上

依據 D-099 與 D-113。這個目錄是律法（`law/manifest.txt` 的 gate）：修改要修法紀錄與簽章。

## 做什麼

讀 repo 根目錄的 `specs/http-common.yaml`、`specs/*/http.yaml`、`specs/*/model.yaml` 的 `enums`，產生一個 TypeScript 檔：

| 產生的東西 | 來源 | 例子 |
|---|---|---|
| 列舉的值與型別 | 每個目錄 `model.yaml` 的 `enums` | `CASE_STATUS_VALUES`、`CaseStatus` |
| 回應的外殼 | `http-common.yaml` 的 `envelope` | `ApiSuccess<T>`、`ApiError` |
| 每個端點的 data 型別 | `http.yaml` 的 `success.data` | `GetCaseAssignmentContextData` |
| 有 `variants` 的端點 | 每一種形狀一個型別，端點是聯集 | `ListReviewCasesFullData`、`ListReviewCasesMetadataData`、`ListReviewCasesData` |
| 端點表 | 鍵是「方法 路徑」 | `HttpContract['GET /review-cases']['variants']['metadata']` |

型別的對應（契約的寫法見 `specs/README.md` 第七節）：

| 契約 | TypeScript |
|---|---|
| `id`、`text` | `string` |
| `datetime`（D-124） | `string`。值是帶時區的 ISO 8601 時間；格式由後端的契約比對器檢查，前端的型別看不出來 |
| `int`、`decimal` | `number` |
| `boolean` | `boolean` |
| `enum 名稱` | 列舉的型別（名稱要在同目錄的 `model.yaml`） |
| `enum 目錄.名稱` | 別的目錄的列舉（D-115）；型別用列舉的名稱，不含目錄 |
| 結尾的 `?`、鍵結尾的 `?` | `T \| null`（不是選填：欄位一定要有） |
| 字面值 `'null'`、`'true'`、`'false'` | `null`、`true`、`false` |
| 只有一個元素的清單 | `T[]` |
| 對應表 | 封閉的物件型別，每個欄位都是必有的 |
| `transition` | 不影響型別（過渡中的形狀照常產生） |

契約寫錯（不認得的型別、沒有加引號的字面值、列舉找不到、形狀的名稱重複、同一個方法與路徑出現兩次……）時不產生任何東西，以 1 結束。

## 怎麼用

在前端的目錄執行：

```bash
npm run contract:generate          # 寫到 src/app/contract/http-contract.generated.ts
node tools/contract/generate.js --stdout
npm run contract:check             # 契約檢查（見下一節）
npm run test:contract              # 產生器與契約檢查的測試（Node 18 以上）
```

產生的型別檔不是律法，由建構 PR 重新產生並提交（D-099 第 4 點）。

## 契約檢查（`check.js`，D-113）

`npm run contract:check` 做兩件事，任何一件不符就以 1 結束。`frontend-check` 與 `verify:frontend` 都會跑。

| 檢查 | 怎麼算 | 要與哪一份清單完全相同 |
|---|---|---|
| 落後 | 重新產生一次型別，與提交的型別檔逐段比對（檔頭、外殼、每個列舉、每個端點、每一種形狀各一段）。不同、多了、少了的段落就是落後 | `contract-lag.txt` |
| 假回應的涵蓋 | 「前端呼叫的端點」是 `src/app` 裡非測試、非 `contract/` 的檔案引用了哪些產生的 `…Data` 型別；每個這樣的端點，每一種形狀都要在 `src/**/*.spec.ts` 或 `e2e/src/**/*.ts` 有 `contractResponse`、`contractData`、`contractVariantResponse`、`contractVariant` 的呼叫 | `contract-coverage-gaps.txt` |

兩份清單在前端的目錄，都是律法（`baseline`）：新增或改寫行要修法紀錄與簽章，只刪除行免修法。檔案不存在等於空的清單；`contract-coverage-gaps.txt` 現在沒有缺口，還沒有建立。清單的寫法：

```text
GET /review-cases/{caseId}            # 端點（data 的型別，或各形狀的聯集與端點表那一行）
GET /review-cases metadata D-100      # 端點的一種形狀；後面可以接裁決編號，不影響比對
enum CaseStatus                       # 一個列舉（只有落後清單）
envelope                              # 回應的外殼（只有落後清單；另有 header）
```

什麼時候動清單：

| 情況 | 誰做 | 做什麼 |
|---|---|---|
| 修法 PR 改了契約（`specs/`） | 修法 PR | 把受影響的項目加進 `contract-lag.txt`。要加哪些：改完 `specs/` 之後跑 `npm run contract:check`，它會列出來 |
| 前端跟上了 | 建構 PR | `npm run contract:generate`、修好前端、刪掉 `contract-lag.txt` 那幾行 |
| 契約多了一種形狀，前端暫時沒有假回應 | 修法 PR | 加進 `contract-coverage-gaps.txt`；建構 PR 補上假回應之後刪掉 |

假回應的呼叫，端點與形狀要寫成字串字面值；放在變數裡的，檢查會指出檔案與行號並擋下。有多種形狀的端點，沒有指定形狀的呼叫不算涵蓋任何一種。

檢查擋不到的：

- service 不引用產生的型別就呼叫後端（例如回應寫成 `ApiResponse<unknown>`）：那個端點不算「前端呼叫的端點」，沒有假回應也不會被指出來。
- 有假回應，但沒有測試斷言它造成的畫面；假回應的值不合理但型別正確。
- 錯誤回應（4xx）的假回應不在涵蓋的範圍。
- 掃描用的是文字比對，不是 TypeScript 的語法樹：註解或字串裡寫了型別名稱、輔助函式的呼叫，也會被算進去。

## 還沒有做的

- 請求這一邊只有列舉（D-099 第 7 點）；查詢參數與請求本文的型別另外處理。

## 這個產生器不做的

- 不比對任何回應。回應是否符合契約由後端的比對器判（`specs/README.md` 第七節第 4 點）。
- 不檢查契約的涵蓋、`usecase` 是否存在於 `usecases.yaml`；那是後端的 `HttpContractFilesTest` 的事。
