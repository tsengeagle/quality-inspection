# 草稿 107：作業頁脈絡的提交參照與分數、案件最新的提交（草稿 106 丁類）

狀態：**已裁決**（負責人 2026-12-14：P-1～P-4 都照建議，D-163）。本文件不是律法。

來源：草稿 106 丁類（17 個欄位），負責人 2026-12-14 裁決 W-5：「照程式現況立規則，另寫草稿 107，逐一實測，並對照 UI-012、UI-013」。

## 一、實測（2026-12-14，`main` = `05c1ad18`）

暫時加 10 個範例，讀出案件詳情的 `submissions`、`latestInitialSubmissionId`、`latestRereviewSubmissionId` 與兩個作業頁脈絡的全部內容；讀完已還原。

| 情形 | 操作者 | `latestInitial…` | `latestRereview…` | 初審脈絡 current / editable / basedOn | 複審脈絡 current / editable / basedOn |
|---|---|---|---|---|---|
| 待初審（沒有提交） | 管理者 | null | null | 都是 null | 都是 null |
| 初審草稿 | 初審醫師 | 草稿 | null | 草稿 / 草稿 / null | 都是 null |
| 初審已提交 | 初審醫師 | 已提交 | null | 已提交 / null / 已提交 | 都是 null |
| 初審修正後（第 2 版） | 初審醫師 | 第 2 版 | null | 第 2 版 / null / 第 2 版 | 都是 null |
| 退回、重開、改派、新醫師開始 | 新的初審醫師 | 新醫師的草稿 | null | 新醫師的草稿 / 同 / null（舊醫師的草稿不算） | 都是 null |
| 複審草稿 | 複審醫師 | 初審 | 複審草稿 | 都是 null | 草稿 / 草稿 / null |
| 複審已提交 | 管理者 | 初審 | 複審 | 都是 null | 都是 null |
| 複審已提交 | 初審醫師 | 初審 | 複審 | 已提交 / null / 已提交（唯讀，已固定） | 都是 null |
| 複審已提交 | 複審醫師 | 初審 | 複審 | 都是 null | 已提交 / null / 已提交 |

複審脈絡另有初審的資料（`http.yaml` 有，規格的型別沒有宣告的見第二節）：

| 情形 | `initialSubmissionId` | `…RevisionNo` | `initialReviewerId` | `initialTotalScore` | `initialSubmittedAt` | `finalScore` |
|---|---|---|---|---|---|---|
| 待初審（沒有提交） | null | null | 案件的初審醫師 | null | null | null |
| 初審草稿 | **草稿的 id** | null | 案件的初審醫師 | null | null | null |
| 初審已提交（未固定） | 已提交 | 1 | 提交的醫師 | 20 | 提交時間 | 20（案件的 finalScore） |
| 初審修正後 | 第 2 版 | 2 | 提交的醫師 | 3（第 2 版的分數） | 第 2 版的時間 | 3 |
| 複審已提交，管理者、初審醫師 | 初審 | 1 | 初審醫師 | 20 | 初審的時間 | 20.00 |
| 複審醫師（盲審） | 初審 | 1 | 初審醫師 | 沒有（RC-DTV-03） | 初審的時間 | 沒有 |

程式（`GetReviewCaseDetailUseCase`）與實測一致：

- 兩個脈絡只看**操作者自己的**提交（同一個階段、`reviewerId` 是操作者）。`editableSubmission` 是自己的草稿；`basedOnVersion` 是自己的 `SUBMITTED` 提交（`SUPERSEDED` 不算）；`currentSubmission` 有草稿時是草稿，否則是 `basedOnVersion`。都沒有時是 null。
- 複審脈絡的初審資料取**目前有效的初審提交**（`SUBMITTED`，不限醫師）；沒有時，`initialSubmissionId` 用案件的 `latestInitialSubmissionId`（可能是草稿）、`initialReviewerId` 用案件的 `reviewerId`、`initialTotalScore` 用案件的 `initialReviewScore`，版本與時間是 null。`finalScore` 是案件的 `finalScore`。`initialReviewerName` 一律是 null（D-093 第 4 點）。
- `latestInitialSubmissionId`、`latestRereviewSubmissionId` 是案件指向該階段最新提交的參照：開始初審、開始複審時就指向草稿，修正後改指新提交（RC-RVI-S1），重開改派後指向新醫師的草稿。

## 二、對照權威文件（D-128）

- **UI-012、UI-013**：各模式的作答來源——`EDIT_DRAFT` 是草稿、`REVISION` 是「上一版已提交的作答」、`READONLY_BLOCKED` 是「本人最近的草稿或已提交內容（`currentSubmission`）」；固定初審的目標是 `basedOnVersion`（「目前有效的初審結果」）；UI-013「作答區只放本人的複審作答」。與程式一致。
- **UI-010** 第 8.3、8.4 節：初審、複審摘要卡用 `latestInitialSubmissionId`、`latestRereviewSubmissionId`，並顯示 `totalScore`、`submittedAt`。沒有說草稿算不算；指向草稿時，`submittedAt` 是空的。
- **api-spec §10.2**：`latestRereviewSubmissionId`「最新複審 submission ID，無複審時為 null」，沒有說是否包括草稿。
- **`http.yaml`（D-084）**：兩個脈絡的形狀不同。初審脈絡**沒有** `initialReviewerId`、`initialTotalScore`、`finalScore`；複審脈絡另有 `initialSubmissionId`、`initialSubmissionRevisionNo`、`initialReviewerName`、`initialSubmittedAt`、`closedRevisionException`；兩個都有 `hasDraft`、`hasSubmittedBase`、`readonly`、`scoreSheetVersionId`。

**`usecases.yaml` 的型別錯了**：`ReviewPageContext` 一個型別給兩個脈絡用，把複審才有的 3 個欄位也算進初審脈絡（`spec_lint` 因此列出 `initialReviewContext.initialReviewerId`、`initialTotalScore`、`finalScore`，這 3 個實際上不存在）；又漏了 `http.yaml` 的 9 種欄位（兩個脈絡合計 13 個），那些欄位 D-160 的偵測器看不到。

## 三、要裁決的

| 題號 | 題目 | 選項 | 建議 |
|---|---|---|---|
| P-1 | 作業頁脈絡的型別 | **A** 拆成 `InitialReviewPageContext`、`RereviewPageContext`，欄位照 `http.yaml`（D-084）。初審脈絡少 3 個、兩個脈絡合計多 13 個，都要有值的斷言。**B** 只拿掉初審脈絡多出的 3 個，漏的不補 | **A**：型別要與回應一致，偵測器才看得到全部的欄位 |
| P-2 | `latestInitialSubmissionId`、`latestRereviewSubmissionId` 包不包括草稿 | **A** 照程式：該階段最新的提交，包括草稿（開始時就指向草稿；修正、改派後改指新的）。**B** 只指已送出的提交（要改程式） | **A**。權威文件沒有說不包括；UI-010 的摘要卡指向草稿時分數與時間是空的，頁面照樣顯示得出來 |
| P-3 | 還沒有已送出的初審時，複審脈絡的初審資料 | **A** 照程式（第一節：`initialSubmissionId` 可能是草稿的 id，版本與時間是 null）。**B** 除了 `initialReviewerId` 都是 null（要改程式） | **A**。這時候還不是複審階段，複審脈絡對所有人都是 `READONLY_BLOCKED`；看得到這個 id 的人（初審醫師本人、管理者）在 `submissions` 本來就看得到。B 比較整齊，但換到的只是好讀 |
| P-4 | 規則怎麼寫 | 案件詳情加規則：兩個脈絡的參照（「本人的」）、複審脈絡的初審資料、`latest*SubmissionId`；`hasDraft` 等衍生旗標寫成「`hasDraft` 就是 `editableSubmission` 不是 null」一類的等式；`closedRevisionException` 一律 false（D-032 撤銷）、`initialReviewerName` 一律 null（D-093）。範例用第一節的情形 | 照做，一張修法 PR |

P-1 選 A 時，丁類從 17 個變成 27 個（初審脈絡 9 個、複審脈絡 16 個、最新提交 2 個）。

## 四、沒有查的

- 同時具備 `REVIEWER`、`REREVIEWER` 的醫師（D-107 的多角色）讀自己案件時兩個脈絡的參照：程式同樣只看 `reviewerId`，沒有實測。
- 複審修正後（第 2 版複審）的參照：程式與初審相同，沒有實測。
