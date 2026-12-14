param(
    [string]$BackendUrl,
    [string]$StationId,
    [Security.SecureString]$ConnectionSecret,
    [string]$PrinterName = 'Elgin i9',
    [string]$NodePath,
    [switch]$Start,
    [switch]$RunAgent,
    [string]$ConfigFile
)
$ErrorActionPreference = 'Stop'
$installDirectory = Join-Path $env:LOCALAPPDATA 'AlvoradaERP\Impressao'
$runtimeDirectory = Join-Path $installDirectory 'runtime'
$taskName = 'AlvoradaERP-Impressao-Caixa'
if ($RunAgent) {
    if ([IO.Path]::GetFullPath($ConfigFile) -ne [IO.Path]::GetFullPath((Join-Path $installDirectory 'config.json'))) { throw 'Configuracao invalida.' }
    $config = Get-Content -Raw -LiteralPath $ConfigFile | ConvertFrom-Json
    $agentFile = Join-Path $runtimeDirectory 'cashier-agent.mjs'
    $arguments = '--use-system-ca "' + $agentFile + '" "' + $ConfigFile + '"'
    $process = Start-Process -FilePath $config.nodePath -ArgumentList $arguments -WindowStyle Hidden -PassThru -Wait
    exit $process.ExitCode
}
if (-not $BackendUrl -or -not $StationId) { throw 'Informe BackendUrl e StationId gerados para a unidade.' }
$backend = [Uri]$BackendUrl
if ($backend.UserInfo -or $backend.Query -or $backend.Fragment -or ($backend.Scheme -ne 'https' -and -not ($backend.Scheme -eq 'http' -and $backend.Host -in @('127.0.0.1','localhost','::1')))) { throw 'Use HTTPS ou o backend local de teste.' }
if ($StationId -notmatch '^[a-zA-Z0-9_-]{1,128}$') { throw 'Identificador de estacao invalido.' }
if (-not $NodePath) { $NodePath = (Get-Command node.exe -ErrorAction Stop).Source }
$version = & $NodePath --version
if ($version -notmatch '^v(\d+)\.' -or [int]$Matches[1] -lt 24) { throw 'Instale o Node.js 24 LTS ou superior pelo distribuidor oficial.' }
Add-Type -AssemblyName System.Drawing
$printer = [Drawing.Printing.PrinterSettings]::new()
$printer.PrinterName = $PrinterName
if (-not $printer.IsValid) { throw 'Instale o driver oficial e confirme o nome da impressora no Windows.' }
if (-not $ConnectionSecret) { $ConnectionSecret = Read-Host 'Chave de conexao da estacao' -AsSecureString }
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($ConnectionSecret)
try {
    $secret = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    if ($secret -notmatch '^[a-f0-9]{64}$') { throw 'Chave de conexao invalida.' }
    Add-Type -AssemblyName System.Security
    $encrypted = [Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($secret), $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
} finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer); $secret = $null }
New-Item -ItemType Directory -Path $installDirectory -Force | Out-Null
$acl = [Security.AccessControl.DirectorySecurity]::new()
$acl.SetAccessRuleProtection($true,$false)
$inheritance = [Security.AccessControl.InheritanceFlags]'ContainerInherit,ObjectInherit'
$propagation = [Security.AccessControl.PropagationFlags]::None
$allow = [Security.AccessControl.AccessControlType]::Allow
$currentSid = [Security.Principal.WindowsIdentity]::GetCurrent().User
foreach ($sid in @($currentSid,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'),[Security.Principal.SecurityIdentifier]::new('S-1-5-32-544'))) {
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl',$inheritance,$propagation,$allow))
}
Set-Acl -LiteralPath $installDirectory -AclObject $acl
New-Item -ItemType Directory -Path $runtimeDirectory -Force | Out-Null
foreach ($file in @('cashier-agent.mjs','thermal-layout.mjs','print-windows.ps1','install-cashier.ps1','uninstall-cashier.ps1')) {
    $source = Join-Path $PSScriptRoot $file
    $destination = Join-Path $runtimeDirectory $file
    if ([IO.Path]::GetFullPath($source) -ne [IO.Path]::GetFullPath($destination)) { Copy-Item -LiteralPath $source -Destination $destination -Force }
}
$ConfigFile = Join-Path $installDirectory 'config.json'
$config = @{ backendUrl=$backend.GetLeftPart([UriPartial]::Path).TrimEnd('/');stationId=$StationId;protectedSecret=[Convert]::ToBase64String($encrypted);nodePath=$NodePath }
[IO.File]::WriteAllText($ConfigFile,($config | ConvertTo-Json),[Text.UTF8Encoding]::new($false))
$runner = Join-Path $runtimeDirectory 'install-cashier.ps1'
$arguments = '-NoProfile -NonInteractive -WindowStyle Hidden -File "' + $runner + '" -RunAgent -ConfigFile "' + $ConfigFile + '"'
$action = New-ScheduledTaskAction -Execute (Get-Command powershell.exe -ErrorAction Stop).Source -Argument $arguments
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -Hidden -MultipleInstances IgnoreNew -StartWhenAvailable -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero)
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
if ($Start) { Start-ScheduledTask -TaskName $taskName }
Write-Output 'Estacao preparada. Use Testar impressao em Caixa > Empresa e impressao para homologar papel, acentos, margens e corte.'
