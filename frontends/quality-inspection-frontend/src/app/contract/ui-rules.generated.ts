// 由 tools/ui-rules/generate.js 從 specs-ui/ 產生（D-141）。不要手改；改規則請改 specs-ui/ 再重新產生。
/* eslint-disable */
export const UI_RULES = {
  "access-directives": {
    "page": "SHARED",
    "component": "access-directives",
    "rules": [
      {
        "id": "DIRECTIVE-01",
        "text": "appHasPermission：登入者有指定的權限才顯示內容"
      },
      {
        "id": "DIRECTIVE-02",
        "text": "appCanAccess：登入者符合條件（指定的權限，或某一頁的進入條件）才顯示內容"
      },
      {
        "id": "DIRECTIVE-03",
        "text": "沒有給條件（null、空的清單、空的條件）時不顯示"
      },
      {
        "id": "DIRECTIVE-04",
        "text": "登入脈絡改變時重新判斷：原本顯示的可能收起來，原本沒有的可能出現"
      }
    ],
    "rows": [
      {
        "directive": "has_permission",
        "condition": "RETRY_SAMPLING_BATCH",
        "roles": "HOSPITAL_MANAGER",
        "shown": true,
        "then_roles": "AUDITOR",
        "then_shown": false
      },
      {
        "directive": "has_permission",
        "condition": "RETRY_SAMPLING_BATCH",
        "roles": "AUDITOR",
        "shown": false,
        "then_roles": "HOSPITAL_MANAGER",
        "then_shown": true
      },
      {
        "directive": "has_permission",
        "condition": "VIEW_SAMPLING_BATCH_CASES",
        "roles": "SYSTEM_ADMIN",
        "shown": true,
        "then_roles": "none",
        "then_shown": false
      },
      {
        "directive": "has_permission",
        "condition": "VIEW_SAMPLING_BATCH_METRICS",
        "roles": "none",
        "shown": false,
        "then_roles": "AUDITOR",
        "then_shown": true
      },
      {
        "directive": "has_permission",
        "condition": "VIEW_SAMPLING_BATCH_LIST",
        "roles": "REVIEWER",
        "shown": false,
        "then_roles": null,
        "then_shown": null
      },
      {
        "directive": "has_permission",
        "condition": "empty",
        "roles": "HOSPITAL_MANAGER",
        "shown": false,
        "then_roles": null,
        "then_shown": null
      },
      {
        "directive": "has_permission",
        "condition": null,
        "roles": "HOSPITAL_MANAGER",
        "shown": false,
        "then_roles": null,
        "then_shown": null
      },
      {
        "directive": "can_access",
        "condition": "permission:RETRY_SAMPLING_BATCH",
        "roles": "HOSPITAL_MANAGER",
        "shown": true,
        "then_roles": "SYSTEM_ADMIN",
        "then_shown": false
      },
      {
        "directive": "can_access",
        "condition": "permission:RETRY_SAMPLING_BATCH",
        "roles": "AUDITOR",
        "shown": false,
        "then_roles": "HOSPITAL_MANAGER",
        "then_shown": true
      },
      {
        "directive": "can_access",
        "condition": "page:UI_006_SAMPLING_EXECUTE",
        "roles": "HOSPITAL_MANAGER",
        "shown": true,
        "then_roles": "none",
        "then_shown": false
      },
      {
        "directive": "can_access",
        "condition": "page:UI_011_CASE_ASSIGNMENT",
        "roles": "AUDITOR",
        "shown": false,
        "then_roles": "HOSPITAL_MANAGER",
        "then_shown": true
      },
      {
        "directive": "can_access",
        "condition": "page:UI_007_BATCH_LIST",
        "roles": "REVIEWER",
        "shown": false,
        "then_roles": null,
        "then_shown": null
      },
      {
        "directive": "can_access",
        "condition": "empty",
        "roles": "HOSPITAL_MANAGER",
        "shown": false,
        "then_roles": null,
        "then_shown": null
      },
      {
        "directive": "can_access",
        "condition": null,
        "roles": "HOSPITAL_MANAGER",
        "shown": false,
        "then_roles": null,
        "then_shown": null
      }
    ]
  },
  "access-permissions": {
    "page": "SHARED",
    "component": "access-permissions",
    "rules": [
      {
        "id": "ACCESS-01",
        "text": "批次列表、批次的件數、查看批次的案件：HOSPITAL_MANAGER、AUDITOR、SYSTEM_ADMIN 有；重試批次、執行抽選、案件分派頁：只有 HOSPITAL_MANAGER 有；REVIEWER、REREVIEWER 六個都沒有"
      },
      {
        "id": "ACCESS-02",
        "text": "同時持有多個角色的人，權限是各角色的聯集；沒有角色時沒有任何權限"
      },
      {
        "id": "ACCESS-03",
        "text": "權限只看持有的角色（userRoles），currRole 不增加也不減少權限"
      },
      {
        "id": "ACCESS-04",
        "text": "頁面的進入條件：UI-006 要「執行抽選」，UI-007 要「批次列表」，UI-011 要「案件分派頁」。院區另外由路由檢查（specs-ui/route-access/ 的 ROUTE-04）"
      }
    ],
    "rows": [
      {
        "roles": "SYSTEM_ADMIN",
        "curr_role": null,
        "batch_list": true,
        "batch_metrics": true,
        "batch_cases": true,
        "retry": false,
        "execute_sampling": false,
        "assign_page": false,
        "ui006": false,
        "ui007": true,
        "ui011": false
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "curr_role": null,
        "batch_list": true,
        "batch_metrics": true,
        "batch_cases": true,
        "retry": true,
        "execute_sampling": true,
        "assign_page": true,
        "ui006": true,
        "ui007": true,
        "ui011": true
      },
      {
        "roles": "AUDITOR",
        "curr_role": null,
        "batch_list": true,
        "batch_metrics": true,
        "batch_cases": true,
        "retry": false,
        "execute_sampling": false,
        "assign_page": false,
        "ui006": false,
        "ui007": true,
        "ui011": false
      },
      {
        "roles": "REREVIEWER",
        "curr_role": null,
        "batch_list": false,
        "batch_metrics": false,
        "batch_cases": false,
        "retry": false,
        "execute_sampling": false,
        "assign_page": false,
        "ui006": false,
        "ui007": false,
        "ui011": false
      },
      {
        "roles": "REVIEWER",
        "curr_role": null,
        "batch_list": false,
        "batch_metrics": false,
        "batch_cases": false,
        "retry": false,
        "execute_sampling": false,
        "assign_page": false,
        "ui006": false,
        "ui007": false,
        "ui011": false
      },
      {
        "roles": "none",
        "curr_role": null,
        "batch_list": false,
        "batch_metrics": false,
        "batch_cases": false,
        "retry": false,
        "execute_sampling": false,
        "assign_page": false,
        "ui006": false,
        "ui007": false,
        "ui011": false
      },
      {
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "curr_role": null,
        "batch_list": true,
        "batch_metrics": true,
        "batch_cases": true,
        "retry": true,
        "execute_sampling": true,
        "assign_page": true,
        "ui006": true,
        "ui007": true,
        "ui011": true
      },
      {
        "roles": "SYSTEM_ADMIN+AUDITOR",
        "curr_role": null,
        "batch_list": true,
        "batch_metrics": true,
        "batch_cases": true,
        "retry": false,
        "execute_sampling": false,
        "assign_page": false,
        "ui006": false,
        "ui007": true,
        "ui011": false
      },
      {
        "roles": "AUDITOR+REVIEWER",
        "curr_role": null,
        "batch_list": true,
        "batch_metrics": true,
        "batch_cases": true,
        "retry": false,
        "execute_sampling": false,
        "assign_page": false,
        "ui006": false,
        "ui007": true,
        "ui011": false
      },
      {
        "roles": "REVIEWER+REREVIEWER",
        "curr_role": null,
        "batch_list": false,
        "batch_metrics": false,
        "batch_cases": false,
        "retry": false,
        "execute_sampling": false,
        "assign_page": false,
        "ui006": false,
        "ui007": false,
        "ui011": false
      },
      {
        "roles": "HOSPITAL_MANAGER+REVIEWER",
        "curr_role": null,
        "batch_list": true,
        "batch_metrics": true,
        "batch_cases": true,
        "retry": true,
        "execute_sampling": true,
        "assign_page": true,
        "ui006": true,
        "ui007": true,
        "ui011": true
      },
      {
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "curr_role": "SYSTEM_ADMIN",
        "batch_list": true,
        "batch_metrics": true,
        "batch_cases": true,
        "retry": true,
        "execute_sampling": true,
        "assign_page": true,
        "ui006": true,
        "ui007": true,
        "ui011": true
      },
      {
        "roles": "HOSPITAL_MANAGER+REVIEWER",
        "curr_role": "REVIEWER",
        "batch_list": true,
        "batch_metrics": true,
        "batch_cases": true,
        "retry": true,
        "execute_sampling": true,
        "assign_page": true,
        "ui006": true,
        "ui007": true,
        "ui011": true
      },
      {
        "roles": "REVIEWER",
        "curr_role": "HOSPITAL_MANAGER",
        "batch_list": false,
        "batch_metrics": false,
        "batch_cases": false,
        "retry": false,
        "execute_sampling": false,
        "assign_page": false,
        "ui006": false,
        "ui007": false,
        "ui011": false
      },
      {
        "roles": "none",
        "curr_role": "HOSPITAL_MANAGER",
        "batch_list": false,
        "batch_metrics": false,
        "batch_cases": false,
        "retry": false,
        "execute_sampling": false,
        "assign_page": false,
        "ui006": false,
        "ui007": false,
        "ui011": false
      }
    ]
  },
  "actor-roles": {
    "page": "SHARED",
    "component": "actor-roles",
    "rules": [
      {
        "id": "ACTOR-01",
        "text": "shell 給的角色字串整理成五個正式角色（SYSTEM_ADMIN、HOSPITAL_MANAGER、AUDITOR、REREVIEWER、REVIEWER）：去掉前後空白、不分大小寫；MANAGER 當成 HOSPITAL_MANAGER，ADMIN、SYSADMIN 當成 SYSTEM_ADMIN；不認得的丟掉；重複的合併"
      },
      {
        "id": "ACTOR-02",
        "text": "持有的角色只看 userRoles。currRole 只有在整理之後的 userRoles 裡才採用；不在裡面或不認得時當成沒有 currRole"
      },
      {
        "id": "ACTOR-03",
        "text": "主要角色是 currRole（照 ACTOR-02）；沒有時照 SYSTEM_ADMIN、HOSPITAL_MANAGER、AUDITOR、REREVIEWER、REVIEWER 的順序取持有的第一個；沒有任何角色時是空的，頁面用自己的預設值"
      },
      {
        "id": "ACTOR-04",
        "text": "後端給的 actorRole 用與 ACTOR-01 相同的整理；不認得或沒有時是空的"
      }
    ],
    "rows": [
      {
        "user_roles": "REVIEWER",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "REVIEWER",
        "primary_role": "REVIEWER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "HOSPITAL_MANAGER",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "HOSPITAL_MANAGER",
        "primary_role": "HOSPITAL_MANAGER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "manager",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "HOSPITAL_MANAGER",
        "primary_role": "HOSPITAL_MANAGER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "ADMIN",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "SYSTEM_ADMIN",
        "primary_role": "SYSTEM_ADMIN",
        "canonical_actor_role": null
      },
      {
        "user_roles": "SysAdmin",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "SYSTEM_ADMIN",
        "primary_role": "SYSTEM_ADMIN",
        "canonical_actor_role": null
      },
      {
        "user_roles": " auditor ",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "AUDITOR",
        "primary_role": "AUDITOR",
        "canonical_actor_role": null
      },
      {
        "user_roles": "rereviewer",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "REREVIEWER",
        "primary_role": "REREVIEWER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "NURSE",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "none",
        "primary_role": null,
        "canonical_actor_role": null
      },
      {
        "user_roles": "NURSE,REVIEWER",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "REVIEWER",
        "primary_role": "REVIEWER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "REVIEWER,reviewer,REVIEWER",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "REVIEWER",
        "primary_role": "REVIEWER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "manager,HOSPITAL_MANAGER",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "HOSPITAL_MANAGER",
        "primary_role": "HOSPITAL_MANAGER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "none",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "none",
        "primary_role": null,
        "canonical_actor_role": null
      },
      {
        "user_roles": "REVIEWER,REREVIEWER",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "REREVIEWER+REVIEWER",
        "primary_role": "REREVIEWER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "REVIEWER,AUDITOR",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "AUDITOR+REVIEWER",
        "primary_role": "AUDITOR",
        "canonical_actor_role": null
      },
      {
        "user_roles": "AUDITOR,HOSPITAL_MANAGER",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "HOSPITAL_MANAGER+AUDITOR",
        "primary_role": "HOSPITAL_MANAGER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "HOSPITAL_MANAGER,SYSTEM_ADMIN",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "SYSTEM_ADMIN+HOSPITAL_MANAGER",
        "primary_role": "SYSTEM_ADMIN",
        "canonical_actor_role": null
      },
      {
        "user_roles": "REVIEWER,REREVIEWER,AUDITOR,HOSPITAL_MANAGER,SYSTEM_ADMIN",
        "curr_role": null,
        "actor_role": "absent",
        "roles": "SYSTEM_ADMIN+HOSPITAL_MANAGER+AUDITOR+REREVIEWER+REVIEWER",
        "primary_role": "SYSTEM_ADMIN",
        "canonical_actor_role": null
      },
      {
        "user_roles": "HOSPITAL_MANAGER,SYSTEM_ADMIN",
        "curr_role": "HOSPITAL_MANAGER",
        "actor_role": "absent",
        "roles": "SYSTEM_ADMIN+HOSPITAL_MANAGER",
        "primary_role": "HOSPITAL_MANAGER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "HOSPITAL_MANAGER,SYSTEM_ADMIN",
        "curr_role": "manager",
        "actor_role": "absent",
        "roles": "SYSTEM_ADMIN+HOSPITAL_MANAGER",
        "primary_role": "HOSPITAL_MANAGER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "REVIEWER,REREVIEWER",
        "curr_role": "REVIEWER",
        "actor_role": "absent",
        "roles": "REREVIEWER+REVIEWER",
        "primary_role": "REVIEWER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "REVIEWER",
        "curr_role": "HOSPITAL_MANAGER",
        "actor_role": "absent",
        "roles": "REVIEWER",
        "primary_role": "REVIEWER",
        "canonical_actor_role": null
      },
      {
        "user_roles": "none",
        "curr_role": "REVIEWER",
        "actor_role": "absent",
        "roles": "none",
        "primary_role": null,
        "canonical_actor_role": null
      },
      {
        "user_roles": "SYSTEM_ADMIN,HOSPITAL_MANAGER",
        "curr_role": "NURSE",
        "actor_role": "absent",
        "roles": "SYSTEM_ADMIN+HOSPITAL_MANAGER",
        "primary_role": "SYSTEM_ADMIN",
        "canonical_actor_role": null
      },
      {
        "user_roles": "none",
        "curr_role": null,
        "actor_role": "REVIEWER",
        "roles": "none",
        "primary_role": null,
        "canonical_actor_role": "REVIEWER"
      },
      {
        "user_roles": "none",
        "curr_role": null,
        "actor_role": "manager",
        "roles": "none",
        "primary_role": null,
        "canonical_actor_role": "HOSPITAL_MANAGER"
      },
      {
        "user_roles": "none",
        "curr_role": null,
        "actor_role": " System_Admin ",
        "roles": "none",
        "primary_role": null,
        "canonical_actor_role": "SYSTEM_ADMIN"
      },
      {
        "user_roles": "none",
        "curr_role": null,
        "actor_role": "NURSE",
        "roles": "none",
        "primary_role": null,
        "canonical_actor_role": null
      },
      {
        "user_roles": "none",
        "curr_role": null,
        "actor_role": null,
        "roles": "none",
        "primary_role": null,
        "canonical_actor_role": null
      }
    ]
  },
  "batch-list": {
    "page": "UI-007",
    "component": "batch-row-actions",
    "rules": [
      {
        "id": "UI007-ROW-01",
        "text": "「查看詳情」永遠顯示、永遠停用（批次詳情還沒有開放）；不看角色、不看批次狀態"
      },
      {
        "id": "UI007-ROW-02",
        "text": "「查看案件」給持有 HOSPITAL_MANAGER、AUDITOR、SYSTEM_ADMIN 其中一個的人；不看批次狀態，五種狀態都顯示"
      },
      {
        "id": "UI007-ROW-03",
        "text": "「重跑」只給持有 HOSPITAL_MANAGER 的人，而且批次是 FAILED；不看院區（列表只有本院的批次，重跑時後端再檢查一次：SB-LST-01、SB-G-05）"
      },
      {
        "id": "UI007-ROW-04",
        "text": "同時持有多個角色的人看角色的聯集；同時持有 SYSTEM_ADMIN 不影響「重跑」"
      },
      {
        "id": "UI007-ROW-05",
        "text": "還沒有登入脈絡、或只持有 REVIEWER、REREVIEWER 的人，只有停用的「查看詳情」"
      }
    ],
    "rows": [
      {
        "roles": "none",
        "status": "COMPLETED",
        "detail": "disabled",
        "view_cases": false,
        "retry": false
      },
      {
        "roles": "none",
        "status": "FAILED",
        "detail": "disabled",
        "view_cases": false,
        "retry": false
      },
      {
        "roles": "none",
        "status": "STARTED",
        "detail": "disabled",
        "view_cases": false,
        "retry": false
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "status": "COMPLETED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "status": "FAILED",
        "detail": "disabled",
        "view_cases": true,
        "retry": true
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "status": "STARTED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "status": "COLLECTING_CANDIDATES",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "status": "SAMPLING",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "AUDITOR",
        "status": "COMPLETED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "AUDITOR",
        "status": "FAILED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "AUDITOR",
        "status": "STARTED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "SYSTEM_ADMIN",
        "status": "COMPLETED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "SYSTEM_ADMIN",
        "status": "FAILED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "SYSTEM_ADMIN",
        "status": "STARTED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "REVIEWER",
        "status": "COMPLETED",
        "detail": "disabled",
        "view_cases": false,
        "retry": false
      },
      {
        "roles": "REVIEWER",
        "status": "FAILED",
        "detail": "disabled",
        "view_cases": false,
        "retry": false
      },
      {
        "roles": "REVIEWER",
        "status": "STARTED",
        "detail": "disabled",
        "view_cases": false,
        "retry": false
      },
      {
        "roles": "REREVIEWER",
        "status": "COMPLETED",
        "detail": "disabled",
        "view_cases": false,
        "retry": false
      },
      {
        "roles": "REREVIEWER",
        "status": "FAILED",
        "detail": "disabled",
        "view_cases": false,
        "retry": false
      },
      {
        "roles": "REREVIEWER",
        "status": "STARTED",
        "detail": "disabled",
        "view_cases": false,
        "retry": false
      },
      {
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "status": "COMPLETED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "status": "FAILED",
        "detail": "disabled",
        "view_cases": true,
        "retry": true
      },
      {
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "status": "STARTED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "AUDITOR+SYSTEM_ADMIN",
        "status": "COMPLETED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "AUDITOR+SYSTEM_ADMIN",
        "status": "FAILED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "AUDITOR+SYSTEM_ADMIN",
        "status": "STARTED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "HOSPITAL_MANAGER+AUDITOR",
        "status": "COMPLETED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      },
      {
        "roles": "HOSPITAL_MANAGER+AUDITOR",
        "status": "FAILED",
        "detail": "disabled",
        "view_cases": true,
        "retry": true
      },
      {
        "roles": "HOSPITAL_MANAGER+AUDITOR",
        "status": "STARTED",
        "detail": "disabled",
        "view_cases": true,
        "retry": false
      }
    ]
  },
  "batch-list-page": {
    "page": "UI-007",
    "component": "sampling-batch-list-page",
    "rules": [
      {
        "id": "UI007-PAGE-01",
        "text": "metadata 視角是「持有 SYSTEM_ADMIN，而且沒有 HOSPITAL_MANAGER、AUDITOR」；整頁用同一個算法。同時持有 HOSPITAL_MANAGER 的人看到的與 HOSPITAL_MANAGER 相同，同時持有 AUDITOR 的人與 AUDITOR 相同"
      },
      {
        "id": "UI007-PAGE-02",
        "text": "標題是「抽選批次列表」（D-186）。次標題：持有 HOSPITAL_MANAGER 是「本院抽選批次追蹤」；否則持有 AUDITOR 是「授權範圍批次查詢」；metadata 視角是「抽選批次 metadata 監控」"
      },
      {
        "id": "UI007-PAGE-03",
        "text": "metadata 的提示只在 metadata 視角顯示；資料範圍的說明只在不是 metadata 視角時顯示"
      },
      {
        "id": "UI007-PAGE-04",
        "text": "頁籤：持有 HOSPITAL_MANAGER 是全部批次、成功、失敗、可重跑；否則持有 AUDITOR 是全部批次、成功、失敗；metadata 視角是全部批次、失敗"
      },
      {
        "id": "UI007-PAGE-05",
        "text": "網址的 tab 不在登入者的頁籤裡時當成全部批次：不篩選、不顯示狀態的篩選標籤、選中的是全部批次"
      },
      {
        "id": "UI007-PAGE-07",
        "text": "母體、符合、排除、抽中四個件數，進得了這一頁的人都看得到，包含 metadata 視角（批次的筆數不是案件的內容）"
      },
      {
        "id": "UI007-PAGE-08",
        "text": "按「查看案件」導到 /cases，查詢參數 batchId 是那一列的批次"
      },
      {
        "id": "UI007-PAGE-09",
        "text": "上方的數字（本次查詢筆數，後端回的總筆數；只有這一個，D-183 第 7 點）與清單只在讀到清單之後顯示。讀取中都不顯示；讀清單失敗時也不顯示，改顯示一句訊息：403「無權限查看抽選批次」、其他（含連線失敗）「抽選批次載入失敗」。失敗與讀取中都不可以顯示成「沒有批次」。頁籤與篩選照常"
      },
      {
        "id": "UI007-PAGE-10",
        "text": "重跑失敗時在清單上方顯示「重跑失敗，請重新整理後再試。」，並且重新讀一次清單"
      },
      {
        "id": "UI007-PAGE-11",
        "text": "篩選列只有「專案代碼」一個輸入欄位，沒有「批次代碼」；按「查詢」「重置」寫進網址的只有 projectId。網址的 batchId 不採用：不交給查詢、不顯示篩選標籤（後端的批次清單沒有這個參數，api-spec §9.5）"
      },
      {
        "id": "UI007-PAGE-12",
        "text": "篩選列的專案輸入框顯示網址的 projectId（開頁與網址改變時）；按「查詢」送出的是輸入框裡的字。專案是空的時，按「查詢」「重置」把 projectId 從網址拿掉，不留空字串"
      }
    ],
    "rows": [
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": null,
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "AUDITOR",
        "url_tab": null,
        "summary": "授權範圍批次查詢",
        "notice": false,
        "tabs": "全部批次/成功/失敗",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "SYSTEM_ADMIN",
        "url_tab": null,
        "summary": "抽選批次 metadata 監控",
        "notice": true,
        "tabs": "全部批次/失敗",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": false,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "url_tab": null,
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "AUDITOR+SYSTEM_ADMIN",
        "url_tab": null,
        "summary": "授權範圍批次查詢",
        "notice": false,
        "tabs": "全部批次/成功/失敗",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER+AUDITOR",
        "url_tab": null,
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": "COMPLETED",
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "成功",
        "query_status": "COMPLETED",
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": "FAILED",
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "失敗",
        "query_status": "FAILED",
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": "RETRYABLE",
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "可重跑",
        "query_status": "RETRYABLE",
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "SYSTEM_ADMIN",
        "url_tab": "FAILED",
        "summary": "抽選批次 metadata 監控",
        "notice": true,
        "tabs": "全部批次/失敗",
        "active_tab": "失敗",
        "query_status": "FAILED",
        "scope_hint": false,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "AUDITOR",
        "url_tab": "RETRYABLE",
        "summary": "授權範圍批次查詢",
        "notice": false,
        "tabs": "全部批次/成功/失敗",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "SYSTEM_ADMIN",
        "url_tab": "COMPLETED",
        "summary": "抽選批次 metadata 監控",
        "notice": true,
        "tabs": "全部批次/失敗",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": false,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": "BOGUS",
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": null,
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": null,
        "load": 403,
        "metrics": null,
        "message": "無權限查看抽選批次",
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": null,
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": null,
        "load": 500,
        "metrics": null,
        "message": "抽選批次載入失敗",
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": null,
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": null,
        "load": "offline",
        "metrics": null,
        "message": "抽選批次載入失敗",
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": "FAILED",
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "失敗",
        "query_status": "FAILED",
        "scope_hint": true,
        "counts": null,
        "load": 500,
        "metrics": null,
        "message": "抽選批次載入失敗",
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "SYSTEM_ADMIN",
        "url_tab": null,
        "summary": "抽選批次 metadata 監控",
        "notice": true,
        "tabs": "全部批次/失敗",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": false,
        "counts": null,
        "load": 403,
        "metrics": null,
        "message": "無權限查看抽選批次",
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "AUDITOR",
        "url_tab": null,
        "summary": "授權範圍批次查詢",
        "notice": false,
        "tabs": "全部批次/成功/失敗",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": null,
        "load": 500,
        "metrics": null,
        "message": "抽選批次載入失敗",
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": null,
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": null,
        "load": "pending",
        "metrics": null,
        "message": null,
        "reads": 1,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": null,
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": true,
        "load": "retry_fail",
        "metrics": "本次查詢筆數",
        "message": "重跑失敗，請重新整理後再試。",
        "reads": 2,
        "url_filter": null,
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": null,
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": "batchId=B9",
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": null,
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": "projectId=P1",
        "sent_filter": "projectId=P1",
        "filter_chips": "專案：P1",
        "project_input": "P1"
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "url_tab": "FAILED",
        "summary": "本院抽選批次追蹤",
        "notice": false,
        "tabs": "全部批次/成功/失敗/可重跑",
        "active_tab": "失敗",
        "query_status": "FAILED",
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": "projectId=P1&batchId=B9",
        "sent_filter": "projectId=P1",
        "filter_chips": "專案：P1",
        "project_input": "P1"
      },
      {
        "roles": "AUDITOR",
        "url_tab": null,
        "summary": "授權範圍批次查詢",
        "notice": false,
        "tabs": "全部批次/成功/失敗",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": "batchId=B9",
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "SYSTEM_ADMIN",
        "url_tab": null,
        "summary": "抽選批次 metadata 監控",
        "notice": true,
        "tabs": "全部批次/失敗",
        "active_tab": "全部批次",
        "query_status": null,
        "scope_hint": false,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": "batchId=B9",
        "sent_filter": null,
        "filter_chips": null,
        "project_input": null
      },
      {
        "roles": "AUDITOR",
        "url_tab": "COMPLETED",
        "summary": "授權範圍批次查詢",
        "notice": false,
        "tabs": "全部批次/成功/失敗",
        "active_tab": "成功",
        "query_status": "COMPLETED",
        "scope_hint": true,
        "counts": true,
        "load": "ok",
        "metrics": "本次查詢筆數",
        "message": null,
        "reads": 1,
        "url_filter": "projectId=P2",
        "sent_filter": "projectId=P2",
        "filter_chips": "專案：P2",
        "project_input": "P2"
      }
    ]
  },
  "case-assignment-page": {
    "page": "UI-011",
    "component": "case-assignment-page",
    "rules": [
      {
        "id": "UI011-PAGE-01",
        "text": "畫面由分派脈絡回應決定（pageMode、blocked、allowedActions、案件狀態）；不看登入脈絡"
      },
      {
        "id": "UI011-PAGE-02",
        "text": "不可分派（pageMode 是 READONLY_BLOCKED，或 blocked 為 true，或案件是 CLOSED、CANCELLED）時顯示提示，沒有輸入與提交按鈕，只有「返回案件詳情」"
      },
      {
        "id": "UI011-PAGE-03",
        "text": "初審的輸入（搜尋、候選人、截止日）只在模式是 ASSIGN_INITIAL 或 REASSIGN_INITIAL、而且允許的動作有 ASSIGN_REVIEWER 或 REASSIGN_REVIEWER 時顯示；複審的輸入只在模式是 MIXED_ASSIGNMENT、而且允許的動作有 ASSIGN_REREVIEWER 或 REASSIGN_REREVIEWER 時顯示"
      },
      {
        "id": "UI011-PAGE-04",
        "text": "可分派的模式有一個提交按鈕；它只在有對應的動作、使用者選了一個可選的候選人、截止日有值時能按"
      },
      {
        "id": "UI011-PAGE-05",
        "text": "頁面不替使用者選候選人：候選人讀回來之後沒有人被選中；不可選的候選人不能選"
      },
      {
        "id": "UI011-PAGE-06",
        "text": "「沒有候選人」的提示只在候選人讀取成功而且零筆時顯示；讀取中與讀取失敗時不顯示"
      },
      {
        "id": "UI011-PAGE-07",
        "text": "分派脈絡載入失敗（無權限、案件不存在、其他）時只有提示與「返回案件詳情」，沒有模式列、摘要、指派區與提交按鈕"
      },
      {
        "id": "UI011-PAGE-08",
        "text": "分派脈絡回來之前只顯示頁首與「返回案件詳情」：沒有提示、模式列、摘要、指派區與提交按鈕"
      },
      {
        "id": "UI011-PAGE-09",
        "text": "頁面上除了「搜尋候選人」、提交按鈕、「返回案件詳情」之外沒有其他按鈕或連結；「返回案件詳情」導到 /cases/:caseId"
      },
      {
        "id": "UI011-PAGE-10",
        "text": "候選人清單讀取失敗時，在看得到的那一個輸入區顯示「候選人載入失敗」；讀取中、讀到資料（包含零筆）時不顯示"
      }
    ],
    "rows": [
      {
        "load": "ok",
        "case_status": "SELECTED_PENDING_ASSIGNMENT",
        "page_mode": "ASSIGN_INITIAL",
        "blocked": false,
        "actions": "assign_r",
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": false,
        "reviewer_inputs": true,
        "rereviewer_inputs": false,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "SELECTED_PENDING_ASSIGNMENT",
        "page_mode": "ASSIGN_INITIAL",
        "blocked": false,
        "actions": "assign_r",
        "candidates": "ok",
        "pick": "first",
        "due": "none",
        "banner": false,
        "reviewer_inputs": true,
        "rereviewer_inputs": false,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "SELECTED_PENDING_ASSIGNMENT",
        "page_mode": "ASSIGN_INITIAL",
        "blocked": false,
        "actions": "assign_r",
        "candidates": "ok",
        "pick": "first",
        "due": "typed",
        "banner": false,
        "reviewer_inputs": true,
        "rereviewer_inputs": false,
        "buttons": "search+submit+back",
        "submit_enabled": true,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "SELECTED_PENDING_ASSIGNMENT",
        "page_mode": "ASSIGN_INITIAL",
        "blocked": false,
        "actions": "assign_r",
        "candidates": "ok",
        "pick": "none",
        "due": "typed",
        "banner": false,
        "reviewer_inputs": true,
        "rereviewer_inputs": false,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "PENDING_INITIAL_REVIEW",
        "page_mode": "REASSIGN_INITIAL",
        "blocked": false,
        "actions": "reassign_r",
        "candidates": "ok",
        "pick": "none",
        "due": "prefilled",
        "banner": false,
        "reviewer_inputs": true,
        "rereviewer_inputs": false,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "PENDING_INITIAL_REVIEW",
        "page_mode": "REASSIGN_INITIAL",
        "blocked": false,
        "actions": "reassign_r",
        "candidates": "ok",
        "pick": "first",
        "due": "prefilled",
        "banner": false,
        "reviewer_inputs": true,
        "rereviewer_inputs": false,
        "buttons": "search+submit+back",
        "submit_enabled": true,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "PENDING_REREVIEW",
        "page_mode": "MIXED_ASSIGNMENT",
        "blocked": false,
        "actions": "assign_rr",
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": false,
        "reviewer_inputs": false,
        "rereviewer_inputs": true,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "PENDING_REREVIEW",
        "page_mode": "MIXED_ASSIGNMENT",
        "blocked": false,
        "actions": "assign_rr",
        "candidates": "ok",
        "pick": "first",
        "due": "typed",
        "banner": false,
        "reviewer_inputs": false,
        "rereviewer_inputs": true,
        "buttons": "search+submit+back",
        "submit_enabled": true,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "PENDING_REREVIEW",
        "page_mode": "MIXED_ASSIGNMENT",
        "blocked": false,
        "actions": "reassign_rr",
        "candidates": "ok",
        "pick": "none",
        "due": "prefilled",
        "banner": false,
        "reviewer_inputs": false,
        "rereviewer_inputs": true,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "PENDING_REREVIEW",
        "page_mode": "MIXED_ASSIGNMENT",
        "blocked": false,
        "actions": "reassign_rr",
        "candidates": "ok",
        "pick": "first",
        "due": "prefilled",
        "banner": false,
        "reviewer_inputs": false,
        "rereviewer_inputs": true,
        "buttons": "search+submit+back",
        "submit_enabled": true,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "SELECTED_PENDING_ASSIGNMENT",
        "page_mode": "ASSIGN_INITIAL",
        "blocked": false,
        "actions": "assign_r",
        "candidates": "ok",
        "pick": "unselectable",
        "due": "typed",
        "banner": false,
        "reviewer_inputs": true,
        "rereviewer_inputs": false,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "RETURNED",
        "page_mode": "READONLY_BLOCKED",
        "blocked": true,
        "actions": null,
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": true,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "back",
        "submit_enabled": null,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_IN_PROGRESS",
        "page_mode": "READONLY_BLOCKED",
        "blocked": true,
        "actions": null,
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": true,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "back",
        "submit_enabled": null,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_COMPLETED",
        "page_mode": "READONLY_BLOCKED",
        "blocked": true,
        "actions": null,
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": true,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "back",
        "submit_enabled": null,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "READONLY_BLOCKED",
        "blocked": true,
        "actions": null,
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": true,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "back",
        "submit_enabled": null,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "CLOSED",
        "page_mode": "READONLY_BLOCKED",
        "blocked": true,
        "actions": null,
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": true,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "back",
        "submit_enabled": null,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "CANCELLED",
        "page_mode": "READONLY_BLOCKED",
        "blocked": true,
        "actions": null,
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": true,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "back",
        "submit_enabled": null,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "SELECTED_PENDING_ASSIGNMENT",
        "page_mode": "ASSIGN_INITIAL",
        "blocked": false,
        "actions": null,
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": false,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "CLOSED",
        "page_mode": "ASSIGN_INITIAL",
        "blocked": false,
        "actions": "assign_r",
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": true,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "back",
        "submit_enabled": null,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "PENDING_REREVIEW",
        "page_mode": "MIXED_ASSIGNMENT",
        "blocked": false,
        "actions": "reassign_r",
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": false,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "SELECTED_PENDING_ASSIGNMENT",
        "page_mode": "ASSIGN_INITIAL",
        "blocked": true,
        "actions": "assign_r",
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": true,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "back",
        "submit_enabled": null,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "PENDING_INITIAL_REVIEW",
        "page_mode": "REASSIGN_INITIAL",
        "blocked": false,
        "actions": "assign_rr",
        "candidates": "ok",
        "pick": "none",
        "due": "none",
        "banner": false,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "SELECTED_PENDING_ASSIGNMENT",
        "page_mode": "ASSIGN_INITIAL",
        "blocked": false,
        "actions": "assign_r",
        "candidates": "none_selectable",
        "pick": "none",
        "due": "typed",
        "banner": false,
        "reviewer_inputs": true,
        "rereviewer_inputs": false,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "SELECTED_PENDING_ASSIGNMENT",
        "page_mode": "ASSIGN_INITIAL",
        "blocked": false,
        "actions": "assign_r",
        "candidates": "failed",
        "pick": "none",
        "due": "typed",
        "banner": false,
        "reviewer_inputs": true,
        "rereviewer_inputs": false,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": true
      },
      {
        "load": "ok",
        "case_status": "SELECTED_PENDING_ASSIGNMENT",
        "page_mode": "ASSIGN_INITIAL",
        "blocked": false,
        "actions": "assign_r",
        "candidates": "empty",
        "pick": "none",
        "due": "typed",
        "banner": false,
        "reviewer_inputs": true,
        "rereviewer_inputs": false,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": true,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "SELECTED_PENDING_ASSIGNMENT",
        "page_mode": "ASSIGN_INITIAL",
        "blocked": false,
        "actions": "assign_r",
        "candidates": "pending",
        "pick": "none",
        "due": "typed",
        "banner": false,
        "reviewer_inputs": true,
        "rereviewer_inputs": false,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "forbidden",
        "case_status": null,
        "page_mode": null,
        "blocked": null,
        "actions": null,
        "candidates": null,
        "pick": null,
        "due": null,
        "banner": true,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "back",
        "submit_enabled": null,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "not_found",
        "case_status": null,
        "page_mode": null,
        "blocked": null,
        "actions": null,
        "candidates": null,
        "pick": null,
        "due": null,
        "banner": true,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "back",
        "submit_enabled": null,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "failed",
        "case_status": null,
        "page_mode": null,
        "blocked": null,
        "actions": null,
        "candidates": null,
        "pick": null,
        "due": null,
        "banner": true,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "back",
        "submit_enabled": null,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "pending",
        "case_status": null,
        "page_mode": null,
        "blocked": null,
        "actions": null,
        "candidates": null,
        "pick": null,
        "due": null,
        "banner": false,
        "reviewer_inputs": false,
        "rereviewer_inputs": false,
        "buttons": "back",
        "submit_enabled": null,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "PENDING_REREVIEW",
        "page_mode": "MIXED_ASSIGNMENT",
        "blocked": false,
        "actions": "assign_rr",
        "candidates": "ok",
        "pick": "first",
        "due": "none",
        "banner": false,
        "reviewer_inputs": false,
        "rereviewer_inputs": true,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": false
      },
      {
        "load": "ok",
        "case_status": "PENDING_REREVIEW",
        "page_mode": "MIXED_ASSIGNMENT",
        "blocked": false,
        "actions": "assign_rr",
        "candidates": "failed",
        "pick": "none",
        "due": "typed",
        "banner": false,
        "reviewer_inputs": false,
        "rereviewer_inputs": true,
        "buttons": "search+submit+back",
        "submit_enabled": false,
        "empty_hint": false,
        "candidates_error": true
      }
    ]
  },
  "case-detail-page": {
    "page": "UI-010",
    "component": "case-detail-page",
    "rules": [
      {
        "id": "UI010-PAGE-01",
        "text": "畫面由案件詳情回應決定：回應的形狀（完整或 metadata）、後端這次採用的身分（actorRole）、是不是本案目前的醫師（owner）、案件狀態；不看登入脈絡"
      },
      {
        "id": "UI010-PAGE-02",
        "text": "案件是 CLOSED 或 CANCELLED 時顯示終止狀態的提示，不論形狀與身分；其他狀態不顯示（不是本案目前醫師的醫師看未終止的案件也不顯示）"
      },
      {
        "id": "UI010-PAGE-03",
        "text": "「初審作業」只在 actorRole 是 REVIEWER、owner 為 true、案件未終止時顯示；「複審作業」只在 actorRole 是 REREVIEWER、owner 為 true、案件未終止時顯示。不看案件走到哪一個階段：能不能作業由作業頁照後端的脈絡決定"
      },
      {
        "id": "UI010-PAGE-04",
        "text": "「案件指派」只在 actorRole 是 HOSPITAL_MANAGER、案件未終止時顯示"
      },
      {
        "id": "UI010-PAGE-05",
        "text": "「Revision 歷程」在案件詳情載入成功時都顯示（兩種形狀、任何狀態）"
      },
      {
        "id": "UI010-PAGE-06",
        "text": "初審摘要與複審摘要在完整形狀都顯示，不分身分與狀態；metadata 形狀不顯示"
      },
      {
        "id": "UI010-PAGE-07",
        "text": "作答內容區只在完整形狀而且 actorRole 是 HOSPITAL_MANAGER 或 AUDITOR 時顯示；其他情況不顯示，也不讀提交明細與題目"
      },
      {
        "id": "UI010-PAGE-08",
        "text": "actorRole 是 REVIEWER 或 REREVIEWER 時，畫面上不出現任何提交的分數與評語；是 REREVIEWER 時也不出現 finalScore 與 initialReviewScore，回應帶了也不顯示"
      },
      {
        "id": "UI010-PAGE-09",
        "text": "metadata 形狀顯示案件 metadata 區塊與頁首的 metadata 提示；完整形狀兩者都沒有"
      },
      {
        "id": "UI010-PAGE-10",
        "text": "載入失敗（無權限、案件不存在、其他）時只有提示與「返回案件列表」，不顯示導頁按鈕、摘要、作答內容、metadata 區塊與生命週期"
      },
      {
        "id": "UI010-PAGE-11",
        "text": "案件詳情回來之前只顯示頁首：沒有提示、導頁按鈕、摘要、作答內容、metadata 區塊與生命週期"
      },
      {
        "id": "UI010-PAGE-12",
        "text": "頁面上除了上面的按鈕之外沒有其他按鈕或連結。按鈕導到的路由：初審作業 /cases/:caseId/initial-review、複審作業 /cases/:caseId/rereview、案件指派 /cases/:caseId/assign、Revision 歷程 /cases/:caseId/revisions、返回案件列表 /cases"
      }
    ],
    "rows": [
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "HOSPITAL_MANAGER",
        "owner": false,
        "case_status": "PENDING_INITIAL_REVIEW",
        "rereview_sub": true,
        "banner": "none",
        "buttons": "assign+revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": true,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "HOSPITAL_MANAGER",
        "owner": false,
        "case_status": "PENDING_REREVIEW",
        "rereview_sub": true,
        "banner": "none",
        "buttons": "assign+revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": true,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "HOSPITAL_MANAGER",
        "owner": false,
        "case_status": "CLOSED",
        "rereview_sub": true,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": true,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "HOSPITAL_MANAGER",
        "owner": false,
        "case_status": "CANCELLED",
        "rereview_sub": true,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": true,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "AUDITOR",
        "owner": false,
        "case_status": "PENDING_INITIAL_REVIEW",
        "rereview_sub": true,
        "banner": "none",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": true,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "AUDITOR",
        "owner": false,
        "case_status": "PENDING_REREVIEW",
        "rereview_sub": true,
        "banner": "none",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": true,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "AUDITOR",
        "owner": false,
        "case_status": "CLOSED",
        "rereview_sub": true,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": true,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "AUDITOR",
        "owner": false,
        "case_status": "CANCELLED",
        "rereview_sub": true,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": true,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REVIEWER",
        "owner": true,
        "case_status": "PENDING_INITIAL_REVIEW",
        "rereview_sub": true,
        "banner": "none",
        "buttons": "initial+revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REVIEWER",
        "owner": true,
        "case_status": "PENDING_REREVIEW",
        "rereview_sub": true,
        "banner": "none",
        "buttons": "initial+revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REVIEWER",
        "owner": true,
        "case_status": "CLOSED",
        "rereview_sub": true,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REVIEWER",
        "owner": true,
        "case_status": "CANCELLED",
        "rereview_sub": true,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REVIEWER",
        "owner": false,
        "case_status": "PENDING_INITIAL_REVIEW",
        "rereview_sub": true,
        "banner": "none",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REVIEWER",
        "owner": false,
        "case_status": "PENDING_REREVIEW",
        "rereview_sub": true,
        "banner": "none",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REVIEWER",
        "owner": false,
        "case_status": "CLOSED",
        "rereview_sub": true,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REVIEWER",
        "owner": false,
        "case_status": "CANCELLED",
        "rereview_sub": true,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REREVIEWER",
        "owner": true,
        "case_status": "PENDING_INITIAL_REVIEW",
        "rereview_sub": true,
        "banner": "none",
        "buttons": "rereview+revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REREVIEWER",
        "owner": true,
        "case_status": "PENDING_REREVIEW",
        "rereview_sub": true,
        "banner": "none",
        "buttons": "rereview+revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REREVIEWER",
        "owner": true,
        "case_status": "CLOSED",
        "rereview_sub": true,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REREVIEWER",
        "owner": true,
        "case_status": "CANCELLED",
        "rereview_sub": true,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REREVIEWER",
        "owner": false,
        "case_status": "PENDING_INITIAL_REVIEW",
        "rereview_sub": true,
        "banner": "none",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REREVIEWER",
        "owner": false,
        "case_status": "PENDING_REREVIEW",
        "rereview_sub": true,
        "banner": "none",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REREVIEWER",
        "owner": false,
        "case_status": "CLOSED",
        "rereview_sub": true,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REREVIEWER",
        "owner": false,
        "case_status": "CANCELLED",
        "rereview_sub": true,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REVIEWER",
        "owner": true,
        "case_status": "CLOSED",
        "rereview_sub": false,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REREVIEWER",
        "owner": true,
        "case_status": "CLOSED",
        "rereview_sub": false,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "FULL",
        "actor_role": "REREVIEWER",
        "owner": false,
        "case_status": "CLOSED",
        "rereview_sub": false,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": false,
        "summaries": true,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "METADATA",
        "actor_role": null,
        "owner": null,
        "case_status": "PENDING_REREVIEW",
        "rereview_sub": null,
        "banner": "none",
        "buttons": "revisions",
        "metadata_block": true,
        "summaries": false,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "METADATA",
        "actor_role": null,
        "owner": null,
        "case_status": "CLOSED",
        "rereview_sub": null,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": true,
        "summaries": false,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "ok",
        "shape": "METADATA",
        "actor_role": null,
        "owner": null,
        "case_status": "CANCELLED",
        "rereview_sub": null,
        "banner": "terminal",
        "buttons": "revisions",
        "metadata_block": true,
        "summaries": false,
        "answers": false,
        "lifecycle": true
      },
      {
        "load": "forbidden",
        "shape": null,
        "actor_role": null,
        "owner": null,
        "case_status": null,
        "rereview_sub": null,
        "banner": "error",
        "buttons": "back",
        "metadata_block": false,
        "summaries": false,
        "answers": false,
        "lifecycle": false
      },
      {
        "load": "not_found",
        "shape": null,
        "actor_role": null,
        "owner": null,
        "case_status": null,
        "rereview_sub": null,
        "banner": "error",
        "buttons": "back",
        "metadata_block": false,
        "summaries": false,
        "answers": false,
        "lifecycle": false
      },
      {
        "load": "failed",
        "shape": null,
        "actor_role": null,
        "owner": null,
        "case_status": null,
        "rereview_sub": null,
        "banner": "error",
        "buttons": "back",
        "metadata_block": false,
        "summaries": false,
        "answers": false,
        "lifecycle": false
      },
      {
        "load": "pending",
        "shape": null,
        "actor_role": null,
        "owner": null,
        "case_status": null,
        "rereview_sub": null,
        "banner": "none",
        "buttons": "none",
        "metadata_block": false,
        "summaries": false,
        "answers": false,
        "lifecycle": false
      }
    ]
  },
  "case-list": {
    "page": "UI-009",
    "component": "case-row-action-set",
    "rules": [
      {
        "id": "UI009-ROW-01",
        "text": "「查看」永遠顯示"
      },
      {
        "id": "UI009-ROW-02",
        "text": "輪到登入者時才有動作按鈕，字寫出按下去做什麼"
      },
      {
        "id": "UI009-ROW-03",
        "text": "初審完成時看 awaitingMyAction，是 true 才顯示「繼續初審」"
      },
      {
        "id": "UI009-ROW-04",
        "text": "「指派」只給持有 HOSPITAL_MANAGER 的人，案件是待分派或待初審"
      },
      {
        "id": "UI009-ROW-05",
        "text": "metadata 模式只有「查看」"
      }
    ],
    "rows": [
      {
        "me": "reviewer",
        "status": "PENDING_INITIAL_REVIEW",
        "awaiting": false,
        "manager": false,
        "metadata": false,
        "action": "開始初審",
        "page": "initial-review",
        "assign": false
      },
      {
        "me": "reviewer",
        "status": "INITIAL_REVIEW_IN_PROGRESS",
        "awaiting": false,
        "manager": false,
        "metadata": false,
        "action": "繼續初審",
        "page": "initial-review",
        "assign": false
      },
      {
        "me": "reviewer",
        "status": "INITIAL_REVIEW_COMPLETED",
        "awaiting": true,
        "manager": false,
        "metadata": false,
        "action": "繼續初審",
        "page": "initial-review",
        "assign": false
      },
      {
        "me": "reviewer",
        "status": "INITIAL_REVIEW_COMPLETED",
        "awaiting": false,
        "manager": false,
        "metadata": false,
        "action": null,
        "page": null,
        "assign": false
      },
      {
        "me": "rereviewer",
        "status": "PENDING_REREVIEW",
        "awaiting": false,
        "manager": false,
        "metadata": false,
        "action": "開始複審",
        "page": "rereview",
        "assign": false
      },
      {
        "me": "rereviewer",
        "status": "REREVIEW_IN_PROGRESS",
        "awaiting": false,
        "manager": false,
        "metadata": false,
        "action": "繼續複審",
        "page": "rereview",
        "assign": false
      },
      {
        "me": "other",
        "status": "INITIAL_REVIEW_IN_PROGRESS",
        "awaiting": false,
        "manager": false,
        "metadata": false,
        "action": null,
        "page": null,
        "assign": false
      },
      {
        "me": "other",
        "status": "SELECTED_PENDING_ASSIGNMENT",
        "awaiting": false,
        "manager": true,
        "metadata": false,
        "action": null,
        "page": null,
        "assign": true
      },
      {
        "me": "other",
        "status": "PENDING_INITIAL_REVIEW",
        "awaiting": false,
        "manager": true,
        "metadata": false,
        "action": null,
        "page": null,
        "assign": true
      },
      {
        "me": "other",
        "status": "INITIAL_REVIEW_IN_PROGRESS",
        "awaiting": false,
        "manager": true,
        "metadata": false,
        "action": null,
        "page": null,
        "assign": false
      },
      {
        "me": "reviewer",
        "status": "PENDING_INITIAL_REVIEW",
        "awaiting": false,
        "manager": true,
        "metadata": true,
        "action": null,
        "page": null,
        "assign": false
      }
    ]
  },
  "case-list-page": {
    "page": "UI-009",
    "component": "case-list-page",
    "rules": [
      {
        "id": "UI009-PAGE-01",
        "text": "metadata 視角是「回應是 METADATA_ONLY，或登入者持有 SYSTEM_ADMIN」，任何一個成立就是；不管還持有什麼角色（後端 RC-LST-03 也是持有就算）"
      },
      {
        "id": "UI009-PAGE-02",
        "text": "頁籤：「所有案件」每個人都有；「我的佇列」給持有 REVIEWER 或 REREVIEWER 的人；「我管理的專案」給持有 HOSPITAL_MANAGER 而且沒有 SYSTEM_ADMIN 的人"
      },
      {
        "id": "UI009-PAGE-03",
        "text": "預設頁籤：持有 SYSTEM_ADMIN 是「所有案件」；否則持有 HOSPITAL_MANAGER 是「我管理的專案」；否則持有醫師角色是「我的佇列」；其他是「所有案件」"
      },
      {
        "id": "UI009-PAGE-04",
        "text": "網址的 tab 是登入者看不到的頁籤或不認得的值時，改用預設頁籤，網址的狀態不沿用"
      },
      {
        "id": "UI009-PAGE-05",
        "text": "沒有按狀態時交給查詢的條件：「我的佇列」是等我處理的；「我管理的專案」是狀態待分派；「所有案件」不篩選"
      },
      {
        "id": "UI009-PAGE-06",
        "text": "專案的篩選給持有 SYSTEM_ADMIN、HOSPITAL_MANAGER、AUDITOR 任何一個的人"
      },
      {
        "id": "UI009-PAGE-07",
        "text": "建立日期的篩選不給持有 SYSTEM_ADMIN 的人"
      },
      {
        "id": "UI009-PAGE-08",
        "text": "metadata 的提示只在 metadata 視角顯示。視角的標示：metadata 視角是「唯讀（metadata-only）」；否則持有 HOSPITAL_MANAGER 是「管理者視角」；否則持有醫師角色是「審查佇列」；其他是「查詢視角」"
      },
      {
        "id": "UI009-PAGE-09",
        "text": "表格的來源案件、病歷類型兩欄在 metadata 視角不顯示"
      },
      {
        "id": "UI009-PAGE-10",
        "text": "查詢失敗時訊息取代清單：403「無權限查看案件列表」；400 顯示後端回的訊息；其他（含連線失敗）「查詢失敗，請稍後再試」。不顯示表格，也不顯示「目前沒有案件」。頁籤與篩選照常，沒有另外的重試按鈕"
      },
      {
        "id": "UI009-PAGE-11",
        "text": "查詢還沒有回來時顯示「查詢中」，不顯示表格，也不顯示「目前沒有案件」；「目前沒有案件」只在查到零筆時顯示"
      }
    ],
    "rows": [
      {
        "roles": "HOSPITAL_MANAGER",
        "response": "FULL",
        "url_tab": null,
        "tabs": "所有案件/我管理的專案",
        "active_tab": "我管理的專案",
        "query": "status:SELECTED_PENDING_ASSIGNMENT",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "管理者視角",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "REVIEWER",
        "response": "FULL",
        "url_tab": null,
        "tabs": "我的佇列/所有案件",
        "active_tab": "我的佇列",
        "query": "awaiting",
        "project_filter": false,
        "created_filter": true,
        "notice": false,
        "mode": "審查佇列",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "REREVIEWER",
        "response": "FULL",
        "url_tab": null,
        "tabs": "我的佇列/所有案件",
        "active_tab": "我的佇列",
        "query": "awaiting",
        "project_filter": false,
        "created_filter": true,
        "notice": false,
        "mode": "審查佇列",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "REVIEWER+REREVIEWER",
        "response": "FULL",
        "url_tab": null,
        "tabs": "我的佇列/所有案件",
        "active_tab": "我的佇列",
        "query": "awaiting",
        "project_filter": false,
        "created_filter": true,
        "notice": false,
        "mode": "審查佇列",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "AUDITOR",
        "response": "FULL",
        "url_tab": null,
        "tabs": "所有案件",
        "active_tab": "所有案件",
        "query": "all",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "查詢視角",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "SYSTEM_ADMIN",
        "response": "METADATA_ONLY",
        "url_tab": null,
        "tabs": "所有案件",
        "active_tab": "所有案件",
        "query": "all",
        "project_filter": true,
        "created_filter": false,
        "notice": true,
        "mode": "唯讀（metadata-only）",
        "content_columns": false,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "HOSPITAL_MANAGER+REVIEWER",
        "response": "FULL",
        "url_tab": null,
        "tabs": "我的佇列/所有案件/我管理的專案",
        "active_tab": "我管理的專案",
        "query": "status:SELECTED_PENDING_ASSIGNMENT",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "管理者視角",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "HOSPITAL_MANAGER+AUDITOR",
        "response": "FULL",
        "url_tab": null,
        "tabs": "所有案件/我管理的專案",
        "active_tab": "我管理的專案",
        "query": "status:SELECTED_PENDING_ASSIGNMENT",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "管理者視角",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "AUDITOR+REVIEWER",
        "response": "FULL",
        "url_tab": null,
        "tabs": "我的佇列/所有案件",
        "active_tab": "我的佇列",
        "query": "awaiting",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "審查佇列",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "response": "METADATA_ONLY",
        "url_tab": null,
        "tabs": "所有案件",
        "active_tab": "所有案件",
        "query": "all",
        "project_filter": true,
        "created_filter": false,
        "notice": true,
        "mode": "唯讀（metadata-only）",
        "content_columns": false,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "AUDITOR+SYSTEM_ADMIN",
        "response": "METADATA_ONLY",
        "url_tab": null,
        "tabs": "所有案件",
        "active_tab": "所有案件",
        "query": "all",
        "project_filter": true,
        "created_filter": false,
        "notice": true,
        "mode": "唯讀（metadata-only）",
        "content_columns": false,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "REVIEWER+SYSTEM_ADMIN",
        "response": "METADATA_ONLY",
        "url_tab": null,
        "tabs": "我的佇列/所有案件",
        "active_tab": "所有案件",
        "query": "all",
        "project_filter": true,
        "created_filter": false,
        "notice": true,
        "mode": "唯讀（metadata-only）",
        "content_columns": false,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "SYSTEM_ADMIN",
        "response": "EMPTY",
        "url_tab": null,
        "tabs": "所有案件",
        "active_tab": "所有案件",
        "query": "all",
        "project_filter": true,
        "created_filter": false,
        "notice": true,
        "mode": "唯讀（metadata-only）",
        "content_columns": null,
        "empty_hint": true,
        "message": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "response": "FULL",
        "url_tab": "MY_QUEUE",
        "tabs": "所有案件/我管理的專案",
        "active_tab": "我管理的專案",
        "query": "status:SELECTED_PENDING_ASSIGNMENT",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "管理者視角",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "AUDITOR",
        "response": "FULL",
        "url_tab": "MY_QUEUE",
        "tabs": "所有案件",
        "active_tab": "所有案件",
        "query": "all",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "查詢視角",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "SYSTEM_ADMIN",
        "response": "METADATA_ONLY",
        "url_tab": "MY_QUEUE",
        "tabs": "所有案件",
        "active_tab": "所有案件",
        "query": "all",
        "project_filter": true,
        "created_filter": false,
        "notice": true,
        "mode": "唯讀（metadata-only）",
        "content_columns": false,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "REVIEWER",
        "response": "FULL",
        "url_tab": "MY_MANAGED_PROJECTS",
        "tabs": "我的佇列/所有案件",
        "active_tab": "我的佇列",
        "query": "awaiting",
        "project_filter": false,
        "created_filter": true,
        "notice": false,
        "mode": "審查佇列",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "REVIEWER",
        "response": "FULL",
        "url_tab": "BOGUS",
        "tabs": "我的佇列/所有案件",
        "active_tab": "我的佇列",
        "query": "awaiting",
        "project_filter": false,
        "created_filter": true,
        "notice": false,
        "mode": "審查佇列",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "response": "FULL",
        "url_tab": "ALL_CASES",
        "tabs": "所有案件/我管理的專案",
        "active_tab": "所有案件",
        "query": "all",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "管理者視角",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "REVIEWER",
        "response": "FULL",
        "url_tab": "ALL_CASES",
        "tabs": "我的佇列/所有案件",
        "active_tab": "所有案件",
        "query": "all",
        "project_filter": false,
        "created_filter": true,
        "notice": false,
        "mode": "審查佇列",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "HOSPITAL_MANAGER+REVIEWER",
        "response": "FULL",
        "url_tab": "MY_QUEUE",
        "tabs": "我的佇列/所有案件/我管理的專案",
        "active_tab": "我的佇列",
        "query": "awaiting",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "管理者視角",
        "content_columns": true,
        "empty_hint": false,
        "message": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "response": "ERR_403",
        "url_tab": null,
        "tabs": "所有案件/我管理的專案",
        "active_tab": "我管理的專案",
        "query": "status:SELECTED_PENDING_ASSIGNMENT",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "管理者視角",
        "content_columns": null,
        "empty_hint": false,
        "message": "無權限查看案件列表"
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "response": "ERR_400",
        "url_tab": null,
        "tabs": "所有案件/我管理的專案",
        "active_tab": "我管理的專案",
        "query": "status:SELECTED_PENDING_ASSIGNMENT",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "管理者視角",
        "content_columns": null,
        "empty_hint": false,
        "message": "status 不是合法的值"
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "response": "ERR_500",
        "url_tab": null,
        "tabs": "所有案件/我管理的專案",
        "active_tab": "我管理的專案",
        "query": "status:SELECTED_PENDING_ASSIGNMENT",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "管理者視角",
        "content_columns": null,
        "empty_hint": false,
        "message": "查詢失敗，請稍後再試"
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "response": "ERR_OFFLINE",
        "url_tab": null,
        "tabs": "所有案件/我管理的專案",
        "active_tab": "我管理的專案",
        "query": "status:SELECTED_PENDING_ASSIGNMENT",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "管理者視角",
        "content_columns": null,
        "empty_hint": false,
        "message": "查詢失敗，請稍後再試"
      },
      {
        "roles": "REVIEWER",
        "response": "ERR_500",
        "url_tab": null,
        "tabs": "我的佇列/所有案件",
        "active_tab": "我的佇列",
        "query": "awaiting",
        "project_filter": false,
        "created_filter": true,
        "notice": false,
        "mode": "審查佇列",
        "content_columns": null,
        "empty_hint": false,
        "message": "查詢失敗，請稍後再試"
      },
      {
        "roles": "SYSTEM_ADMIN",
        "response": "ERR_403",
        "url_tab": null,
        "tabs": "所有案件",
        "active_tab": "所有案件",
        "query": "all",
        "project_filter": true,
        "created_filter": false,
        "notice": true,
        "mode": "唯讀（metadata-only）",
        "content_columns": null,
        "empty_hint": false,
        "message": "無權限查看案件列表"
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "response": "PENDING",
        "url_tab": null,
        "tabs": "所有案件/我管理的專案",
        "active_tab": "我管理的專案",
        "query": "status:SELECTED_PENDING_ASSIGNMENT",
        "project_filter": true,
        "created_filter": true,
        "notice": false,
        "mode": "管理者視角",
        "content_columns": null,
        "empty_hint": false,
        "message": "查詢中"
      },
      {
        "roles": "SYSTEM_ADMIN",
        "response": "PENDING",
        "url_tab": null,
        "tabs": "所有案件",
        "active_tab": "所有案件",
        "query": "all",
        "project_filter": true,
        "created_filter": false,
        "notice": true,
        "mode": "唯讀（metadata-only）",
        "content_columns": null,
        "empty_hint": false,
        "message": "查詢中"
      }
    ]
  },
  "dashboard-page": {
    "page": "UI-015",
    "component": "report-dashboard-page",
    "rules": [
      {
        "id": "UI015-PAGE-01",
        "text": "院區欄位只給持有 SYSTEM_ADMIN 的人，不管還持有什麼角色"
      },
      {
        "id": "UI015-PAGE-02",
        "text": "持有 SYSTEM_ADMIN 的人才送院區條件；其他人即使表單裡留著院區也不送"
      },
      {
        "id": "UI015-PAGE-03",
        "text": "條件摘要的院區範圍：持有 SYSTEM_ADMIN 是所選的院區，沒有選是「全部院區」；其他人是「本院」"
      },
      {
        "id": "UI015-PAGE-04",
        "text": "登入脈絡已經解析而且持有 HOSPITAL_MANAGER、AUDITOR、SYSTEM_ADMIN 任何一個，進頁面才自動查詢、才載入專案清單；否則什麼都不送"
      }
    ],
    "rows": [
      {
        "roles": "HOSPITAL_MANAGER",
        "typed_hospital": null,
        "auto_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院"
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "typed_hospital": "H-9",
        "auto_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院"
      },
      {
        "roles": "AUDITOR",
        "typed_hospital": null,
        "auto_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院"
      },
      {
        "roles": "AUDITOR",
        "typed_hospital": "H-9",
        "auto_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院"
      },
      {
        "roles": "HOSPITAL_MANAGER+AUDITOR",
        "typed_hospital": null,
        "auto_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院"
      },
      {
        "roles": "REVIEWER+AUDITOR",
        "typed_hospital": "H-9",
        "auto_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院"
      },
      {
        "roles": "SYSTEM_ADMIN",
        "typed_hospital": null,
        "auto_query": true,
        "hospital_field": true,
        "sent_hospital": null,
        "scope": "全部院區"
      },
      {
        "roles": "SYSTEM_ADMIN",
        "typed_hospital": "H-9",
        "auto_query": true,
        "hospital_field": true,
        "sent_hospital": "H-9",
        "scope": "H-9"
      },
      {
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "typed_hospital": null,
        "auto_query": true,
        "hospital_field": true,
        "sent_hospital": null,
        "scope": "全部院區"
      },
      {
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "typed_hospital": "H-9",
        "auto_query": true,
        "hospital_field": true,
        "sent_hospital": "H-9",
        "scope": "H-9"
      },
      {
        "roles": "AUDITOR+SYSTEM_ADMIN",
        "typed_hospital": "H-9",
        "auto_query": true,
        "hospital_field": true,
        "sent_hospital": "H-9",
        "scope": "H-9"
      },
      {
        "roles": "REVIEWER+SYSTEM_ADMIN",
        "typed_hospital": null,
        "auto_query": true,
        "hospital_field": true,
        "sent_hospital": null,
        "scope": "全部院區"
      },
      {
        "roles": "REVIEWER",
        "typed_hospital": null,
        "auto_query": false,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": null
      },
      {
        "roles": "none",
        "typed_hospital": null,
        "auto_query": false,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": null
      }
    ]
  },
  "export-page": {
    "page": "UI-017",
    "component": "report-export-page",
    "rules": [
      {
        "id": "UI017-PAGE-01",
        "text": "院區欄位只給持有 SYSTEM_ADMIN 的人，不管還持有什麼角色"
      },
      {
        "id": "UI017-PAGE-02",
        "text": "持有 SYSTEM_ADMIN 的人才送院區條件，查詢與下載都是；其他人即使表單裡留著院區也不送"
      },
      {
        "id": "UI017-PAGE-03",
        "text": "條件摘要的院區範圍：持有 SYSTEM_ADMIN 是所選的院區；其他人是「本院」"
      },
      {
        "id": "UI017-PAGE-04",
        "text": "表格與 CSV 的欄位依回應的形狀決定，不依角色：只要有一列是 metadata 形狀，就沒有「專案」「初審分數」「最終分數」三欄"
      },
      {
        "id": "UI017-PAGE-05",
        "text": "maskedFields 列出的分數在表格與 CSV 都顯示「已遮罩」，不是 0、空白或「—」"
      },
      {
        "id": "UI017-PAGE-06",
        "text": "登入脈絡已經解析而且持有 HOSPITAL_MANAGER、AUDITOR、SYSTEM_ADMIN 任何一個，才載入專案清單、查詢與下載才可以按；否則什麼都不送"
      }
    ],
    "rows": [
      {
        "roles": "HOSPITAL_MANAGER",
        "response": "FULL",
        "can_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院",
        "columns": "full",
        "scores": "value"
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "response": "MASKED",
        "can_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院",
        "columns": "full",
        "scores": "masked"
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "response": "EMPTY",
        "can_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院",
        "columns": null,
        "scores": null
      },
      {
        "roles": "HOSPITAL_MANAGER",
        "response": "MIXED",
        "can_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院",
        "columns": "metadata",
        "scores": null
      },
      {
        "roles": "AUDITOR",
        "response": "FULL",
        "can_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院",
        "columns": "full",
        "scores": "value"
      },
      {
        "roles": "AUDITOR",
        "response": "MASKED",
        "can_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院",
        "columns": "full",
        "scores": "masked"
      },
      {
        "roles": "AUDITOR",
        "response": "METADATA",
        "can_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院",
        "columns": "metadata",
        "scores": null
      },
      {
        "roles": "HOSPITAL_MANAGER+AUDITOR",
        "response": "FULL",
        "can_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院",
        "columns": "full",
        "scores": "value"
      },
      {
        "roles": "REVIEWER+AUDITOR",
        "response": "MASKED",
        "can_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院",
        "columns": "full",
        "scores": "masked"
      },
      {
        "roles": "REREVIEWER+AUDITOR",
        "response": "MASKED",
        "can_query": true,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": "本院",
        "columns": "full",
        "scores": "masked"
      },
      {
        "roles": "SYSTEM_ADMIN",
        "response": "METADATA",
        "can_query": true,
        "hospital_field": true,
        "sent_hospital": "H-9",
        "scope": "H-9",
        "columns": "metadata",
        "scores": null
      },
      {
        "roles": "SYSTEM_ADMIN",
        "response": "EMPTY",
        "can_query": true,
        "hospital_field": true,
        "sent_hospital": "H-9",
        "scope": "H-9",
        "columns": null,
        "scores": null
      },
      {
        "roles": "SYSTEM_ADMIN",
        "response": "FULL",
        "can_query": true,
        "hospital_field": true,
        "sent_hospital": "H-9",
        "scope": "H-9",
        "columns": "full",
        "scores": "value"
      },
      {
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "response": "METADATA",
        "can_query": true,
        "hospital_field": true,
        "sent_hospital": "H-9",
        "scope": "H-9",
        "columns": "metadata",
        "scores": null
      },
      {
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "response": "MASKED",
        "can_query": true,
        "hospital_field": true,
        "sent_hospital": "H-9",
        "scope": "H-9",
        "columns": "full",
        "scores": "masked"
      },
      {
        "roles": "AUDITOR+SYSTEM_ADMIN",
        "response": "MIXED",
        "can_query": true,
        "hospital_field": true,
        "sent_hospital": "H-9",
        "scope": "H-9",
        "columns": "metadata",
        "scores": null
      },
      {
        "roles": "REVIEWER+SYSTEM_ADMIN",
        "response": "METADATA",
        "can_query": true,
        "hospital_field": true,
        "sent_hospital": "H-9",
        "scope": "H-9",
        "columns": "metadata",
        "scores": null
      },
      {
        "roles": "REVIEWER",
        "response": "FULL",
        "can_query": false,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": null,
        "columns": null,
        "scores": null
      },
      {
        "roles": "none",
        "response": "FULL",
        "can_query": false,
        "hospital_field": false,
        "sent_hospital": null,
        "scope": null,
        "columns": null,
        "scores": null
      }
    ]
  },
  "identity-change": {
    "page": "SHARED",
    "component": "identity-change",
    "rules": [
      {
        "id": "IDENTITY-01",
        "text": "使用者、院區、目前角色、持有的角色，任何一樣不同就是身分改變。持有的角色只是順序不同、只有顯示名稱不同、登入脈絡重送一次一樣的內容，都不算"
      },
      {
        "id": "IDENTITY-02",
        "text": "UI-006、UI-007、UI-010、UI-011、UI-012、UI-013、UI-014：頁面開著時身分改變，頁面整個重新建立、從頭讀一次資料。上一個身分讀到的內容與還沒有存的輸入不留在畫面上，不詢問"
      },
      {
        "id": "IDENTITY-03",
        "text": "UI-009、UI-015：頁面開著時身分改變，頁面留著、照新的身分重新查詢一次"
      },
      {
        "id": "IDENTITY-04",
        "text": "身分沒有改變時不重新建立、不重新讀取"
      }
    ],
    "rows": [
      {
        "page": "UI-010",
        "change": "user",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-010",
        "change": "hospital",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-010",
        "change": "current_role",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-010",
        "change": "roles",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-010",
        "change": "roles_order",
        "new_page": false,
        "reads": 1
      },
      {
        "page": "UI-010",
        "change": "user_name",
        "new_page": false,
        "reads": 1
      },
      {
        "page": "UI-010",
        "change": "same",
        "new_page": false,
        "reads": 1
      },
      {
        "page": "UI-006",
        "change": "current_role",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-006",
        "change": "hospital",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-006",
        "change": "user_name",
        "new_page": false,
        "reads": 1
      },
      {
        "page": "UI-007",
        "change": "current_role",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-007",
        "change": "hospital",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-007",
        "change": "user_name",
        "new_page": false,
        "reads": 1
      },
      {
        "page": "UI-011",
        "change": "current_role",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-011",
        "change": "hospital",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-011",
        "change": "user_name",
        "new_page": false,
        "reads": 1
      },
      {
        "page": "UI-012",
        "change": "current_role",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-012",
        "change": "hospital",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-012",
        "change": "user_name",
        "new_page": false,
        "reads": 1
      },
      {
        "page": "UI-013",
        "change": "current_role",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-013",
        "change": "hospital",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-013",
        "change": "user_name",
        "new_page": false,
        "reads": 1
      },
      {
        "page": "UI-014",
        "change": "current_role",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-014",
        "change": "hospital",
        "new_page": true,
        "reads": 2
      },
      {
        "page": "UI-014",
        "change": "user_name",
        "new_page": false,
        "reads": 1
      },
      {
        "page": "UI-009",
        "change": "current_role",
        "new_page": false,
        "reads": 2
      },
      {
        "page": "UI-009",
        "change": "hospital",
        "new_page": false,
        "reads": 2
      },
      {
        "page": "UI-009",
        "change": "user_name",
        "new_page": false,
        "reads": 1
      },
      {
        "page": "UI-015",
        "change": "current_role",
        "new_page": false,
        "reads": 2
      },
      {
        "page": "UI-015",
        "change": "hospital",
        "new_page": false,
        "reads": 2
      },
      {
        "page": "UI-015",
        "change": "user_name",
        "new_page": false,
        "reads": 1
      }
    ]
  },
  "initial-review-page": {
    "page": "UI-012",
    "component": "initial-review-page",
    "rules": [
      {
        "id": "UI012-PAGE-01",
        "text": "案件詳情載入失敗時顯示提示，不顯示表單與操作列"
      },
      {
        "id": "UI012-PAGE-02",
        "text": "案件是 CLOSED 或 CANCELLED 時一律唯讀，不論後端的作業脈絡怎麼說"
      },
      {
        "id": "UI012-PAGE-03",
        "text": "後端的作業脈絡是 READONLY_BLOCKED 時唯讀，顯示不可作業的提示；唯讀時沒有操作列，作答與評語都鎖住"
      },
      {
        "id": "UI012-PAGE-04",
        "text": "新作業：只有「開始初審」一個按鈕，作答與評語都鎖住；載入中、沒有作業脈絡時也是新作業，按鈕不能按"
      },
      {
        "id": "UI012-PAGE-05",
        "text": "草稿：「保存草稿」與「提交」；修正：「固定初審」與「提交修正」；作答與評語可以改"
      },
      {
        "id": "UI012-PAGE-06",
        "text": "每一個按鈕要後端的 allowedActions 有對應的動作才能按；blocked 是 true 或有 blockedReason 時全部不能按"
      },
      {
        "id": "UI012-PAGE-07",
        "text": "提交另外要必答題都答了、題目有載入；題目載入失敗時也不能保存"
      }
    ],
    "rows": [
      {
        "load": "ok",
        "case_status": "PENDING_INITIAL_REVIEW",
        "page_mode": "NEW",
        "blocked_reason": null,
        "blocked": false,
        "actions": "start",
        "sheet": "ok",
        "own": false,
        "banner": false,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": "start",
        "enabled": "start"
      },
      {
        "load": "ok",
        "case_status": "PENDING_INITIAL_REVIEW",
        "page_mode": "NEW",
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": false,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": "start",
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_IN_PROGRESS",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": null,
        "blocked": false,
        "actions": "save+submit",
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "save+submit",
        "enabled": "save+submit"
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_IN_PROGRESS",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": null,
        "blocked": false,
        "actions": "save",
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "save+submit",
        "enabled": "save"
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_IN_PROGRESS",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "save+submit",
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_IN_PROGRESS",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": null,
        "blocked": false,
        "actions": "save+submit",
        "sheet": "required_missing",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "save+submit",
        "enabled": "save"
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_IN_PROGRESS",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": null,
        "blocked": false,
        "actions": "save+submit",
        "sheet": "failed",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "none",
        "comment": "editable",
        "buttons": "save+submit",
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_COMPLETED",
        "page_mode": "REVISION",
        "blocked_reason": null,
        "blocked": false,
        "actions": "revise+fix",
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "fix+revise",
        "enabled": "fix+revise"
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_COMPLETED",
        "page_mode": "REVISION",
        "blocked_reason": null,
        "blocked": false,
        "actions": "revise",
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "fix+revise",
        "enabled": "revise"
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_COMPLETED",
        "page_mode": "REVISION",
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "fix+revise",
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_IN_PROGRESS",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "ROLE_DENIED",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_IN_PROGRESS",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "NOT_ASSIGNED_REVIEWER",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "CLOSED",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "CASE_ALREADY_CLOSED",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "CANCELLED",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "CASE_ALREADY_CANCELLED",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "PENDING_REREVIEW",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "INITIAL_REVIEW_FIXED",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "CASE_NOT_IN_INITIAL_REVIEW_STAGE",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "CLOSED",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "CASE_ALREADY_CLOSED",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": true,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "CLOSED",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": null,
        "blocked": false,
        "actions": "save+submit",
        "sheet": "ok",
        "own": true,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "CANCELLED",
        "page_mode": "REVISION",
        "blocked_reason": null,
        "blocked": false,
        "actions": "revise+fix",
        "sheet": "ok",
        "own": true,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_COMPLETED",
        "page_mode": "REVISION",
        "blocked_reason": null,
        "blocked": true,
        "actions": "revise+fix",
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "fix+revise",
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_IN_PROGRESS",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": "ROLE_DENIED",
        "blocked": false,
        "actions": "save+submit",
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "save+submit",
        "enabled": null
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_IN_PROGRESS",
        "page_mode": null,
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": false,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": "start",
        "enabled": null
      },
      {
        "load": "forbidden",
        "case_status": null,
        "page_mode": null,
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": false,
        "answers": "none",
        "comment": null,
        "buttons": null,
        "enabled": null
      },
      {
        "load": "not_found",
        "case_status": null,
        "page_mode": null,
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": false,
        "answers": "none",
        "comment": null,
        "buttons": null,
        "enabled": null
      },
      {
        "load": "failed",
        "case_status": null,
        "page_mode": null,
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": false,
        "answers": "none",
        "comment": null,
        "buttons": null,
        "enabled": null
      },
      {
        "load": "pending",
        "case_status": null,
        "page_mode": null,
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": false,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": "start",
        "enabled": null
      }
    ]
  },
  "list-paging": {
    "page": "SHARED",
    "component": "list-paging",
    "rules": [
      {
        "id": "LISTPAGE-01",
        "text": "清單下方的換頁列：「共 n 筆」「上一頁」「第 x / y 頁」「下一頁」。第一頁時「上一頁」不能按，最後一頁時「下一頁」不能按。只有一頁時只顯示「共 n 筆」；零筆時整列不顯示"
      },
      {
        "id": "LISTPAGE-02",
        "text": "頁碼放在網址的 page，從 0 起算（與後端相同），第一頁時不帶這個參數；畫面上的頁碼從 1 起算。按「上一頁」「下一頁」是改網址的 page，頁面照網址重查"
      },
      {
        "id": "LISTPAGE-03",
        "text": "網址的 page 不是 0 以上的整數時當成第一頁，不送給後端"
      },
      {
        "id": "LISTPAGE-04",
        "text": "網址的頁碼超過最後一頁（後端回總筆數大於 0、這一頁 0 筆）時，頁面把網址的 page 改成最後一頁再查一次，使用者看到最後一頁；不可以顯示成沒有資料。總筆數是 0 時就是沒有資料，不改網址"
      },
      {
        "id": "LISTPAGE-05",
        "text": "換條件時回到第一頁（把網址的 page 拿掉）。UI-009 是換頁籤、按狀態、清除批次的篩選（專案與兩個日期原本就會）；UI-007 是換頁籤、按「查詢」、按「重置」。頁面開著時身分改變也回到第一頁"
      },
      {
        "id": "LISTPAGE-06",
        "text": "重查時只認最後一次請求：前一次的回應晚到（成功或失敗），畫面不變"
      },
      {
        "id": "LISTPAGE-07",
        "text": "身分改變之後再換條件，只查一次（UI-007 被重新建立之後，舊的那一份不再聽網址）"
      },
      {
        "id": "LISTPAGE-08",
        "text": "每頁固定 20 筆，畫面不提供選擇；網址的 size 不採用"
      },
      {
        "id": "LISTPAGE-09",
        "text": "查詢中、查詢失敗時不顯示換頁列"
      }
    ],
    "rows": [
      {
        "page": "UI-009",
        "url_page": null,
        "total": 45,
        "action": "none",
        "query_pages": "0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": "1",
        "total": 45,
        "action": "none",
        "query_pages": "1",
        "shows": "rows",
        "pager": "共 45 筆｜第 2 / 3 頁",
        "prev": true,
        "next": true,
        "url_page_after": "1"
      },
      {
        "page": "UI-009",
        "url_page": "2",
        "total": 45,
        "action": "none",
        "query_pages": "2",
        "shows": "rows",
        "pager": "共 45 筆｜第 3 / 3 頁",
        "prev": true,
        "next": false,
        "url_page_after": "2"
      },
      {
        "page": "UI-009",
        "url_page": null,
        "total": 20,
        "action": "none",
        "query_pages": "0",
        "shows": "rows",
        "pager": "共 20 筆",
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": null,
        "total": 21,
        "action": "none",
        "query_pages": "0",
        "shows": "rows",
        "pager": "共 21 筆｜第 1 / 2 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": null,
        "total": 0,
        "action": "none",
        "query_pages": "0",
        "shows": "empty",
        "pager": null,
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": null,
        "total": 45,
        "action": "next",
        "query_pages": "0/1",
        "shows": "rows",
        "pager": "共 45 筆｜第 2 / 3 頁",
        "prev": true,
        "next": true,
        "url_page_after": "1"
      },
      {
        "page": "UI-009",
        "url_page": "1",
        "total": 45,
        "action": "prev",
        "query_pages": "1/0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": "1",
        "total": 45,
        "action": "next",
        "query_pages": "1/2",
        "shows": "rows",
        "pager": "共 45 筆｜第 3 / 3 頁",
        "prev": true,
        "next": false,
        "url_page_after": "2"
      },
      {
        "page": "UI-007",
        "url_page": null,
        "total": 45,
        "action": "none",
        "query_pages": "0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-007",
        "url_page": "1",
        "total": 45,
        "action": "none",
        "query_pages": "1",
        "shows": "rows",
        "pager": "共 45 筆｜第 2 / 3 頁",
        "prev": true,
        "next": true,
        "url_page_after": "1"
      },
      {
        "page": "UI-007",
        "url_page": "2",
        "total": 45,
        "action": "none",
        "query_pages": "2",
        "shows": "rows",
        "pager": "共 45 筆｜第 3 / 3 頁",
        "prev": true,
        "next": false,
        "url_page_after": "2"
      },
      {
        "page": "UI-007",
        "url_page": null,
        "total": 20,
        "action": "none",
        "query_pages": "0",
        "shows": "rows",
        "pager": "共 20 筆",
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-007",
        "url_page": null,
        "total": 0,
        "action": "none",
        "query_pages": "0",
        "shows": "empty",
        "pager": null,
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-007",
        "url_page": null,
        "total": 45,
        "action": "next",
        "query_pages": "0/1",
        "shows": "rows",
        "pager": "共 45 筆｜第 2 / 3 頁",
        "prev": true,
        "next": true,
        "url_page_after": "1"
      },
      {
        "page": "UI-007",
        "url_page": "1",
        "total": 45,
        "action": "prev",
        "query_pages": "1/0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": "abc",
        "total": 45,
        "action": "none",
        "query_pages": "0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": "abc"
      },
      {
        "page": "UI-009",
        "url_page": "-1",
        "total": 45,
        "action": "none",
        "query_pages": "0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": "-1"
      },
      {
        "page": "UI-009",
        "url_page": "1.5",
        "total": 45,
        "action": "none",
        "query_pages": "0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": "1.5"
      },
      {
        "page": "UI-007",
        "url_page": "abc",
        "total": 45,
        "action": "none",
        "query_pages": "0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": "abc"
      },
      {
        "page": "UI-007",
        "url_page": "-1",
        "total": 45,
        "action": "none",
        "query_pages": "0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": "-1"
      },
      {
        "page": "UI-009",
        "url_page": "7",
        "total": 45,
        "action": "none",
        "query_pages": "7/2",
        "shows": "rows",
        "pager": "共 45 筆｜第 3 / 3 頁",
        "prev": true,
        "next": false,
        "url_page_after": "2"
      },
      {
        "page": "UI-009",
        "url_page": "7",
        "total": 5,
        "action": "none",
        "query_pages": "7/0",
        "shows": "rows",
        "pager": "共 5 筆",
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": "7",
        "total": 0,
        "action": "none",
        "query_pages": "7",
        "shows": "empty",
        "pager": null,
        "prev": null,
        "next": null,
        "url_page_after": "7"
      },
      {
        "page": "UI-007",
        "url_page": "7",
        "total": 45,
        "action": "none",
        "query_pages": "7/2",
        "shows": "rows",
        "pager": "共 45 筆｜第 3 / 3 頁",
        "prev": true,
        "next": false,
        "url_page_after": "2"
      },
      {
        "page": "UI-007",
        "url_page": "7",
        "total": 0,
        "action": "none",
        "query_pages": "7",
        "shows": "empty",
        "pager": null,
        "prev": null,
        "next": null,
        "url_page_after": "7"
      },
      {
        "page": "UI-009",
        "url_page": "2",
        "total": 45,
        "action": "tab",
        "query_pages": "2/0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": "2",
        "total": 45,
        "action": "status",
        "query_pages": "2/0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": "2",
        "total": 45,
        "action": "clear_batch",
        "query_pages": "2/0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": "2",
        "total": 45,
        "action": "identity",
        "query_pages": "2/0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-007",
        "url_page": "2",
        "total": 45,
        "action": "tab",
        "query_pages": "2/0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-007",
        "url_page": "2",
        "total": 45,
        "action": "search",
        "query_pages": "2/0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-007",
        "url_page": "2",
        "total": 45,
        "action": "reset",
        "query_pages": "2/0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-007",
        "url_page": "2",
        "total": 45,
        "action": "identity",
        "query_pages": "2/0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": null,
        "total": 3,
        "action": "stale_ok",
        "query_pages": "0/0",
        "shows": "rows",
        "pager": "共 3 筆",
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": null,
        "total": 3,
        "action": "stale_fail",
        "query_pages": "0/0",
        "shows": "rows",
        "pager": "共 3 筆",
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-007",
        "url_page": null,
        "total": 3,
        "action": "stale_ok",
        "query_pages": "0/0",
        "shows": "rows",
        "pager": "共 3 筆",
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-007",
        "url_page": null,
        "total": 3,
        "action": "stale_fail",
        "query_pages": "0/0",
        "shows": "rows",
        "pager": "共 3 筆",
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": null,
        "total": 45,
        "action": "identity_then_tab",
        "query_pages": "0/0/0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-007",
        "url_page": null,
        "total": 45,
        "action": "identity_then_tab",
        "query_pages": "0/0/0",
        "shows": "rows",
        "pager": "共 45 筆｜第 1 / 3 頁",
        "prev": false,
        "next": true,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": null,
        "total": 45,
        "action": "pending",
        "query_pages": "0",
        "shows": "loading",
        "pager": null,
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": null,
        "total": 45,
        "action": "fail",
        "query_pages": "0",
        "shows": "error",
        "pager": null,
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-007",
        "url_page": null,
        "total": 45,
        "action": "pending",
        "query_pages": "0",
        "shows": "loading",
        "pager": null,
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-007",
        "url_page": null,
        "total": 45,
        "action": "fail",
        "query_pages": "0",
        "shows": "error",
        "pager": null,
        "prev": null,
        "next": null,
        "url_page_after": null
      },
      {
        "page": "UI-009",
        "url_page": null,
        "total": 45,
        "action": "next_pending",
        "query_pages": "0/1",
        "shows": "loading",
        "pager": null,
        "prev": null,
        "next": null,
        "url_page_after": "1"
      },
      {
        "page": "UI-009",
        "url_page": null,
        "total": 45,
        "action": "next_fail",
        "query_pages": "0/1",
        "shows": "error",
        "pager": null,
        "prev": null,
        "next": null,
        "url_page_after": "1"
      },
      {
        "page": "UI-007",
        "url_page": null,
        "total": 45,
        "action": "next_pending",
        "query_pages": "0/1",
        "shows": "loading",
        "pager": null,
        "prev": null,
        "next": null,
        "url_page_after": "1"
      },
      {
        "page": "UI-007",
        "url_page": null,
        "total": 45,
        "action": "next_fail",
        "query_pages": "0/1",
        "shows": "error",
        "pager": null,
        "prev": null,
        "next": null,
        "url_page_after": "1"
      }
    ]
  },
  "rereview-page": {
    "page": "UI-013",
    "component": "rereview-page",
    "rules": [
      {
        "id": "UI013-PAGE-01",
        "text": "案件詳情載入失敗時顯示提示，不顯示表單與操作列，也不顯示初審摘要參照"
      },
      {
        "id": "UI013-PAGE-02",
        "text": "案件是 CLOSED 或 CANCELLED 時一律唯讀，不論後端的作業脈絡怎麼說"
      },
      {
        "id": "UI013-PAGE-03",
        "text": "後端的作業脈絡是 READONLY_BLOCKED 時唯讀，顯示不可作業的提示；唯讀時沒有操作列，作答與評語都鎖住"
      },
      {
        "id": "UI013-PAGE-04",
        "text": "新作業：只有「開始複審」一個按鈕，作答與評語都鎖住；載入中、沒有作業脈絡時也是新作業，按鈕不能按"
      },
      {
        "id": "UI013-PAGE-05",
        "text": "草稿：「保存草稿」與「提交」；修正：「結案」與「提交修正」；作答與評語可以改"
      },
      {
        "id": "UI013-PAGE-06",
        "text": "每一個按鈕要後端的 allowedActions 有對應的動作才能按；blocked 是 true 或有 blockedReason 時全部不能按"
      },
      {
        "id": "UI013-PAGE-07",
        "text": "提交另外要必答題都答了、題目有載入；題目載入失敗時也不能保存"
      },
      {
        "id": "UI013-PAGE-08",
        "text": "初審摘要參照只在案件詳情載入成功之後顯示；畫面上任何地方都不顯示初審的分數、作答、評語"
      },
      {
        "id": "UI013-PAGE-09",
        "text": "草稿總分只在草稿模式顯示"
      }
    ],
    "rows": [
      {
        "load": "ok",
        "case_status": "PENDING_REREVIEW",
        "page_mode": "NEW",
        "blocked_reason": null,
        "blocked": false,
        "actions": "start",
        "sheet": "ok",
        "own": false,
        "banner": false,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": "start",
        "enabled": "start",
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "PENDING_REREVIEW",
        "page_mode": "NEW",
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": false,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": "start",
        "enabled": null,
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": null,
        "blocked": false,
        "actions": "save+submit",
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "save+submit",
        "enabled": "save+submit",
        "initial_ref": true,
        "draft_total": true
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": null,
        "blocked": false,
        "actions": "save",
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "save+submit",
        "enabled": "save",
        "initial_ref": true,
        "draft_total": true
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "save+submit",
        "enabled": null,
        "initial_ref": true,
        "draft_total": true
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": null,
        "blocked": false,
        "actions": "save+submit",
        "sheet": "required_missing",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "save+submit",
        "enabled": "save",
        "initial_ref": true,
        "draft_total": true
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": null,
        "blocked": false,
        "actions": "save+submit",
        "sheet": "failed",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "none",
        "comment": "editable",
        "buttons": "save+submit",
        "enabled": null,
        "initial_ref": true,
        "draft_total": true
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "REVISION",
        "blocked_reason": null,
        "blocked": false,
        "actions": "revise+close",
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "close+revise",
        "enabled": "close+revise",
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "REVISION",
        "blocked_reason": null,
        "blocked": false,
        "actions": "revise",
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "close+revise",
        "enabled": "revise",
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "REVISION",
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "close+revise",
        "enabled": null,
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "ROLE_DENIED",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null,
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "NOT_ASSIGNED_REREVIEWER",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null,
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "CLOSED",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "CASE_ALREADY_CLOSED",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null,
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "CANCELLED",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "CASE_ALREADY_CANCELLED",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null,
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "INITIAL_REVIEW_COMPLETED",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "CASE_NOT_IN_REREVIEW_STAGE",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null,
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "CLOSED",
        "page_mode": "READONLY_BLOCKED",
        "blocked_reason": "CASE_ALREADY_CLOSED",
        "blocked": true,
        "actions": null,
        "sheet": "ok",
        "own": true,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null,
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "CLOSED",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": null,
        "blocked": false,
        "actions": "save+submit",
        "sheet": "ok",
        "own": true,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null,
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "CANCELLED",
        "page_mode": "REVISION",
        "blocked_reason": null,
        "blocked": false,
        "actions": "revise+close",
        "sheet": "ok",
        "own": true,
        "banner": true,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": null,
        "enabled": null,
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "REVISION",
        "blocked_reason": null,
        "blocked": true,
        "actions": "revise+close",
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "close+revise",
        "enabled": null,
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": "EDIT_DRAFT",
        "blocked_reason": "ROLE_DENIED",
        "blocked": false,
        "actions": "save+submit",
        "sheet": "ok",
        "own": true,
        "banner": false,
        "form": true,
        "answers": "editable",
        "comment": "editable",
        "buttons": "save+submit",
        "enabled": null,
        "initial_ref": true,
        "draft_total": true
      },
      {
        "load": "ok",
        "case_status": "REREVIEW_IN_PROGRESS",
        "page_mode": null,
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": false,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": "start",
        "enabled": null,
        "initial_ref": true,
        "draft_total": false
      },
      {
        "load": "forbidden",
        "case_status": null,
        "page_mode": null,
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": false,
        "answers": "none",
        "comment": null,
        "buttons": null,
        "enabled": null,
        "initial_ref": false,
        "draft_total": false
      },
      {
        "load": "not_found",
        "case_status": null,
        "page_mode": null,
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": false,
        "answers": "none",
        "comment": null,
        "buttons": null,
        "enabled": null,
        "initial_ref": false,
        "draft_total": false
      },
      {
        "load": "failed",
        "case_status": null,
        "page_mode": null,
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": true,
        "form": false,
        "answers": "none",
        "comment": null,
        "buttons": null,
        "enabled": null,
        "initial_ref": false,
        "draft_total": false
      },
      {
        "load": "pending",
        "case_status": null,
        "page_mode": null,
        "blocked_reason": null,
        "blocked": false,
        "actions": null,
        "sheet": "ok",
        "own": false,
        "banner": false,
        "form": true,
        "answers": "locked",
        "comment": "locked",
        "buttons": "start",
        "enabled": null,
        "initial_ref": false,
        "draft_total": false
      }
    ]
  },
  "revision-history-page": {
    "page": "UI-014",
    "component": "revision-history-page",
    "rules": [
      {
        "id": "UI014-PAGE-01",
        "text": "案件詳情是 metadata 形狀時，頁首顯示 metadata 的提示，差異摘要區顯示「不適用」、不顯示差異；完整形狀時兩者都沒有"
      },
      {
        "id": "UI014-PAGE-02",
        "text": "案件是 CLOSED 或 CANCELLED 時顯示終止狀態的提示，不論是不是 metadata 形狀；其他狀態不顯示"
      },
      {
        "id": "UI014-PAGE-03",
        "text": "預設的頁籤：網址有合法的 stageTab 就用它；否則後端這次採用的身分是 REVIEWER 用「僅初審」、REREVIEWER 用「僅複審」，其他身分與 metadata 形狀用「全部」"
      },
      {
        "id": "UI014-PAGE-04",
        "text": "時間軸依頁籤只列對應階段的提交；對任何人都不顯示分數與評語"
      },
      {
        "id": "UI014-PAGE-05",
        "text": "讀到資料與讀取中，本頁除了三個頁籤之外沒有任何按鈕或連結（沒有修正的入口）；讀取失敗時只有「返回案件詳情」"
      },
      {
        "id": "UI014-PAGE-06",
        "text": "「沒有 revision 記錄」的提示只在讀到資料、而且沒有任何提交時顯示；讀取中與讀取失敗時不顯示"
      },
      {
        "id": "UI014-PAGE-07",
        "text": "讀取失敗時只顯示頁首、一句訊息與「返回案件詳情」（導到 /cases/:caseId），不顯示頁籤、時間軸與差異摘要區；訊息依 HTTP 狀態碼分三種：403「無權限查看此案件的修訂歷程」、404「案件不存在」、其他（含連線失敗）「修訂歷程載入失敗」"
      }
    ],
    "rows": [
      {
        "load": "ok",
        "shape": "FULL",
        "case_status": "REREVIEW_IN_PROGRESS",
        "actor_role": "HOSPITAL_MANAGER",
        "tab_param": null,
        "banner": false,
        "metadata_notice": false,
        "tab": "ALL",
        "rows": 3,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "FULL",
        "case_status": "REREVIEW_IN_PROGRESS",
        "actor_role": "AUDITOR",
        "tab_param": null,
        "banner": false,
        "metadata_notice": false,
        "tab": "ALL",
        "rows": 3,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "FULL",
        "case_status": "REREVIEW_IN_PROGRESS",
        "actor_role": "REVIEWER",
        "tab_param": null,
        "banner": false,
        "metadata_notice": false,
        "tab": "INITIAL_ONLY",
        "rows": 2,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "FULL",
        "case_status": "REREVIEW_IN_PROGRESS",
        "actor_role": "REREVIEWER",
        "tab_param": null,
        "banner": false,
        "metadata_notice": false,
        "tab": "REREVIEW_ONLY",
        "rows": 1,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "METADATA",
        "case_status": "REREVIEW_IN_PROGRESS",
        "actor_role": null,
        "tab_param": null,
        "banner": false,
        "metadata_notice": true,
        "tab": "ALL",
        "rows": 3,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "FULL",
        "case_status": "CLOSED",
        "actor_role": "HOSPITAL_MANAGER",
        "tab_param": null,
        "banner": true,
        "metadata_notice": false,
        "tab": "ALL",
        "rows": 3,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "FULL",
        "case_status": "CLOSED",
        "actor_role": "REREVIEWER",
        "tab_param": null,
        "banner": true,
        "metadata_notice": false,
        "tab": "REREVIEW_ONLY",
        "rows": 1,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "FULL",
        "case_status": "CANCELLED",
        "actor_role": "AUDITOR",
        "tab_param": null,
        "banner": true,
        "metadata_notice": false,
        "tab": "ALL",
        "rows": 3,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "FULL",
        "case_status": "CANCELLED",
        "actor_role": "REVIEWER",
        "tab_param": null,
        "banner": true,
        "metadata_notice": false,
        "tab": "INITIAL_ONLY",
        "rows": 2,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "METADATA",
        "case_status": "CLOSED",
        "actor_role": null,
        "tab_param": null,
        "banner": true,
        "metadata_notice": true,
        "tab": "ALL",
        "rows": 3,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "METADATA",
        "case_status": "CANCELLED",
        "actor_role": null,
        "tab_param": null,
        "banner": true,
        "metadata_notice": true,
        "tab": "ALL",
        "rows": 3,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "FULL",
        "case_status": "REREVIEW_IN_PROGRESS",
        "actor_role": "REREVIEWER",
        "tab_param": "ALL",
        "banner": false,
        "metadata_notice": false,
        "tab": "ALL",
        "rows": 3,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "FULL",
        "case_status": "REREVIEW_IN_PROGRESS",
        "actor_role": "REREVIEWER",
        "tab_param": "INITIAL_ONLY",
        "banner": false,
        "metadata_notice": false,
        "tab": "INITIAL_ONLY",
        "rows": 2,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "ok",
        "shape": "FULL",
        "case_status": "REREVIEW_IN_PROGRESS",
        "actor_role": "REVIEWER",
        "tab_param": "XX",
        "banner": false,
        "metadata_notice": false,
        "tab": "INITIAL_ONLY",
        "rows": 2,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "empty",
        "shape": "FULL",
        "case_status": "ASSIGNED",
        "actor_role": "HOSPITAL_MANAGER",
        "tab_param": null,
        "banner": false,
        "metadata_notice": false,
        "tab": "ALL",
        "rows": 0,
        "empty_hint": true,
        "message": null,
        "buttons": "tabs"
      },
      {
        "load": "forbidden",
        "shape": null,
        "case_status": null,
        "actor_role": null,
        "tab_param": null,
        "banner": false,
        "metadata_notice": false,
        "tab": null,
        "rows": 0,
        "empty_hint": false,
        "message": "無權限查看此案件的修訂歷程",
        "buttons": "back"
      },
      {
        "load": "not_found",
        "shape": null,
        "case_status": null,
        "actor_role": null,
        "tab_param": null,
        "banner": false,
        "metadata_notice": false,
        "tab": null,
        "rows": 0,
        "empty_hint": false,
        "message": "案件不存在",
        "buttons": "back"
      },
      {
        "load": "failed",
        "shape": null,
        "case_status": null,
        "actor_role": null,
        "tab_param": null,
        "banner": false,
        "metadata_notice": false,
        "tab": null,
        "rows": 0,
        "empty_hint": false,
        "message": "修訂歷程載入失敗",
        "buttons": "back"
      },
      {
        "load": "offline",
        "shape": null,
        "case_status": null,
        "actor_role": null,
        "tab_param": null,
        "banner": false,
        "metadata_notice": false,
        "tab": null,
        "rows": 0,
        "empty_hint": false,
        "message": "修訂歷程載入失敗",
        "buttons": "back"
      },
      {
        "load": "forbidden",
        "shape": null,
        "case_status": null,
        "actor_role": null,
        "tab_param": "INITIAL_ONLY",
        "banner": false,
        "metadata_notice": false,
        "tab": null,
        "rows": 0,
        "empty_hint": false,
        "message": "無權限查看此案件的修訂歷程",
        "buttons": "back"
      },
      {
        "load": "pending",
        "shape": null,
        "case_status": null,
        "actor_role": null,
        "tab_param": null,
        "banner": false,
        "metadata_notice": false,
        "tab": "ALL",
        "rows": 0,
        "empty_hint": false,
        "message": null,
        "buttons": "tabs"
      }
    ]
  },
  "route-access": {
    "page": "ROUTES",
    "component": "route-guards",
    "rules": [
      {
        "id": "ROUTE-01",
        "text": "進不了的路由導到 /forbidden，不停在空白頁"
      },
      {
        "id": "ROUTE-02",
        "text": "同時持有多個角色的人看角色的聯集：其中一個角色進得了，就進得了"
      },
      {
        "id": "ROUTE-03",
        "text": "UI-007（/sampling/batches）、UI-015（/reports/dashboard）、UI-017（/reports/export）要持有 HOSPITAL_MANAGER、AUDITOR、SYSTEM_ADMIN 其中一個"
      },
      {
        "id": "ROUTE-04",
        "text": "UI-006（/sampling/:projectId）、UI-011（/cases/:caseId/assign）要持有 HOSPITAL_MANAGER，而且登入脈絡有院區；同時持有 SYSTEM_ADMIN 不影響"
      },
      {
        "id": "ROUTE-05",
        "text": "UI-012（/cases/:caseId/initial-review）要持有 REVIEWER，UI-013（/cases/:caseId/rereview）要持有 REREVIEWER；是不是本案的醫師、案件狀態對不對由後端決定，路由不查"
      },
      {
        "id": "ROUTE-06",
        "text": "UI-009（/cases）、UI-010（/cases/:caseId）、UI-014（/cases/:caseId/revisions）的路由不檢查，還沒有登入脈絡時也放行；能不能讀由後端決定"
      },
      {
        "id": "ROUTE-07",
        "text": "還沒有登入脈絡時，進不了任何有條件的路由"
      }
    ],
    "rows": [
      {
        "route": "/sampling/batches",
        "roles": "none",
        "hospital": false,
        "result": "forbidden"
      },
      {
        "route": "/sampling/batches",
        "roles": "HOSPITAL_MANAGER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/sampling/batches",
        "roles": "HOSPITAL_MANAGER",
        "hospital": false,
        "result": "allow"
      },
      {
        "route": "/sampling/batches",
        "roles": "REVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/sampling/batches",
        "roles": "REREVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/sampling/batches",
        "roles": "AUDITOR",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/sampling/batches",
        "roles": "SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/sampling/batches",
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/sampling/batches",
        "roles": "REVIEWER+REREVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/sampling/:projectId",
        "roles": "none",
        "hospital": false,
        "result": "forbidden"
      },
      {
        "route": "/sampling/:projectId",
        "roles": "HOSPITAL_MANAGER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/sampling/:projectId",
        "roles": "HOSPITAL_MANAGER",
        "hospital": false,
        "result": "forbidden"
      },
      {
        "route": "/sampling/:projectId",
        "roles": "REVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/sampling/:projectId",
        "roles": "REREVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/sampling/:projectId",
        "roles": "AUDITOR",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/sampling/:projectId",
        "roles": "SYSTEM_ADMIN",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/sampling/:projectId",
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/sampling/:projectId",
        "roles": "REVIEWER+REREVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases",
        "roles": "none",
        "hospital": false,
        "result": "allow"
      },
      {
        "route": "/cases",
        "roles": "HOSPITAL_MANAGER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases",
        "roles": "HOSPITAL_MANAGER",
        "hospital": false,
        "result": "allow"
      },
      {
        "route": "/cases",
        "roles": "REVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases",
        "roles": "REREVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases",
        "roles": "AUDITOR",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases",
        "roles": "SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases",
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases",
        "roles": "REVIEWER+REREVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId",
        "roles": "none",
        "hospital": false,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId",
        "roles": "HOSPITAL_MANAGER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId",
        "roles": "HOSPITAL_MANAGER",
        "hospital": false,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId",
        "roles": "REVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId",
        "roles": "REREVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId",
        "roles": "AUDITOR",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId",
        "roles": "SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId",
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId",
        "roles": "REVIEWER+REREVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/assign",
        "roles": "none",
        "hospital": false,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/assign",
        "roles": "HOSPITAL_MANAGER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/assign",
        "roles": "HOSPITAL_MANAGER",
        "hospital": false,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/assign",
        "roles": "REVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/assign",
        "roles": "REREVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/assign",
        "roles": "AUDITOR",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/assign",
        "roles": "SYSTEM_ADMIN",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/assign",
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/assign",
        "roles": "REVIEWER+REREVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/initial-review",
        "roles": "none",
        "hospital": false,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/initial-review",
        "roles": "HOSPITAL_MANAGER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/initial-review",
        "roles": "HOSPITAL_MANAGER",
        "hospital": false,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/initial-review",
        "roles": "REVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/initial-review",
        "roles": "REREVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/initial-review",
        "roles": "AUDITOR",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/initial-review",
        "roles": "SYSTEM_ADMIN",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/initial-review",
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/initial-review",
        "roles": "REVIEWER+REREVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/rereview",
        "roles": "none",
        "hospital": false,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/rereview",
        "roles": "HOSPITAL_MANAGER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/rereview",
        "roles": "HOSPITAL_MANAGER",
        "hospital": false,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/rereview",
        "roles": "REVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/rereview",
        "roles": "REREVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/rereview",
        "roles": "AUDITOR",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/rereview",
        "roles": "SYSTEM_ADMIN",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/rereview",
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/cases/:caseId/rereview",
        "roles": "REVIEWER+REREVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/revisions",
        "roles": "none",
        "hospital": false,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/revisions",
        "roles": "HOSPITAL_MANAGER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/revisions",
        "roles": "HOSPITAL_MANAGER",
        "hospital": false,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/revisions",
        "roles": "REVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/revisions",
        "roles": "REREVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/revisions",
        "roles": "AUDITOR",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/revisions",
        "roles": "SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/revisions",
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/cases/:caseId/revisions",
        "roles": "REVIEWER+REREVIEWER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/reports/dashboard",
        "roles": "none",
        "hospital": false,
        "result": "forbidden"
      },
      {
        "route": "/reports/dashboard",
        "roles": "HOSPITAL_MANAGER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/reports/dashboard",
        "roles": "HOSPITAL_MANAGER",
        "hospital": false,
        "result": "allow"
      },
      {
        "route": "/reports/dashboard",
        "roles": "REVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/reports/dashboard",
        "roles": "REREVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/reports/dashboard",
        "roles": "AUDITOR",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/reports/dashboard",
        "roles": "SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/reports/dashboard",
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/reports/dashboard",
        "roles": "REVIEWER+REREVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/reports/export",
        "roles": "none",
        "hospital": false,
        "result": "forbidden"
      },
      {
        "route": "/reports/export",
        "roles": "HOSPITAL_MANAGER",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/reports/export",
        "roles": "HOSPITAL_MANAGER",
        "hospital": false,
        "result": "allow"
      },
      {
        "route": "/reports/export",
        "roles": "REVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/reports/export",
        "roles": "REREVIEWER",
        "hospital": true,
        "result": "forbidden"
      },
      {
        "route": "/reports/export",
        "roles": "AUDITOR",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/reports/export",
        "roles": "SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/reports/export",
        "roles": "HOSPITAL_MANAGER+SYSTEM_ADMIN",
        "hospital": true,
        "result": "allow"
      },
      {
        "route": "/reports/export",
        "roles": "REVIEWER+REREVIEWER",
        "hospital": true,
        "result": "forbidden"
      }
    ]
  },
  "sampling-execute-page": {
    "page": "UI-006",
    "component": "sampling-execute-page",
    "rules": [
      {
        "id": "UI006-PAGE-01",
        "text": "execute-context 有 blockedReason 時顯示原因，沒有預估與執行的按鈕，也不顯示上一次的結果"
      },
      {
        "id": "UI006-PAGE-02",
        "text": "先預估才有「正式執行抽選」；按了先出確認視窗，確認之後才送出，只送一次"
      },
      {
        "id": "UI006-PAGE-03",
        "text": "預估的符合件數是 0 時沒有「正式執行抽選」，可以重新預估"
      },
      {
        "id": "UI006-PAGE-04",
        "text": "最新的批次還在執行時沒有任何按鈕"
      },
      {
        "id": "UI006-PAGE-05",
        "text": "最新的批次是完成的（進頁面時就是，或在這一頁剛執行成功）：顯示結果、「前往抽選批次列表」與「前往案件列表」（帶這個批次），同時可以再次預估、再執行"
      },
      {
        "id": "UI006-PAGE-06",
        "text": "最新的批次是失敗的（進頁面時就是，或在這一頁剛執行失敗）：顯示失敗的結果與「前往抽選批次列表」，不自動重跑，可以重新預估、再執行"
      },
      {
        "id": "UI006-PAGE-07",
        "text": "execute-context 還沒有回來時，階段顯示「載入中」，沒有摘要、流程、按鈕與結果"
      },
      {
        "id": "UI006-PAGE-08",
        "text": "讀不到 execute-context 時只顯示頁首、一句訊息與「前往抽選批次列表」；訊息依 HTTP 狀態碼分三種：403「無權限執行此專案的抽選」、404「專案不存在」、其他（含連線失敗）「抽選資料載入失敗」；階段依序顯示「無權限」「專案不存在」「載入失敗」"
      },
      {
        "id": "UI006-PAGE-09",
        "text": "預估失敗時在預估區顯示「預估失敗，請稍後再試。」；先前的預估結果清掉，沒有「正式執行抽選」；可以再按預估，下一次預估成功時訊息消失"
      }
    ],
    "rows": [
      {
        "context": "READY",
        "steps": null,
        "stage": "待預估",
        "blocked": null,
        "preview_button": "預估母體",
        "stats": false,
        "execute_button": false,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "NOT_PUBLISHED",
        "steps": null,
        "stage": "不可執行",
        "blocked": "NOT_PUBLISHED",
        "preview_button": null,
        "stats": false,
        "execute_button": false,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "NOT_ACTIVE",
        "steps": null,
        "stage": "不可執行",
        "blocked": "NOT_ACTIVE",
        "preview_button": null,
        "stats": false,
        "execute_button": false,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "NOT_ACTIVE_WITH_BATCH",
        "steps": null,
        "stage": "不可執行",
        "blocked": "NOT_ACTIVE",
        "preview_button": null,
        "stats": false,
        "execute_button": false,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "COMPLETED",
        "steps": null,
        "stage": "抽選完成",
        "blocked": null,
        "preview_button": "再次預估母體",
        "stats": false,
        "execute_button": false,
        "result": "success",
        "nav": "batches+cases",
        "message": null
      },
      {
        "context": "FAILED",
        "steps": null,
        "stage": "執行失敗",
        "blocked": null,
        "preview_button": "重新預估母體",
        "stats": false,
        "execute_button": false,
        "result": "failed",
        "nav": "batches",
        "message": null
      },
      {
        "context": "RUNNING",
        "steps": null,
        "stage": "執行中",
        "blocked": null,
        "preview_button": null,
        "stats": false,
        "execute_button": false,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "READY",
        "steps": "preview",
        "stage": "預估完成",
        "blocked": null,
        "preview_button": null,
        "stats": true,
        "execute_button": true,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "READY",
        "steps": "preview0",
        "stage": "預估完成",
        "blocked": null,
        "preview_button": "重新預估母體",
        "stats": true,
        "execute_button": false,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "READY",
        "steps": "preview0+preview",
        "stage": "預估完成",
        "blocked": null,
        "preview_button": null,
        "stats": true,
        "execute_button": true,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "READY",
        "steps": "preview+execute",
        "stage": "抽選完成",
        "blocked": null,
        "preview_button": "再次預估母體",
        "stats": false,
        "execute_button": false,
        "result": "success",
        "nav": "batches+cases",
        "message": null
      },
      {
        "context": "READY",
        "steps": "preview+execute_fail",
        "stage": "執行失敗",
        "blocked": null,
        "preview_button": "重新預估母體",
        "stats": true,
        "execute_button": false,
        "result": "failed",
        "nav": "batches",
        "message": null
      },
      {
        "context": "READY",
        "steps": "preview+execute_fail+preview+execute",
        "stage": "抽選完成",
        "blocked": null,
        "preview_button": "再次預估母體",
        "stats": false,
        "execute_button": false,
        "result": "success",
        "nav": "batches+cases",
        "message": null
      },
      {
        "context": "READY",
        "steps": "preview+execute+preview",
        "stage": "預估完成",
        "blocked": null,
        "preview_button": null,
        "stats": true,
        "execute_button": true,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "COMPLETED",
        "steps": "preview",
        "stage": "預估完成",
        "blocked": null,
        "preview_button": null,
        "stats": true,
        "execute_button": true,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "COMPLETED",
        "steps": "preview+execute",
        "stage": "抽選完成",
        "blocked": null,
        "preview_button": "再次預估母體",
        "stats": false,
        "execute_button": false,
        "result": "success",
        "nav": "batches+cases",
        "message": null
      },
      {
        "context": "FAILED",
        "steps": "preview",
        "stage": "預估完成",
        "blocked": null,
        "preview_button": null,
        "stats": true,
        "execute_button": true,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "FAILED",
        "steps": "preview+execute",
        "stage": "抽選完成",
        "blocked": null,
        "preview_button": "再次預估母體",
        "stats": false,
        "execute_button": false,
        "result": "success",
        "nav": "batches+cases",
        "message": null
      },
      {
        "context": "PENDING",
        "steps": null,
        "stage": "載入中",
        "blocked": null,
        "preview_button": null,
        "stats": false,
        "execute_button": false,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "LOAD_403",
        "steps": null,
        "stage": "無權限",
        "blocked": null,
        "preview_button": null,
        "stats": false,
        "execute_button": false,
        "result": null,
        "nav": "batches",
        "message": "無權限執行此專案的抽選"
      },
      {
        "context": "LOAD_404",
        "steps": null,
        "stage": "專案不存在",
        "blocked": null,
        "preview_button": null,
        "stats": false,
        "execute_button": false,
        "result": null,
        "nav": "batches",
        "message": "專案不存在"
      },
      {
        "context": "LOAD_500",
        "steps": null,
        "stage": "載入失敗",
        "blocked": null,
        "preview_button": null,
        "stats": false,
        "execute_button": false,
        "result": null,
        "nav": "batches",
        "message": "抽選資料載入失敗"
      },
      {
        "context": "LOAD_OFFLINE",
        "steps": null,
        "stage": "載入失敗",
        "blocked": null,
        "preview_button": null,
        "stats": false,
        "execute_button": false,
        "result": null,
        "nav": "batches",
        "message": "抽選資料載入失敗"
      },
      {
        "context": "READY",
        "steps": "preview_fail",
        "stage": "待預估",
        "blocked": null,
        "preview_button": "預估母體",
        "stats": false,
        "execute_button": false,
        "result": null,
        "nav": null,
        "message": "預估失敗，請稍後再試。"
      },
      {
        "context": "READY",
        "steps": "preview0+preview_fail",
        "stage": "待預估",
        "blocked": null,
        "preview_button": "預估母體",
        "stats": false,
        "execute_button": false,
        "result": null,
        "nav": null,
        "message": "預估失敗，請稍後再試。"
      },
      {
        "context": "READY",
        "steps": "preview0+preview_fail+preview",
        "stage": "預估完成",
        "blocked": null,
        "preview_button": null,
        "stats": true,
        "execute_button": true,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "READY",
        "steps": "preview_fail+preview0",
        "stage": "預估完成",
        "blocked": null,
        "preview_button": "重新預估母體",
        "stats": true,
        "execute_button": false,
        "result": null,
        "nav": null,
        "message": null
      },
      {
        "context": "COMPLETED",
        "steps": "preview_fail",
        "stage": "抽選完成",
        "blocked": null,
        "preview_button": "再次預估母體",
        "stats": false,
        "execute_button": false,
        "result": "success",
        "nav": "batches+cases",
        "message": "預估失敗，請稍後再試。"
      },
      {
        "context": "FAILED",
        "steps": "preview_fail",
        "stage": "執行失敗",
        "blocked": null,
        "preview_button": "重新預估母體",
        "stats": false,
        "execute_button": false,
        "result": "failed",
        "nav": "batches",
        "message": "預估失敗，請稍後再試。"
      }
    ]
  }
} as const;
