param([switch]$RemoveTrust)
$ErrorActionPreference = 'Stop'
$stateDir = Join-Path $env:LOCALAPPDATA 'AlvoradaERP/PreviewHttps'
$file = Join-Path $stateDir 'config.json'
$config = Get-Content -LiteralPath $file -Raw | ConvertFrom-Json
if ($config.decision -ne 'DEC-CATALOGO-404' -or $config.hostname -ne 'padaria.local') { throw 'Configuração HTTPS desconhecida.' }
$config.enabled = $false
[IO.File]::WriteAllText($file,($config | ConvertTo-Json))
if ($RemoveTrust) {
    $certPath = 'Cert:\CurrentUser\Root\' + $config.caThumbprint
    $cert = Get-Item -LiteralPath $certPath -ErrorAction SilentlyContinue
    if ($cert) {
        if ($cert.Subject -ne 'CN=Alvorada ERP - CA local (preview)') { throw 'Certificado não corresponde à CA local.' }
        Remove-Item -LiteralPath $certPath
    }
}
'HTTPS local desabilitado. O preview reiniciará em HTTP. Chaves e certificados próprios foram preservados.'
