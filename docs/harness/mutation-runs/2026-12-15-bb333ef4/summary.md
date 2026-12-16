# 變異測試彙整

輪：`examples`（6 批）、`others`（6 批）。算作律法的是 `examples`。變異共 2938 筆。

## 這份報告量的是什麼

| 項目 | 內容 |
|---|---|
| 版本（commit） | `bb333ef4f75b2ad89cfb5926ca86a74b2b9113b4` |
| 未提交的修改 | 沒有 |
| 量的時間（UTC） | 2026-12-15T09:37:12Z ～ 2026-12-15T14:06:11Z |
| JDK | openjdk version "17.0.16" 2025-07-15 LTS |
| pitest | 1.15.8 |
| 機器 | Windows 11；24 核 |


## 各輪

「殺死」含逾時與執行錯誤（pitest 的算法）；最後一欄是其中有幾筆。

| 輪 | 殺死 | 存活 | 沒有執行到 | 殺死的比例 | 其中逾時或執行錯誤 |
|---|---|---|---|---|---|
| `examples` | 2263 | 340 | 335 | 77% | 0 |
| `others` | 2491 | 272 | 175 | 84% | 0 |

## 靠逾時或執行錯誤算成殺死的

沒有。每一筆「殺死」都是測試變紅。

## 範例與其他測試的比對

| 類別 | 筆數 |
|---|---|
| 兩邊都殺得掉 | 2000 |
| 只有範例殺得掉 | 263 |
| 只有其他測試殺得掉 | 491 |
| 都殺不掉 | 184 |

## 依套件

| 套件 | 筆數 | 兩邊都殺得掉 | 只有範例殺得掉 | 只有其他測試殺得掉 | 都殺不掉 |
|---|---|---|---|---|---|
| `application.audit` | 83 | 68 | 4 | 8 | 3 |
| `application.common` | 39 | 33 | 3 | 3 | 0 |
| `application.project` | 74 | 66 | 1 | 6 | 1 |
| `application.reviewcase` | 900 | 687 | 115 | 68 | 30 |
| `application.sampling` | 166 | 86 | 23 | 28 | 29 |
| `application.scoresheet` | 84 | 74 | 5 | 4 | 1 |
| `domain.common` | 33 | 30 | 1 | 2 | 0 |
| `domain.project` | 96 | 72 | 13 | 6 | 5 |
| `domain.reviewcase` | 256 | 177 | 12 | 57 | 10 |
| `domain.sampling` | 76 | 36 | 3 | 14 | 23 |
| `domain.scoresheet` | 201 | 134 | 19 | 42 | 6 |
| `infrastructure` | 497 | 344 | 38 | 78 | 37 |
| `interfaces` | 350 | 127 | 18 | 167 | 38 |
| `reporting` | 83 | 66 | 8 | 8 | 1 |

## 拿掉呼叫的變異

| 被拿掉的呼叫 | 兩邊都殺得掉 | 只有範例殺得掉 | 只有其他測試殺得掉 | 都殺不掉 |
|---|---|---|---|---|
| 其他 | 184 | 29 | 99 | 22 |
| 寫入（Repository::save…） | 36 | 2 | 4 | 3 |
| 授權（ActorContext::require…） | 82 | 11 | 5 | 0 |
| 發事件（::publish） | 34 | 3 | 4 | 0 |

## 資料類別與邏輯類別

資料類別是依名稱猜的（輸出、輸入、entity 這一類只有欄位的類別），只是幫忙排優先順序。

| | 兩邊都殺得掉 | 只有範例殺得掉 | 只有其他測試殺得掉 | 都殺不掉 |
|---|---|---|---|---|
| 資料類別 | 557 | 93 | 158 | 89 |
| 邏輯類別 | 1443 | 170 | 333 | 95 |

## 耗時（分鐘）

| 輪 | 批 | 分鐘 |
|---|---|---|
| `examples` | domain | 47.6 |
| `examples` | application-reviewcase | 20.5 |
| `examples` | application-rest | 12.2 |
| `examples` | infrastructure | 36.8 |
| `examples` | interfaces | 6.7 |
| `examples` | reporting | 2.4 |
| `others` | domain | 26.6 |
| `others` | application-reviewcase | 21.2 |
| `others` | application-rest | 25.3 |
| `others` | infrastructure | 35.2 |
| `others` | interfaces | 28.3 |
| `others` | reporting | 6.2 |
