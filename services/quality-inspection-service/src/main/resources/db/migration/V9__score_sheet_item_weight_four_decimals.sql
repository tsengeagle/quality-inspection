-- D-147 第 2 點（漏網 E-14）：題目的權重保留到四位小數（SS-INV-07；persistence-model.md §5.7）。
-- 原本 number(19,2) 存檔後只剩兩位小數；整數位維持 17 位。正式環境導入前沒有資料（D-045）。
alter table score_sheet_item modify weight number(21,4);
