param(
    [string]$NodePath,
    [string]$StateDir = (Join-Path $env:LOCALAPPDATA 'AlvoradaERP\PreviewLocalName'),
    [switch]$InstallStartup
)
$ErrorActionPreference = 'Stop'
$serviceScript = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'local-name.mjs'))
if (-not $NodePath) { $NodePath = (Get-Command node.exe -ErrorAction Stop).Source }
$NodePath = (Resolve-Path -LiteralPath $NodePath).Path
$StateDir = [IO.Path]::GetFullPath($StateDir)
if ([IO.Path]::GetFileName($NodePath) -ne 'node.exe') { throw 'Expected node.exe.' }
if (-not (Test-Path -LiteralPath $serviceScript -PathType Leaf)) { throw 'Local name script not found.' }
New-Item -ItemType Directory -Path $StateDir -Force | Out-Null
$statusFile = Join-Path $StateDir 'status.json'
$existing = $null
if (Test-Path -LiteralPath $statusFile) {
    try {
        $saved = Get-Content -LiteralPath $statusFile -Raw | ConvertFrom-Json
        $savedProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$([int]$saved.pid)"
        if ($savedProcess -and $savedProcess.ExecutablePath -eq $NodePath -and
            $savedProcess.CommandLine.IndexOf($serviceScript, [StringComparison]::OrdinalIgnoreCase) -ge 0) {
            $existing = $savedProcess
        }
    } catch { $existing = $null }
}
if (-not $existing) {
    $arguments = '"' + $serviceScript + '" "' + $StateDir + '"'
    $startedProcess = Start-Process -FilePath $NodePath -ArgumentList $arguments -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $StateDir 'process.out.log') `
        -RedirectStandardError (Join-Path $StateDir 'process.err.log')
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        Start-Sleep -Milliseconds 250
        $startedProcess.Refresh()
        if ($startedProcess.HasExited) { throw "Local name failed. See $StateDir\local-name.log and process.err.log." }
        if (Test-Path -LiteralPath $statusFile) {
            $state = Get-Content -LiteralPath $statusFile -Raw | ConvertFrom-Json
            if ($state.pid -eq $startedProcess.Id -and @($state.addresses | Where-Object ready).Count -gt 0) { break }
        }
    }
}
if ($InstallStartup) {
    $runKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
    $entryName = 'AlvoradaERP.LocalName'
    # Use this permitted PowerShell installation; never bypass execution policy.
    $shellFile = if ($PSVersionTable.PSEdition -eq 'Core') { 'pwsh.exe' } else { 'powershell.exe' }
    $powershellPath = Join-Path $PSHOME $shellFile
    $bootstrap = Join-Path $StateDir 'start-on-login.ps1'
    $marker = '# AlvoradaERP.LocalName DEC-CATALOGO-398'
    if ((Test-Path -LiteralPath $bootstrap) -and (Get-Content -LiteralPath $bootstrap -TotalCount 1) -ne $marker) {
        throw 'Login helper belongs to another program; it was not overwritten.'
    }
    # Run entries have a documented 260-character limit; keep paths in a helper.
    $command = '"' + $powershellPath + '" -NoProfile -WindowStyle Hidden -File "' + $bootstrap + '"'
    if ($command.Length -gt 260) { throw 'Startup command exceeds the Windows Run limit.' }
    $previous = (Get-ItemProperty -LiteralPath $runKey -Name $entryName -ErrorAction SilentlyContinue).$entryName
    if ($previous -and $previous.IndexOf($PSCommandPath, [StringComparison]::OrdinalIgnoreCase) -lt 0 -and
        $previous.IndexOf($bootstrap, [StringComparison]::OrdinalIgnoreCase) -lt 0) {
        throw 'Startup entry belongs to another location; it was not overwritten.'
    }
    $helper = $marker + "`n& '" + $PSCommandPath.Replace("'", "''") + "' -NodePath '" + $NodePath.Replace("'", "''") + "' -StateDir '" + $StateDir.Replace("'", "''") + "'`n"
    [IO.File]::WriteAllText($bootstrap, $helper)
    New-ItemProperty -LiteralPath $runKey -Name $entryName -Value $command -PropertyType String -Force | Out-Null
}
if (Test-Path -LiteralPath $statusFile) { Get-Content -LiteralPath $statusFile -Raw }

