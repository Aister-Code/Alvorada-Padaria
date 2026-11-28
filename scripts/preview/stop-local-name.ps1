param(
    [string]$StateDir = (Join-Path $env:LOCALAPPDATA 'AlvoradaERP\PreviewLocalName'),
    [switch]$RemoveStartup
)
$ErrorActionPreference = 'Stop'
$serviceScript = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'local-name.mjs'))
$StateDir = [IO.Path]::GetFullPath($StateDir)
$statusFile = Join-Path $StateDir 'status.json'
if ($RemoveStartup) {
    $runKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
    $entryName = 'AlvoradaERP.LocalName'
    $startScript = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'start-local-name.ps1'))
    $bootstrap = Join-Path $StateDir 'start-on-login.ps1'
    $previous = (Get-ItemProperty -LiteralPath $runKey -Name $entryName -ErrorAction SilentlyContinue).$entryName
    if ($previous) {
        if ($previous.IndexOf($startScript, [StringComparison]::OrdinalIgnoreCase) -lt 0 -and
            $previous.IndexOf($bootstrap, [StringComparison]::OrdinalIgnoreCase) -lt 0) {
            throw 'Startup entry belongs to another location; it was not removed.'
        }
        Remove-ItemProperty -LiteralPath $runKey -Name $entryName
    }
    if ((Test-Path -LiteralPath $bootstrap) -and
        (Get-Content -LiteralPath $bootstrap -TotalCount 1) -eq '# AlvoradaERP.LocalName DEC-CATALOGO-398') {
        Remove-Item -LiteralPath $bootstrap
    }
}
if (Test-Path -LiteralPath $statusFile) {
    $state = Get-Content -LiteralPath $statusFile -Raw | ConvertFrom-Json
    $ownedProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$([int]$state.pid)"
    if ($ownedProcess) {
        if ($ownedProcess.ExecutablePath -ne $state.node -or
            $ownedProcess.CommandLine.IndexOf($serviceScript, [StringComparison]::OrdinalIgnoreCase) -lt 0) {
            throw 'PID no longer belongs to this local name process; nothing was stopped.'
        }
        [IO.File]::WriteAllText((Join-Path $StateDir 'stop'), [string]$state.pid)
        for ($attempt = 0; $attempt -lt 20; $attempt++) {
            Start-Sleep -Milliseconds 250
            if (-not (Get-Process -Id $state.pid -ErrorAction SilentlyContinue)) { break }
        }
        if (Get-Process -Id $state.pid -ErrorAction SilentlyContinue) { throw 'Process did not stop; inspect the local log.' }
    }
}
Write-Output 'Local name stopped. Application and network permissions unchanged.'

