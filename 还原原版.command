#!/bin/bash
# Deleted Wiki 简体中文补丁 — macOS 还原器
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE" || exit 1

find_app() {
  local arg="${1:-}"
  if [ -n "$arg" ] && [ -d "$arg" ]; then
    if [ -f "$arg/Contents/Resources/app.asar" ]; then
      printf '%s\n' "$arg"
      return 0
    fi
    local found
    found=$(find "$arg" -maxdepth 3 -name "*.app" -type d 2>/dev/null | head -n 1)
    if [ -n "$found" ] && [ -f "$found/Contents/Resources/app.asar" ]; then
      printf '%s\n' "$found"
      return 0
    fi
  fi
  local p
  for p in "/Applications/Deleted Wiki.app" "$HOME/Applications/Deleted Wiki.app"; do
    if [ -f "$p/Contents/Resources/app.asar" ]; then
      printf '%s\n' "$p"
      return 0
    fi
  done
  local vdf lib common found
  vdf="$HOME/Library/Application Support/Steam/steamapps/libraryfolders.vdf"
  if [ -f "$vdf" ]; then
    while IFS= read -r lib; do
      [ -n "$lib" ] || continue
      common="$lib/steamapps/common"
      [ -d "$common" ] || continue
      found=$(find "$common" -maxdepth 3 -name "*.app" -type d 2>/dev/null | grep -i 'deleted' | head -n 1)
      if [ -n "$found" ] && [ -f "$found/Contents/Resources/app.asar" ]; then
        printf '%s\n' "$found"
        return 0
      fi
    done < <(sed -n 's/.*"path"[[:space:]]*"\([^"]*\)".*/\1/p' "$vdf")
  fi
  common="$HOME/Library/Application Support/Steam/steamapps/common"
  if [ -d "$common" ]; then
    found=$(find "$common" -maxdepth 3 -name "*.app" -type d 2>/dev/null | grep -i 'deleted' | head -n 1)
    if [ -n "$found" ] && [ -f "$found/Contents/Resources/app.asar" ]; then
      printf '%s\n' "$found"
      return 0
    fi
  fi
  return 1
}

APP=""
if [ $# -ge 1 ] && [ -n "${1:-}" ]; then
  APP="$1"
  if [ ! -f "$APP/Contents/Resources/app.asar" ]; then
    NORM=$(find_app "$APP" || true)
    [ -n "$NORM" ] && APP="$NORM"
  fi
else
  APP="$(find_app '' || true)"
fi

NODE_BIN="$(command -v node 2>/dev/null || true)"
if [ -n "$NODE_BIN" ]; then
  if [ -n "$APP" ]; then
    "$NODE_BIN" "$HERE/patch/restore.cjs" "$APP"
  else
    "$NODE_BIN" "$HERE/patch/restore.cjs"
  fi
  RC=$?
else
  if [ -z "$APP" ] || [ ! -f "$APP/Contents/Resources/app.asar" ]; then
    echo
    echo "未找到 Deleted Wiki.app，也没有检测到 Node.js。"
    echo "请先安装 Node.js（https://nodejs.org/ 或 brew install node），"
    echo "或把 Deleted Wiki.app 拖到本脚本上再运行。"
    echo "也可以在终端中运行：bash \"$HERE/还原原版.command\" \"/Applications/Deleted Wiki.app\""
    RC=1
  else
    EXE=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$APP/Contents/Info.plist" 2>/dev/null || true)
    if [ -z "$EXE" ]; then
      EXE=$(ls -1 "$APP/Contents/MacOS" 2>/dev/null | head -n 1)
    fi
    BIN="$APP/Contents/MacOS/$EXE"
    if [ ! -x "$BIN" ]; then
      echo "未找到可执行文件：$BIN"
      RC=1
    else
      echo "未检测到 Node.js，使用游戏自带的 Electron 运行时执行还原……"
      echo "（如果这里没有开始还原而是启动了游戏，请安装 Node.js 后重新运行本脚本。）"
      ELECTRON_RUN_AS_NODE=1 "$BIN" "$HERE/patch/restore.cjs" "$APP"
      RC=$?
    fi
  fi
fi
echo
if [ "$RC" -eq 0 ]; then
  echo "完成。"
else
  echo "[错误] 退出码：$RC。请查看上面的提示。"
fi
if [ "${DW_ZH_NOPAUSE:-0}" != "1" ]; then
  echo
  read -r -p "按回车键关闭此窗口……" _ || true
  echo
fi
exit "$RC"
