# 草稿 61：`frontend-check` 安裝 Playwright 時拿掉 `--with-deps`

狀態：**已裁決**（2026-12-05，負責人指示 V-1～V-5 全部照建議）。條文要寫進 decision-log（預計 D-112），由修法 PR 帶入；試跑通過才請負責人簽章（V-2）。本文件不是律法；題號只在本文件使用。來源是題目清單第 14 題之 2（D-104 第 5 點留下的）。

## 一、問題

`frontend-check` 的「install playwright chromium」每次約 36～40 秒，幾乎都花在 `--with-deps` 用 apt 裝系統套件（主要是字型），瀏覽器的下載只占幾秒（D-104 的實測，#223）。拿掉 `--with-deps` 可以省下這段時間，也少一個會卡住的外部相依（#220 卡住 20 分鐘的那一步，log 看不出是下載還是 apt）。

## 二、查到的事實

| 項目 | 現況 |
|---|---|
| 現在的指令 | `timeout 180 ./node_modules/.bin/playwright install --with-deps chromium`，失敗重試一次（D-104 第 1 點） |
| 裁決 | D-104 第 2 點寫明「安裝的指令不變」。要改得有新的裁決 |
| 律法路徑 | `.github/workflows/` 是 gate：修法 PR，要簽章 |
| 執行環境 | 固定 `ubuntu-24.04`；runner 的映像本身裝了 Chrome 與它需要的系統函式庫，單元測試（ChromeHeadless）就是用它，沒有另外裝套件 |
| E2E 的斷言 | 都是文字、屬性、請求；沒有畫面比對（`toHaveScreenshot` 沒有用到）。唯一的截圖是設了 `QI_E2E_SCREENSHOT_DIR` 才存的檔，CI 沒有設 |
| 本機能不能試 | 不能代表 CI：開發用的容器已經裝好瀏覽器與相依套件。要知道 runner 上少了 apt 那一步會怎樣，只能在 GitHub 上跑一次 |

風險有兩種：（一）Playwright 的 Chromium 缺函式庫而起不來，這會讓 E2E 直接失敗，看得出來；（二）少了字型，中文變成方框或版面不同，而測試讀的是 DOM 的文字，**看不出來**。第二種對現在的 E2E 沒有影響（沒有畫面比對），但之後若加畫面比對或在 CI 產生給人看的截圖，就要把字型裝回來。

## 三、要裁決的

| 題號 | 問題 | 選項 | 建議 |
|---|---|---|---|
| V-1 | 要不要拿掉 `--with-deps` | A：拿掉。B：不動 | **A**，前提是 V-2 的試跑通過 |
| V-2 | 怎麼試跑 | A：修法 PR 本身就是試跑：PR 改 workflow，它的 `frontend-check` 用的就是改過的指令；E2E 全部通過才請負責人簽章，不通過就關掉 PR。B：先開一個不打算合併的 PR 試，再開修法 PR | **A**。少開一個 PR；簽章之前 `law-check` 本來就是紅的，不會被誤合併 |
| V-3 | 試跑要看什麼 | E2E 的通過數與現在相同（22 通過、3 略過）；安裝步驟的時間；連跑兩次都通過 | 照左列 |
| V-4 | 字型的風險（看不出來的那一種） | A：接受，寫進 workflow 的註解與裁決：「加畫面比對或在 CI 產生截圖時，要把字型裝回來」。B：只裝字型（`apt-get install fonts-noto-cjk`），不裝其他 | **A**。現在沒有任何檢查用到畫面；B 仍然要走 apt，省不到多少 |
| V-5 | 上限與重試（D-104 第 1 點） | 維持 | **維持** |

## 四、做法

一個修法 PR：裁決（下一個編號）、`.github/workflows/frontend-check.yml` 改一行指令與註解、修法紀錄、題目清單。沒有建構 PR。

## 五、沒有查的

- runner 映像之後換版時，裡面的函式庫會不會少（`ubuntu-24.04` 是固定的，升級 Playwright 時 workflow 的註解說要一起改回 `ubuntu-latest`，那時要重新確認）。
- `check (windows)`、`law-selftest (windows)` 不安裝 Playwright，不受影響（沒有逐行確認，只看了 `frontend-check.yml`）。
