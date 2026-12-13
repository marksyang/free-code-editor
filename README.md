# Free Code Editor

版本：**1.1.0**；發行說明見 [v1.1.0](docs/releases/v1.1.0.md)。

Rust / Tauri 2 + React / TypeScript / Monaco 桌面編輯器，包含 macOS、Windows 與 Linux 的平台實作及建置設定。Windows／Linux 原生驗證尚待對應 CI 執行。專案仍在開發中，已加入 LSP 語言智慧功能與 AI Agent，可連接相容 API 與本機 Ollama。

## 開發與建置

需要 Rust stable、Node.js 24、Git，以及下列平台建置工具。首次安裝依賴需要網路連線。

| 平台 | 建置需求 | 安裝包 |
| --- | --- | --- |
| macOS | Xcode Command Line Tools | `.app` |
| Windows 10 1809+／Windows 11 | Visual Studio C++ Build Tools、Windows SDK、WebView2 | NSIS `.exe`、MSI |
| Linux（建議 Ubuntu 22.04+） | GTK 3、WebKitGTK 4.1 及下列開發套件 | `.deb`、AppImage |

Ubuntu 22.04 建置依賴：

```sh
sudo apt-get update
sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev xdg-utils libfuse2 fonts-noto-cjk fontconfig
```

其他發行版與 Windows 工具安裝方式見 [Tauri 官方先決條件](https://v2.tauri.app/start/prerequisites/)。Windows 終端機使用 [ConPTY](https://learn.microsoft.com/en-us/windows/console/creating-a-pseudoconsole-session)，因此應使用 Windows 10 1809 或更新版本。

```sh
npm install
npm run desktop       # 開啟桌面開發環境
npm run build         # TypeScript 檢查與前端正式建置
npm run bundle        # 依本機平台產生安裝包
```

產物位於 `src-tauri/target/release/bundle/`：macOS 為 `macos/`，Windows 為 `nsis/`、`msi/`，Linux 為 `deb/`、`appimage/`。請在目標作業系統原生建置。平台專用設定為 `tauri.windows.conf.json` 與 `tauri.linux.conf.json`，Tauri 會自動合併。

`.github/workflows/desktop.yml` 在 macOS、Windows、Ubuntu runner 執行 Node／Rust 測試、Clippy 與打包並上傳 artifacts；新增 workflow 並不表示遠端執行已通過。目前僅本機 macOS 完成編譯與服務測試，Windows／Linux 原生建置、ConPTY／Linux PTY 與桌面操作待 CI／人工驗證。

## 發佈 1.1.0

版本號需在 `package.json`、`package-lock.json`、`src-tauri/Cargo.toml`、`src-tauri/Cargo.lock` 與 `src-tauri/tauri.conf.json` 保持一致；`node scripts/check-version.mjs` 會驗證它們，tag 必須是 `v1.1.0`。

```sh
git add .
git commit -m "Release 1.1.0"
git tag -a v1.1.0 -m "Free Code Editor 1.1.0"
git push origin main v1.1.0
```

推送 tag 後，三平台 CI 完成測試與打包，再建立 GitHub Release，附上 macOS `.app.tar.gz`、Windows NSIS／MSI、Linux DEB／AppImage 與 `SHA256SUMS.txt`。任一平台失敗時不會執行發佈。macOS 先封裝為 tar.gz 再上傳，以保留 `.app` 執行權限。一般推送 `main` 或手動執行 workflow 只建置 artifacts，不建立 Release。

Release 由獨立 job 使用 `contents: write` 權限與 `gh release create --verify-tag` 建立，不會覆寫已存在的 Release。`docs/releases/v1.1.0.md` 為發行說明來源；建置、簽章與桌面驗證的限制均列於其中。產物也可在本機建置後以 `node scripts/prepare-release-assets.mjs` 整理至 `release-assets/`。

## 已實作功能

- 輸入絕對路徑開啟單檔或專案資料夾；以資料夾名稱為根節點的樹狀檢視（含空資料夾）、開啟檔案清單、分頁、檔名篩選、模糊快速開檔及命令面板。
- 新增未命名檔案、儲存、另存新檔、重新命名、從磁碟重新載入及重新整理檔案樹。新增、另存及重新命名不覆寫既有檔案，父資料夾須已存在。
- 左右分割編輯，可在右側選擇另一個分頁，或以兩個檢視編輯同一個緩衝區。
- Monaco 多游標、搜尋取代、縮圖導覽，以及 C、C++、Rust、JavaScript、TypeScript、JSON、Python、Perl、Bash、CSS、HTML、Makefile、Markdown、Puppet、Pascal 與 BitBake 語法上色。狀態列可手動指定語言。
- LSP 補全（含 snippets）、hover、診斷、定義／參照跳轉及跨檔案符號重新命名；提供伺服器設定、狀態與重新啟動。
- Makefile 預設使用實際 Tab，辨識 `Makefile`、`makefile`、`GNUmakefile`、`*.mk`，保留 recipe 及 `.RECIPEPREFIX` 內容。
- Markdown 清單自動延續、編號遞增、工作清單延續為未勾選項目、空項目結束清單；程式碼圍欄內不自動延續清單。
- Markdown GFM 並排即時預覽，包含表格、工作清單、程式碼上色及本機 PNG／JPEG／GIF／WebP 圖片。停用原始 HTML；遠端圖片預設封鎖，須主動勾選載入。
- 檔案樹資料夾右鍵選單提供「在資料夾中搜尋／Find in Folder…」，限定選取資料夾及子目錄；搜尋面板顯示範圍，可切回整個工作區。資料夾節點亦支援 `Shift+F10` 開啟選單。
- 分頁右鍵選單提供「Compare with…」選擇其他分頁或工作區檔案，亦可「Compare with active tab」。Monaco 唯讀並排差異檢視支援交換左右，使用已開啟分頁的未儲存內容快照；關閉不修改檔案或原分頁。
- Git 面板顯示分支、已暫存與未暫存變更；點選檔名檢視 HEAD／Index／工作目錄差異，可逐檔暫存、取消暫存並提交。請將 repository 根目錄設為工作區，並先儲存編輯；Git 操作使用磁碟內容。「歷史」頁顯示目前 HEAD 可達的提交，每頁 50 筆，支援載入更多；選取提交可查看變更檔案及該版本差異，合併提交以第一個父提交為基準。Push／pull 目前透過終端機執行。
- 內建終端機採 xterm.js 搭配 Unix PTY／Windows ConPTY，從工作區根目錄啟動 shell（macOS／Linux 使用 `$SHELL -i`，預設 `/bin/sh`；Windows 使用 Windows PowerShell），支援 ANSI、互動輸入、Ctrl+C 與視窗尺寸同步。工具列或命令面板可切換；隱藏保留 shell，重新啟動、切換工作區或退出時終止 shell 與前景程序。每工作區一個 shell，畫面保留 5,000 行，待輸出緩衝 256 KiB（超量時顯示提示），單次輸入上限 64 KiB。終端機透過 FontFace 明確載入本機已安裝的 Nerd Font（不隨程式散布字型），並以 SauceCodePro／Meslo／JetBrains Mono 等字型作為名稱備援，顯示 Powerline 分隔符號與 Git 圖示；若仍出現空框，需安裝包含相應字形的 Nerd Font 後重新啟動程式。
- Rust 背景專案搜尋：純文字、可區分大小寫、結果跳轉與取消過期搜尋。每行顯示第一個命中位置，最多 500 行結果；不區分大小寫時採 ASCII 大小寫摺疊。
- 分頁或視窗關閉、切換工作區前，可選擇儲存、捨棄或取消。
- 自動備份分頁、未儲存內容、語言模式、介面語言、分割與預覽設定及視窗尺寸；重新啟動時復原，保留外部修改衝突資訊。
- 繁體中文／英文操作介面切換。

## 語言與檔案辨識

| 語言／格式 | 自動辨識的檔案 | 支援方式 |
| --- | --- | --- |
| Rust | `.rs` | 語法上色；可設定 rust-analyzer 提供 LSP |
| JSON | `.json` | 語法上色、格式化、嚴格 JSON 診斷；可設定 JSON LSP |
| TypeScript | `.ts`、`.tsx`、`.mts`、`.cts`、`.d.ts` | 語法上色、單檔型別診斷與 TSX 解析；專案智慧功能透過 LSP |
| Perl | `.pl`、`.pm`、`.t`、`.psgi` | 語法上色；可設定 Perl Navigator 提供 LSP |
| Puppet | `.pp`（目前的預設解讀） | 資源、變數、註解、字串與運算子的基本上色 |
| Pascal | `.pas`、`.p` | Monaco 語法上色；Pascal 的 `.pp` 請在狀態列手動選擇 `pascal` |
| BitBake／Yocto | `.bb`、`.bbappend`、`.bbclass` | 指派／override、變數展開、續行字串及內嵌 Python／Shell 函式上色 |

既有 C、C++、JavaScript、Python、Bash、CSS、HTML、Makefile 與 Markdown 支援保留。所有模式均可由狀態列手動指定，也可用於 Markdown 程式碼區塊上色，例如 `rust`／`rs`、`typescript`／`ts`、`perl`／`pl`、`puppet`／`pp`、`bitbake`／`bb`。

`.pp` 可能是 Puppet 或 Pascal，目前預設 Puppet，Pascal 可手動切換。`.bb` 以 BitBake recipe 解讀。為避免誤判其他程式的檔案，只有可辨識的 Yocto 路徑會把 `.inc`／`.conf` 自動設為 BitBake，例如 `recipes-core/demo/base.inc`、`conf/layer.conf`、`conf/local.conf`、`conf/bblayers.conf`、`conf/machine/board.conf`；其餘可手動選擇 `bitbake`。

JSON 模式不允許註解與尾逗號，預設不發送遠端 schema 請求。內建 TypeScript worker 可處理目前編輯文件；跨檔案匯入與完整專案分析建議使用已設定的 LSP。

## 資料夾樹狀檢視

側邊欄分為「開啟的檔案」與「資料夾」；英文介面顯示 OPEN FILES／FOLDERS。開啟資料夾後，以該資料夾名稱為根節點，顯示展開箭頭、資料夾／檔案圖示、層級縮排與目前檔案反白。資料夾先於檔案排列，同類依名稱自然排序。

根節點預設展開，子資料夾預設收合；點擊資料夾可展開或收合，點擊檔案開啟編輯。空資料夾會保留為資料夾節點。開啟深層檔案時，自動展開其上層路徑；篩選檔名時保留符合結果的目錄結構。

樹內支援方向鍵導覽：上下移動、右鍵展開／進入、左鍵收合／回上層，Home／End 跳至首尾，Enter 或空白鍵開檔／切換展開。

## 語言智慧功能（LSP）

按工具列的 **LSP**，或在命令面板選擇「設定語言智慧功能」，可設定執行檔、JSON 參數陣列及環境變數。開啟已儲存的程式碼檔案後自動啟動對應伺服器；未命名檔案請先儲存。缺少伺服器時保留基本編輯，安裝後選擇「重新啟動語言服務」。

| 語言 | 預設執行檔 | 參數 |
| --- | --- | --- |
| C、C++ | `clangd`（同專案共用程序） | `[]` |
| JavaScript、TypeScript | `typescript-language-server`（共用設定及程序） | `["--stdio"]` |
| Rust | `rust-analyzer` | `[]` |
| JSON | `vscode-json-language-server` | `["--stdio"]` |
| Perl | `perlnavigator` | `["--stdio"]` |
| Python | `pyright-langserver` | `["--stdio"]` |
| Bash | `bash-language-server` | `["start"]` |
| CSS | `vscode-css-language-server` | `["--stdio"]` |
| HTML | `vscode-html-language-server` | `["--stdio"]` |

可依需求自行安裝；程式不會自動執行安裝指令：

```sh
npm install -g typescript-language-server typescript@6
npm install -g pyright
npm install -g bash-language-server
npm install -g vscode-langservers-extracted
npm install -g perlnavigator-server
rustup component add rust-analyzer rust-src
```

安裝參考：[rust-analyzer](https://rust-analyzer.github.io/book/installation.html)、[Perl Navigator](https://github.com/bscan/PerlNavigator)、[TypeScript Language Server](https://github.com/typescript-language-server/typescript-language-server#installing)、[Pyright](https://github.com/microsoft/pyright/blob/main/docs/installation.md)、[Bash Language Server](https://github.com/bash-lsp/bash-language-server)、[HTML／CSS 伺服器](https://github.com/hrsh7th/vscode-langservers-extracted)。Bash 的 lint 診斷通常還需要 ShellCheck；功能取決於伺服器及工具是否安裝。Perl Navigator 另需 Perl 執行環境。

macOS 已有 `clangd` 時可用 `command -v clangd` 確認位置。C／C++ 專案請提供 `compile_commands.json`，以供 clangd 判斷 include 路徑、巨集及編譯選項；也可在參數加入 `--compile-commands-dir=/absolute/build/path`，詳見 [clangd 專案設定](https://clangd.llvm.org/installation#project-setup)。

從 Finder 啟動的 `.app` 不一定繼承終端機的 PATH。找不到 npm 安裝的伺服器或 Node.js 時，請設定執行檔絕對路徑及環境變數 `PATH`。參數直接傳給程序，不經 shell 展開。設定存於 `~/Library/Application Support/dev.freecode.editor/lsp.json`，環境變數以明文保存。既有設定載入時保留原本的啟用狀態、路徑、參數及環境變數，並補入 Rust／JSON／Perl 的預設伺服器；TypeScript 沿用 JavaScript 的設定。

使用 `F12` 前往定義、`Shift+F12` 尋找參照、`F2` 重新命名符號，或使用命令面板。重新命名的文字修改保留在未儲存的分頁中，檢查後再個別儲存；不接受伺服器自行發起的 `workspace/applyEdit` 或檔案建立／刪除／移動操作。跳轉與修改限於工作區，系統標頭及外部相依檔案不會開啟。

文件以完整內容同步，追蹤 UTF-16 位置與版本；支援取消過期請求、逾時與退出清理。尚未支援動態註冊、程式碼動作、語意 token、格式化及伺服器自訂命令。Makefile、Markdown、Puppet、Pascal 與 BitBake 目前維持基本編輯模式，沒有整合對應的 LSP。

## 快捷鍵

| 快捷鍵 | 功能 |
| --- | --- |
| `Cmd+O` | 輸入路徑開啟檔案或專案 |
| `Cmd+P` | 模糊快速開檔 |
| `Cmd+Shift+P` | 命令面板 |
| `Cmd+N` | 新增檔案 |
| `Cmd+S` / `Cmd+Shift+S` | 儲存／另存新檔 |
| `Cmd+W` | 關閉目前分頁 |
| `Cmd+\` | 切換左右分割 |
| `Cmd+Shift+F` | 搜尋專案內容 |
| `Cmd+B` | 切換側邊欄 |

重新命名、從磁碟重新載入、重新整理檔案樹及 Markdown 預覽開關可由命令面板操作。

工具列或命令面板可開關 minimap，設定會隨工作階段保存。

## 資料與限制

- 文字檔支援 UTF-8、Big5／CP950、GBK／CP936（相容 GB2312）及 GB18030，單檔上限 100 MiB（104,857,600 bytes，以磁碟編碼後大小計算）。非 UTF-8 檔案開啟時選擇編碼；狀態列可依指定編碼重新載入，另存新檔可轉換編碼。儲存保留原編碼，無法表示的字元會拒絕寫入；不以替代字元覆寫資料。搜尋與 Git 差異各有編碼選項。UTF-16／UTF-32 尚不支援。工作區不設固定項目數上限，後端已以 100,011 個檔案驗證列舉、快速開檔索引與全文搜尋；檔案樹按需載入資料夾，快速開檔首次開啟時建立完整索引，全文搜尋逐檔掃描（最多 500 筆結果），最多開啟 100 個分頁。檔案樹的篩選僅涵蓋已載入的目錄；搜尋整個工作區的檔名請使用快速開檔（⌘P）。排除 `.git`、`node_modules`、`target`、`dist`、`.venv`、`__pycache__` 與符號連結的遞迴走訪；檔案樹另行顯示連結本身。尚未完整解析 `.gitignore`。
- 新增與重新命名的路徑限制於工作區。重新命名使用同檔案系統的硬連結避免覆寫目的檔，跨檔案系統時會回報錯誤。
- 儲存前比對原內容，再以同目錄暫存檔替換並保留權限；可偵測已發生的外部修改，但尚未消除外部程式在比對與替換之間寫入的競態。
- 本機圖片限制於工作區、上限 2 MiB；未儲存文件須先儲存，SVG 圖片不載入。只有使用者點擊的 HTTP(S) 連結會交由系統瀏覽器開啟。
- 工作階段約在操作停止 700ms 後備份至 macOS 的 `~/Library/Application Support/dev.freecode.editor/session.json`，以使用者私有權限保存。備份包含未儲存的原始碼純文字，總上限 32 MiB；100 MiB 檔案不保證能納入工作階段備份，備份超限會回報錯誤。異常中止可能遺失最近尚未備份的輸入；備份損毀時顯示錯誤並保留原檔。
- 尚未完成：即時檔案監看、完整雙語錯誤訊息及自訂快捷鍵。尚未提供 HTML／PDF 匯出或除錯器。

## 測試與驗證

```sh
npm test
cargo test --manifest-path src-tauri/Cargo.toml --offline
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --offline -- -D warnings
```

離線檔案服務測試也可獨立執行：

```sh
rustc --edition=2021 --test src-tauri/src/workspace.rs -o /private/tmp/free-code-editor-workspace-tests
/private/tmp/free-code-editor-workspace-tests
```

2026-11-09：Node 測試 63 個通過，1 個 `.RECIPEPREFIX` 解析測試因本機 GNU Make 3.81 而略過；Rust 測試 57 個通過。格式檢查與 Clippy 通過，TypeScript、Vite 正式建置及 macOS `.app` 打包通過。Vite 仍有大型 chunk 警告。

LSP 的 Rust 測試透過 Python 3 stdio 假伺服器驗證訊息分段、UTF-8 長度、同步、儲存、取消、逾時、退出與程序生命週期，並在本機 `/usr/bin/clangd` 存在時實測初始化及 C 定義查詢。需要 Python 3。

樹狀檢視測試涵蓋根節點、排序、空資料夾、收合、篩選、路徑展開與 React 靜態渲染；後端測試驗證空目錄、單層按需列舉、路徑邊界、遍歷取消，以及 100,011 個檔案的列舉、快速開檔索引與全文搜尋。前端協定測試驗證 UTF-16／CRLF 範圍及 workspace edit；橋接層測試透過 TypeScript 轉譯和模擬 Monaco／IPC，驗證過期結果、診斷版本、模式切換及跨檔案重新命名。橋接層測試在未安裝 TypeScript 時略過；它們不等於真實 GUI 測試。另以實際 Monaco Monarch lexer 驗證 Puppet／BitBake 與內嵌語言上色，並在瀏覽器形式的 VM context 執行實際 JSON／TypeScript worker，驗證嚴格 JSON、型別錯誤與 TSX 解析；未啟動真實 WebView。這些測試在未安裝 Monaco 時略過。本機 rust-analyzer 元件及其他新增語言伺服器尚未安裝，未逐一實測。

真實 macOS 桌面驗證另有獨立前置檢查與測試資料：

```sh
npm run test:desktop:preflight -- --launch
npm run test:desktop:fixture
```

本次實際啟動仍受阻：目前程序無法取得 CoreGraphics 圖形工作階段與視窗清單，Accessibility 檢查為 false；LaunchServices 回報 `-10827`，直接執行亦中止。發現的 bundle 簽章問題已修正為 Tauri ad-hoc 簽章，重新打包後通過 `codesign --verify --deep --strict`。**真實桌面互動尚未通過驗收**；證據、重現指令及待測項目見 [桌面驗證紀錄](docs/desktop-verification.md)。

選用的瀏覽器煙霧測試使用 Chrome 及模擬 Tauri IPC：

```sh
npm run test:ui
# 非預設 Chrome 位置時可設定 CHROME_PATH
```

此環境無法綁定本機開發伺服器埠（`EPERM`），Chrome headless 亦以 `SIGABRT` 中止，故未完成瀏覽器煙霧測試或真實桌面互動驗證。模擬 IPC 測試亦不能替代 WKWebView／Tauri 的實際操作驗證。

## 各平台設定與快捷鍵

| 平台 | 工作階段與 LSP 設定目錄 | 終端機字型搜尋 |
| --- | --- | --- |
| macOS | `~/Library/Application Support/dev.freecode.editor/` | `~/Library/Fonts`、`/Library/Fonts` |
| Windows | `%APPDATA%\dev.freecode.editor\` | `%LOCALAPPDATA%\Microsoft\Windows\Fonts`、`%WINDIR%\Fonts` |
| Linux | `$XDG_DATA_HOME/dev.freecode.editor/`（預設 `~/.local/share/dev.freecode.editor/`） | `~/.local/share/fonts`、`~/.fonts`、`/usr/share/fonts` |

macOS 使用 Command，Windows／Linux 使用 Ctrl；命令面板會顯示對應提示。Windows 支援磁碟機與 UNC 檔案路徑，前後端交換的工作區相對路徑統一使用 `/`。Windows 的 npm LSP 預設程式名稱會解析至 `.cmd` 啟動器；亦可設定 Node.js／語言伺服器的完整執行檔路徑。Linux 外部連結需要 `xdg-open` 與可用的桌面瀏覽器。

`npm run test:desktop:preflight` 已支援三平台的執行檔／執行階段與圖形工作階段前置檢查；`-- --launch` 僅嘗試啟動，不代表互動通過。Windows 檢查 Windows build 與 WebView2，Linux 檢查動態連結與 DISPLAY／WAYLAND_DISPLAY。Windows／Linux 安裝包未簽署，沒有產生或宣稱其已驗證的本機安裝包。

## Git 與終端機

開啟 Git repository 根目錄後，側邊欄選 **Git**。`+` 暫存變更、`−` 取消暫存，輸入訊息後按「提交已暫存變更」。重新整理或重新聚焦視窗可更新狀態。新 repository 請先在終端機執行 `git init`，提交身分使用 Git 的 `user.name`／`user.email` 設定。Git 的「歷史」頁可瀏覽提交作者、日期、訊息與完整 hash（游標提示），點選提交與檔案可檢視歷史內容，包含已刪除或重新命名的檔案。分頁固定起始 HEAD，重新整理或重新聚焦視窗時取得最新提交。Git 差異反映磁碟／索引內容；未儲存分頁比較請使用分頁的 Compare with。

工具列按「終端機」或 `` Cmd+` `` 開啟 PTY。關閉面板只隱藏；「重新啟動」會結束目前工作並啟動新 shell。PTY 後端依平台使用 Unix API 或 Windows ConPTY；目前已實測 macOS Unix PTY，Windows／Linux 尚待原生環境驗證。Windows 以 Job Object 清理 shell 及其子程序。Git 服務測試在獨立暫存 repository 驗證暫存、取消暫存、提交與差異；PTY 服務測試驗證實際 shell 輸入、調整大小、結束輸出及過期 session 拒絕。這些測試不代表 WebView 互動已驗證。

## 結構與圖示

- `src/`：React 介面、編輯狀態、Monaco、Markdown 預覽及操作面板。
- `src-tauri/src/`：Rust 工作區、搜尋、工作階段保存、LSP、Git 服務、PTY 與 Tauri commands。
- `tests/`：Node 回歸測試、Makefile fixtures 及 Python 假 LSP 伺服器；Rust 測試與服務程式碼放在一起。
- `scripts/`：選用的 Chrome 煙霧測試、三平台桌面前置檢查及獨立測試資料產生器。

圖示原始檔為 `src-tauri/icons/source.svg`，PNG、ICNS 與 ICO 一起保存。修改後執行 `npm run icons` 重新產生。

## 授權

本專案採用 [MIT License](LICENSE)。第三方依賴仍依各自的授權條款使用。

Windows ConPTY 的 CI 測試會等待 PowerShell 初始提示字元後才輸入命令，並以跨讀取保留狀態的 VT peer 處理 ANSI 與游標查詢，避免直接比對原始輸出。啟動與命令回應各有 30 秒期限；失敗時回報是否已送出命令、shell 是否退出及輸出尾端。Windows Rust 測試採單執行緒，保留十萬檔案測試並避免與 shell 啟動競爭 I/O。此修正已在 macOS 驗證共用 VT peer，Windows ConPTY 本身仍須重新執行 CI 確認。

Windows ConPTY 啟動時設定 `STARTF_USESTDHANDLES` 並清空 stdin／stdout／stderr，避免 CI 或輸出重新導向時沿用父程序的管線／EOF，導致 PowerShell 在提示字元出現前退出。修正方式與 [Microsoft node-pty 的實作](https://github.com/microsoft/node-pty/blob/main/src/win/conpty.cc) 一致；新增 Windows 子程序回歸測試，明確使用空 stdin 與被捕捉的 stdout／stderr 執行實際 ConPTY 測試。失敗診斷包含 Windows 退出碼（十進位與十六進位），終端機面板亦顯示退出碼。Windows 原生結果仍須 CI 重跑確認。

## AI 開發 Agent

分頁列按 **AI** 開啟面板，在「模型與憑證設定」填入 API Base URL 與模型名稱，再按「測試連線」。支援 OpenAI 相容 Chat Completions 串流與工具呼叫；Ollama 預設 `http://localhost:11434/v1`，須先自行啟動 Ollama 並安裝具工具呼叫能力的模型。模型不支援工具時勾選「只聊天」。遠端 endpoint 須使用 HTTPS，URL 不可含帳密、query 或 fragment。

- **確認模式（預設）**：自動列目錄、搜尋與讀檔；每批新增／替換／刪除先檢視差異並批准，每條 shell 命令逐次確認。拒絕會回傳給模型，不會執行該操作。
- **自動模式**：每次任務另行勾選授權，允許自動修改與任意命令；不跨任務或重啟保存授權。命令以目前帳號執行，可存取工作區外檔案及網路，並不是 sandbox。
- 可附加選取文字，無選取時附加目前文件；最多 16 KiB，未勾選不自動附加整份文件。工具可按任務需要搜尋工作區，並顯示請求及結果。未儲存分頁的讀取採目前快照；修改該分頁或執行命令前需先保存／捨棄編輯。任務期間編輯器暫停編輯，結束後重新載入乾淨分頁與檔案樹。
- 文件工具拒絕工作區外路徑、符號連結、`.git`、建置目錄、`.env*`、私鑰與常見憑證設定。遵循各層 `.gitignore` 與根目錄 `.aiignore` 的 glob／`!` 規則；不支援的跳脫或無效 pattern 採保守排除，不等同完整 Git ignore parser。不能重新包含已排除父目錄下的檔案。終端命令不受文件工具的排除規則約束。
- 修改前需讀取原檔，保存前再比對外部變更；保留 Big5／GBK／GB18030 編碼、原有 CRLF 及檔案權限，新檔使用 UTF-8。批次逐檔回報成功／失敗，沒有整批交易或自動撤銷。新檔的父目錄須存在；可另以已批准的命令建立資料夾。
- 「停止任務」中止模型請求與命令程序樹；切換工作區或正常退出也會停止。停止不撤銷已完成修改。程序採 Unix process group／Windows Job Object，與使用者既有終端機分開。

API Key 僅在 Rust 後端使用，不回傳介面、不寫進設定或對話。預設只放記憶體；勾選保存時使用 macOS Keychain、Windows Credential Manager、Linux Secret Service。Linux 需有可用的登入 keyring 與 `secret-tool`（Ubuntu／Debian 套件 `libsecret-tools`）。憑證庫不可用時顯示錯誤，可取消勾選改用記憶體；不降級成明文檔。

HTTP 由 Rust 管理系統 `curl` 子程序，憑證及請求經 stdin 傳送，不放在 argv；停用 curl 使用者設定及重新導向。macOS／Windows 10+ 通常有系統 curl；Linux 需安裝 curl。介面會檢查是否可執行。此實作不依賴額外的 Rust HTTP／憑證套件。

設定位於應用程式資料目錄的 `ai-settings.json`；工作區對話、工具請求及結果保存在 `ai-history/<workspace-hash>.json`，Unix 檔案採私有權限。重啟不自動續跑，可用「清除本機對話」清除。這些紀錄含使用者提供的程式碼及工具輸出。

容量：每次任務最多 30 輪；命令預設 120 秒，可設 1–3600 秒；模型連線最多 120 秒。單次文件讀取／修改及工具參數／結果上限 256 KiB，命令輸出 256 KiB；工具讀取限制不改變編輯器的 100 MiB 開檔上限。搜尋最多 100 筆、走訪最多 100,000 項，目錄列舉最多 500 項，超限回傳截斷資訊。每次模型請求的對話內容預算 64 KiB，本機歷史上限 8 MiB；超限明確報錯，需縮小內容或清除對話，不自動丟棄舊內容。

目前本機驗證包含 Rust 原生 Agent 迴圈、兩檔修改與實際 shell 指令、程序型串流 fixture、中文 SSE、批准拒絕／取消／逾時、路徑排除、外部衝突及 Big5／CRLF。尚未提供 MCP、網頁瀏覽或多 Agent。真實模型、系統憑證庫讀寫及三平台桌面操作尚待目標環境驗收，詳見 [桌面驗證紀錄](docs/desktop-verification.md)。

## Ubuntu 24.04 中文顯示方框／空白

中文顯示成方框或空白時，先確認已安裝 CJK 字型。介面、Monaco（含差異比較）、Markdown 與終端機已加入 Noto CJK 備援；備援名稱本身不會下載字型。新的 `.deb` 宣告 `fonts-noto-cjk` 與 `fontconfig` 依賴，請用 `sudo apt install ./檔名.deb` 安裝以解析依賴。AppImage 及舊版本需在主機安裝字型：

```sh
sudo apt update
sudo apt install fonts-noto-cjk fontconfig
fc-cache -f
fc-list :lang=zh family | head
```

完全關閉並重新啟動編輯器後，檢查選單與文件中的「繁體中文、简体中文」。`fc-list` 應列出 Noto CJK 等中文字型；若沒有結果，需先處理系統字型安裝／快取問題。若中文字型已存在但仍無法顯示，請記錄 `.deb`／AppImage、X11／Wayland、`fc-list :lang=zh family` 輸出與畫面，繼續確認 WebKitGTK 的字型載入。此項是字形顯示修正，不會轉換文件編碼或改動輸入法設定。

## Linux 啟動時缺少 libwayland-client.so.0

這是動態連結器找不到 Wayland client 函式庫，程式尚未啟動；即使目前使用 X11，也不能略過已連結的函式庫。Ubuntu 24.04 可先安裝執行期套件：

```sh
sudo apt update
sudo apt install libwayland-client0
```

Ubuntu 套件對應見 [libwayland-client0 的檔案清單](https://packages.ubuntu.com/noble/amd64/libwayland-client0/filelist)。新的 `.deb` 已明確宣告此依賴，請使用 `sudo apt install ./檔名.deb` 安裝，讓套件管理器解析完整依賴；單獨複製 `free-code-editor` 執行檔不會安裝 GTK／WebKitGTK 等執行期。AppImage 請保留完整檔案並直接執行，不要只取出內部的執行檔。

若仍無法啟動，安裝 `.deb` 後執行 `ldd /usr/bin/free-code-editor`，確認沒有 `not found`，並回報產物格式及輸出。CI 已加入在乾淨 Ubuntu 24.04 容器內透過 apt 安裝實際 `.deb`、檢查共享函式庫與 CJK 字型的步驟；此檢查不包含真實桌面互動，也不驗證 AppImage 的封裝完整性。

## AI 行內補全

在 **AI → 模型與憑證設定** 勾選「啟用 AI 行內補全」並保存，沿用既有模型與憑證；預設關閉，舊設定升級後不會自行啟用。此選項可搭配「只聊天」模型模式，請求不帶工具，也不執行命令。

- 編輯時停頓約 800ms 後請求灰色行內建議，自動請求間隔至少 2 秒；`Alt+\` 可手動觸發。`Tab` 接受、`Esc` 隱藏，接受的文字使用 Monaco 正常編輯／復原流程，不直接寫入磁碟。LSP 選單有建議時優先使用 LSP。
- 僅傳送目前文件游標前最多 8 KiB、後最多 4 KiB 的內容及相對檔名／語言，不傳送整個專案，不加入 Agent 對話歷史。這可能包含尚未儲存的程式碼，也可能產生 API 費用。文件工具的敏感路徑／ignore／symlink 邊界同樣適用；需先開啟工作區，未命名分頁可使用。
- 編輯、移動游標、切換文件／工作區、IME 組字、失去焦點、開啟對話框、停用或啟動 Agent 時取消舊請求；過期回應不顯示。多游標、選取文字及唯讀編輯區不請求建議。
- 回應僅插入普通文字，保留 Tab 與文件換行風格；不產生額外檔案修改、snippet 命令或工具操作。模型回應上限 128 tokens、4 KiB／32 行，連線最多 15 秒。自動請求失敗後暫停 30 秒，手動觸發可重試。部分模型不支援這類短補全，須在實際服務驗證品質。

前端生命週期由 `src/ai-inline.ts` 管理，原生請求／取消由 `src-tauri/src/ai_inline.rs` 處理，與 Agent 迴圈分開。

## 檔案樹中的 symlink

檔案列表以 `↗` 標示符號連結，滑鼠提示會顯示目標。工作區內的檔案連結可開啟，儲存會更新目標檔案並保留連結本身；重新命名連結仍會拒絕。目錄連結顯示但不展開，避免循環；工作區外、失效與無法解析的連結也會顯示狀態，但不能由檔案樹開啟。快速開檔索引與全文搜尋仍不遞迴走訪連結，原有建置目錄排除規則繼續適用。
