# macOS 真實桌面互動驗證

## 2026-11-07 實際結果：受環境阻擋

本次嘗試啟動產出的 `.app`，沒有以單元測試或模擬 IPC 取代桌面結果。

| 檢查 | 結果 | 證據 |
| --- | --- | --- |
| Bundle 可執行檔 | 通過 | `Contents/MacOS/free-code-editor` 存在、可執行，為 arm64 Mach-O；名稱符合 `CFBundleExecutable` |
| 原始 bundle 簽章 | 失敗，已修正 | 原本只有 linker 的 ad-hoc 簽章，`codesign --verify` 回報 `code has no resources but signature indicates they must be present` |
| 修正後重新打包 | 通過 | `bundle.macOS.signingIdentity` 設為 `-`，`npm run bundle` 成功 |
| 修正後 bundle 簽章 | 通過 | `codesign --verify --deep --strict --verbose=2` 回報 `valid on disk` 及 `satisfies its Designated Requirement` |
| LaunchServices 啟動 | 失敗 | `open -n` 回傳 `NSOSStatusErrorDomain -10827`，即使可執行檔存在且修復簽章後仍無法啟動 |
| 直接啟動修正後的執行檔 | 失敗 | 程序立即中止，exit code `134`，未取得視窗 |
| CoreGraphics 桌面工作階段 | 不可用 | `CGSessionCopyCurrentDictionary()` 回傳 nil |
| CoreGraphics 視窗清單 | 不可用 | `CGWindowListCopyWindowInfo()` 回傳 nil |
| 輔助使用及畫面擷取 | 不可用 | `AXIsProcessTrusted()` 與 `CGPreflightScreenCaptureAccess()` 均為 false |
| 開檔、輸入、儲存、Markdown、LSP UI | **尚未驗證** | 沒有可操作的編輯器視窗 |

以上是目前受限執行程序所見的結果，不代表使用者的 macOS 沒有登入桌面，也不能把啟動失敗單獨歸因於簽章。沒有調整系統安全設定或授予桌面控制權限。

## 再次驗證：仍無法取得桌面

依再次要求，重新執行 `npm run test:desktop:preflight -- --launch`，並直接呼叫 LaunchServices 與 System Events；未重跑模擬 IPC 測試來替代桌面操作。

- 前置檢查 exit code：`2`，結果 `DESKTOP_BLOCKED`。
- `packageValid: true`、`signatureValid: true`。
- `graphicalSessionAvailable: false`、`windowListAvailable: false`。
- `accessibilityTrusted: false`、`screenCaptureAllowed: false`、`editorWindowsVisible: 0`。
- 直接 `open -n` 仍回傳 `NSOSStatusErrorDomain -10827`；System Events 查詢也回傳 `-10827`。
- 本次可用工具未提供桌面畫面、滑鼠或鍵盤控制介面。

結論：目前對話的執行程序仍無法取得或控制實際視窗，所有互動驗收項目維持「受阻，未執行」。再次執行同樣的建置或單元測試不會解除這個條件；須在能存取 macOS 圖形桌面的工作階段繼續。

## 在 macOS 圖形工作階段重現

使用登入 macOS 桌面的「終端機」App，於 repository 根目錄執行：

```sh
npm run bundle
npm run test:desktop:preflight -- --launch
```

`test:desktop:preflight` 驗證 bundle、簽章及桌面 API 的可用性；只有加上 `--launch` 且有可用圖形工作階段時，才送出啟動請求。它不要求權限、不點擊視窗，也不宣稱功能測試通過。

結果與 exit code：

- `PACKAGE_FAILED`／`1`：bundle 或簽章有問題。
- `DESKTOP_BLOCKED`／`2`：無法取得桌面或自動控制所需條件。
- `PREFLIGHT_READY`／`0`：可繼續驗證；**不代表互動功能已通過**。仍須查看啟動結果與實際視窗。

手動操作不需要為這個檢查程序授予輔助使用權限。若只想手動開啟：

```sh
open "src-tauri/target/release/bundle/macos/Free Code Editor.app"
```

ad-hoc 簽章僅供本機開發使用，未使用 Developer ID 或 Apple 公證；詳見 [Tauri 簽章文件](https://v2.tauri.app/distribute/sign/macos/#ad-hoc-signing)。

## 測試資料

```sh
npm run test:desktop:fixture
```

指令在系統暫存目錄建立全新的獨立工作區並印出完整路徑，包含 Markdown、圖片、Makefile、C、JavaScript、Python、Bash、CSS 及 HTML。將印出的目錄路徑填入編輯器工具列後按「開啟」。不需要修改 repository 的原始碼。

## 待完成的人工互動驗收

以下各項本次均為「受阻，未執行」。必須在實際 `.app` 中操作並觀察後，才能改成通過。

| 項目 | 操作 | 預期結果 |
| --- | --- | --- |
| 啟動與開專案 | 開啟 `.app`，輸入測試目錄 | 主視窗、檔案樹及狀態列正常顯示，沒有錯誤覆蓋畫面 |
| 快速開檔與命令面板 | `Cmd+P` 搜尋 `mkfl`；再按 `Cmd+Shift+P` | 可選到 Makefile；命令面板顯示可執行命令 |
| 中文輸入與存檔 | `Cmd+N`，以輸入法輸入中文及 emoji，`Cmd+S` 另存為 `notes.md` | 組字不被快捷鍵截斷；存檔後無修改標記，重開內容一致 |
| 外部修改衝突 | 編輯 `notes.md`；用終端機在同一測試檔附加一行，再回到編輯器儲存 | 顯示衝突並保留磁碟內容與尚未儲存的編輯 |
| Makefile | 開啟 Makefile，檢查 recipe 縮排並按 Tab，儲存 | 使用實際 Tab；另在終端機用 `make -n -C 測試目錄 demo` 檢查可解析 |
| 檔案比較 | 對非目前分頁按右鍵選 Compare with active tab；另以 Compare with 選擇分頁或工作區檔案 | 顯示唯讀差異及未儲存內容、可交換左右，關閉後原分頁與內容保留；此項尚未實測 |
| 分割編輯 | 按 `Cmd+\`，右側選擇同一個分頁並編輯 | 兩側內容同步；切換不同檔案後各自保留內容 |
| Markdown | 開啟 README.md，切換 `M↓` | 顯示表格、工作清單、程式碼上色及本機圖片；原始 HTML 不執行 |
| Markdown 清單 | 在清單末尾按 Enter，再於空項目按 Enter | 延續清單／清除勾選；空項目結束清單；程式碼區塊不延續清單 |
| 資料夾搜尋 | 在檔案樹對資料夾按右鍵，選「在資料夾中搜尋」，輸入關鍵字，再切回整個工作區 | 僅顯示該資料夾及子目錄結果；點選能開啟正確檔案；切回後涵蓋整個工作區；此項尚未實測 |
| Git 歷史 | 開啟 Git → 歷史，載入更多，選取一般／初始／合併提交及重新命名／刪除檔案 | 作者、時間及訊息正確；分頁不重複；差異使用歷史內容且不改動工作目錄；此項尚未實測 |
| Git 面板 | 在 repository 根目錄開啟 Git，逐檔暫存／取消暫存、檢視差異並提交 | 分支與狀態正確；HEAD／Index／工作目錄差異正確，未儲存編輯保留；此項尚未實測 |
| 終端機字型 | 啟動含 Powerline／Git 圖示的 shell 主題 | 本機 Nerd Font 透過 FontFace 載入，符號不再顯示空框；CoreText 已驗證 SauceCodePro 字型檔包含 U+E0B0、U+E0A0、U+F126 字形，WebView 實際顯示尚未實測 |
| 終端機 | 開啟終端機，執行 pwd、彩色輸出、互動指令與 Ctrl+C，隱藏後重開、重啟及切換工作區 | cwd、ANSI、輸入、縮放、隱藏保留與重啟／切換清理正確；此項尚未實測 |
| 專案搜尋 | `Cmd+Shift+F` 搜尋 `answer`，點選結果 | 正確開檔並跳到命中位置 |
| C LSP | 在 LSP 設定確認 clangd，開啟 main.c，游標放在 return 後的 answer，執行前往定義 | 顯示已連線，跳到第一行定義；hover、補全與診斷可依伺服器能力操作 |
| 符號重新命名 | 在 answer 上按 F2 改名 | 定義與參照更新，保留為未儲存修改；儲存前磁碟保持原內容 |
| 未儲存關閉 | 修改檔案後關閉分頁或視窗，分別選取消／儲存／捨棄 | 取消保留編輯；儲存正確落盤；捨棄後不在下次啟動復活 |
| 工作階段 | 儲存檔案並切換語言／分割，關閉再重開 | 恢復分頁及配置；已捨棄內容不復原 |
| 其他語言 | 自行安裝並設定其他語言伺服器，逐一開啟 fixture 檔案 | 每個伺服器的補全、診斷及跳轉分別確認；未安裝者標記未測，不以 clangd 代替 |

驗收記錄應包含日期、macOS／CPU、程式版本、每項結果、錯誤訊息及必要的該程式視窗截圖。沒有畫面或操作證據時，不以「打包成功」填寫為通過。

## Windows／Linux 支援與待驗證狀態

已加入 Windows ConPTY（PowerShell、輸入／輸出獨立執行緒、尺寸同步、Job Object 清理）及 Linux Unix PTY 平台分流。Windows NSIS／MSI 與 Linux DEB／AppImage 使用各平台 Tauri 設定；GitHub Actions workflow 在三平台原生執行測試與打包。

| 平台 | 本次可確認 | 尚未完成 |
| --- | --- | --- |
| macOS | Rust 42 項、Node 50 項通過；型別檢查、Clippy、正式建置與 `.app` 打包 | 真實 WebView／桌面互動 |
| Windows | ConPTY、外部連結、字型與路徑處理原始碼；安裝包設定；已加入 Windows runner 與 ConPTY 服務測試 | 原生編譯／Clippy／測試、NSIS／MSI 產物、WebView2 與桌面互動 |
| Linux | Unix PTY 分流、xdg-open、字型與打包設定；已加入 Ubuntu runner | 原生編譯／測試、DEB／AppImage 產物、WebKitGTK 與桌面互動 |

目前僅安裝 macOS Rust target，Docker daemon 未啟動，亦未在本次工作中執行遠端 CI。原始碼完成與 workflow 存在均不代表 Windows／Linux 已驗證。

目標平台需另外驗收：非 ASCII 工作區、Windows 磁碟機／UNC 路徑與根目錄另存新檔、檔案樹與搜尋結果跳轉、Git 暫存與提交、npm LSP 啟動器、中文輸入與 Nerd Font、Ctrl+C／互動終端機、關閉／重啟後程序清理、設定恢復及 HTTP(S) 外部連結。Linux 應分別確認 X11／Wayland 環境。

### Windows CI ConPTY 測試修正

使用者提供的 Windows CI 記錄為 39 項中 38 項通過，ConPTY marker 斷言失敗，十萬檔案測試則成功。已修正測試的啟動等待、跨讀取 VT 解析、游標回報、期限與失敗診斷，Windows CI 改循序執行 Rust 測試；未略過 ConPTY 或縮小大型工作區測試。本機 macOS 42 項 Rust 測試與 all-targets Clippy 通過，修正後的 Windows runner 尚待重新執行。

### Windows ConPTY 標準串流隔離修正

後續 CI 為 41 項中 40 項通過，ConPTY 顯示 `command_sent=false, exited=true`，輸出只有清屏、視窗標題及輸入模式切換，PowerShell 未進入提示字元。前一版等待與 VT 解析未解決實際程序提前退出。

已補上 `STARTF_USESTDHANDLES` 與空標準 handles，避免重複使用 CI 父程序被重新導向的標準串流；依據為 [Microsoft Terminal 的問題說明](https://github.com/microsoft/terminal/discussions/15814) 與 [node-pty 的啟動設定](https://github.com/microsoft/node-pty/blob/main/src/win/conpty.cc)。新增以空 stdin、管線 stdout／stderr 啟動真正 smoke test 的 Windows 回歸測試，並在提前退出時回報 exit code。保留原本的啟動等待、VT 處理、期限與十萬檔案測試。修正後 Windows CI 尚待重跑，不將本機 macOS 通過視為 Windows 已通過。

### 中文編碼、minimap 與文字檔容量

macOS Rust 46 項、Node 60 項通過（另 1 項 Make 測試略過）。服務測試涵蓋 Big5、GBK、GB18030 無損讀寫、CRLF、無法表示字元拒絕覆寫、搜尋、Git 差異與 100 MiB 邊界；前端狀態測試涵蓋編碼恢復與 LSP 跨檔編輯保留編碼。

待真實桌面驗收：開啟 Big5／GBK 檔並選編碼、修改儲存後以外部工具核對 bytes、另存轉碼、搜尋及 Git 差異選編碼、切換 minimap 後重啟、100 MiB 檔的開啟與編輯效能，以及超出 32 MiB 工作階段備份的錯誤提示。Windows／Linux 原生轉碼與 GUI 仍待 CI／目標平台驗證。

### AI Agent（2026-11-09）

已整合 Rust 任務迴圈、相容 API／Ollama 串流連線、系統憑證庫介面、每工作區歷史、文件工具、獨立 shell、自動模式授權、逐次批准與 Monaco 差異預覽。HTTP 使用系統 curl；憑證不出現在 process argv、設定或對話中。

已驗證的範圍：以注入的模型回應驅動原生 Agent，讀檔後修改兩檔並執行真正 shell 指令，檢查事件序號與歷史往返；以真實 Python 子程序提供 SSE fixture，檢查 stdin 憑證傳遞與中文分段。另測試拒絕、取消、逾時、輸出上限、關閉 stdout 的子程序、忽略規則、符號連結、未儲存文件、外部衝突、部分失敗與 Big5／CRLF 保留。這些測試使用測試副本，不操作使用者的憑證庫。

本環境 localhost:11434 沒有 Ollama，且建立 loopback HTTP fixture 時回傳 EPERM；因此未驗證實際 curl→HTTP 模型服務。也沒有可用的真實桌面圖形工作階段，不能將原生測試及打包視為完整 UI 驗收。

待人工驗收：啟動 Ollama 或設定相容 API，測試串流與工具呼叫；分別以確認與自動模式完成雙檔修改和測試；拒絕與取消後確認無後續操作；API Key 保存、重啟載入與刪除；檢查每工作區對話隔離、清除、關閉期間停止程序；在 Windows／Linux 重跑原生測試及 UI 驗收。

2026-11-09 本機驗證：Rust 56 項通過，Node 63 項通過、1 項 Make 測試略過；格式、all-targets Clippy、TypeScript／Vite 及 macOS `.app` 打包通過。

### Ubuntu 24.04 CJK 字形（2026-11-09）

使用者回報介面與編輯區中文顯示方框／空白。已補上介面、Monaco／差異檢視、Markdown 與終端機的明確 Noto CJK 備援，Linux `.deb` 加入 `fonts-noto-cjk`／`fontconfig` 依賴，CI 建置環境亦安裝字型。AppImage 仍須主機自行安裝 CJK 字型。

本機為 macOS，尚未在 Ubuntu 24.04 WebKitGTK 真實視窗驗證。目標驗收：安裝字型、執行 `fc-cache -f`，確認 `fc-list :lang=zh family` 有 CJK 字型；重新啟動後驗證選單、編輯區、差異比較與 Markdown 中的「繁體中文、简体中文」。

### Windows Git CRLF 測試隔離（2026-11-09）

使用者回報 Big5 Git 差異測試預期「下午\r\n」，但索引實際為「下午\n」。Git 的 `core.autocrlf` 正規化可造成此差異，並不表示磁碟文件被轉碼。測試 fixture 現在固定 repository-local `core.autocrlf=false`，並透過暫存 repository 的 `.git/info/attributes` 保留原始 bytes，排除全域 attributes 的文字／編碼／filter 干擾；正式 Git 服務維持使用者的設定。

新增 `autocrlf=true` 的回歸測試，驗證 Big5 索引為 LF、工作目錄仍為 CRLF，且讀取差異不改動文件。macOS 本機 Git 服務 5 項測試通過；另以臨時全域 `autocrlf=true` 與 `* text eol=lf` 設定重跑 5 項亦通過，all-targets Clippy 通過。未改使用者全域 Git 設定，Windows runner 仍需重跑確認。

### Windows Job Object FFI 宣告（2026-11-09）

統一 AI 程序與終端機的 `CreateJobObjectW` 第一個參數為 `*const c_void`，空參數使用 `ptr::null()`，消除 `clashing_extern_declarations`，未停用任何警告。對照 [Microsoft Rust API 定義](https://microsoft.github.io/windows-docs-rs/doc/windows/Win32/System/JobObjects/fn.CreateJobObjectW.html)。

本機擷取兩處共用的四個 extern 宣告，以 `rustc --emit=metadata -Dclashing_extern_declarations` 編譯通過；回填原本的 mutable pointer 宣告可重現衝突。格式與 all-targets Clippy 通過。本機沒有 Windows Rust target，完整 Windows 編譯及 Job Object 執行仍待 CI。

### Linux Wayland 執行期依賴（2026-11-09）

使用者回報 `libwayland-client.so.0` 缺失，動態連結器於程式進入點之前中止。`.deb` 增加明確的 `libwayland-client0` 依賴，README 加入既有 Ubuntu 安裝的修復方式。CI 新增乾淨 Ubuntu 24.04 容器安裝實際 `.deb`，檢查 `ldd` 無 `not found`、Wayland client 套件及 CJK 字型；使用打包產物驗證，避免建置主機上的開發套件掩蓋依賴缺漏。

本機 macOS 僅能檢查 shell 語法與設定，沒有可用的 Linux Docker daemon／原生 Linux 產物；新容器檢查尚待 CI 執行。尚未確認使用者啟動的產物格式，不將 `.deb` 修正宣稱為 AppImage 已完成驗證。

### AI 行內補全與 symlink（2026-11-10）

已接入 Monaco 行內建議，沿用 AI 設定／憑證，預設關閉，僅傳送有界游標上下文；支援取消、過期版本／工作區檢查、IME、多游標／唯讀停用、LSP 優先、CRLF 與 UTF-8 邊界。前端 adapter 測試使用模擬 Monaco／IPC，原生測試使用程序型 SSE fixture，驗證無 tools、128 token 上限與 15 秒逾時參數；不等於真實模型的建議品質或 WebView Tab／Esc 操作已驗證。

單層檔案列舉現在回傳 symlink 狀態，UI 顯示連結標記／目標；目錄連結不展開，外部／失效連結不可開啟。Unix 實檔測試驗證內部檔案、目錄、外部、失效、循環連結及透過檔案連結儲存仍保留連結；Node 測試涵蓋樹狀模型與 React 靜態渲染。Windows symlink 原生行為、三平台真實檔案樹互動仍待驗收。

本機 Rust 61 項、Node 70 項通過，另 1 項 Make 測試略過。型別檢查、Vite、all-targets Clippy 與 macOS 打包通過。待目標環境確認：設定開關保存、真實模型、LSP 選單／Tab／Esc、中文 IME、快速切檔／取消後不插入舊建議、目錄與失效 symlink 的提示。
