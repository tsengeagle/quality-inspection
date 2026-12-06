// 由 tools/ui-rules/generate.js 從 specs-ui/ 產生（D-141）。不要手改；改規則請改 specs-ui/ 再重新產生。
/* eslint-disable */
export const UI_RULES = {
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
  }
} as const;
