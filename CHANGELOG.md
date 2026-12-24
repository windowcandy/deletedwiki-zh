# 更新记录

## v1.0.24-zh.4 — 2026-12-24

- 修复物品条目和文章条目点击后回退首页的问题：不再本地化 `item:` / `article:` 路由前缀，并在 `apply.cjs` 中固定保护这四个字符串，避免后续翻译再次破坏 `slice(5)` / `slice(8)` 的协议解析。
- 补齐两条漏译：`《烬原先驱报》第 100 期`正文、Wren 隐藏结局正文。
- 修复成就“艰难之路”说明中 `PlacementCheck` / `FolderSort` 两个脚本名未翻译的问题。
- 补上物品页顶部 `Item | ...` 标题的翻译。
- 词条由 3521 条增至 3524 条；Windows 补丁结果哈希更新为 `32a7858d587bb2086802369c41a2a98d42a772ef5d4f8f8d81c49b56711c0fab`。
- 安装/还原脚本兼容识别旧版 zh.2 / zh.3 哈希（`7f27f177...`）：旧版用户可先用新版还原脚本还原，再安装本版；新版本不会直接覆盖旧版补丁。
- 包含 zh.3 的 Windows 空路径/直接双击修复，并新增提示输入路径两侧双引号自动去除、路径回显加引号。
- 还原原版前增加安全校验：当前 `app.asar` 不是已知补丁版本时拒绝覆盖，避免把更新后的游戏降回旧版。
- zip 包内 `安装汉化.command` / `还原原版.command` 设置可执行权限。
- 说明：游戏内已实测物品/文章条目点击、成就“艰难之路”说明；《烬原先驱报》第 100 期与 Wren 隐藏结局文本已写入补丁产物并校验占位符；macOS 仍未在真实 Mac 上实测。

## v1.0.24-zh.3 — 2026-12-23

- 修复 Windows `安装汉化.bat` / `还原原版.bat` 在未传入游戏目录（直接双击）时，对未定义的 `GAME_DIR` 做子串截取导致 `cmd.exe` 报 `The syntax of the command is incorrect.`、窗口一闪而过的问题（社区反馈）。
- 同步补充 macOS 被 Gatekeeper 拦截时的终端安装方法（`xattr -dr com.apple.quarantine .` 与 `bash "安装汉化.command"`）。
- 不涉及译文与 `patch/apply.cjs` / `patch/restore.cjs` 逻辑；已安装 zh.2 的用户无需重装。

## v1.0.24-zh.2 — 2026-12-23

- 新增 **macOS 通用适配**：`安装汉化.command` / `还原原版.command`，支持 Intel 与 Apple Silicon（Universal binary）。
- 新增 `patch/locate.cjs`：macOS 自动查找 `/Applications`、Steam 库与 Spotlight，支持拖入 `Deleted Wiki.app`；Windows 查找逻辑保持不变。
- `apply.cjs` / `restore.cjs` 改为跨平台；macOS 不写死整包哈希，按内容定位 `dist/assets/index-*.js`，词条命中率低于 85% 时默认拒绝（可用 `--dry-run` 预检）。
- macOS 安装时备份 `app.asar.orig` 与 `.json` 元数据，写入后自动 ad-hoc 重新签名；签名失败自动回滚原版。
- Windows 流程保持原有严格哈希校验；补丁结果同为 `7f27f17772090f9e0129f5cae19cc2f9ca6237f6888ca3e7443301aed95488ab`，已安装 zh.1 的 Windows 用户无需重复安装。
- 测试：Windows 上使用游戏自带 Electron 运行时验证安装、重复安装、还原、再次安装；macOS 版目前在 Windows 上通过伪造 `.app` 目录模拟验证（定位 `.app`、内容适配、`--dry-run`、还原、备份元数据、签名测试桩），尚未在真实 Mac 设备上测试。

## v1.0.24-zh.1 — 2026-12-22

首个简体中文补丁版本，对应游戏 **1.0.24**（Steam App ID 5204830，Windows）。

- 汉化界面、菜单、按钮、提示、物品与分类、升级、成就、邮件、论坛、文章、对话、物品库等文本，共 3521 条词条。
- 术语统一，保留用户名、品牌名、技术标识符原文。
- 使用无依赖 ASAR 读写器 + acorn 仅替换字符串字面量/模板内容；安装器校验原版与补丁结果 SHA-256。
- 自动备份原版为 `app.asar.orig`，提供一键还原脚本。
- 占用：补丁包约 1.1 MB，不包含任何游戏文件。
