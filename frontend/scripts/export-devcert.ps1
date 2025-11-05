param(
  [string]$PfxPath = "$env:USERPROFILE\.aspnet\https\aspnetcore-devcert.pfx",
  [string]$Password = "1234",
  [string]$OutPem = "$env:USERPROFILE\.aspnet\https\aspnetcore-devcert.cert.pem"
)

if (-not (Test-Path $PfxPath)) {
  Write-Host "PFX not found at $PfxPath"
  exit 1
}

try {
  $cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($PfxPath, $Password)
  $bytes = $cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Cert)
  $pem = "-----BEGIN CERTIFICATE-----`n" + [System.Convert]::ToBase64String($bytes, 'InsertLineBreaks') + "`n-----END CERTIFICATE-----"
  Set-Content -Encoding ASCII -Path $OutPem -Value $pem
  Write-Host "Exported PEM to $OutPem"
  exit 0
} catch {
  Write-Host "Failed to export PEM: $_"
  exit 1
}

