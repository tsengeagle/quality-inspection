# tools/contract：由 HTTP 契約產生前端的型別

依據 D-099（第 1～3、7 點）。這個目錄是律法（`law/manifest.txt` 的 gate）：修改要修法紀錄與簽章。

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
| `int`、`decimal` | `number` |
| `boolean` | `boolean` |
| `enum 名稱` | 列舉的型別（名稱要在同目錄的 `model.yaml`） |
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
npm run test:contract              # 產生器的測試（Node 18 以上）
```

產生的型別檔不是律法，由建構 PR 重新產生並提交（D-099 第 4 點）。

## 還沒有做的（D-099 的後續各批）

- 批 3：前端的 service 改用產生的型別；測試的假回應經過有型別的輔助函式。型別檔在那一批才第一次提交。
- 批 4：落後清單（`contract-lag.txt`）與比對、假回應的涵蓋，接進 `frontend-check`。在那之前，沒有任何檢查要求型別檔與現行契約一致。
- 請求這一邊只有列舉（D-099 第 7 點）；查詢參數與請求本文的型別另外處理。

## 這個產生器不做的

- 不比對任何回應。回應是否符合契約由後端的比對器判（`specs/README.md` 第七節第 4 點）。
- 不檢查契約的涵蓋、`usecase` 是否存在於 `usecases.yaml`；那是後端的 `HttpContractFilesTest` 的事。
