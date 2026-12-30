# Publica una release vX.Y.Z de AliceQL en GitHub Releases (spec 004).
# Uso:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/publish-release.ps1
#   ... [-Notes "Texto de la release"] [-Platforms windows,linux] [-Force] [-DryRun]
# Requiere: Node.js, Rust, GitHub CLI (gh) autenticado y la clave privada de
# actualizacion en TAURI_SIGNING_PRIVATE_KEY o en %USERPROFILE%\.tauri\aliceql-updater.key
# Resultado: release vX.Y.Z con instaladores, firmas .sig y latest.json.
# Nota: este archivo esta en UTF-8 con BOM para que PowerShell 5.1 lea bien
# los textos en espanol.
param(
    [string]$Notes = "",
    [string[]]$Platforms = @("windows", "linux"),
    [switch]$Force,
    [switch]$DryRun,
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$Root = Split-Path -Parent $PSScriptRoot
$Repo = "leonardoburgosd/aliceql"

function Fail([string]$Message) {
    Write-Host "ERROR: $Message" -ForegroundColor Red
    exit 1
}

function Invoke-GhQuiet([string[]]$Arguments) {
    $previousEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & gh @Arguments *> $null
        return $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previousEap
    }
}

# 1. Version consistente en los tres archivos ------------------------------
$tauriConf = Get-Content (Join-Path $Root "src-tauri\tauri.conf.json") -Raw | ConvertFrom-Json
$version = $tauriConf.version
if (-not $version) { Fail "No se encontro version en tauri.conf.json" }

$pkgJson = Get-Content (Join-Path $Root "package.json") -Raw | ConvertFrom-Json
$cargoToml = [System.IO.File]::ReadAllText((Join-Path $Root "src-tauri\Cargo.toml"), $Utf8NoBom)
$cargoVersion = if ($cargoToml -match '(?m)^version\s*=\s*"([^"]+)"') { $Matches[1] } else { $null }

if ($pkgJson.version -ne $version -or $cargoVersion -ne $version) {
    Fail ("Las versiones no coinciden: tauri.conf.json=$version, package.json=$($pkgJson.version), Cargo.toml=$cargoVersion. Sube las tres antes de publicar.")
}

$tag = "v$version"
Write-Host "==> Version: $version (tag $tag)"

# 2. GitHub CLI ------------------------------------------------------------
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Fail "GitHub CLI (gh) no esta instalado: https://cli.github.com/"
}
if ((Invoke-GhQuiet -Arguments @("auth", "status")) -ne 0) {
    Fail "gh no esta autenticado. Ejecuta: gh auth login"
}

# 3. Compilar con la clave de actualizacion --------------------------------
$signingKey = $env:TAURI_SIGNING_PRIVATE_KEY
if (-not $signingKey) {
    $defaultKey = Join-Path $env:USERPROFILE ".tauri\aliceql-updater.key"
    if (Test-Path $defaultKey) {
        $env:TAURI_SIGNING_PRIVATE_KEY = $defaultKey
        $signingKey = $defaultKey
    }
}
if (-not $DryRun -and -not $signingKey) {
    Fail "Falta TAURI_SIGNING_PRIVATE_KEY (clave privada de actualizacion)."
}

$bundleDir = @(
    (Join-Path $Root "src-tauri\target\release\bundle"),
    (Join-Path $Root "target-gnu\release\bundle"),
    (Join-Path $Root "src-tauri\target-gnu\release\bundle")
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $bundleDir) { $bundleDir = Join-Path $Root "src-tauri\target\release\bundle" }

if (-not $DryRun -and -not $SkipBuild) {
    Write-Host "==> 1/4 Compilando (npm run tauri build)..."
    Push-Location $Root
    try {
        & npm run tauri build
        if ($LASTEXITCODE -ne 0) { Fail "npm run tauri build fallo." }
    } finally { Pop-Location }
    # Tras compilar, recoger el bundle recien generado.
    $bundleDir = @(
        (Join-Path $Root "src-tauri\target\release\bundle"),
        (Join-Path $Root "target-gnu\release\bundle"),
        (Join-Path $Root "src-tauri\target-gnu\release\bundle")
    ) | Where-Object { Test-Path $_ } | Select-Object -First 1
} elseif ($SkipBuild) {
    Write-Host "==> [SkipBuild] Se usan los instaladores ya compilados."
} else {
    Write-Host "==> [DryRun] Se omitira la compilacion."
}

# 4. Recoger instaladores y firmas -----------------------------------------
Write-Host "==> 2/4 Recogiendo artefactos de bundle..."
if (-not (Test-Path $bundleDir)) {
    if ($DryRun) {
        Write-Host "[DryRun] No existe $bundleDir todavia; se publicaria con los instaladores de 'npm run tauri build'."
        exit 0
    }
    Fail "No existe $bundleDir. Compila antes."
}

$assets = @()
$versionRegex = "[_\-]$([regex]::Escape($version))[_\-\.]"
function Find-Artifact([string]$pattern) {
    Get-ChildItem $bundleDir -Recurse -File -Filter $pattern |
        Where-Object { $_.Name -match $versionRegex } |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 1
}
$exe = Find-Artifact "*-setup.exe"
$msi = Find-Artifact "*.msi"
$appImage = Find-Artifact "*.AppImage"
$deb = Find-Artifact "*.deb"
$rpm = Find-Artifact "*.rpm"

foreach ($f in @($exe, $msi, $appImage, $deb, $rpm)) {
    if ($f) { $assets += $f.FullName }
}
if ($assets.Count -eq 0) {
    if ($DryRun) {
        Write-Host "[DryRun] Sin instaladores en $bundleDir todavia; se publicarian tras 'npm run tauri build'."
        exit 0
    }
    Fail "No se encontraron instaladores en $bundleDir."
}
$assets | ForEach-Object { Write-Host "   - $_" }

# 5. Generar latest.json ---------------------------------------------------
Write-Host "==> 3/4 Generando latest.json..."
$pubDate = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
$platformMap = [ordered]@{}

function Add-Platform([string]$key, $file) {
    if (-not $file) {
        Write-Host "   AVISO: no hay artefacto para $key; se omite de latest.json." -ForegroundColor Yellow
        return
    }
    $sigPath = "$($file.FullName).sig"
    if (-not (Test-Path $sigPath)) {
        if ($DryRun) {
            Write-Host "   AVISO: falta $sigPath (se generara en la compilacion real); se usa un marcador en DryRun."
            $sig = "<firma-generada-en-el-build-real>"
        } else {
            Write-Host "   AVISO: falta la firma $sigPath; se omite $key en latest.json." -ForegroundColor Yellow
            return
        }
    } else {
        $sig = ([System.IO.File]::ReadAllText($sigPath)).Trim()
    }
    $platformMap[$key] = [ordered]@{
        signature = $sig
        url       = "https://github.com/$Repo/releases/download/$tag/$($file.Name)"
    }
    Write-Host "   - $key -> $($file.Name)"
}

if ($Platforms -contains "windows") { Add-Platform "windows-x86_64" $exe }
if ($Platforms -contains "linux") { Add-Platform "linux-x86_64" $appImage }

if ($platformMap.Count -eq 0) { Fail "latest.json quedaria sin plataformas. Revisa artefactos, firmas y -Platforms." }

$releaseNotes = if ($Notes) { $Notes } else { "Version $version de AliceQL" }
$latest = [ordered]@{
    version   = $version
    notes     = $releaseNotes
    pub_date  = $pubDate
    platforms = $platformMap
}
$latestPath = Join-Path $Root "latest.json"
$json = ($latest | ConvertTo-Json -Depth 6) + "`n"
[System.IO.File]::WriteAllText($latestPath, $json, $Utf8NoBom)
Write-Host "   -> $latestPath"

# 6. Crear/subir la release ------------------------------------------------
Write-Host "==> 4/4 Publicando la release $tag..."
$signatures = @()
foreach ($f in @($exe, $msi, $appImage, $deb, $rpm)) {
    if ($f -and (Test-Path "$($f.FullName).sig")) {
        $signatures += "$($f.FullName).sig"
    }
}
$releaseAssets = $assets + $signatures + @($latestPath)

if ($DryRun) {
    Write-Host "[DryRun] Se publicaria: gh release create $tag con $($releaseAssets.Count) archivos."
    $releaseAssets | ForEach-Object { Write-Host "   - $_" }
    exit 0
}

$exists = (Invoke-GhQuiet -Arguments @("release", "view", $tag, "--repo", $Repo)) -eq 0

if ($exists -and -not $Force) {
    Fail "La release $tag ya existe. Usa -Force para sobrescribir sus assets."
}

if ($exists) {
    & gh release upload $tag --repo $Repo --clobber $releaseAssets
    if ($LASTEXITCODE -ne 0) { Fail "Fallo al subir los assets a $tag." }
} else {
    & gh release create $tag --repo $Repo --title "AliceQL $tag" --notes $releaseNotes $releaseAssets
    if ($LASTEXITCODE -ne 0) { Fail "Fallo al crear la release $tag." }
}

# 7. Verificar el endpoint -------------------------------------------------
Write-Host "==> Verificando latest.json publicado..."
try {
    $resp = Invoke-WebRequest -Uri "https://github.com/$Repo/releases/latest/download/latest.json" -UseBasicParsing
    $content = $resp.Content
    if ($content -is [byte[]]) {
        $content = [System.Text.Encoding]::UTF8.GetString($content)
    }
    $published = ($content | ConvertFrom-Json).version
    if ($published -ne $version) {
        Fail "El endpoint devuelve version $published, esperaba $version (puede haber cache)."
    }
    Write-Host "OK: latest.json responde con la version $published." -ForegroundColor Green
} catch {
    Write-Host "AVISO: no se pudo verificar el endpoint: $($_.Exception.Message)" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Release $tag publicada. Los instaladores ya no viven en el repo." -ForegroundColor Green
