$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$AgyDir = Join-Path $env:LOCALAPPDATA "agy\bin"
if (Test-Path $AgyDir) {
    $env:Path = "$AgyDir;$env:Path"
}

if (-not (Get-Command agy -ErrorAction SilentlyContinue)) {
    Write-Host "=========================================="
    Write-Host "agy CLI not found."
    Write-Host "Install it first in PowerShell:"
    Write-Host "  irm https://antigravity.google/cli/install.ps1 | iex"
    Write-Host "=========================================="
    exit 1
}

$PythonCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $PythonCmd) {
    $PythonCmd = Get-Command python3 -ErrorAction SilentlyContinue
}
if (-not $PythonCmd) {
    Write-Host "Python 3 not found. Please install Python 3.9+ first."
    exit 1
}

try { agy server start | Out-Null } catch {}
& $PythonCmd.Source (Join-Path $ScriptDir "server.py")
