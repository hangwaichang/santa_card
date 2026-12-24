@echo off
rem 只在「目前這個 cmd 視窗」把 Node 22 放到 PATH 最前面。
rem 用法:在專案資料夾輸入  use-node22
rem 不改系統 PATH、不執行 nvm use;關掉視窗就恢復成全域的 Node 16。
if not exist "%APPDATA%\nvm\v22.24.0\node.exe" goto missing
set "PATH=%APPDATA%\nvm\v22.24.0;%PATH%"
for /f %%v in ('node --version') do echo 本視窗已切換到 Node %%v,其他視窗不受影響
exit /b 0

:missing
echo 找不到 Node 22:%APPDATA%\nvm\v22.24.0 ,請先安裝 Node 22
exit /b 1
