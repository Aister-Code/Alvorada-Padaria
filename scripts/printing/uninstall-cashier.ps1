param([switch]$RemoveLocalCredentials)
$ErrorActionPreference = 'Stop'
$taskName = 'AlvoradaERP-Impressao-Caixa'
$task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if ($task) {
    Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
}
$directory = Join-Path $env:LOCALAPPDATA 'AlvoradaERP\Impressao'
$lockFile = Join-Path $directory 'agent.lock'
if (Test-Path -LiteralPath $lockFile) {
    $agentProcessId = 0
    if ([int]::TryParse((Get-Content -Raw -LiteralPath $lockFile).Trim(), [ref]$agentProcessId) -and $agentProcessId -gt 0) {
        $process = Get-CimInstance Win32_Process -Filter "ProcessId = $agentProcessId" -ErrorAction SilentlyContinue
        $agentFile = [IO.Path]::GetFullPath((Join-Path $directory 'runtime\cashier-agent.mjs'))
        if ($process -and $process.Name -eq 'node.exe' -and $process.CommandLine.Contains('"' + $agentFile + '"')) {
            Stop-Process -Id $agentProcessId -ErrorAction SilentlyContinue
        }
    }
}
if ($RemoveLocalCredentials) {
    $config = [IO.Path]::GetFullPath((Join-Path $directory 'config.json'))
    if (-not $config.StartsWith([IO.Path]::GetFullPath($directory) + [IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) { throw 'Caminho invalido.' }
    if (Test-Path -LiteralPath $config) { Remove-Item -LiteralPath $config }
}
Write-Output 'Inicializacao automatica removida. Desative ou renove a conexao em Empresa e impressao para revogar a chave. Historico e diario de tentativas preservados.'
