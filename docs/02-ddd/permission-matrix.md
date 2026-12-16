# Permission Matrix v3 (Foundational Convergence)

## 文件狀態
- 類型：更新（整合既有 `docs/02-ddd/permission-matrix.md`）
- 目的：收斂角色 × 頁面 × 資料可見性 × 操作權限 × scope/illegal entry，供 frontend action policy 與 route guard 直接使用

---

## 1) Source Inputs

- `docs/01-requirements/decision-log.md`
- `docs/02-ddd/permission-matrix.md`（v2 既有內容）
- `docs/02-ddd/state-machine.md`
- `docs/03-contracts/api-spec.md`
- `docs/05-ui/ui-information-architecture.md`
- `docs/05-ui/ui-page-inventory.md`
- `docs/05-ui/ui-page-spec-ui006抽選執行頁.md`
- `docs/05-ui/ui-page-spec-ui007抽選批次列表頁.md`
- `docs/05-ui/ui-page-spec-ui009案件列表頁.md`
- `docs/05-ui/ui-page-spec-ui010案件詳情頁.md`
- `docs/05-ui/ui-page-spec-ui011案件分派頁.md`
- `docs/05-ui/ui-page-spec-ui012初審作業頁.md`
- `docs/05-ui/ui-page-spec-ui013複審作業頁.md`
- `docs/05-ui/ui-page-spec-ui014revision歷程頁.md`
- `docs/06-frontend/frontend-design-roadmap.md`

---

## 2) 收斂原則

1. page access、data visibility、action executability 分離建模。
2. metadata-only / FULL 屬同頁不同 projection，不拆雙頁。
3. action visibility 與 action executability 由統一 policy 推導，不散落 component if-else。
4. revision 採 append-only，且 actor/stage guard 嚴格遵守 D-002 / D-003 / D-031 / D-032。

---

## 3) Roles

```yaml
roles:
  - SYSTEM_ADMIN
  - HOSPITAL_MANAGER
  - REVIEWER
  - REREVIEWER
  - AUDITOR
```

---

## 4) Page Access Matrix

Legend: `Y` 可進入、`R` 僅唯讀/有限視角、`N` 不可進入

| Page | SYSTEM_ADMIN | HOSPITAL_MANAGER | REVIEWER | REREVIEWER | AUDITOR |
|---|---:|---:|---:|---:|---:|
| UI-006 抽選執行頁 | N | Y | N | N | N |
| UI-007 抽選批次列表頁 | R (metadata) | Y | N（D-051） | N（D-051） | Y |
| UI-009 案件列表頁 | R (metadata) | Y | Y | Y | Y |
| UI-010 案件詳情頁 | R (metadata) | Y | Y (合法範圍) | Y (合法範圍) | Y |
| UI-011 案件分派頁 | N | Y | N | N | N |
| UI-012 初審作業頁 | N | N | Y (assigned/self) | N | N |
| UI-013 複審作業頁 | N | N | N | Y (assigned/self) | N |
| UI-014 Revision 歷程頁 | R (metadata) | Y | Y (合法範圍) | Y (合法範圍) | Y |
| UI-015 儀表板 | R (aggregated) | Y | N | N | Y |
| UI-017 報表匯出頁 | R (metadata) | Y | N | N | Y |

補充（D-100）：UI-015 只有彙總的件數與比率，沒有逐案資料，不套用 §5.1 的白名單。UI-017 的逐案資料列套用 §5.1；統計摘要與 UI-015 相同。
補充（D-187）：UI-015 的評分分布（已結案案件的初審分數與最終分數各落在哪個區間）只給 `HOSPITAL_MANAGER`、`AUDITOR`；`SYSTEM_ADMIN` 看不到這一區，件數與比率照舊。評分分布不依操作者與案件的關係遮罩，是永久盲審（D-033、D-055 第 6 點）對彙總輸出的明文例外，只限這一支查詢；逐案的輸出不變。

---

## 5) Data Visibility Matrix

| Role | Scope | Default Projection | Full Answers/Comments/Attachments |
|---|---|---|---|
| SYSTEM_ADMIN | GLOBAL_METADATA | metadata-only | N |
| HOSPITAL_MANAGER | hospital-only | FULL（須通過 D-035） | 條件式；UNKNOWN 拒絕 |
| REVIEWER | self-assigned + self-submitted | FULL（within scope，須通過 D-035） | 條件式；UNKNOWN 拒絕 |
| REREVIEWER | self-assigned + self-submitted | 合法範圍且永久盲審（D-033） | 本人複審內容可見；初審答案／分數／評語與可反推衍生資訊不可見 |
| AUDITOR | authorized hospitals only（現階段是登入脈絡的那一個院區，D-143 第 5 點） | FULL（within authorization，須通過 D-035） | 條件式；UNKNOWN 拒絕 |

補充：
- `SYSTEM_ADMIN` detail/revision 仍可進入，但必須 masked/metadata projection。
- `REVIEWER` / `REREVIEWER` 不得查看超出 assignment/scope 的 case/submission 內容（案件詳情、提交明細、修訂歷程、生命週期）。案件列表例外：醫師看得到本院全部的案件（RC-LST-01；D-108 第 6 點），所以上表的「self-assigned + self-submitted」指的是內容，不是列表。
- 案件的評分表（章節與題目，`GET /review-cases/{caseId}/score-sheet`，D-101）：`HOSPITAL_MANAGER`、`AUDITOR`（院區內）與本案的 `REVIEWER`、`REREVIEWER` 可以讀；`SYSTEM_ADMIN` 不開放這一支（題目定義用 `GET /score-sheets/{scoreSheetId}/sections`，D-050 第 7 點）。題目定義不含任何人的作答、分數、評語，不受 D-033 的盲審限制，讀取不留讀取者紀錄。回應沒有專案的品質線與初審、複審的權重（D-051）。同時具備多個角色的人，只要其中一個角色符合就可以讀；這是本查詢的例外，案件內容仍照下方 D-094 第 7 點拒絕多角色（D-101 第 7 點之 1）。同時具備 `SYSTEM_ADMIN` 的人，院區照操作者的院區判斷。

---


## 5.1 Metadata-only 欄位白名單策略（O3-C 已裁決）

```yaml
metadata_whitelist_strategy:
  model: SHARED_BASE_PLUS_PAGE_EXTENSION
  shared_base:
    - caseId
    - caseStatus
    - projectName
    - hospitalId
    - reviewerId
    - rereviewerId
    - updatedAt
  page_extension:
    UI-009:
      - batchId
      - dueAt
    UI-014:
      - stage
      - revisionNo
      - submittedAt
      - submittedBy
      - isCurrentEffective
      - submissionId               # D-137：照現況補上（RC-VIS-05、RC-SBV-02）
      - status                     # D-137：提交的狀態，不是案件的狀態
      - supersededBySubmissionId   # D-137
    UI-017:          # D-100
      - createdAt
      - closedAt
```

補充：`SYSTEM_ADMIN` 僅可見上述白名單集合，不得取得 full answers/comments/attachments。

補充（D-100）：

- 白名單是**上限**：端點可以只給其中一部分，不可以給清單以外的案件欄位。
- 各端點實際輸出的欄位寫在 `specs/review-case/usecases.yaml` 的規則，並有以 `SYSTEM_ADMIN` 身分、用 `only` 封閉的範例：案件列表 RC-LST-03、案件詳情 RC-DTV-04、Revision 歷程 RC-VIS-05、提交明細 RC-SBV-02、匯出 RC-RPT-07。
- 案件列表與匯出的狀態欄位叫 `status`，就是白名單的 `caseStatus`。
- 視角的標記（列表的 `projectionType`）不是案件的資料，不受白名單管。
- `SYSTEM_ADMIN` 不能用白名單以外的欄位篩選案件列表（`medicalRecordType` 不採用，RC-LST-05）；`projectId` 是參照，可以用來篩選。

補充（D-123）：

- **白名單管的是案件的內容。** 下面三類不是案件的內容，`SYSTEM_ADMIN` 可以看，不受白名單限制：
  1. **稽核紀錄**（生命週期、稽核軌跡）：每一筆的 `id`、`entityType`、`entityId`、`action`、`actorUserId`、`actorUserName`、`hospitalId`、`occurredAt`——誰、什麼時候、做了什麼動作。`detail` 不給（RC-LCY-01、RC-AUD-01）。
  2. **統計數字**（儀表板、匯出的 `summary`）：七個件數與比率，沒有個別案件的欄位。評分分布不在這一類，`SYSTEM_ADMIN` 不能看（D-187 第 5 點）。
  3. **抽選批次**：批次的筆數、版本、規則快照。抽中的案件清單不給（SB-DET-02）。
- **專案與評分表是設定**，`SYSTEM_ADMIN` 看得到全部欄位（題目定義見 §5 的補充）。
補充（D-137）：

- 每支查詢實際的清單寫在 `specs/*/usecases.yaml` 的 `output.visible_to`，範例執行器在每個範例走到的情境都以 `SYSTEM_ADMIN` 再查一次比對（`specs/README.md` 第九節）。
- 提交明細的 `maskedFields`（列出被遮掉的欄位）與列表的 `projectionType` 一樣是視角的標記，不是案件的資料。
- UI-014 的 `submittedBy`、`isCurrentEffective` 在規格裡的名稱是 `reviewerId`（`shared_base`）與 `supersededBySubmissionId`（是 null 就是目前有效）。

- **哪些查詢要守住，由角色決定，不另外列清單**：規格裡 `SYSTEM_ADMIN` 讀得到的每一支查詢，都必須有以只有 `SYSTEM_ADMIN` 角色的操作者執行、用 `only` 封閉的範例；沒有的話 `spec_lint` 擋下（`specs/README.md` 第九節「封閉的範例」）。現在是 17 支。

## 6) Action Permission Matrix（主幹 + 最小 sampling）

Legend: `Y` 可執行、`C` 條件式、`N` 不可

| Action | SYSTEM_ADMIN | HOSPITAL_MANAGER | REVIEWER | REREVIEWER | AUDITOR | Key Guard |
|---|---:|---:|---:|---:|---:|---|
| executeSampling (UI-006) | N | Y | N | N | N | project active + published version |
| retrySamplingBatch (UI-007) | N | Y | N | N | N | batch retryable |
| assignReviewer / reassignReviewer (UI-011) | N | Y | N | N | N | case state assignable |
| assignRereviewer / reassignRereviewer (UI-011) | N | Y | N | N | N | rereview stage assignable |
| returnInitialReview | N | Y | N | N | N | D-080：本院；case = INITIAL_REVIEW_IN_PROGRESS |
| reopenInitialReview | N | Y | N | N | N | D-080：本院；case = RETURNED |
| cancelReviewCase | N | Y | N | N | N | D-080：本院；case 不是 CLOSED／CANCELLED |
| closeWithoutRereview | N | Y | N | N | N | D-031、D-080：本院；初審已固定，case = INITIAL_REVIEW_COMPLETED |
| startInitialReview (UI-012) | N | N | Y | N | N | actor = assigned reviewer |
| saveInitialDraft (UI-012) | N | N | Y | N | N | actor/scope valid |
| submitInitialReview (UI-012) | N | N | Y | N | N | draft valid + actor owned |
| reviseInitialReview (UI-012) | N | N | C | N | N | actor=original submitter, result not fixed, not CLOSED/CANCELLED |
| 固定初審（`FixInitialReview`，D-054） | N | N | C | N | N | 目前有效合法 INITIAL 提交者；未固定、非 terminal；既有 role/scope/ownership guard（DD-03） |
| startRereview (UI-013) | N | N | N | Y | N | actor = assigned rereviewer; initial result fixed |
| saveRereviewDraft (UI-013) | N | N | N | Y | N | actor/scope valid |
| submitRereview (UI-013) | N | N | N | Y | N | draft valid + actor owned |
| reviseRereview (UI-013) | N | N | N | C | N | actor=original submitter, result not fixed, CLOSED/CANCELLED denied |
| viewRevisionHistory (UI-014) | R (metadata) | Y | Y (scope) | Y (scope) | Y | data scope + projection policy |

---

## 7) Scope / Illegal Entry Handling Matrix

| Scenario | Handling |
|---|---|
| 角色不符頁面（例如 reviewer 進 UI-011） | route guard deny（403 / redirect to allowed page） |
| scope 不符（跨院或非本人案件） | deny + forbidden message，不回 full content |
| metadata-only actor 請求 full detail | downgrade 為 metadata projection；隱藏敏感欄位 |
| terminal state 下嘗試 command | 顯示 blocked reason + disabled/hidden action（不得 silent fail） |
| CLOSED + 任一 stage revision | deny；原提交者亦不可例外修正／reopen／新提交（D-032） |
| submission actor mismatch | deny（修正：`NOT_SUBMISSION_OWNER`；保存與提交草稿：`SUBMISSION_NOT_OWNED_BY_ACTOR`；D-143 第 4 點） |

---

## 8) 與 Roadmap 的關係

本文件是以下 bridge 文件的 policy source：

- `ui-route-module-map.md`：page-level route guard rule
- `ui-view-model-spec.md`：role-sensitive mode resolution
- `ui-api-binding-matrix.md`：button visibility/executability 與 API guard mapping

---

## 9) Pending Confirmation

1. SYSTEM_ADMIN 在 UI-006/UI-011 是否允許 metadata-readonly 落地入口（目前採 N）。
2. [Resolved D-082] `REREVIEW_IN_PROGRESS` 不得改派 rereviewer（D-055），回 `422 CASE_NOT_ASSIGNABLE`。
3. REVIEWER / REREVIEWER 在 UI-014 的 default tab 是否固定（目前依 page spec 建議，不宣稱強制）。
4. [Resolved D-142] 稽核的兩個出口：案件生命週期開放本院的 `HOSPITAL_MANAGER`、`AUDITOR`，以及本案的 `REVIEWER`、`REREVIEWER`（與本案無關的醫師 `403 ACCESS_DENIED`）；`SYSTEM_ADMIN` 跨院區、metadata-only。稽核軌跡開放 `SYSTEM_ADMIN`、`HOSPITAL_MANAGER`、`AUDITOR`，非 `SYSTEM_ADMIN` 只看本院的紀錄。`detail` 的遮罩照 D-071。

## 10) 固定、結案與永久盲審（D-031～D-033）

| 業務操作 | Actor 與必要條件 |
|---|---|
| 初審 revision | 原提交者；已合法提交、未固定、未 CLOSED／CANCELLED |
| 初審固定 | 僅目前有效初審結果的合法提交醫師；須通過既有 REVIEWER、ownership、hospital scope guard；manager／指派身份或歷史版本提交者不足以授權（DD-03） |
| 進入複審（自動／手工） | 初審已固定；自動依既有閾值，手工仍由 manager |
| 無需複審時正式結案 | HOSPITAL_MANAGER；初審已固定，且不需複審 |
| 複審提交 | assigned rereviewer 且擁有合法 submission；初審已固定；不結案 |
| 複審 revision | 合法原提交者；結果未固定，案件未 CLOSED／CANCELLED |
| 複審正式結案（獨立 Close Command） | 目前有效合法複審結果的提交醫師；REREVIEWER、ownership、hospital scope 均合法，初審已固定且無其他既有阻擋條件；同時固定尚未固定的複審結果。僅 manager／指派／複審角色／歷史提交者不足以授權（D-034） |
| CLOSED revision／reopen | 所有 actor 均禁止 |

複審醫師所有階段皆不得取得初審答案、分數、評語，包含提交後、revision、固定後及 CLOSED。finalScore／preview／diff 等可反推初審資訊者亦不得提供；所有查詢、command ack、歷程／compare、報表／匯出與快取均適用，不能靠頁面隱藏代替 response 保護。
其他角色存取政策不變；多角色 actor 讀案件內容（詳情、提交明細、修正歷史）一律拒絕（D-094 第 7 點），不得以切換入口繞過同案盲審。唯一的例外是剛好具備 `REVIEWER` 與 `REREVIEWER` 的人（D-107）：後端依他在本案的身分決定這次讀取的角色，複審優先（是本案目前的複審醫師或提交過本案的複審，就照複審醫師，只拿得到盲審的內容；否則照初審醫師）；請求不能指定角色。


## D-035 歷史身份 Fail-closed 讀取契約

完整初審內容的 Role／hospital／ownership 合法不足以單獨授權：Proven historical 與 UNKNOWN 均拒絕；Proven non-historical 才能在既有 scope 下繼續。現有證據來源尚無負面身份證明能力，因此 Manager／Auditor、無需複審案件及初審 REVIEWER 本人的完整讀取均可能 403。合法 REREVIEWER 仍只讀本人複審內容，初審永遠遮罩；SYSTEM_ADMIN 僅 metadata-only，D-024 scope 不變。

> D-055（2026-11-16）：以只增不改的複審指派歷史提供負面身份證明。案件歷史完整（導入後建立的案件）且登入者不在歷史中，即為 Proven non-historical；歷史不完整仍為 UNKNOWN 並拒絕。HOSPITAL_MANAGER、AUDITOR、REVIEWER 在歷史完整的案件恢復完整讀取。每次准許完整初審讀取都記錄讀取者，讀過的人不得再被指派或改派為同案複審醫師（`422 REREVIEWER_HAS_READ_INITIAL`）。匯出不記錄讀取者，改為在案件狀態不是 `REREVIEW_IN_PROGRESS`／`CLOSED`／`CANCELLED` 時，或匯出者是該案現任／歷史複審醫師、或該案歷史不完整時，遮罩逐案初審分數與 finalScore；SYSTEM_ADMIN 不取得逐案分數。其餘規則不變。


## D-036 — UI-010 metadata 欄位與 Lifecycle 延後邊界

UI-010 SYSTEM_ADMIN metadata-only 僅含七欄：`caseId`, `caseStatus`, `projectName`, `hospitalId`, `reviewerId`, `rereviewerId`, `updatedAt`（原本八欄，`latestRevisionSummary` 由 D-094 第 9 點移除）。`lifecycleLatestStage` 暫移除，JSON 必須不存在，不能回 null；目前狀態使用 `caseStatus`。

`updatedAt`、`latestRevisionSummary` 的值契約與實作仍未完成（UNKNOWN），目前 null 不表示已完成。不得加入 FULL-only、敏感巢狀資訊或因新增 DTO getter 自動擴大白名單。

> D-094 第 9 點更正：`latestRevisionSummary` 從白名單移除（值的內容從未定義、沒有使用者），SYSTEM_ADMIN 的 metadata 是七欄。

既有 Lifecycle Query／API 與 EX-039／TS-TR-005 完整關鍵路徑需求保留；新增 Milestone／Latest Stage 投影延後，未取消需求。D-035 Fail-closed、D-033 永久盲審及既有 Role／Scope 不變。


## D-037 — updatedAt 契約

D-037 不授予新權限；無變更仍先驗 role／scope／status／owner／有效引用。D-035／D-033 不變；SYSTEM_ADMIN UI-010 保留 D-036 的欄位（D-094 第 9 點之後是七欄），只補 updatedAt 語意，不擴大敏感內容可見性。


## D-038 — No-change API 契約補充

無變更的 Draft Save 回 `409 Conflict`／`NO_CHANGES`。完整內容見 `decision-log.md` D-038；比較方式見 D-044。
