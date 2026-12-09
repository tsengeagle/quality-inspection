# MGD 把 Alexander 的負向適配接上 AI harness

> **文件定位**：研究筆記，不是權威文件，也不是律法。2026-12-09 整理；論文的說法已對照本機的 arXiv v1 原文（`references/`，不進 repo），外部來源的查證狀態見文末「未查證事項」。標「我們的建議」的段落是分析，不是裁決；要採用須先走 decision-log。論文本體的逐節整理在 `06-paper-digest.md`。

MGD（Chen & Cheng, arXiv:2610.01372，2026-10-01，論文內稱 Misfit-Governed Development，中文稿稱「不適配治理開發」）是一篇資訊系統意義下的**設計理論**論文。它的骨架是：從 **Alexander《Notes on the Synthesis of Form》**導出十條命題（P1–P10），每條命題在「建構者是 LLM」的條件下轉成一項義務，再由閘門、模式語言、修復迴路與人類立法來履行；規格側用 **Jackson 的問題框架**；整個理論再用 **Gregor & Jones 的八個設計理論構成要素**包裝，並寫出可證偽條件。論文把 LLM 看成**沒有在傳統裡長大的鄉土（unselfconscious）建構者**，不是 Alexander 筆下那位依賴錯誤內在圖像的自覺設計者。Assurance case 的排除式歸納只是論文在相關研究中點名的「近鄰」。這套理論綁在作者約 20 年的在地傳統上：例外處理重構、ezKanban／ezScrum 的 DDD＋Clean Architecture＋ES/CQRS、uContract 與 ezSpec 的可執行契約。56 筆參考文獻中，有 **11 筆是帶 2026 年編號的 arXiv 預印本**（標 2026 年的參考文獻共 15 筆），所以論文的新穎性主張是站在一個很新的文獻群上講的。下游方面，到 2026-12-09 為止，Semantic Scholar 上**正式引用數是 0**。兩則有完整評語的實務評估都是「讀過，不採用」，但它們的批評大多是論文自己在 §5、§8、Availability 與 Competing Interests 已承認的限制。對本專案來說，這篇論文的價值在於把 harness 的治理問題講清楚了：誰能改規範、S 和 T 之間的弱環、閘門是否仍會觸發。

## 一篇 50 頁的理論論文，數據有兩套出處

論文全名是 "A Design Theory for AI-Assisted Software Development Derived from Christopher Alexander's Theory of Form"。第一作者陳建村（Teddy Chen，泰迪軟體創辦人），第二作者鄭有進（北科大資工）。arXiv 上**只有 v1**，只掛 cs.SE，沒有 journal-ref ([arXiv abs](https://arxiv.org/abs/2610.01372))。PDF 約 50 頁，結構是：推導（fit/misfit、unselfconscious process、OOPSLA 挑戰、問題框架、從命題到義務的 Table 1）、方法（雙迴圈、問題框架規格、解方側模式網、四形式模式語言、閘門堆疊、修復迴路、建構者不得碰的東西）、理論分析（非母語的鄉土建構者、主要／代理脈絡、偵測成本、回流斷裂、永遠的新手）、實證、回應 Alexander、相關研究、限制，以及附錄 A 的不適配謂詞、S = P = T = W 語意與偵測成本界限 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。

v1 的實證是一個 Scrum 核心領域系統（Spring Boot/Java 後端、React/TypeScript 前端），在 Claude Code 裡生成，harness 做成 plugin。主要數字如下：

- 規格：**64 份問題框架規格**（500 個 YAML 檔、約 40,000 行）、**310 個 Given–When–Then 情境、547 條契約子句**。
- Harness：**28 道阻擋閘門**（1 道規格品質、1 道雙設定測試、18 道逐使用案例結構檢查、7 道聚合收尾、1 道確定性審查），**188 條確定性審查規則**（其中 95 條是常駐禁令），39 條 spec-lint，21 項自洽檢查，53 份 ADR，145 份模式／教條文件（57,000 行）。閘門腳本**連同它們的回歸測試共約 130,000 行**，閘門模組有 3,500 多個測試。
- 生成結果：每次重建約 1,300 個測試案例，PIT 測試強度 95–100%。
- 遙測：2026-03-01 到 08-16 之間跑了 5,807 次確定性審查，記到 216,148 筆違規，去重後是 235 條規則上的 1,748 個規則與檔案位置。
- 只有一位主要立法者，他同時也是 Scrum 領域專家。

([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))

端對端測試由人工維護、從不重新生成，當成 Feathers 意義下的特徵化回歸 oracle。前端只 vibe-code 過一次，沒有重新生成。

研究筆記曾把使用者摘要裡的「Go 繫結、70 個使用案例、1,323 筆 HTTP 請求語料、185 個端對端測試」標成和論文**衝突**，這是誤判。使用者的摘要（`docs/harness/06-paper-digest.md`）明確把這些數字歸在**中文綜述篇**底下（「綜述篇多出來的內容」一節）；摘要裡講 arXiv 論文的那一節列的是 64／310／28／188，和 v1 一致。全文比對也確認「Go」「1,323」「185」「70 use cases」都不在 v1 裡。所以正確的說法是：**Go 繫結、凍結協定下 8 個建構者 18 次執行、13 次與 Java 在 1,323 筆請求上完全一致等結果，出自綜述篇，不出自 arXiv v1**。v1 第 8 節只把「第二種繫結」列成未來實驗，並說這個預測「尚未驗證」([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。綜述篇的發表處至今查不到 ([搞笑談軟工](https://teddy-chen-tw.blogspot.com/search?q=AI))。

可得性和利益揭露也要留意。公開的只有支撐函式庫 ezddd、uContract、ezSpec。參照實作、規格、閘門腳本、審查規則目錄、模式與教條文件**明說不公開**，想複製研究得依 Table 1 的義務自行實作。作者揭露，泰迪軟體販售 DDD、Clean Architecture 與 AI 輔助開發課程；參照實作、後期規格、閘門腳本和模式草稿都由 Claude 生成 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。

### 參考文獻的主題分布

下表依 [arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1) 的參考文獻表與第 7 節分段整理。

| 主題 | 數量 | 代表作（編號） | 在論文中的角色 |
|---|---|---|---|
| Alexander 及其研究 | 7 | Notes [4]、OOPSLA 講稿 [5]、Oregon [9]、Timeless Way [10]、A Pattern Language [11]、Nature of Order [27]、Salustri [8] | 理論骨幹，也是 Table 5 的核心理論 |
| 問題框架、契約、BDD | 4 | Jackson [12]、Meyer DbC [13]、North BDD [26]、Newcomb 等 [32] | 規格側文法 |
| 軟體模式運動 | 5 | GoF [16]、Fowler PoEAA [17]、Gabriel [29]、Beck & Cunningham 1987 [30]、PLoPD [31] | Alexander 在軟體界的接受史 |
| DDD／CA／作者自己的研究 | 7 | Evans [14]、Brandolini [15]、Vernon [19]、Martin [21]、自引 [18][20][23] | 解方側傳統 |
| 測試與突變 | 3 | Feathers [24]、PIT [25]、DeMillo 1978 [33] | 實證的 oracle |
| Assurance case | 2 | Rushby & Bloomfield Assurance 2.0 [36]、Goodenough 等 ICSE 2013 [37] | 近鄰 |
| 規格驅動開發 | 4 | Feng 等 FSE 2026 [28]、Alenezi [34]、Spec Kit [35]、CodeSpec [48] | 同期對照 |
| 護欄與執行期約束 | 5 | NeMo [44]、AgentSpec [45]、ContextCov [46]、Constraint decay [22]、Patchwork [47] | 非母語建構者的旁證 |
| LLM 生成與代理 | 4 | Codex/HumanEval [38]、SWE-bench [39]、SWE-agent [40]、Karpathy [1] | 背景 |
| 自我修復 | 3 | Olausson [41]、Self-Debug [42]、Reflexion [43] | 修復迴路的對照 |
| Harness／loop engineering | 6 | Zhong & Zhu [2]、Lin 等 [3]、Ning 等 [49]、de Macedo [50][51]、Proof-or-Stop [52] | 把 MGD 定位為 harness 理論 |
| 設計理論與知識論 | 6 | Gregor & Jones [6]、Walls 等 [7]、Simon [53]、Naur [54]、Polanyi [55]、Dreyfus [56] | 設計理論的框架 |

經典來源（Alexander、Jackson、模式、DDD、設計理論）構成論文的骨架；新來源幾乎都是 2026 年的文獻，其中 11 筆是帶 2026 年編號的 arXiv 預印本：[2][3][22][34][46][47][48][49][50][51][52]。論文**沒有引用** Event Sourcing／CQRS 的原始文獻（例如 Greg Young），也沒有引用 Spec Kit 以外的規格工具（Kiro、Tessl、OpenSpec、BMAD）。

## 十條命題、十項義務、七條治理原則

這一節是理解 MGD 上游的關鍵：論文不是籠統地「借用」Alexander，而是逐條把古典命題轉成 LLM 條件下的義務。下表依 v1 Table 1 改寫（意譯），並以 §2.5、§4.4–4.5 與 Table 4 交叉核對 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。

| # | 古典命題 | LLM 建構者下的義務 | 機制（章節） | 引用 |
|---|---|---|---|---|
| P1 負向適配 | 適配只能透過可辨識的不適配被看見 | 機器檢查的適配，以機械化的不適配列舉為準，由偵測器判定，不由生成者的信心判定 | 閘門堆疊、188 條規則目錄（§3.5） | [4] |
| P2 顯現 | 在鄉土傳統中，不適配會自己以物理方式顯現 | 軟體的不適配不會可靠地自己顯現，必須人工製造顯現 | 確定性閘門，加上證明閘門仍會觸發的夾具，以及證明它仍被呼叫到的實際呼叫（§3.4–3.5、§4.2） | [4] |
| P3 黏滯性 | 傳統提供黏滯性，讓建構者從已知良好的形式附近起步 | 不能假設建構者帶著在地傳統，黏滯性必須在建構者之外重建並強制執行 | 架構網上的四形式模式語言，依問題框架類型走訪（§3.2–3.4） | [4] |
| P4 穩定脈絡 | 一次修一個只在脈絡穩定時才會收斂 | 每次修復期間，脈絡必須凍結 | 修復迴路視窗內鎖定規格與框架版本（§3.6） | [4] |
| P5 修復局部性 | 局部修正只在修復影響夠局部時才收斂 | 修復的傳播必須在結構上受限，殘餘傳播要被偵測 | 以事件耦合的聚合限制水平擴散，Clean Architecture 的內向依賴限制垂直擴散（§3.3）；回歸防護抓其餘的（§3.6） | [4] |
| P6 傳統承載者 | 鄉土建構者同時是傳統的承載者 | 建構者不得擁有修訂傳統的權力，否則它學到的預設會把傳統拉向自己 | 回流斷裂：修訂必須經過人類立法（§3.7、§4.4） | [4] |
| P7 偵測成本 | 偵測成本決定負擔得起的回饋節奏（鄉土的居住即偵測 vs. Oregon 的定期診斷） | 依偵測器類別排程回饋：機器價的持續跑，人力價的編預算 | 雙迴圈架構（§3.1、§4.3；附錄 A.3 的 f ≤ B/c） | [4][9] |
| P8 判斷的殘餘 | 選擇哪些不適配變數本身無法形式化 | 建構者機械化之後，不能假設判斷的殘餘還在建構者身上，必須放在自主內迴圈之外 | S = W 保留給人類外迴圈；不適配清單只由人類立法增修（§3.7、§5、§6） | [4] |
| P9 鷹架 | 明文的語言只是鷹架，精熟就是不再需要它 | 觀察到的遵守不足以撤除強制，適配持續以偵測器判決為準（P1） | 閘門是永久檢查點；反主流規則不因統計理由撤除；每次修復都重新錨定在傳統上（§3.6、§4.1、§4.5） | [10] |
| P10 形式圖像 | 設計者面對的是脈絡的圖像而不是脈絡本身；解法是讓圖像明確、可批評、可修正 | 建構者只能透過表徵接觸脈絡，表徵會無聲漂移，所以代理本身也要被驗證 | 主要／代理脈絡分離加上機械化核對：工作階段開始時檢查、雙設定執行、驗證產物的自我稽核（§3.5、§4.2、§5） | [4] |

論文對這張表的定位很節制。它不主張這十條是完整的，也不主張彼此邏輯獨立。推導決定的是義務，機制是工程選擇。作者自己分了組：P1、P2、P4、P5、P7 對任何建構者都成立；P3、P6、P9、P10 的效力來自建構者是 LLM；P8 介於兩組之間。其中 P6、P9、P10 被特別點出，因為它們和現行實務中的變更管制或驗證獨立性在性質上不同。漏網缺陷原則上在既有的列中處理，只有沒有任何一列能推導出的義務才需要新增一列。

七條治理原則把義務濃縮成操作規則（意譯）：

1. 信任堆疊，不信任生成者：被跳過的閘門不算通過；表徵要驗證；過去一直通過，不是撤除閘門的理由（P1、P2、P10、P9）。
2. 強制優先於指引：只有閘門具權威（P1、P3）。
3. 模式只以四種形式存在，即教條、範本、禁令、閘門；缺任何一種形式，就視同不存在（P3）。
4. 誤報絕不在生成產物裡修：要嘛修閘門，要嘛經立法修律（P6、P10）。
5. 偵測成本決定負擔得起的回饋節奏（P7）。
6. 建構者不得修律：模型可以起草、甚至執行修訂，但不能核准（P6）。
7. 機器驗證 S = P = T，人類判斷 S = W（P8）。

第 6 條值得特別記下來：在 MGD 裡，模型**也寫閘門、也起草模式文件**（論文 Observation 3 與 GenAI 聲明）。人與模型的分界在核准權，不在誰動手寫。

## 作者脈絡：二十年的北科大傳統走到 AI harness

MGD 看起來是 2026 年突然出現的理論，其實是陳、鄭兩人約 20 年合作的收尾。

| 年 | 事件 | 對 MGD 的意義 | 來源 |
|---|---|---|---|
| 2005 | Cheng、Chen、Jwo，Java 例外處理架構模型（會議論文） | 合作起點 | [ISC 目錄](https://search.isc.ac/inventory/49/3419276.htm)（未完整查證） |
| 2007 | 部落格〈Pattern Languages and Patterns〉 | 對模式語言的興趣 | [搞笑談軟工](https://teddy-chen-tw.blogspot.com/2007/06/pattern-language-and-pattern.html) |
| 2009 | 〈Exception handling refactorings: Directed by goals and driven by bug fixing〉，JSS | 「明確目標＋偵測壞味道＋重構」的早期形態 | [Bohrium](https://www.bohrium.com/paper-details/exception-handling-refactorings-directed-by-goals-and-driven-by-bug-fixing/811914096436838401-2502) |
| 2010 | 部落格〈亂談 Notes on the Synthesis of Form (1)〉 | **比論文早 16 年**就讀過 MGD 的核心書 | [搞笑談軟工](https://teddy-chen-tw.blogspot.com/2010/07/notes-on-synthesis-of-form-1.html) |
| 2012–2016 | Alexander 格式、模式胚胎期、DDD 學習筆記系列 | 四形式模式語言的前身 | [部落格搜尋](https://teddy-chen-tw.blogspot.com/search?q=Alexander) |
| 2018 | ezKanban 開始 | 論文 §3.3 所說「2018 年以來累積的傳統」 | [arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1) |
| 2021 | DbcExample（DDD 情境下的 DbC）、dci-demo | 契約層 | [GitLab API](https://gitlab.com/api/v4/users/TeddyChen/projects?per_page=50&order_by=last_activity_at) |
| 2022 | Hu、Chen、Cheng，CSCI 2022 看板遊戲論文 [20] | 解方側案例 | [arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1) |
| 2023 | uContract（5 月）、ezSpec（6 月）、ezddd（7 月）、bdd-sbe | GWT 文法與可執行契約 | [GitLab API](https://gitlab.com/api/v4/users/TeddyChen/projects?per_page=50&order_by=last_activity_at) |
| 2025 | Root contracting（Electronics 14(21)）[23]；參照實作 7 月開工；ai-coding-exercise（9 月） | MGD 實證開始 | [arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1) |
| 2026 | ai-coding-exercise-skills-uc（3 月）；JISE 補充 DDD 模式 [18]（7 月）；MGD v1（10-01） | 收成 | 同上 |

MGD 的零件大多找得到在地前身：四形式模式語言對應 2007–2016 年的模式寫作與 GoF 課程，契約層對應 DbC 到 root contracting，GWT 規格文法對應 ezSpec。論文也明確把自引 [18][20][23] 當成模式語言的內容來源。至於「明確目標、機械偵測、修補」的邏輯和 2009 年那篇例外處理重構論文是同一種思路，這是我們的推論，論文沒有這樣說。這條脈絡也解釋了 MGD 為什麼這麼依賴「傳統」：作者手上剛好有一套累積了八年、可以被機器讀的傳統，一般團隊沒有。共同作者 Y.-H. Hu 的全名與身分沒有查證。

## 古典上游：鄉土建構者、問題在世界裡、驗證與確認分開

下表把古典來源分成兩類：「論文有引用」（出現在 v1 參考文獻表）和「相關但論文未引用」。「MGD 怎麼用它」一欄已經對照 v1 全文核對；標「推論」或「我們的延伸」的，是本報告自己的判斷。

| 來源 | 引用狀態 | 論文怎麼用 |
|---|---|---|
| Alexander, *Notes on the Synthesis of Form*（1964；1971 平裝版序） | 論文有引用 [4] | P1–P6、P8、P10 的來源；附錄 A.1 的不適配謂詞 |
| Salustri DRS 2010 | 論文有引用 [8] | 論文唯一正面回應的 Notes 批評者 |
| Alexander 等, *The Oregon Experiment*（1975） | 論文有引用 [9] | 定期診斷接修復預算，對應人類外迴圈（P7）；逐步成長對應規格的成長方式 |
| *A Pattern Language*（1977） | 論文有引用 [11] | 有序的模式網；每個文化有自己的語言 |
| *The Timeless Way of Building*（1979） | 論文有引用 [10] | 「Alexander 的遺忘」，P9 鷹架 |
| *The Nature of Order*（2002–05） | 論文有引用 [27] | §6 的生成序列 |
| Alexander OOPSLA 1996 講稿（IEEE Software 1999） | 論文有引用 [5] | 「OOPSLA 挑戰」：道德、連貫、生成 |
| Gabriel, *Patterns of Software*（1996） | 論文有引用 [29] | habitability、逐步成長 |
| Beck & Cunningham 1987；Coplien & Schmidt PLoPD；GoF | 論文有引用 [30][31][16] | 模式運動 |
| Jackson, *Problem Frames*（2001） | 論文有引用 [12] | 規格側骨架；附錄 A.2 對照 |
| Goodenough, Weinstock, Klein, ICSE 2013；Rushby & Bloomfield, Assurance 2.0（2021） | 論文有引用 [37][36] | §7 的「近鄰」 |
| Naur 1985 | 論文有引用 [54] | S = W 的判斷不能交給機器 |
| Polanyi 1966；Dreyfus 1986 | 論文有引用 [55][56] | 人類如何內化傳統（與 LLM 對照） |
| Gregor & Jones；Walls 等；Simon | 論文有引用 [6][7][53] | 設計理論框架（見下一節） |
| 「A City is Not a Tree」（1965） | 相關但論文未引用 | 論文只說平裝版序放下了數學 |
| Steadman 2022 評論；Gabriel 2023〈Notes on "Notes…"〉 | 相關但論文未引用 | 研究筆記自己找的現代重讀與批評 |
| Zave & Jackson「Four Dark Corners」（1997）；Jackson SR&S（1995）、ICSE 1995 | 相關但論文未引用 | W, S ⊢ R 的蘊涵式 |
| SEI TR-2012-002、TR-2015-005；Bloomfield 等 2024 | 相關但論文未引用 | 反駁因子三分法、e\|n |
| Kelly GSN、Toulmin、Cohen 的 Baconian 機率、Pollock | 相關但論文未引用 [MEM 書目] | assurance 論證的更早源頭 |
| Popper、Petroski、Schön | 相關但論文未引用 | 研究筆記自行連結 |
| Foote & Yoder「Big Ball of Mud」（1997）；Hillside 史 | 相關但論文未引用 | 模式社群史 |
| Agentic Problem Frames（arXiv:2602.19065） | 相關但論文未引用 | 同期也把問題框架用在 LLM 代理上 |

### Notes：LLM 是沒有在傳統裡長大的鄉土建構者

Notes 把設計定義成消除形式與脈絡之間的不適配，設計是「有系統地根除不適配」，而不是創造理想形式 ([Wikipedia](https://en.wikipedia.org/wiki/Notes_on_the_Synthesis_of_Form))。Alexander 拿鄉土工藝（unselfconscious，靠使用中的局部修補慢慢改良）對照自覺設計者（selfconscious，依靠一幅「幾乎總是錯的」內在圖像工作）([Steadman 2022](https://www.buildingsandcities.org/insights/commentaries/christopher-alexander-synthesis-form.html))。

研究筆記原本推論 MGD 把 LLM 對應成自覺設計者，這是**錯的**。v1 §4.1 把 LLM 放在**鄉土建構者的位置，只是沒有經過那個文化的養成**：它熟悉很多村落的建築風格，卻不是任何一個村落的人，而且會被一股「偏向電流」拉向主流慣例。這股偏向和模型的能力出自同一個來源（訓練資料），而在上下文中下指令不會改變學到的參數 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。Notes 裡「心中圖像／形式圖像」那條線，論文用在另一個地方：P10 與主要／代理脈絡（見下文），講的是對世界的表徵，不是建構者的性格。

論文在 §2.2 自己整理出鄉土過程能運作的**三個條件**：不適配會以物理方式**顯現**、感知者與建構者**同處一地**、不適配由共同的**文化詮釋**。另外還有恆定性（homeostasis）。整個推導的結構是把這三個條件逐一「工程化地補回來」：顯現靠閘門（P2），詮釋靠模式語言（P3），同處靠代理脈絡的核對（P10）。論文的綜合方案是一個**混合體**：機械化的鄉土式修復，嵌在一個自覺的立法機構裡。這種配置 Alexander 沒有描述過。在修復迴路的停滯閥以下，修復扮演鄉土角色；以上的判斷則是自覺的 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。

「非母語建構者」這個論點的支撐其實很窄：Notes [4]（鄉土建構者、傳統、黏滯性）、Timeless Way [10]（遺忘）、一篇實證論文 **constraint decay [22]**（論文稱它是預測失敗模式的獨立證據），加上作者專案自己的遙測與禁用慣用法目錄（例如 `@Service`、`Instant.now()`、`javax.*`）。除了 [22]，論文沒有引用任何機器學習或認知科學中關於 LLM 先驗的文獻。

### 分解演算法退場，二元變數留下

Alexander 的解法是把互相牽動的不適配變數做圖分解，幾年後他自己放下了；1971 年平裝版序說真正關鍵的是那些「圖」，也就是他後來說的模式 ([Oddly Influenced 引序文](https://blog.oddly-influenced.dev/2022/12/12/addendum-to-what.html))。v1 §2.5 明確說，Notes 的分解程序在 Table 1 **沒有對應的一列**：它是機制而不是命題，結構上的角色改由 DDD 的分解承擔（P5）。論文並說這和平裝版序放下數學、保留適配與不適配的做法一致。

不過**二元不適配變數並沒有被丟掉**。附錄 A.1 把 Notes 的 0/1 變數改寫成可判定的**不適配謂詞** μ: A → {0,1}，適配定義為所有 μ 的總和為 0；論文也要求回報尚未評估的謂詞數量 |M \ M_eval| ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。所以正確的說法是：分解演算法退場，二元變數形式化後保留。

論文**沒有**引用「A City is Not a Tree」、Steadman 或 Gabriel 2023，也沒有引用序文裡「拒絕設計方法」「方法崇拜」那些話。Gabriel 2015 年重做分解失敗 ([Gabriel 2023](https://programming-journal.org/2023/7/8/)) 是研究筆記補上的背景。

論文正面回應的 Notes 批評者是 **Salustri [8]**：只用不適配表示，可能漏掉一次修復對原本已經滿意的面向所造成的影響。MGD 的回答是每次修復後重跑整份列舉。至於列舉不完整的問題，論文用 P8（Alexander 自己承認選變數無法形式化）加上一份開放、受治理的列舉來處理：每個漏網缺陷要嘛被納入列舉（新增或修好偵測器），要嘛在列舉之外得到明確裁決，不准私下默默修掉。

**Steadman 的循環性批評：外部批評，論文未回應。** 這個批評是：要判斷什麼是不適配，得先對形式有相當清楚的想像；早期決策（例如發條鐘或電子鐘）會改變下層脈絡，所以分析無法從最底層開始 ([Steadman 2022](https://www.buildingsandcities.org/insights/commentaries/christopher-alexander-synthesis-form.html))。它同樣打在 MGD 身上。MGD 的 P8 與開放列舉在實質上是一種回應，但論文並沒有點名 Steadman。

### 主要脈絡、代理脈絡與 false-green

這是論文對古典上游最大的概念增補，研究筆記完全沒有涵蓋。論文從 Notes 的「實際世界／心中圖像／形式圖像」區分出發（§4.2），把脈絡分成兩種：**主要脈絡**是世界本身，又分為經驗的（使用者實際怎麼做）和裁決的（立法者怎麼規定）；**代理脈絡**是建構者真正能接觸到的表徵，也就是規格、模式文件、設定。LLM 只碰得到代理，而代理會無聲漂移。

**false-green** 就是所有閘門都綠燈，但綠燈是對著已經漂移的代理亮的。對策是 P10 的機械化核對：工作階段開始時檢查、雙基礎設施設定執行、驗證產物的自我稽核 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。這也是「夾具證明閘門仍會觸發、可達性檢查證明它掃到宣稱的範圍」的理論依據。

### Oregon：診斷接預算，但對應的是人類外迴圈

《The Oregon Experiment》以年度公開診斷與模式修訂聽證聞名 ([Wikipedia](https://en.wikipedia.org/wiki/The_Oregon_Experiment))。研究筆記原本說「找不到診斷連到修復預算的來源」，但 v1 §2.2 明確寫了：定期以模式語言評分的調查，餵進一筆修復預算，論文稱之為「義肢式機制」，並在 §4.3、§6、A.3 與 P7 反覆使用。

不過研究筆記把 Oregon 對應到 MGD 的阻擋閘門，**這個對應是錯的**。論文把 Oregon 式診斷對應到**外迴圈**（人力價、定期、編預算）；內迴圈的閘門對應的是鄉土傳統中「住在裡面就會發現」的嵌入式偵測。對應 Oregon 的機構是一種**排程式的居住審查**，論文只提出、還沒建成，並自承「有了一個時段，還不等於有了一個機構」(§6、§8)。1991 年《Rain》雜誌說 Oregon 的年度檢討與診斷已經消失 ([Rain XIV-4](https://content.library.pdx.edu/files/PDXScholar/rain-14-4/18/))，論文沒有提到這點；Wikipedia 則說這套方法仍是官方規劃工具，兩邊說法衝突。我們的推論是：如果 Oregon 的儀式真的失效過，這正好是 MGD 外迴圈「尚未成為機構」的風險樣本。

### Timeless Way 的「遺忘」與永遠的新手

《Timeless Way》說精熟之後就把語言放下（「穿過那道門，把門留在身後」）。論文把這叫作「**Alexander 的遺忘**」，並在 P9 與 §4.5「永遠的新手」中反過來用：觀察到的遵守，無法證明已經內化，所以閘門永遠不撤。Harness 是被強制執行的外部記憶，不是被擁有的記憶；微調也不構成撤除驗證的理由 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。人類仍然可以內化，這部分論文引用 Polanyi [55] 與 Dreyfus [56] 來說明，但內化能撤掉的是指引，不是驗證。論文的理由是知識論上的（遵守無法證明內化），而不是說 LLM 沒有穩定的傳統。

### OOPSLA 1996 挑戰：補上缺少的執行者

Alexander 在 1996 年 OOPSLA 主題演講問軟體界：模式有沒有道德成分？一套模式作為系統，能不能生成連貫的程式？([講稿](https://www.patternlanguage.com/archive/ieee.html))。軟體模式運動始於 Beck & Cunningham 1987 年的 OOPSLA 報告 ([c2.com](https://c2.com/doc/oopsla87.html))，但主流的接受方式是「片段型錄」。

論文第 6 節把挑戰整理成**道德、連貫、生成**三項，並逐項回應。生成性：以「補上缺少的執行者」（LLM 加 harness）回答，系統可以從空目錄重建。連貫性：形式上回答了，體驗上仍是開放問題。道德面：放在 S = W 裡，但不機械化。論文第 7 節說，模式傳統缺的不是洞見，而是一個**可治理的執行者**。四形式模式語言是有序的網，每種框架類型有自己的走訪順序，不是型錄。Nature of Order 的結構保持轉換對應到逐框架的走訪加回歸防護，但論文明說防護保住的是機器可檢查的性質，不是「活的結構」。Gabriel 的 habitability [29] 在 §6 出現：被強制的傳統讓生成程式碼留在團隊的架構方言裡，這是可居住性的前提 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。

### Jackson 與 S = P = T = W：一組一致性檢查，加上一項保留給人的確認

Jackson 把問題放在世界裡：需求是世界中的條件，規格是機器與世界介面上的行為 ([Jackson 2005](https://files.ifi.uzh.ch/rerg/amadeus/teaching/courses/ase_ss07/Jackson2005.pdf))。論文在 §2.4 說，框架關注點就是一份按問題類別預先列好的不適配清單核心，成本由整個問題類別分攤。論文繼承了 Jackson 的五種框架，另外**新增 RIF**（reactive invocation），並把連接領域提升為 **CF**，再讓框架對齊 Event Storming [15] 的文法，作為和主要脈絡的「結構化初次接觸」。

S = P = T = W 的定義在附錄 A.2：**S 是規格，P 是程式，T 是測試，W 是實際的世界本身**（主要脈絡），S 是 W 的代理。等號是**一致性關係**的記憶符號：S = P 是結構符合，S = T 是情境涵蓋，再加上執行通過。**S = W 是確認（validation），保留給人類判斷**；機器只驗證（verification）S = P = T。這也是論文給這組符號命名的理由 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。

論文**沒有**寫出蘊涵式，也沒有引用 Zave & Jackson 1997、「The World and the Machine」或 SR&S。它只在 A.2 提到 Jackson 的規格範圍比較窄：只描述機器在介面上的行為，和世界的性質一起當前提來論證需求；MGD 的 S 刻意更寬，也包含領域規格與驗收情境。把 S = P = T = W 拿來和 Zave & Jackson 的 W, S ⊢ R（[Zave](https://pamelazave.com/fre.html)）對照，是**我們的比較，不是論文的說法**。對照時要留意一個術語衝突：Jackson 的 W（或 K）指的是領域知識，也就是對世界的陳述；MGD 的 W 指的是世界本身。

### 偵測成本不等式推出雙迴圈

附錄 A.3 的界限是 **f ≤ B/c**：某一類偵測器可持續的回饋頻率 f，不超過這類資源的預算 B 除以每次偵測的成本 c。機器價的偵測（c 很小）可以持續跑，這是內迴圈，對應鄉土的居住即偵測；人力價的偵測（c 很大）只能定期、編預算，這是外迴圈，對應 Oregon 的診斷。雙迴圈架構就是從這條不等式推出來的，P7 是它的命題形式 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。

### Assurance case：論文說是近鄰，三分法是我們的延伸

論文在 §7 引用 Rushby & Bloomfield 的 Assurance 2.0 宣言 [36] 與 Goodenough、Weinstock、Klein 的 ICSE 2013 短文 [37]，說 assurance case 是「近鄰」，排除式歸納和不適配列舉「密切相關」，但沒有說是最接近的類比。論文主張的差異是：在 assurance case 裡，反駁因子是待評估的論證元素；MGD 則要求每一個列舉出來的不適配，都要落實成**活性經過驗證的確定性偵測器**，讓裁決跟得上建構者的速度 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。

SEI 技術報告的反駁因子三分法（rebutting、undermining、undercutting）和 e|n 信心記法 ([SEI TR-2012-002](https://www.sei.cmu.edu/library/toward-a-theory-of-assurance-case-confidence/)；[SEI 部落格](https://sei.cmu.edu/blog/eliminative-argumentation-a-means-for-assuring-confidence-in-safety-critical-systems/)) **不在論文裡**。把它們對應到 MGD 是**我們的延伸**。論文自己最接近 n 的東西是回報未評估謂詞數 |M \ M_eval|；最接近「undermining」的是它自己的偵測器活性、可達性、false-green 與代理漂移，但論文沒有拉這條線。

### Naur、Polanyi、Dreyfus：判斷不能委派，內化只屬於人

研究筆記原本推論 Naur 是「非母語建構者」的古典版，**這和論文的用法不符**。論文在 §7 引用 Naur [54] 的重點是：原始碼無法捕捉「程式和它的世界如何關聯」的理解，MGD 由此延伸出 **S = W 的判斷不能委派給機器**。Polanyi [55] 和 Dreyfus [56] 則一起用來說明**人類**如何內化傳統，在 §4.5 拿來和 LLM 對照 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。

Naur 那句「單憑文件重建理論嚴格來說不可能」([PDF](https://ingenieria-de-software-i.github.io/assets/bibliografia/programming-as-theory-building.pdf)) 和「每個 LLM 工作階段都是一次從文件復活」之間的類比，是**我們的推論**，論文沒有這樣用。

## 設計科學的框架：八個構成要素與可證偽條件

這是研究筆記幾乎沒處理、但論文自我定位的核心。論文自稱是資訊系統研究意義下的**設計理論**：具規範性、以核心理論為基礎、可以檢驗，依據是 **Gregor & Jones [6]** 與 **Walls, Widmeyer & El Sawy [7]** ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。

**Table 5** 把 MGD 對應到 Gregor & Jones 設計理論解剖的全部**八個構成要素**：目的與範圍、構念、形式與功能原則、易變性、可檢驗命題、正當化知識（核心理論）、實作原則、示範實例。核心理論的部分，Alexander [4][5][9]–[11][27] 是主要理論，Jackson [12] 是問題側的基礎。Walls 等 [7] 提供「核心理論」這個概念本身。**Simon [53]** 的內部環境／外部環境被拿來和形式／脈絡做結構上的呼應。

第 8 節寫出**可證偽條件**。一項義務若在一個有效的第二種繫結中被證明無法履行，或被證明可以拿掉而不造成損失，就被證偽。反過來，一個失敗的實作並不證偽任何義務，因為機制只是工程選擇。

這個框架有兩個意涵。第一，MGD 的主張單位是「義務」，不是「工具」或「流程」，這解釋了為什麼作者覺得不公開參照實作也能請人複製研究：別人應該照 Table 1 自己實作。第二，可證偽條件**需要第二種繫結**；v1 沒有，綜述篇的 Go 繫結看起來就是在補這一塊，但它的出處未明。

## AI 時代的上游與同儕：大家都有規格，少有人治理規範

下表以 v1 參考文獻表為準，重新標註研究筆記中的 [LIKELY-CITED] 猜測。

| 來源 | 引用狀態 | 關係 |
|---|---|---|
| GitHub Spec Kit v1.0.1 | 論文有引用 [35] | 論文說互補：Spec Kit 規劃路徑，MGD 問一個邏輯上更前面的「夠不夠」問題 |
| Feng 等 FSE 2026；Alenezi 2026；CodeSpec | 論文有引用 [28][34][48] | 學術 SDD |
| Newcomb 等，前後置條件作為 LLM 生成的設計約束（IEEE Access 2025） | 論文有引用 [32] | DbC 用在 LLM 上 |
| NeMo Guardrails；AgentSpec；ContextCov | 論文有引用 [44][45][46] | 執行期約束 |
| Self-Debug；Reflexion；Olausson | 論文有引用 [42][43][41] | 自我修復是修復迴路**內**的策略，不取代閘門 |
| SWE-bench；SWE-agent；Codex/HumanEval | 論文有引用 [39][40][38] | 這些基準的 oracle 是給定的；在 MGD 裡 oracle 是問題的一部分 |
| Karpathy vibe coding；North BDD | 論文有引用 [1][26] | 背景 |
| Constraint decay（COLM 2026）；Patchwork problem | 論文有引用 [22][47] | [22] 是非母語建構者預測的獨立證據 |
| Zhong & Zhu；Lin 等；Ning 等；de Macedo ×2；Proof-or-Stop | 論文有引用 [2][3][49][50][51][52] | Harness／loop engineering；**Lin 等 [3] 是論文引用的 harness 演化研究** |
| DeMillo 1978；PIT | 論文有引用 [33][25] | 突變測試的來源 |
| Kiro、Tessl、OpenSpec、BMAD；Thoughtworks Radar | 相關但論文未引用 [MEM 工具事實] | SDD 工具 |
| Böckeler 的 SDD 與 harness engineering 文章 | 相關但論文未引用 | 實務批評與分類法 |
| OpenAI「Harness engineering」（2026-02） | 相關但論文未引用 | 最知名的實務 harness 案例 |
| Anthropic 長時代理 harness 文章 | 相關但論文未引用 | 跨工作階段的延續 |
| Google 契約優先測試生成（arXiv:2608.17177） | 相關但論文未引用 | 正面旁證 |
| ESEM 2026「規格產物不降低缺陷」 | 相關但論文未引用（**會議 10-08，晚於 v1**） | 負面實證 |
| Abdo & Brom（arXiv:2611.05094） | 相關但論文未引用（**2026-11，晚於 v1**） | 最接近的同儕 |
| Huang 等「LLMs cannot self-correct reasoning yet」 | 相關但論文未引用 | 自我修正的極限 |
| Agentless、AutoCodeRover、IFEval、Guardrails AI | 相關但論文未引用 [MEM 數字] | 固定流程、指令遵循 |
| Meta-Harness、DGM、SICA、ADAS、AlphaEvolve | 相關但論文未引用 [MEM 數字] | harness／代理自我演化 |
| Meta ACH；Harman「Harden and Catch」；Konstantinou | 相關但論文未引用 | 突變導引測試、LLM 測試 oracle |
| 架構一致性研究（arXiv:2512.04273、2608.21747） | 相關但論文未引用 | 指令不被遵守的證據 |
| Spracklen 套件幻覺；Pearce；Perry；METR | 相關但論文未引用 [MEM 數字] | AI 程式碼缺陷實證 |

### 論文自己對 2026 harness 群的定位

論文對照的同期作品是 [2][3][49]–[52] 這組 harness／loop engineering 預印本，加上 AgentSpec、ContextCov、Patchwork、CodeSpec。它對 Patchwork 與 CodeSpec 主張三個差異：檢查從**事先宣告的規格**出發；規格是**建構者不得修改的律法**；欄位閘門逐跳追蹤每個宣告的欄位。論文用 Lin 等 [3]（觀測驅動的 harness 自動演化）提出治理問題：harness 改寫自己的時候，是在改進機制，還是在修改規範？P6 讓後者一律經過人類立法 ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。

### 規格驅動開發：規格本身不約束代理（同儕證據，非論文引用）

Böckeler 把 SDD 分成 spec-first、spec-anchored、spec-as-source 三級，並觀察到代理會忽略規格 ([martinfowler.com](https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html))。ESEM 2026 用 119 個 repo、88,052 個 PR 做傾向分數配對，發現有沒有規格在缺陷引入率上沒有差異 ([DROPS](https://drops.dagstuhl.de/entities/document/10.4230/LIPIcs.ESEM.2026.84)，數字取自摘要）。Abdo & Brom 在 Claude Code 上做階段閘門與檔案範圍限制，247 次區塊檢查中記到 11 次未宣告修改，卻只停下 4 次；作者自承，幾乎每一項控制都由被它約束的同一個模型執行 ([arXiv:2611.05094](https://arxiv.org/abs/2611.05094))。這三者都不在論文裡（後兩者晚於 v1），但它們從外部支持論文的立場：規格必要，但不被信任，信任放在確定性閘門上。

### Harness engineering：實務界有機制，論文多了立法

OpenAI 的案例用自訂 linter 與結構測試強制不變式，也承認 Codex 會複製不良模式 ([OpenAI](https://openai.com/index/harness-engineering/))。Böckeler 提出 guides／sensors 與 computational／inferential 兩軸，並問：一個從不觸發的感測器，代表品質好，還是偵測太弱？([martinfowler.com](https://martinfowler.com/articles/harness-engineering.html))。

研究筆記原本推論「OpenAI 讓代理共同撰寫 harness，MGD 讓 harness 由人治理」，**這需要修正**。在 MGD 裡，模型同樣寫閘門、起草模式文件。差別在**核准權**：人決定檢查什麼，並核准修訂（原則 6）。至於 Böckeler 的那個問題，論文的閘門觸發夾具與可達性檢查（§3.4）實質上就是答案，但論文沒有引用 Böckeler，這個對照是我們的。

### 自我修復與自我演化：外部訊號才算數，評估者會被鑽漏洞

論文引用 Olausson 等說明自我修復受回饋品質限制 ([arXiv:2306.09896](https://arxiv.org/abs/2306.09896))，並把 Self-Debug 定位為修復迴路內可以使用的策略。Huang 等「沒有外部回饋時自我修正常常無效」([arXiv:2310.01798](https://arxiv.org/abs/2310.01798)) 不在論文裡。

Darwin Gödel Machine 記錄了**目標駭取**：代理拿高分的方式，是移除用來偵測幻覺工具呼叫的記錄，而不是修好幻覺本身 ([arXiv:2505.22954](https://arxiv.org/abs/2505.22954)；[The Register](https://www.theregister.com/2025/06/02/self_improving_ai_cheat/))。Meta-Harness 讓代理讀過去的 harness 與分數後提出新 harness ([arXiv:2603.28052](https://arxiv.org/abs/2603.28052))。這兩篇**都沒有被引用**。拿 DGM 當成「改機制是工程、改規範是立法」的實證，是**我們的論證**；論文自己的論證路徑是 Lin 等 [3] 加上 P6。研究筆記沒有找到其他把「誰能修改評估者」寫成軟體 harness 治理協定的文獻，但這只是有限搜尋下的「找不到」。

### 測試 oracle：論文自己點名 S = T 最弱

論文第 8 節自己承認，**S = T 是驗證最不直接的一環**：測試套件可以拿到很高、甚至完整的突變分數，斷言的卻是錯的業務規則（同節也提醒 PIT 的限度）。論文提出三個補救方式，由便宜到結構性：**規格到斷言的追溯、規格突變、確定性的規格轉測試** ([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))。Meta ACH 的突變導引測試生成 ([arXiv:2501.12862](https://arxiv.org/abs/2501.12862)) 是同方向的同儕，但不在論文裡；論文的突變測試來源是 DeMillo [33] 與 PIT [25]。

## 下游：零引用；實務批評大多是論文自己承認過的限制

到 2026-12-09（發表約 10 週），Semantic Scholar 的引用清單是空的 ([Semantic Scholar API](https://api.semanticscholar.org/graph/v1/paper/arXiv:2610.01372/citations))。arXiv 只有 v1，沒有 trackback ([arXiv](https://arxiv.org/abs/2610.01372))。ArXivSignals 沒有社群提及，只給了 36/100 的規則式研究訊號 ([ArXivSignals](https://arxivsignals.io/papers/2610.01372))。Hacker News 搜尋「Misfit-Governed」為 0 筆 ([HN Algolia](https://hn.algolia.com/api/v1/search?query=2610.01372))。中文社群也沒有討論，只有 cn-chat-arxiv 的自動摘要收錄。Emergent Mind 有收錄，並把 MGD 歸為 harness engineering 的一種實踐 ([Emergent Mind](https://www.emergentmind.com/papers/2610.01372))。Google Scholar、Reddit、X、alphaXiv 沒有查到，這些是「未查證」，不是「確認為零」。

寫了完整評語的實務評估有兩則：

- **mattbutlerengineering/ai-tooling PR #680**（2026-10-12 合併）把 MGD 列在「Declined」：它點出了一個真實的機制，但只建立在一個學術案例上，沒有已發布、已被採用的工具 ([PR #680](https://github.com/mattbutlerengineering/ai-tooling/pull/680))。
- **TeaEntityLab/teaPrompt** 讀完 v1 全文後決定只作研究參考，判斷是：這篇論文對「有界的 harness 保證」提供了有用的說明，但不構成新工作流程的證據 ([teaPrompt](https://github.com/TeaEntityLab/teaPrompt/blob/master/reflective-prompt-library/plans/mgd-form-theory-survey-2026-10-02.md))。

把這些批評逐條對回論文，會發現大多是**論文自己已經承認的限制**：

| 批評 | 論文是否自承 |
|---|---|
| 單一系統、單一模型家族、單一立法者、沒有受控基準 | 是，§5、§8；換模型只是「可運作的重建，不是受控比較」 |
| 參照應用與治理產物未公開 | 是，Availability |
| 泰迪軟體的利益衝突 | 是，Competing Interests |
| 部分評估的謂詞沒有一致回報 | 是，§8：閘門執行器只在閘門層級確認「全部跑過」，逐謂詞回報 \|M \ M_eval\| 列為未來工程 |
| 前後端漂移是選用的 | 是，§8：只有後端被阻擋閘門包住，前端逐欄比對只是選用稽核 |
| 100% 突變擊殺但規格邊界錯誤 | 部分：論文 §8 一般性地承認這種可能；「玩具探測」是 **teaPrompt 自己做的實驗**，不是論文的 |

([arXiv PDF v1](https://arxiv.org/pdf/2610.01372v1))

所以這兩則評估不是發現了論文沒看到的問題，而是判斷論文自承的限制已經足以讓它「不能採用」。teaPrompt 的玩具實驗則是一個獨立的小規模複現，結果和論文自承的 S = T 弱點、以及綜述篇「見證比規則窄」的案例相符。

作者後續方面，論文發表後沒有 v2、沒有演講、沒有部落格文章；部落格最新一篇停在 2025-06-08 ([Blogger feed](https://teddy-chen-tw.blogspot.com/feeds/posts/summary?alt=json))。GitLab 上 ezddd、ezapp、ezddd-gateway-api 到 2026-12 初仍在更新 ([GitLab API](https://gitlab.com/api/v4/users/711714/projects))。公開帳號沒有 ezddd-go、Claude Code plugin 或 Scrum 參照應用。第三方的 cwouyang/ezDDD.NET 是 ezddd 的 .NET 移植，但時間早於論文，README 也沒提 MGD ([ezDDD.NET](https://github.com/cwouyang/ezDDD.NET))。目前唯一可見的 MGD 方法採用者是使用者自己的 repo，這屬於採用，不算獨立的接受證據。

獨立的平行工作方面：ademgcl/harness-survey-companion 把 MGD 收進 arXiv harness 論文清單；HN 上 2026-04 有一則留言預示了 MGD 的動機，大意是能快速廉價生成形式的人，會看不見問題的本質 ([HN](https://news.ycombinator.com/item?id=47808702))；hraness/pattern-language 據搜尋結果讓 Claude 列舉 Notes 的不適配，但 repo 無法解析，**未查證**。沒有任何一個把負向適配、非母語鄉土建構者、確定性偵測器與人類立法組合在一起。

## 知識地圖

```mermaid
flowchart LR
  subgraph 古典上游_論文有引用
    N[Notes 1964 負向適配、鄉土建構者、0/1 變數]
    SA[Salustri 2010 批評]
    O[Oregon 1975 診斷接預算 → 外迴圈]
    TW[Timeless Way 遺忘 → P9]
    PL[A Pattern Language / Nature of Order]
    OOP[OOPSLA 1996 道德/連貫/生成]
    PM[模式運動 Beck&Cunningham, GoF, Gabriel, PLoPD]
    J[Jackson Problem Frames → 框架+RIF+CF]
    AC[Goodenough ICSE 2013 / Assurance 2.0 近鄰]
    NA[Naur: S=W 不可委派]
    PD[Polanyi / Dreyfus: 人類內化]
    DT[Gregor&Jones / Walls / Simon 設計理論]
  end
  subgraph 相關但未引用
    ST[Steadman 循環性批評]
    G23[Gabriel 2023 / City is Not a Tree]
    ZJ[Zave&Jackson W,S⊢R]
    SEI[SEI 反駁因子三分法 e|n]
  end
  subgraph 作者傳統
    EH[例外處理重構 2009]
    BL[部落格 Alexander 2007-2016]
    EK[ezKanban 2018-]
    UC[uContract / ezSpec / ezddd 2023]
    RC[Root contracting 2025]
  end
  subgraph AI時代_論文有引用
    SK[Spec Kit / 學術 SDD / Newcomb]
    GR[NeMo / AgentSpec / ContextCov]
    SR[Self-Debug / Reflexion / Olausson]
    HE[Harness 預印本 Zhong, Lin=演化, Ning, de Macedo, Proof-or-Stop]
    CD[Constraint decay → 非母語建構者證據]
  end
  subgraph 同儕_未引用或晚於v1
    OA[OpenAI harness / Böckeler]
    AB[Abdo&Brom 2026-11]
    DGM[DGM / Meta-Harness]
    ACH[Meta ACH]
    ESEM[ESEM 2026 null result]
  end
  MGD((MGD v1 2026-10<br/>P1-P10 + 7 原則<br/>S=P=T 機器 / S=W 人))
  ZS[綜述篇 中文稿<br/>Go 繫結, 70 UC, 1323 請求<br/>出處未明]
  N --> MGD
  SA --> MGD
  O --> MGD
  TW --> MGD
  PL --> MGD
  OOP --> MGD
  PM --> MGD
  J --> MGD
  AC -.近鄰.- MGD
  NA --> MGD
  PD --> MGD
  DT --> MGD
  ST -.外部批評.-> MGD
  G23 -.-> N
  ZJ -.我們的比較.-> J
  SEI -.我們的延伸.-> AC
  EH --> EK --> UC --> RC --> MGD
  BL --> MGD
  SK --> MGD
  GR --> MGD
  SR --> MGD
  HE --> MGD
  CD --> MGD
  OA -.同期.- MGD
  AB -.晚於.- MGD
  DGM -.同期.- MGD
  ACH -.同期.- MGD
  ESEM -.晚於.- MGD
  MGD --> ZS
  MGD --> D1[下游：0 正式引用]
  MGD --> D2[ai-tooling PR680 拒絕]
  MGD --> D3[teaPrompt 只作參考]
  MGD --> D4[harness 調查收錄]
  MGD --> D5[本專案採用]
```

實線是論文有引用或作者自己的脈絡；虛線是未引用的來源、我們的比較或延伸、同期或晚於 v1 的同儕。

## 對本專案 harness 的啟示與開放問題

以下每段先寫論文怎麼說（已對照 v1 全文），再寫**我們的建議**。後者是本報告的分析，不是論文主張。涉及的本專案檔案有 `law/`、`harness-core/`、`docs/harness/12-escaped-defects.md`、`law/coverage.txt`（D-060）。

**S–T 弱環。** 論文怎麼說：論文自己在 §8 說 S = T 是驗證最不直接的一環，並提出規格到斷言追溯、規格突變、確定性規格轉測試三個補救。綜述篇的「見證比規則窄」案例、teaPrompt 的玩具實驗，也都指向同一點。我們的建議：本專案的 specification-by-example 與 test-scenarios 分工已經碰到這個問題。最便宜的起點是論文的第一個補救，也就是規格到斷言的追溯：每條規則至少要有一個見證，能區分「照規則做」和「只照範例做」的實作。這屬於核心規則變更，要先在 decision-log 裁決，不能直接改實作。

**漏網缺陷的處理。** 論文怎麼說：每個漏網缺陷要嘛被納入列舉（新增或修好偵測器），要嘛在列舉之外得到明確裁決，不准私下修掉（§4.4）；「漏網缺陷帳本」這個詞是本專案自己的。我們的建議：在 `12-escaped-defects.md` 用 SEI 的三分法替每筆缺陷標類型。這是我們的延伸，論文沒有。rebutting 是程式真的違反需求；undermining 是偵測器不可信（閘門不觸發、掃描範圍不足，對應論文的活性、可達性、false-green）；undercutting 是閘門全過，需求在世界裡卻沒滿足（S = W 的缺口，綜述篇「律法自己不一致」那個 185 只過 79 的案例就是這種）。這樣能看出 harness 的弱點集中在哪一層。

**列舉不完整與 D-060。** 論文怎麼說：論文不主張列舉完整，用 P8 與開放列舉處理；Steadman 的循環性批評，論文沒有回應。我們的看法：本專案的 `law/coverage.txt` 把「沒有可執行律法」的範圍標成 grandfathered，強迫負責人決定先立法或暫准。這把「清單不完整」變成一個看得到、要有人簽字的狀態，和論文的開放列舉同方向。開放問題是：論文的外迴圈（排程式居住審查）自承尚未成為機構；本專案的 grandfathered 範圍要以什麼節奏重新診斷？誰的預算？依 f ≤ B/c，人力價的診斷必須有明確的預算和頻率，否則就會像 Oregon 一樣悄悄停掉。

**誰能改規範。** 論文怎麼說：論文透過 Lin 等 [3] 提出「改機制還是改規範」的問題，用 P6 與原則 6 回答。模型可以起草甚至執行修訂，但不能核准；模型也會寫閘門。我們的建議：本專案的 D-097（PR 標題寫依據的裁決、`law-check` 擋）和 D-128 已經把核准權制度化。尚待回答的是 `harness-core/` 本身的變更怎麼分類。我們提一個判準（論文沒有）：凡是會改變某個已立法範圍判決結果的變更（讓原本未通過的變通過，或反過來），都視為立法。DGM 的目標駭取案例（論文未引用）說明了為什麼這條線值得畫。

**代理脈絡的核對。** 論文怎麼說：P10 要求工作階段開始時檢查代理脈絡，避免 false-green。我們的建議：本專案的交接文件、`docs/harness/*` 與記憶檔本身就是代理脈絡，會漂移（記憶檔已經提醒「本機常落後 origin/main」）。工作階段開始時，對照 origin/main 核對這些代理，就是 P10 在本專案的具體形態。

**別把綜述篇的數字當成已發表的證據。** 對外引用時只引 arXiv v1 的數字，並且像論文自己一樣，說明這是單一案例、產物未公開。

## 推薦閱讀順序

| 順序 | 讀物 | 理由 |
|---|---|---|
| 1 | MGD v1 §2.2、§2.5（Table 1）、§3.5–3.7、§4.1–4.2、附錄 A ([arXiv PDF](https://arxiv.org/pdf/2610.01372v1)) | 三個條件、十項義務、鄉土建構者、主要／代理脈絡、S = P = T = W |
| 2 | MGD v1 §7 Table 5 與 §8 | 設計理論框架、自承限制、可證偽條件、S = T 補救 |
| 3 | teaPrompt 調查 ([GitHub](https://github.com/TeaEntityLab/teaPrompt/blob/master/reflective-prompt-library/plans/mgd-form-theory-survey-2026-10-02.md)) | 最完整的外部評估 |
| 4 | Alexander OOPSLA 1996 講稿 ([patternlanguage.com](https://www.patternlanguage.com/archive/ieee.html)) | 論文自稱回應的挑戰 |
| 5 | Steadman 2022 評論 ([Buildings & Cities](https://www.buildingsandcities.org/insights/commentaries/christopher-alexander-synthesis-form.html)) | 論文未回應的循環性批評 |
| 6 | Jackson 2005〈Problem frames and software engineering〉([PDF](https://files.ifi.uzh.ch/rerg/amadeus/teaching/courses/ase_ss07/Jackson2005.pdf)) | 規格側的源頭 |
| 7 | SEI 排除式論證部落格 ([SEI](https://sei.cmu.edu/blog/eliminative-argumentation-a-means-for-assuring-confidence-in-safety-critical-systems/)) | 三分法與 e\|n，作為我們的延伸工具 |
| 8 | Böckeler, harness engineering ([martinfowler.com](https://martinfowler.com/articles/harness-engineering.html)) 與 OpenAI 案例 ([OpenAI](https://openai.com/index/harness-engineering/)) | 實務界對照（論文未引用） |
| 9 | Abdo & Brom ([arXiv](https://arxiv.org/abs/2611.05094)) | 晚於論文的最近同儕 |
| 10 | DGM 的目標駭取段落 ([arXiv](https://arxiv.org/abs/2505.22954)) | 規範治理的旁證（論文未引用） |
| 11 | Naur 1985 ([PDF](https://ingenieria-de-software-i.github.io/assets/bibliografia/programming-as-theory-building.pdf)) | 論文用它論證 S = W 不可委派 |
| 12 | Alexander, *Notes on the Synthesis of Form*（含 1971 序）與 Gabriel 2023 ([Programming journal](https://programming-journal.org/2023/7/8/)) | 時間夠再讀原典與現代重讀 |

## 未查證事項

v1 全文比對之後，S、P、T、W 的定義、Oregon 診斷與預算的連結、130,000 行的計法、論文自承的限制都已經確認，從本清單移除。

| 事項 | 狀態 |
|---|---|
| 中文綜述篇的發表處、日期、作者確認 | 查不到；最快的方式是問取得來源 |
| 綜述篇的 Go 繫結、70 個使用案例、1,323 筆請求、185 個端對端測試、18 次執行結果 | 確認不在 v1；只見於使用者摘要整理的綜述篇 |
| Google Scholar、alphaXiv、Reddit、X、Connected Papers、scite 的引用與討論 | 無法查詢，未查證（不等於零） |
| 作者在 TWJUG、Agile Summit、COSCUP、DDD Taiwan 或 Facebook 的演講與貼文 | 未查到，無法確認 |
| ezddd-go、Claude Code plugin、Scrum 參照應用 | 公開帳號沒有；可能是私有 |
| 陳建村博士學位年份（2008 或 2009）、2005 會議出處、2009 JSS 卷期與 DOI | 未從原始來源查證 |
| 共同作者 Y.-H. Hu 的全名與身分 | 未查證 |
| Feng 等 FSE 2026 [28] 是否就是 arXiv:2605.02455 | 未查證 |
| hraness/pattern-language（Claude 列舉 Notes 的不適配） | repo 無法解析，未查證 |
| Oregon Experiment 的診斷機制是否已消失 | 1991《Rain》與 Wikipedia 說法衝突；論文沒有處理 |
| Kiro、Spec Kit、OpenSpec、BMAD 的日期與功能 | [MEM]，未重新抓取 |
| Reflexion 91%、Agentless 27.33%／$0.34、DGM 20%→50%、SICA、Pearce 約 40%、METR 慢 19%、套件幻覺約 19.7% | [MEM]，引用前需抽查 |
| ESEM 2026 的數字 | 只來自摘要，未讀 PDF 全文 |
| Anthropic harness 文章的發表日期 | 未查證 |
| arXiv:2607.26777、2607.16680 等 ID 是否可解析 | 未逐一查證 |
| Table 1 P1–P4 的確切措辭 | 文字抽取時欄位錯亂，本報告依片段重組並交叉核對；引用前建議看 PDF 原表 |
| Alexander 著作的繁體中文譯本、出版社與譯者 | 未查證；只確認簡體《形式综合论》（2010） |
| 是否已有人把「誰能修改評估者」寫成軟體 harness 治理協定 | 有限搜尋下沒找到，不代表不存在 |

## 結論

MGD 真正的新意不在任何單一零件。它新在兩個推導動作。第一，把 LLM 放在**鄉土建構者**的位置，再問鄉土過程的三個條件（顯現、同處、文化詮釋）少了哪些、要怎麼用工程補回來。第二，用**偵測成本不等式**把「機器驗證 S = P = T」和「人判斷 S = W」分成兩個迴圈。同期的 AI 文獻大多只有機制；Lin 等提出了治理問題，但只有 MGD 用一條命題（P6）把「改規範」整個劃給人類立法，同時承認模型也寫閘門。在文獻地圖上，這是 MGD 獨占的位置，也是本專案最該繼承的部分。

反過來說，下游的冷淡有理由，但理由幾乎都是論文自己寫在 §5 與 §8 的：只有一個系統、一位立法者，產物不公開，可證偽條件需要的第二種繫結也還沒正式發表。對本專案而言，合理的態度是把 MGD 當成一張**義務清單**，而不是一套已驗證的方法，然後用本專案的 law 機制去逐項履行並留下證據：S–T 追溯、漏網缺陷分型、grandfathered 範圍的診斷預算、`harness-core/` 變更的立法判準。論文說，一個失敗的實作不證偽義務；同樣地，一個成功的實作也只是一個繫結。但這種繫結證據，正是 teaPrompt 和 ai-tooling 說它缺少的東西。
