# 只在「目前這個 PowerShell 視窗」把 Node 22 放到 PATH 最前面。
# 用法(要用 dot-source,前面有一個點):  . .\use-node22.ps1
# 不改系統 PATH、不執行 nvm use;關掉視窗就恢復成全域的 Node 16。
$node22 = Join-Path $env:APPDATA 'nvm\v22.24.0'
if (-not (Test-Path (Join-Path $node22 'node.exe'))) {
    Write-Error "找不到 Node 22:$node22(請先安裝到 %APPDATA%\nvm\v22.24.0)"
    return
}
if (-not ($env:Path -split ';' | Select-Object -First 1).Equals($node22)) {
    $env:Path = "$node22;$env:Path"
}
Write-Host "本視窗已切換到 Node $(node --version)(其他視窗不受影響)"
