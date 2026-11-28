param([switch]$RenewServer)
$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSEdition -ne 'Core') { throw 'Use PowerShell Core, sem alterar a política de execução.' }
$stateDir = Join-Path $env:LOCALAPPDATA 'AlvoradaERP/PreviewHttps'
$markerPath = Join-Path $stateDir 'owner.txt'
$marker = 'AlvoradaERP PreviewHttps DEC-CATALOGO-404'
if (Test-Path -LiteralPath $stateDir) {
    if (-not (Test-Path -LiteralPath $markerPath) -or (Get-Content -LiteralPath $markerPath -Raw).Trim() -ne $marker) {
        throw 'A pasta de HTTPS não pertence a esta configuração; nada foi sobrescrito.'
    }
} else { New-Item -ItemType Directory -Path $stateDir | Out-Null }
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$acl = [Security.AccessControl.DirectorySecurity]::new()
$acl.SetOwner($identity.User)
$acl.SetAccessRuleProtection($true,$false)
foreach ($sid in @($identity.User,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'))) {
    $rule = [Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow')
    $acl.AddAccessRule($rule)
}
$existingAcl = Get-Acl -LiteralPath $stateDir
$entries = @($existingAcl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier]))
$expectedSids = @($identity.User.Value,'S-1-5-18')
$alreadyPrivate = $existingAcl.AreAccessRulesProtected -and
    $existingAcl.GetOwner([Security.Principal.SecurityIdentifier]).Value -eq $identity.User.Value -and
    $entries.Count -eq 2 -and @($entries | Where-Object {
        $_.IdentityReference.Value -notin $expectedSids -or $_.AccessControlType -ne 'Allow' -or
        $_.FileSystemRights -ne [Security.AccessControl.FileSystemRights]::FullControl -or
        $_.InheritanceFlags -ne ([Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [Security.AccessControl.InheritanceFlags]::ObjectInherit)
    }).Count -eq 0
if (-not $alreadyPrivate) { Set-Acl -LiteralPath $stateDir -AclObject $acl }
[IO.File]::WriteAllText($markerPath,$marker)
$configFile = Join-Path $stateDir 'config.json'
$previouslyEnabled = $false
$config = [ordered]@{schemaVersion=1;decision='DEC-CATALOGO-404';hostname='padaria.local';httpsPort=5173;certificatePort=5174;enabled=$false}
if (Test-Path -LiteralPath $configFile) {
    $saved = Get-Content -LiteralPath $configFile -Raw | ConvertFrom-Json
    if ($saved.decision -ne 'DEC-CATALOGO-404' -or $saved.hostname -ne 'padaria.local') { throw 'Configuração local desconhecida.' }
    $previouslyEnabled = $saved.enabled -eq $true
    foreach ($property in @('caThumbprint','serverThumbprint','fingerprint')) {
        if ($saved.$property) { $config[$property] = $saved.$property }
    }
}
function Save-Config {
    $text = $config | ConvertTo-Json
    if (-not (Test-Path -LiteralPath $configFile) -or [IO.File]::ReadAllText($configFile) -ne $text) {
        $temporary = Join-Path $stateDir 'config.pending'
        [IO.File]::WriteAllText($temporary,$text)
        [IO.File]::Move($temporary,$configFile,$true)
    }
}
$root = if ($config.caThumbprint) { Get-Item -LiteralPath ('Cert:\CurrentUser\My\' + $config.caThumbprint) -ErrorAction Stop } else { $null }
if (-not $root) {
    $constraints = [Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($true,$true,0,$true)
    $root = New-SelfSignedCertificate -Type Custom -Subject 'CN=Alvorada ERP - CA local (preview)' `
        -FriendlyName 'Alvorada ERP - CA local (preview) DEC404' -KeyAlgorithm RSA -KeyLength 3072 `
        -HashAlgorithm SHA256 -KeyUsage CertSign,CRLSign -Extension $constraints -KeyExportPolicy NonExportable `
        -Provider 'Microsoft Software Key Storage Provider' -CertStoreLocation 'Cert:\CurrentUser\My' `
        -NotBefore (Get-Date).AddMinutes(-5) -NotAfter (Get-Date).AddYears(3)
    $config.caThumbprint = $root.Thumbprint
    Save-Config
}
if ($root.Subject -ne 'CN=Alvorada ERP - CA local (preview)' -or -not $root.HasPrivateKey -or $root.NotAfter -lt (Get-Date).AddDays(366)) {
    throw 'CA local não corresponde ou está próxima de expirar; não foi substituída.'
}
$leaf = if ($config.serverThumbprint) { Get-Item -LiteralPath ('Cert:\CurrentUser\My\' + $config.serverThumbprint) -ErrorAction Stop } else { $null }
if ($leaf -and ($leaf.Subject -ne 'CN=padaria.local' -or $leaf.Issuer -ne $root.Subject -or -not $leaf.HasPrivateKey)) { throw 'Certificado de servidor não corresponde à configuração.' }
if (-not $leaf -or $RenewServer) {
    $usages = [Security.Cryptography.OidCollection]::new()
    [void]$usages.Add([Security.Cryptography.Oid]::new('1.3.6.1.5.5.7.3.1'))
    $extensions = @(
        [Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($false,$false,0,$true),
        [Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($usages,$false)
    )
    $leaf = New-SelfSignedCertificate -Type Custom -Subject 'CN=padaria.local' -DnsName 'padaria.local' `
        -FriendlyName 'Alvorada ERP - padaria.local DEC404' -Signer $root -KeyAlgorithm RSA -KeyLength 2048 `
        -HashAlgorithm SHA256 -KeyUsage DigitalSignature,KeyEncipherment -Extension $extensions -KeyExportPolicy Exportable `
        -Provider 'Microsoft Software Key Storage Provider' -CertStoreLocation 'Cert:\CurrentUser\My' `
        -NotBefore (Get-Date).AddMinutes(-5) -NotAfter (Get-Date).AddDays(365)
    $config.serverThumbprint = $leaf.Thumbprint
    if (-not $previouslyEnabled) { Save-Config }
}
if ($leaf.NotAfter -le (Get-Date).AddDays(1)) { throw 'Certificado expirado. Reexecute com -RenewServer.' }
$caFile = Join-Path $stateDir 'Alvorada-ERP-CA-local.cer'
[IO.File]::WriteAllBytes($caFile,$root.RawData)
[IO.File]::WriteAllText((Join-Path $stateDir 'root-ca.pem'),$root.ExportCertificatePem())
[IO.File]::WriteAllText((Join-Path $stateDir 'server-cert.pem'),$leaf.ExportCertificatePem())
$serverKey = [Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($leaf)
try { [IO.File]::WriteAllText((Join-Path $stateDir 'server-key.pem'),$serverKey.ExportPkcs8PrivateKeyPem()) }
finally { $serverKey.Dispose() }
# Trust only this public CA in the current user's Root store; no machine-wide change.
$trustOutput = & certutil.exe -user -f -addstore Root $caFile 2>&1
if ($LASTEXITCODE -ne 0) { throw 'Não foi possível instalar a confiança no usuário do Windows.' }
$sha = [Security.Cryptography.SHA256]::HashData($root.RawData)
$config.fingerprint = [Convert]::ToHexString($sha) -replace '(..)(?=.)','$1:'
$config.enabled = $true
Save-Config
@{origin='https://padaria.local:5173';certificate='http://padaria.local:5174/certificado.cer';fingerprint=$config.fingerprint;expires=$leaf.NotAfter.ToString('o');stateDir=$stateDir;rootKeyExported=$false;trustScope='CurrentUser'} | ConvertTo-Json
