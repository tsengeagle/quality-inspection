-- D-149 第 4 點（漏網 E-18）：評語最多 1000 字（RC-DRF-05 等）。原本 varchar2(255 char)，超過就寫不進去。
-- 1000 個中文字在 UTF-8 約 3000 bytes，放得下 varchar2 的 4000 bytes。正式環境導入前沒有資料（D-045）。
alter table review_submission modify comment_text varchar2(1000 char);
