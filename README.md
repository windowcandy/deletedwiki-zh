# Deleted Wiki: Clean Up the Lost Files — 简体中文补丁

非官方玩家汉化补丁，适用于 Steam 版 **Deleted Wiki: Clean Up the Lost Files**（应用 ID `5204830`）Windows 版 **1.0.24**。

> 本仓库只包含补丁脚本、译文数据与说明，**不包含游戏本体、资源或任何原始游戏文件**。请先通过 Steam 购买并安装正版游戏。

![首页截图](screenshot.png)

![升级页截图](screenshot-upgrades.png)

## 效果

- 界面、菜单、按钮、提示、物品名称、分类、升级、成就、邮件、论坛、文章、对话与物品库文本已汉化。
- 保留用户名、技术字符串、品牌名原文；游戏内嵌截图/视频中的文字不在本次汉化范围。
- 采用补丁方式修改 `resources/app.asar`，不联网、不修改存档格式；存档仍在 `%APPDATA%`，与语言无关。

## 安装

1. 先关闭游戏，并确认 Steam 中安装的是 **1.0.24** 版。
2. 解压本仓库（或转到 GitHub 的 `Code → Download ZIP`）。
3. 双击 **`安装汉化.bat`**。
   - 会自动尝试常见 Steam 路径和 Steam 注册表位置。
   - 如果提示找不到游戏：把包含 `Deleted Wiki.exe` 的**游戏文件夹**拖到这个 `.bat` 图标上，或在窗口中粘贴完整路径后回车。
4. 看到“安装成功”后，从 Steam 启动游戏即可，默认中文。
5. 卸载/还原：关闭游戏后双击 **`还原原版.bat`**；或者在 Steam 中右键游戏 → 属性 → 已安装文件 → **验证游戏文件完整性**（会恢复英文原版，需重新安装补丁）。

首次运行会自动备份原版为：

```text
<游戏目录>\resources\app.asar.orig
```

## 兼容性

| 项目 | 值（SHA-256） |
| --- | --- |
| 受支持的原版 `app.asar` | `8a87c1158f175ca729946bb47de42d3fd93f86e59e3229ed5089a4e7a3c4db3f` |
| 安装补丁后的 `app.asar` | `7f27f17772090f9e0129f5cae19cc2f9ca6237f6888ca3e7443301aed95488ab` |

安装器会严格校验原版哈希，版本不符会拒绝修改，避免把游戏改坏。**游戏更新后本补丁会失效**，请等待更新版本或先还原。

不需要另装 Node.js / Python：安装器使用游戏自带的 Electron 运行时（`ELECTRON_RUN_AS_NODE=1`）执行纯 JavaScript 补丁脚本。

## 原理与文件

| 文件 | 作用 |
| --- | --- |
| `安装汉化.bat` / `还原原版.bat` | 定位游戏目录并调用补丁脚本 |
| `patch/apply.cjs` | 解包、替换译文、安全校验并回写 `app.asar` |
| `patch/restore.cjs` | 从 `app.asar.orig` 还原原版 |
| `patch/asar.cjs` | 极简 ASAR 读写器（无依赖） |
| `patch/acorn.js` | JavaScript 解析器，用于只替换正确的字符串 |
| `patch/dict.json` | 英→简中翻译词条（约 3500 条） |
| `术语表.md` | 专有名词统一译法 |

## 已知限制

- 内嵌在图片、宣传视频与游戏 Logo 中的文字未翻译。
- 少量用户名、品牌名、技术标识符有意保留英文。
- 仅测试了 Windows + Steam 1.0.24 构建；其他平台/版本未支持。

## 常见问题

- **安装后还是英文**：确认游戏已完全退出后重新从 Steam 启动；如果 Steam 验证过文件完整性或游戏更新过，需要重新运行 `安装汉化.bat`。
- **安装脚本找不到游戏**：把包含 `Deleted Wiki.exe` 的游戏文件夹拖到 `安装汉化.bat` 图标上，或在提示时粘贴完整路径。
- **游戏更新后无法安装**：补丁按 1.0.24 原版哈希严格校验；更新后请等待适配版，或先用 `还原原版.bat` / Steam 验证完整性恢复。
- **画面整体变黄或只剩底色**：这是 Electron 渲染进程崩溃时的窗口底色，测试中原版游戏在部分显卡/启动条件下也可能触发，与汉化补丁无必然关系。可在 Steam 启动选项加入 `--disable-gpu` 后重试；如果仍出现，请附上系统、显卡与 `%APPDATA%\Deleted Wiki\logs\diagnostics.log` 反馈。
- **存档会受影响吗**：不会。补丁只替换 `resources/app.asar` 中的界面文本，不改动存档格式或存档位置。

## 声明与致谢

- 原版游戏 *Deleted Wiki: Clean Up the Lost Files* 及相关素材版权归 **Clique Games** 所有；本补丁与 Clique Games 无关，未经其官方认可。
- 本仓库仅分发补丁脚本与翻译文本，供正版玩家本机使用；请勿用于商业用途或二次分发游戏本体。
- 如果您是权利人并希望下架本补丁，请通过 Issue 联系，我方会尽快处理。
- 脚本代码以 MIT 许可发布，见 [LICENSE](LICENSE)；acorn 使用 MIT 许可。

欢迎提交错译/漏译与版本适配 Issue。
**下载补丁：[Latest Release](https://github.com/windowcandy/deletedwiki-zh/releases/latest)**

