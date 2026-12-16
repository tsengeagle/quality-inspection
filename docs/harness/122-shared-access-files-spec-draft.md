# 草稿 122：前端共用的登入脈絡與權限檔案（題目清單第 22 題的最後 8 個檔案）

狀態：**已裁決**（負責人 2026-12-15：P-1～P-10 都照建議，條文是 D-180）。規格定稿拆成三份（`actor-roles`、`access-permissions`、`access-directives`，共 57 列），另外多一點「空的條件不顯示」（D-180 第 11 點）；以 D-180 與 `specs-ui/` 為準。本文件不是律法。

來源：題目清單第 22 題；負責人 2026-12-15：「寫共用檔案草稿」。估計表上的頁面都立完了（D-168～D-179），前端只剩這 8 個檔案是 `grandfathered`。

## 一、範圍與做法

- 範圍是這 8 個檔案（`law/coverage.txt`，D-141 暫准）：

  | 位置 | 檔案 | 做什麼 |
  |---|---|---|
  | `core/actor-context/` | `actor-role.resolver.ts` | 把 shell 給的角色字串整理成五個正式角色；決定主要角色 |
  | | `actor-context.service.ts` | 登入脈絡的唯一來源；幾個判斷角色的小函式 |
  | `shared/access/` | `access-control.model.ts` | 角色 → 權限、角色 → 範圍、三個頁面的進入條件 |
  | | `access-control.service.ts` | 用上面的對照表回答「有沒有這個角色／權限、進不進得了這一頁」 |
  | | `can-access.directive.ts`、`has-permission.directive.ts`、`has-role.directive.ts` | 畫面上「有權限才顯示」的三個 directive |
  | `guards/` | `projection.guard.ts` | 路由要求 metadata 視角時才擋；現在沒有路由要求（D-168 第 6 點） |

- 這些檔案和前面十一個範圍不同：它們不是頁面，是每一頁都會用到的零件。所以這次的問題不是「頁面上看得到什麼」，而是「**這些零件的行為，現在有沒有律法守著**」。
- 這次做的（2026-12-15，`main` = `bb333ef4`）：
  - 讀了 8 個檔案、它們在各頁與守衛裡的使用處、現有的單元測試（4 支，14 個測試）、shell 的轉接器。
  - **弄壞實驗 45 個**：把 8 個檔案逐一改壞一處，每次跑全部前端單元測試（828 個，ChromeHeadless），記錄變紅的是哪一份規格的執行器（律法）、還是只有單元測試（不是律法）、還是沒有測試。每個實驗做完都還原，全部做完之後工作目錄是乾淨的。逐筆結果在 `docs/harness/122-shared-access-mutations.tsv`。
  - **邊界實測**：暫時寫一支 Karma 測試，用真的服務與三個 directive，量 9 種登入脈絡與 directive 在身分改變時的反應（通過；做完已刪除）。
  - 對照 D-029、D-030、D-168 第 5～7 點、D-169、D-170。
- 沒有做的：沒有在瀏覽器裡操作；**沒有查 shell 實際送出的角色字串長什麼樣子**（這裡拿不到 shell，P-5 要靠負責人回答）；沒有對執行中的後端驗證；沒有跑 E2E。

## 二、現況

### 2.1 誰在用

| 零件 | 用到的地方 |
|---|---|
| 角色整理、主要角色 | 每一個讀登入脈絡的頁面與守衛 |
| `hasAnyRole` | 儀表板、報表匯出、批次列表頁、`RoleGuard` |
| `hasAnyPermission` | 批次列表頁、批次表格（每次都只傳一個權限） |
| `canAccess`／`canAccessPage` | `RoleGuard`、`ScopeGuard`、`ProjectionGuard`、`appCanAccess` |
| `isResolvedContext` | 三個守衛、儀表板 |
| `appHasPermission` | 批次列表頁（件數卡片）、批次每一列的「查看案件」 |
| `appCanAccess` | 批次每一列的「重試」 |
| `isManagementRole`、`toCanonicalRole`、服務的 `resolvePrimaryRole` | 案件列表頁、案件詳情頁、修訂歷程頁、批次列表頁 |
| `hasHospitalScope` | `ScopeGuard` |
| **沒有任何地方用到** | `appHasRole`（整個 directive）、`hasAllPermissions`、`hasScopes`、`getProjectionType`、`getCurrentProfile`、`isMetadataOnlyRole`、`hasRoleContext`；`AccessCheck` 的 `anyRoles`、`allPermissions` |
| **有程式但不會發生** | `ProjectionGuard` 的判斷（沒有路由設 `metadataOnlyRoleRequired`）；投影種類（`projectionType`）只有 `ProjectionGuard` 在看 |

### 2.2 弄壞實驗的結果

| 結果 | 個數 | 意思 |
|---|---|---|
| 執行器抓到 | 22 | 已經有律法守著（改壞會讓某一份 `specs-ui/` 的閘門變紅） |
| 只有單元測試抓到 | 11 | 有測試，但單元測試不是律法，改弱它 `law-check` 不會擋 |
| 沒有測試抓到 | 12 | 沒有任何測試會變紅 |

**執行器抓到的 22 個**（已經被哪一份規格守住）：

| 行為 | 守住它的規格 |
|---|---|
| 五個角色各有哪些權限（批次列表、件數、查看案件、重試、執行抽選、案件分派）：8 個實驗 | `route-access`、`batch-list`、`batch-list-page` |
| 多角色看的是持有的全部角色；`hasAnyRole` 是「任一個」 | `route-access`、`batch-list-page`、`dashboard-page`、`export-page` |
| 進頁面要有對應的權限；UI-006 不要求 FULL 投影（D-168 第 7 點） | `route-access` |
| `appCanAccess`、`appHasPermission` 沒權限時不顯示 | `batch-list`、`batch-list-page` |
| 院區：登入脈絡的院區讀得到；沒有院區進不了 UI-006、UI-011 | `route-access` |
| 主要角色：有 `currRole` 用它；沒有時 `SYSTEM_ADMIN` 優先於 `HOSPITAL_MANAGER`；都沒有時用頁面的預設值 | `case-list-page` |
| `isManagementRole` 只認 `HOSPITAL_MANAGER` | `case-list-page`、`case-detail-page` |
| `ProjectionGuard` 不可以每條路由都擋 | `route-access` |

**只有單元測試抓到的 11 個**：

| # | 行為 | 說明 |
|---|---|---|
| 29、32、33 | 角色字串的整理：別名（`MANAGER`、`ADMIN`、`SYSADMIN`）、不分大小寫、去重複 | 執行器餵的都是正式角色名稱，沒有執行到 |
| 31 | 整理登入脈絡時 `currRole` 優先 | 同一條規則在服務那一層有執行器守（實驗 35），在整理那一層沒有 |
| 41 | 後端給的 `actorRole` 也經過同一套整理 | 案件詳情頁、修訂歷程頁在用 |
| 28 | 身分改變時 `appHasPermission` 重畫 | 與題目清單第 42、47、49、52、57 項「頁面開著時身分改變」同一類 |
| 22、44、45 | `ProjectionGuard` 要求 metadata 時的判斷 | 沒有路由用到，只有它自己的單元測試在執行 |
| 37、39 | `isMetadataOnlyRole`、`hasRoleContext` | 沒有任何地方用到，只有單元測試在呼叫 |

**沒有測試抓到的 12 個**：

| # | 改壞的內容 | 為什麼沒人抓到 |
|---|---|---|
| 23、24、27 | `hasAllPermissions`、`hasScopes`、`appHasRole` | 沒有任何地方用到 |
| 13 | 投影種類只看 `currRole` | 投影種類只有不會發生的 `ProjectionGuard` 在看 |
| 08、09、21 | 範圍那一層：稽核多一個 `HOSPITAL` 範圍、UI-006 不要求範圍、`canAccess` 不檢查範圍 | 範圍沒有可觀察的效果：有「執行抽選」「案件分派」權限的只有 `HOSPITAL_MANAGER`，而 `HOSPITAL_MANAGER` 一定有 `HOSPITAL` 範圍，檢查範圍等於多檢查一次同一件事。真正的院區檢查是 `ScopeGuard` 看 `hospitalId`（有執行器守） |
| 14、15、16 | 「登入脈絡解析了沒有」的判斷拿掉或一律成立 | 沒有解析時沒有任何角色，後面的角色與權限檢查本來就不會過，這個判斷是重複的 |
| 19 | `hasAnyPermission` 變成「全部都要有」 | 每個呼叫的地方都只傳一個權限，「任一」與「全部」沒有差別 |
| 40 | 登入脈絡沒有變時不重複通知 | 只影響重畫的次數，不影響畫面 |

### 2.3 邊界實測

| 登入脈絡（shell 給的） | 整理之後 | 前端的結果 |
|---|---|---|
| `currRole` = `HOSPITAL_MANAGER`，`userRoles` = [`REVIEWER`] | 角色算成 `HOSPITAL_MANAGER` + `REVIEWER` | **拿到管理者的六個權限，進得了 UI-006、UI-007** |
| `currRole` = `reviewer`，`userRoles` = [] | 角色算成 `REVIEWER` | 當成初審醫師 |
| `currRole` = `NURSE`（不認得），`userRoles` = [`SYSTEM_ADMIN`, `HOSPITAL_MANAGER`] | 不認得的丟掉，主要角色照優先序是 `SYSTEM_ADMIN` | 與沒有 `currRole` 相同 |
| `userRoles` = [`HOSPITAL_MANAGER`, `SYSTEM_ADMIN`]，沒有 `currRole` | 主要角色 `SYSTEM_ADMIN` | 權限是兩個角色的聯集；進得了 UI-006（D-168 第 7 點） |
| `userRoles` = [` manager `, `Admin`, `sysadmin`, `NURSE`, `REVIEWER`, `reviewer`] | [`HOSPITAL_MANAGER`, `SYSTEM_ADMIN`, `REVIEWER`] | 別名、大小寫、前後空白都整理；不認得的丟掉；重複的合併 |
| 只有姓名，沒有角色 | 沒有角色 | 「已解析」但沒有任何權限 |
| 全空 | 沒有角色 | 「未解析」，沒有任何權限 |

三個 directive：條件是 `null`、空陣列時不顯示；`appCanAccess` 給空的條件 `{}` 時，只要有登入脈絡就顯示。身分改變時三個都會重畫（稽核 → 管理者 → 全空，畫面跟著變）。

## 三、對照權威文件（D-128）

這 8 個檔案是暫准（還沒有立法），下面的不一致**不算漏網**，不記 `12-escaped-defects.md`。

| # | 事項 | 文件 | 程式（實測） |
|---|---|---|---|
| F-1 | 角色的來源 | D-030：「以 actor context 的 `roles` 欄位為來源」；D-029：guard 與 directive「共用同一份 actor context 來源」 | **`currRole` 不在 `userRoles` 裡也被採用**，而且算進持有的角色：只有 `REVIEWER` 的人，shell 說 `currRole` 是 `HOSPITAL_MANAGER`，前端就給管理者的畫面與入口。前端不把角色送給後端（查過，沒有這樣的標頭），後端照自己認得的身分授權，所以資料不會外洩，但畫面會出現按了一定被拒絕的入口 |
| F-2 | 角色的別名 | D-030 Consequences：「`MANAGER` / `ADMIN` legacy alias 在下次碰到時應同步清除」 | 別名還在（`MANAGER`、`ADMIN`、`SYSADMIN`），而且有單元測試守著它們繼續存在。這次立法就是「碰到」 |
| F-3 | `ProjectionGuard` | D-029：三個守衛「改為正式實作」；D-168 第 6 點：「不動。留在路由上、維持 `grandfathered`、規格不寫它」 | 沒有路由用到，判斷不會發生。它依賴的「投影種類」也沒有別人在看。metadata 視角實際上是後端回應的形狀決定的（D-169、D-170、D-175～D-178 的各頁規格都是照回應的形狀立的），不是這個守衛 |
| F-4 | 沒有用到的程式 | D-029：「component-level 可見性控制統一走 directive」 | `appHasRole` 沒有任何頁面使用；服務裡 6 個函式沒有人呼叫。儀表板、報表匯出、批次列表頁直接在元件裡呼叫 `hasAnyRole`（這三頁的行為已經照現況立法：D-170、D-172、D-174） |
| F-5 | 範圍（scope）那一層 | D-029：guard 以 `roles`、`hospitalId` 決定 | 角色 → 範圍的對照表與 `requiredScopes` 沒有可觀察的效果（實驗 08、09、21）。院區由 `ScopeGuard` 看 `hospitalId`，已立法（D-168 第 5 點，ROUTE-04） |
| F-6 | 「登入脈絡解析了沒有」 | 無 | 判斷是重複的（實驗 14～16）；「只有姓名、沒有角色」算已解析但什麼都不能做。題目清單裡「儀表板的 `isResolvedContext` 是重複的」是同一件事 |
| F-7 | 主要角色有兩套寫法 | 無 | 整理登入脈絡時算一次（`currRole`，沒有就照優先序）；服務的 `resolvePrimaryRole` 又寫了一次（`currRole`，沒有就取第一個角色，再沒有就用頁面的預設值）。因為第一次已經把主要角色填好，第二套的「取第一個角色」永遠走不到。結果一致，已由 `case-list-page` 守住 |
| F-8 | 多角色的權限取聯集、主要角色 `SYSTEM_ADMIN` 優先 | D-168 第 7 點；D-169 第 3 點；D-170 第 3 點 | 一致，已由執行器守住 |

權限與可見性上，**與權威文件不一致的是 F-1**；F-2、F-3 是程式與裁決寫的不同（裁決說要清掉／要正式實作，程式沒有）；其餘是沒有用到或重複的程式。

## 四、要裁決的事

### P-1　怎麼立法：新增一份規格，還是指向既有的規格

`law/coverage.txt` 一個檔案只能指向一份規格。這些檔案的行為分散在 5 份既有規格裡被間接守住，另外有一部分只有單元測試。

| 選項 | 內容 |
|---|---|
| **A（建議）** | 新增一份規格 `specs-ui/actor-access/`（第十四份），直接對這些零件立範例（內容見 P-9），留下來的檔案都指向它。執行器不畫頁面，直接呼叫真的服務與 directive。既有規格間接守住的部分不重複立，只立「現在只有單元測試或沒有測試」的部分，加上角色 → 權限的完整對照表（讓對照表有一個直接的出處，不必靠三份頁面規格拼出來） |
| B | 不新增規格。每個檔案指向間接守住它的其中一份既有規格（例如 `route-access`）。只有單元測試守的行為（角色整理、身分改變時重畫）繼續沒有律法 |
| C | 維持 `grandfathered`，第 22 題記為「頁面都立完，共用檔案不立」 |

### P-2　沒有用到的程式（F-4）

| 選項 | 內容 |
|---|---|
| **A（建議）** | 建構 PR 刪掉：`has-role.directive.ts`（整個檔案與 `SharedModule` 裡的宣告）、`hasAllPermissions`、`hasScopes`、`getProjectionType`、`getCurrentProfile`、`isMetadataOnlyRole`、`hasRoleContext`、`AccessCheck` 的 `anyRoles` 與 `allPermissions`，以及只測它們的單元測試。理由：立法時沒有執行得到的範例，留著就是「已立法但沒有範例守」。刪除以「全部測試不變色、`typecheck` 與 `build` 通過」為證 |
| B | 留著，照現況立範例（替沒有人用的函式寫範例） |
| C | 留著，不立範例（規格裡寫明這些沒有範例守） |

### P-3　`ProjectionGuard` 與投影種類（F-3）

| 選項 | 內容 |
|---|---|
| **A（建議）** | 建構 PR 刪掉：`projection.guard.ts`、它的單元測試、三個上層路由上的掛載、`AccessProfile` 的 `projectionType` 與 `canAccess` 裡的投影判斷。裁決寫明：metadata 視角由後端回應的形狀決定，前端不另外用守衛判斷；D-029 的「三個守衛」改成兩個，D-168 第 6 點由這一點取代。路由設定是已立法的檔案（`route-access`），拿掉掛載之後 `route-access` 的 90 列要全部不變色 |
| B | 照 D-168 第 6 點不動，維持 `grandfathered`。第 22 題剩 1 個檔案 |
| C | 立法「沒有路由要求時一律放行；要求時只有持有 `SYSTEM_ADMIN` 的人放行」，範例直接呼叫守衛。等於替沒有人用的功能立法 |

### P-4　範圍那一層與重複的「解析了沒有」（F-5、F-6）

| 選項 | 內容 |
|---|---|
| **A（建議）** | 建構 PR 拿掉：角色 → 範圍的對照表、`requiredScopes`、`canAccess` 裡的範圍判斷；`isResolvedContext` 與四個呼叫它的地方（三個守衛、儀表板）。兩者都以「全部測試不變色」為證（實驗 09、16、21 已經顯示拿掉之後沒有測試變色）。院區仍由 `ScopeGuard` 看 `hospitalId`（ROUTE-04）。順便結掉題目清單裡儀表板那一項 |
| B | 留著，規格裡寫明「範圍與解析的判斷沒有範例守，因為沒有可觀察的效果」 |

A 會動到三個已立法的檔案（`role.guard.ts`、`scope.guard.ts`、儀表板頁面元件）；它們的規格只立結果，不立寫法。

### P-5　角色的別名（F-2）

這一題需要負責人回答一個我查不到的事實：**shell 實際送出的角色字串，有沒有可能是 `MANAGER`、`ADMIN`、`SYSADMIN`，或是小寫？**

| 選項 | 內容 |
|---|---|
| **A（建議，在不知道 shell 送什麼的前提下）** | 別名與不分大小寫都留著，照現況立範例。裁決寫明 D-030 Consequences 那一句「下次碰到時清除」不執行，理由是拿掉之後 shell 如果送別名，使用者會變成沒有角色、整個系統進不去 |
| B | 照 D-030 清掉三個別名（不分大小寫與去掉前後空白留著）。適用於負責人確認 shell 只送五個正式名稱 |

### P-6　`currRole` 不在 `userRoles` 裡（F-1）

| 選項 | 內容 |
|---|---|
| **A（建議）** | **改程式**：`currRole` 只有在整理之後的 `userRoles` 裡才採用；不在裡面（或不認得）時當成沒有 `currRole`，主要角色照優先序。持有的角色只算 `userRoles`。理由：D-030 說角色的來源是 `roles` 欄位 |
| B | 照現況立法：`currRole` 一律採用並算進持有的角色。理由：shell 是可信的來源，而且後端另外授權 |

A 會改變的實測結果只有 2.3 的前兩列。standalone 模式的假脈絡把 `currRole` 設成 `userRoles` 的第一個，不受影響。

### P-7　主要角色的兩套寫法（F-7）

| 選項 | 內容 |
|---|---|
| **A（建議）** | 建構 PR 把服務的 `resolvePrimaryRole` 裡走不到的「取第一個角色」拿掉，只留「登入脈絡的主要角色，沒有就用頁面的預設值」。行為不變 |
| B | 不動 |

### P-8　身分改變時重畫

實驗 28：`appHasPermission` 在身分改變時不重畫，只有批次列表頁的一個單元測試會紅。

| 選項 | 內容 |
|---|---|
| **A（建議）** | 放進新規格：兩個 directive（P-2 選 A 之後剩兩個）在登入脈絡改變時重新判斷。只立 directive 自己；各頁「開著時身分改變」的事項（題目清單第 42、47、49、52、57 項）不在這次處理 |
| B | 不立，併進上面那幾項，以後一起立題 |

### P-9　規則與範例（P-1 選 A 時）

`specs-ui/actor-access/rules.yaml`，四張表（`kind: ui-rules`；如果一份檔案只能有一張表，就拆成四份規格或加欄位區分，寫規格時再確定，不影響內容）：

| 規則 | 內容 | 範例 |
|---|---|---|
| ACTOR-01 | shell 給的角色字串整理成五個正式角色：去掉前後空白、不分大小寫、別名照 P-5、不認得的丟掉、重複的合併 | 約 10 列：輸入的字串 → 整理後的角色 |
| ACTOR-02 | 主要角色：`currRole`（照 P-6 的條件）；沒有時照 `SYSTEM_ADMIN` > `HOSPITAL_MANAGER` > `AUDITOR` > `REREVIEWER` > `REVIEWER`；沒有任何角色時是空的，頁面用自己的預設值 | 約 10 列：`userRoles`、`currRole` → 主要角色 |
| ACTOR-03 | 後端給的 `actorRole` 用同一套整理；不認得時是空的 | 約 4 列 |
| ACCESS-01 | 五個角色各有哪些權限（六個權限的完整對照表）；多角色取聯集；沒有角色時沒有任何權限 | 5 個角色 + 3 種多角色 + 沒有角色，共 9 列 × 6 個權限 |
| ACCESS-02 | 三個頁面（UI-006、UI-007、UI-011）的進入條件各要哪一個權限 | 3 列（結果已由 `route-access` 守，這裡立對照表本身） |
| ACCESS-03 | `appHasPermission`、`appCanAccess`：有權限才顯示；條件是空的不顯示；登入脈絡改變時重新判斷（P-8） | 約 8 列：身分、條件 → 顯示或不顯示；另有「改變身分之後」的列 |

估計 45 列上下。執行器一支，不畫頁面：ACTOR、ACCESS-01、02 直接呼叫真的函式與服務；ACCESS-03 用一個只放 directive 的測試用元件。

### P-10　PR 的順序

| 選項 | 內容 |
|---|---|
| **A（建議）** | ①修法（裁決、新規格、產生檔）→ ②建構（執行器；P-2、P-3、P-4、P-7 的刪除；P-6 的修改；弄壞實驗重做一次，目標是「留下來的每一處改壞都有執行器抓到」）→ ③修法（留下來的檔案改 `legislated`、刪掉的檔案從 `coverage.txt` 移除、執行器列為閘門）。做完之後前端沒有 `grandfathered` 的檔案 |
| B | 先開一張只做刪除的建構 PR（P-2、P-3、P-4、P-7，行為不變），再走上面三張。好處是刪除與立法分開看；代價是多一張 PR |

## 五、守不到的

- shell 實際送什麼（事件的名稱、欄位、角色字串）不在這 8 個檔案裡，在轉接器（`portal-shell-actor-context.adapter.ts`）；轉接器不在問題側清單裡，這次不處理。它只有單元測試。
- 前端的權限對照表與後端的授權是兩份各自維護的資料。對照表錯了，後端仍然會拒絕，但畫面會出現不該有的入口或少了該有的入口。兩邊一致由各頁的規格對照後端規格時人工核對（D-128），沒有自動檢查。
- 這次的弄壞實驗是我挑的 45 處，不是窮舉；沒有被挑到的地方不代表有人守。
- P-2～P-4 選 A 的「行為不變」以現有全部測試不變色為證；現有測試沒有涵蓋的行為如果因為刪除而改變，這個證據看不出來。
- 沒有在瀏覽器裡操作，沒有對執行中的後端驗證。
