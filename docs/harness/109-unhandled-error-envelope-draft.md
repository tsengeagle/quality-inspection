# 草稿 109：未處理的例外與框架的錯誤回應改成回應外殼（題目清單第 29 題）

狀態：**已裁決**（負責人 2026-12-14：U-1～U-4 都照建議，D-166）。本文件不是律法。

來源：題目清單「還沒有立題的事項」第 25 項（D-149 第 5 點留下的）；負責人 2026-12-14 同意立題、優先做。

## 一、現況

- `GlobalExceptionHandler`（`legislated`，依據 `specs/http-common.yaml`）接了 12 種例外。`IllegalArgumentException`、`IllegalStateException` 已經回 500 與回應外殼：`{"success":false,…,"error":{"code":"INTERNAL_ERROR","message":"An unexpected error occurred"}}`，記錄層級是 `WARN`。
- `specs/http-common.yaml` 的 `transport_codes` **刻意不列** `INTERNAL_ERROR`：「契約範圍內不應觀察到它」。`api-spec.md` §4.1 有列 `INTERNAL_ERROR`（500，未預期系統錯誤）。
- 前端讀錯誤時用 `error.error?.error?.code`、`error.error?.error?.message`（回應外殼的形狀）。

## 二、實測（2026-12-14，`main` 是 #427 合併後，Windows、JDK 17）

暫時寫一支 `@SpringBootTest(RANDOM_PORT)` 的測試，讓 `GetCaseLifecycleUseCase` 丟出各種例外，用真的 HTTP 打 `GET /review-cases/c1/lifecycle`；做完已刪除。

| 情形 | 狀態碼 | 回應本文 |
|---|---|---|
| `IllegalStateException` | 500 | 回應外殼，`INTERNAL_ERROR` |
| `RuntimeException` | 500 | **Spring Boot 預設**：`{"timestamp":…,"status":500,"error":"Internal Server Error","path":…}` |
| `NullPointerException` | 500 | 同上 |
| `DataIntegrityViolationException`（模擬 `ORA-12899`） | 500 | 同上 |
| `QueryTimeoutException` | 500 | 同上 |
| 不存在的路徑 | 404 | 同上的預設形狀（`"error":"Not Found"`） |
| 方法不符（`DELETE` 一個只有 `GET` 的路徑） | 405 | 同上的預設形狀 |
| 內容類型不符（`text/plain` 送到要 JSON 的端點） | 415 | 同上的預設形狀 |
| 沒有 `api-key` | 401 | 回應外殼，`UNAUTHORIZED`（對照） |

- 預設形狀**沒有洩漏**例外訊息（實測時訊息裡放了 `secret-detail-…` 與 `ORA-12899`，回應裡都沒有）；Spring Boot 2.7 預設 `include-message: never`。
- 問題是**形狀**：不是回應外殼，沒有 `error.code`。前端照回應外殼讀，讀到的是 `undefined`。

## 三、要裁決的事

### U-1　未預期的例外

| 選項 | 內容 |
|---|---|
| **A（建議）** | 加兜底：任何沒有被其他處理器接住的例外，回 500 與回應外殼，`INTERNAL_ERROR`，固定訊息，不帶例外細節。`IllegalArgumentException`、`IllegalStateException` 的兩個處理器併進兜底（行為不變）。記錄層級統一成 `ERROR`，帶堆疊 |
| B | 只加資料庫例外（`DataAccessException`），其他照舊 |

### U-2　框架自己產生的錯誤（404、405、415）

| 選項 | 內容 |
|---|---|
| **A（建議）** | 一起改成回應外殼，狀態碼不變。不存在的路徑用 `api-spec.md` §4.1 已有的 `NOT_FOUND`；405、415 新增 `METHOD_NOT_ALLOWED`、`UNSUPPORTED_MEDIA_TYPE`（`api-spec.md` §4.1 與 `http-common.yaml` 的 `transport_codes` 各加兩列） |
| B | 405、415 不新增代碼，都用 `BAD_REQUEST`，但狀態碼仍是 405、415 |
| C | 不處理，只做 U-1 |

建議 A：狀態碼與代碼一對一，前端與閘道的紀錄比較好讀。

### U-3　`INTERNAL_ERROR` 怎麼寫進律法

| 選項 | 內容 |
|---|---|
| **A（建議）** | `http-common.yaml` 新增一段 `unexpected_error: { code: INTERNAL_ERROR, status: 500 }`，註明「契約範圍內不應觀察到；出現時回應仍是回應外殼，訊息固定、不帶例外細節」。仍然不列進 `transport_codes`（範例不能寫它）。`HttpContractFilesTest` 要認得這個鍵 |
| B | 把 `INTERNAL_ERROR` 直接列進 `transport_codes` |

建議 A：保留「契約範圍內不應觀察到」這個意思，避免範例把 500 當成正常的結果。

### U-4　怎麼測

| 選項 | 內容 |
|---|---|
| **A（建議）** | 建構 PR 加一支 HTTP 測試：讓一支 use case 丟出 `RuntimeException`、NPE、`DataAccessException`，斷言 500、回應外殼、`INTERNAL_ERROR`、訊息固定、回應裡沒有例外訊息；另外打不存在的路徑、錯的方法、錯的內容類型。用真的伺服器（隨機埠），因為 404 與 405 有一部分是經過 Spring 的 `/error` 轉送產生的，`MockMvc` 看不到 |
| B | 只寫 `GlobalExceptionHandler` 的單元測試 |

這支測試先不列進清冊（新的 gate 檔案要先在 `main`；而且它用到一支 use case 的名稱）。

## 四、做法（裁決之後）

1. 修法 PR：D-166；`specs/http-common.yaml`（U-2、U-3）；`specs/README.md` 第七節說明 `unexpected_error`；`docs/03-contracts/api-spec.md` §4.1（U-2 選 A 時）。
2. 建構 PR：`GlobalExceptionHandler` 的兜底與框架錯誤；`HttpContractFilesTest` 認得 `unexpected_error`；U-4 的測試；弄壞實驗（拿掉兜底、拿掉 404 的處理，測試變紅）。動到 `interfaces`，依據是 `specs/http-common.yaml`（`law/coverage.txt` 已是 `legislated`）。
3. 前端不用改：它本來就照回應外殼讀；改完之後讀得到 `error.code`。

## 五、守不到的

- 閘道（API Gateway）在服務前面產生的錯誤，不經過本服務。
- 回應已經開始寫出之後才發生的例外（例如匯出串流寫到一半），沒辦法再換成回應外殼。
- 例外的分類（哪些例外其實應該是 409 或 422）不在這一題：兜底只保證形狀。
