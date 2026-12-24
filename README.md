# Deleted Wiki: Clean Up the Lost Files — 简体中文补丁

非官方玩家汉化补丁，适用于 Steam 版 **Deleted Wiki: Clean Up the Lost Files**（应用 ID `5204830`）。Windows 版 **1.0.24** 已实测（v1.0.24-zh.4 修复了物品/文章条目点击、漏译与“艰难之路”成就说明等问题）；macOS 版（1.0.24，Intel / Apple Silicon）为通用适配版，已在 Windows 上模拟验证流程，但尚未在真实 Mac 设备上实测，欢迎反馈。

**下载补丁：[Latest Release](https://github.com/windowcandy/deletedwiki-zh/releases/latest)**

> 本仓库只包含补丁脚本、译文数据与说明，**不包含游戏本体、资源或任何原始游戏文件**。请先通过 Steam 购买并安装正版游戏。

![首页截图](screenshot.png)

![升级页截图](screenshot-upgrades.png)

## 效果

- 界面、菜单、按钮、提示、物品名称、分类、升级、成就、邮件、论坛、文章、对话与物品库文本已汉化。
- 保留用户名、技术字符串、品牌名原文；游戏内嵌截图/视频中的文字不在本次汉化范围。
- 采用补丁方式修改 `app.asar`（Windows：`resources/app.asar`；macOS：`Deleted Wiki.app/Contents/Resources/app.asar`），不联网、不修改存档格式；存档位置与语言无关。

## 安装

### Windows

1. 先关闭游戏，并确认 Steam 中安装的是 **1.0.24** 版。
2. 解压本仓库（或转到 GitHub 的 `Code → Download ZIP`）。
3. 双击 **`安装汉化.bat`**。
   - 会自动尝试常见 Steam 路径。
   - 如果提示找不到游戏：把包含 `Deleted Wiki.exe` 的**游戏文件夹**拖到这个 `.bat` 图标上，或在窗口中粘贴完整路径后回车；路径两边的双引号会自动去掉，路径中有空格也不用加引号。
4. 看到“安装成功”后，从 Steam 启动游戏即可，默认中文。
5. 卸载/还原：关闭游戏后双击 **`还原原版.bat`**；或者在 Steam 中右键游戏 → 属性 → 已安装文件 → **验证游戏文件完整性**（会恢复英文原版，需重新安装补丁）。如果游戏已更新或换过其他补丁，还原脚本会拒绝用旧备份覆盖，此时请用 Steam 验证。

首次运行会自动备份原版为：

```text
<游戏目录>\resources\app.asar.orig
```

### macOS（实验性支持，需要实测反馈）

1. 先关闭游戏，确认 Steam 中安装的是 **1.0.24** 版，系统为 macOS 11 或更新。
2. 解压本仓库，双击 **`安装汉化.command`**。
   - 若提示“无法打开，因为无法验证开发者”或“Apple 无法验证”：点“完成”，**不要点“移到废纸篓”**；可在终端进入解压后的文件夹执行：
     ```bash
     xattr -dr com.apple.quarantine .
     bash "安装汉化.command"
     ```
     也可以在“系统设置 → 隐私与安全性”里点“仍要打开”。
   - 会自动查找 `/Applications/Deleted Wiki.app`、Steam 库和 Spotlight；找不到时，把 `Deleted Wiki.app` 拖到 `安装汉化.command` 上，或在终端运行：
     ```bash
     bash 安装汉化.command "/Applications/Deleted Wiki.app"
     ```
3. 安装器会在 `Contents/Resources/` 备份 `app.asar.orig` 和对应的 `.json` 记录，然后自动进行 ad-hoc 重新签名（`codesign --sign -`）。若签名失败会自动回滚原版。
4. 还原：双击 **`还原原版.command`**；或者 Steam 验证游戏文件完整性。

macOS 下优先使用系统已安装的 Node.js；若没有检测到 Node.js，会尝试使用游戏自带的 Electron 运行时。如果运行 `.command` 后直接启动了游戏而不是出现补丁输出，请安装 [Node.js](https://nodejs.org/) 后再运行。

## 兼容性

| 项目 | 值（SHA-256） |
| --- | --- |
| 受支持的原版 `app.asar` | `8a87c1158f175ca729946bb47de42d3fd93f86e59e3229ed5089a4e7a3c4db3f` |
| 安装补丁后的 `app.asar` | `32a7858d587bb2086802369c41a2a98d42a772ef5d4f8f8d81c49b56711c0fab` |

Windows 安装器会严格校验原版哈希，版本不符会拒绝修改，避免把游戏改坏。macOS 安装器不写死整包哈希，而是按内容查找 `dist/assets/index-*.js` 后适配；命中词条低于 85% 时会拒绝（可先使用 `--dry-run` 预检）。**游戏更新后本补丁可能失效**，请等待更新版本或先还原。

Windows 不需要另装 Node.js / Python：安装器使用游戏自带的 Electron 运行时（`ELECTRON_RUN_AS_NODE=1`）执行纯 JavaScript 补丁脚本。macOS 优先使用系统 Node.js，没有时尝试游戏自带 Electron 运行时。

### 已验证范围（v1.0.24-zh.4）

- **Windows 批处理修复（zh.3 / zh.4）**：修复直接双击 `安装汉化.bat` / `还原原版.bat`（无参数、`GAME_DIR` 未定义）时，`cmd.exe` 对空变量做子串截取报 `The syntax of the command is incorrect.` 并窗口一闪而过的问题；zh.4 还会自动去掉粘贴路径两侧的双引号，避免带引号路径在下一行报语法错误闪退。
- **Windows 1.0.24（zh.4）**：已用游戏自带 Electron 运行时验证安装、重复安装（提示已安装）、还原、再次安装；补丁后的 `app.asar` SHA-256 为下方兼容性表所列值。游戏内实测物品库条目与首页文章可点击进入；成就“艰难之路”说明中的两个脚本名、物品页 `Item |` 标题已正确显示。《烬原先驱报》第 100 期与 Wren 隐藏结局文本已写入补丁产物并校验占位符。
- **macOS 流程**：在 Windows 上用伪造的 `Deleted Wiki.app`（`Info.plist` + `Contents/Resources/app.asar`）和签名测试桩模拟验证：自动定位 `.app`、按内容定位 `dist/assets/index-*.js`、打包、幂等检查、`--dry-run`、还原、备份元数据均通过；还验证了系统临时目录不可用时自动改用游戏目录/用户目录作为工作目录。
- **尚未验证**：真实 macOS 11+（Intel / Apple Silicon）上的 Gatekeeper、`codesign` 重新签名、从 Steam 启动，以及真实 Mac 版 `app.asar` 的具体结构。如首次安装遇到问题，请先备份 `Deleted Wiki.app` 再反馈。

## 原理与文件

| 文件 | 作用 |
| --- | --- |
| `安装汉化.bat` / `还原原版.bat` | Windows：定位游戏目录并调用补丁脚本 |
| `安装汉化.command` / `还原原版.command` | macOS：查找 `.app` 并调用补丁脚本，支持拖入 |
| `patch/locate.cjs` | 跨平台游戏目录、App、ASAR 与签名工具定位 |
| `patch/apply.cjs` | 解包、替换译文、安全校验并回写 `app.asar`（跨平台） |
| `patch/restore.cjs` | 从 `app.asar.orig` 还原原版（跨平台） |
| `patch/asar.cjs` | 极简 ASAR 读写器（无依赖） |
| `patch/acorn.js` | JavaScript 解析器，用于只替换正确的字符串 |
| `patch/dict.json` | 英→简中翻译词条（3524 条） |
| `术语表.md` | 专有名词统一译法 |

## 已知限制

- 内嵌在图片、宣传视频与游戏 Logo 中的文字未翻译。
- 少量用户名、品牌名、技术标识符有意保留英文。
- Windows + Steam 1.0.24 已实测；macOS 适配在 Windows 上通过伪造 `.app` 目录模拟验证，尚未在真实 Mac 上运行测试（详见上方“已验证范围”），欢迎反馈。
- macOS 的补丁依赖游戏自带 Electron 运行时的 Node 模式或系统 Node.js；若游戏版本变化导致菜单/日期结构不同，安装器会跳过对应内部补丁并在控制台提示。
- 补丁不会重写 `app.asar` 内各文件的 `integrity` 元数据；当前 Windows 1.0.24 的 Electron 未启用 ASAR 完整性校验，因此不影响使用；macOS 若启用该校验仍可能失败。

## 常见问题

- **安装后还是英文**：确认游戏已完全退出后重新从 Steam 启动；如果 Steam 验证过文件完整性或游戏更新过，需要重新运行 `安装汉化.bat`。
- **Windows 双击 bat 窗口一闪而过 / 报 The syntax of the command is incorrect.**：请使用 v1.0.24-zh.4；空路径和带引号路径的问题都已修复。若仍找不到游戏，把包含 `Deleted Wiki.exe` 的游戏文件夹拖到 `安装汉化.bat` 图标上，或在提示时粘贴完整路径。
- **已经装过旧版 zh.2 / zh.3，想升级到 zh.4**：先用新版 `还原原版.bat` 还原（旧版备份还在时），或在 Steam 中验证游戏文件完整性，再运行 `安装汉化.bat`。zh.4 的补丁结果哈希已变化，会拒绝直接覆盖旧版补丁，避免混用。
- **游戏更新后无法安装**：补丁按 1.0.24 原版哈希严格校验；更新后请等待适配版，或先用 `还原原版.bat` / Steam 验证完整性恢复。
- **画面整体变黄或只剩底色**：这是 Electron 渲染进程崩溃时的窗口底色，测试中原版游戏在部分显卡/启动条件下也可能触发，与汉化补丁无必然关系。可在 Steam 启动选项加入 `--disable-gpu` 后重试；如果仍出现，请附上系统、显卡与 `%APPDATA%\Deleted Wiki\logs\diagnostics.log` 反馈。
- **存档会受影响吗**：不会。补丁只替换 `app.asar` 中的界面文本，不改动存档格式或存档位置。
- **macOS 提示无法打开或未签名**：点“完成”（不要点“移到废纸篓”），在终端进入补丁文件夹执行 `xattr -dr com.apple.quarantine .` 与 `bash "安装汉化.command"`；或在“系统设置 → 隐私与安全性”里点“仍要打开”。安装器会自动做 ad-hoc 重新签名，签名失败时会自动回滚原版。
- **macOS 想先预览不写入**：在终端运行 `node patch/apply.cjs --dry-run "/Applications/Deleted Wiki.app"`（没有 Node.js 时先安装 Node.js）。
- **macOS 安装/还原脚本找不到游戏**：把 `Deleted Wiki.app` 拖到对应的 `.command` 文件上；如果提示找不到 Node.js，请先安装 [Node.js](https://nodejs.org/) 再重试。
- **macOS 签名后仍无法启动**：说明该 Mac 版开启了 `app.asar` 完整性校验，或重新签名被 Gatekeeper 拦截。请用 `还原原版.command` 还原，并反馈游戏版本、系统版本（Intel / Apple Silicon）、终端输出及 `app.asar.orig.json`。

## 声明与致谢

- 原版游戏 *Deleted Wiki: Clean Up the Lost Files* 及相关素材版权归 **Clique Games** 所有；本补丁与 Clique Games 无关，未经其官方认可。
- 本仓库仅分发补丁脚本与翻译文本，供正版玩家本机使用；请勿用于商业用途或二次分发游戏本体。
- 如果您是权利人并希望下架本补丁，请通过 Issue 联系，我方会尽快处理。
- 脚本代码以 MIT 许可发布，见 [LICENSE](LICENSE)；acorn 使用 MIT 许可。

欢迎提交错译/漏译与版本适配 Issue。
