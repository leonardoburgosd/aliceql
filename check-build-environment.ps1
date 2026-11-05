# Script de Verificacion del Entorno de Build para AliceQL
Write-Host "==========================================="
Write-Host "  Verificando Entorno de Build - AliceQL  "
Write-Host "==========================================="
Write-Host ""

$allGood = $true

# Funcion para verificar comandos
function Test-Command {
    param($Command)
    try {
        Get-Command $Command -ErrorAction Stop | Out-Null
        return $true
    } catch {
        return $false
    }
}

# 1. Verificar Node.js
Write-Host "Verificando Node.js..." -NoNewline
if (Test-Command "node") {
    $nodeVersion = node --version
    Write-Host " OK - $nodeVersion" -ForegroundColor Green
} else {
    Write-Host " FALTA" -ForegroundColor Red
    Write-Host "  Instalar desde: https://nodejs.org/" -ForegroundColor Yellow
    $allGood = $false
}

# 2. Verificar npm
Write-Host "Verificando npm..." -NoNewline
if (Test-Command "npm") {
    $npmVersion = npm --version
    Write-Host " OK - v$npmVersion" -ForegroundColor Green
} else {
    Write-Host " FALTA" -ForegroundColor Red
    $allGood = $false
}

# 3. Verificar Rust
Write-Host "Verificando Rust..." -NoNewline
if (Test-Command "rustc") {
    $rustVersion = rustc --version
    Write-Host " OK - $rustVersion" -ForegroundColor Green
} else {
    Write-Host " FALTA" -ForegroundColor Red
    Write-Host "  Instalar desde: https://rustup.rs/" -ForegroundColor Yellow
    $allGood = $false
}

# 4. Verificar Cargo
Write-Host "Verificando Cargo..." -NoNewline
if (Test-Command "cargo") {
    $cargoVersion = cargo --version
    Write-Host " OK - $cargoVersion" -ForegroundColor Green
} else {
    Write-Host " FALTA" -ForegroundColor Red
    $allGood = $false
}

# 5. Verificar Visual Studio Build Tools
Write-Host "Verificando Visual Studio Build Tools..." -NoNewline
$vsPath = "C:\Program Files\Microsoft Visual Studio"
$vsFound = $false
$msvcFound = $false

$vsVersions = @("2022", "2019", "2017")
foreach ($version in $vsVersions) {
    $vsDir = Join-Path $vsPath $version
    if (Test-Path $vsDir) {
        $vsFound = $true
        $editions = @("Community", "Professional", "Enterprise", "BuildTools")
        foreach ($edition in $editions) {
            $msvcPath = Join-Path $vsDir "$edition\VC\Tools\MSVC"
            if (Test-Path $msvcPath) {
                $msvcVersions = Get-ChildItem $msvcPath -Directory -ErrorAction SilentlyContinue
                if ($null -ne $msvcVersions -and $msvcVersions.Count -gt 0) {
                    $msvcFound = $true
                    $msvcVersion = $msvcVersions[0].Name
                    Write-Host " OK - VS $version $edition" -ForegroundColor Green
                    Write-Host "  MSVC Version: $msvcVersion"
                    break
                }
            }
        }
        if ($msvcFound) {
            break
        }
    }
}

if (-not $vsFound) {
    Write-Host " FALTA Visual Studio" -ForegroundColor Red
    Write-Host "  Instalar Visual Studio 2022 Community" -ForegroundColor Yellow
    Write-Host "  https://visualstudio.microsoft.com/downloads/" -ForegroundColor Yellow
    $allGood = $false
} elseif (-not $msvcFound) {
    Write-Host " FALTA MSVC" -ForegroundColor Yellow
    Write-Host "  Abrir Visual Studio Installer" -ForegroundColor Yellow
    Write-Host "  Modificar instalacion -> Desktop development with C++" -ForegroundColor Yellow
    $allGood = $false
}

# 6. Verificar Windows SDK
Write-Host "Verificando Windows SDK..." -NoNewline
$sdkPath = "C:\Program Files (x86)\Windows Kits\10\Lib"
if (Test-Path $sdkPath) {
    $sdkVersions = Get-ChildItem $sdkPath -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -match "^\d" }
    if ($null -ne $sdkVersions -and $sdkVersions.Count -gt 0) {
        $latestSdk = ($sdkVersions | Sort-Object Name -Descending)[0].Name
        
        # Verificar que msvcrt.lib existe
        $msvcrtPath = Join-Path $sdkPath "$latestSdk\um\x64\msvcrt.lib"
        if (Test-Path $msvcrtPath) {
            Write-Host " OK - $latestSdk" -ForegroundColor Green
        } else {
            Write-Host " FALTA msvcrt.lib" -ForegroundColor Yellow
            Write-Host "  SDK Path: $sdkPath\$latestSdk"
            Write-Host "  Reinstalar Windows SDK desde Visual Studio Installer" -ForegroundColor Yellow
            $allGood = $false
        }
    } else {
        Write-Host " FALTA versiones SDK" -ForegroundColor Yellow
        $allGood = $false
    }
} else {
    Write-Host " FALTA" -ForegroundColor Red
    Write-Host "  Instalar desde Visual Studio Installer" -ForegroundColor Yellow
    Write-Host "  Incluir: Windows 10/11 SDK" -ForegroundColor Yellow
    $allGood = $false
}

# 7. Verificar WebView2
Write-Host "Verificando WebView2..." -NoNewline
$webview2Path = "C:\Program Files (x86)\Microsoft\EdgeWebView\Application"
if (Test-Path $webview2Path) {
    Write-Host " OK" -ForegroundColor Green
} else {
    Write-Host " ADVERTENCIA" -ForegroundColor Yellow
    Write-Host "  Si el build falla, descargar desde:" -ForegroundColor Yellow
    Write-Host "  https://developer.microsoft.com/microsoft-edge/webview2/" -ForegroundColor Yellow
}

# 8. Verificar dependencias del proyecto
Write-Host ""
Write-Host "Verificando dependencias del proyecto..." -NoNewline
if (Test-Path "package.json") {
    if (Test-Path "node_modules") {
        Write-Host " OK" -ForegroundColor Green
    } else {
        Write-Host " FALTAN DEPENDENCIAS" -ForegroundColor Yellow
        Write-Host "  Ejecutar: npm install" -ForegroundColor Yellow
        $allGood = $false
    }
} else {
    Write-Host " NO ESTAS EN EL DIRECTORIO DEL PROYECTO" -ForegroundColor Red
    $allGood = $false
}

# Resumen final
Write-Host ""
Write-Host "==========================================="
if ($allGood) {
    Write-Host "  ENTORNO CONFIGURADO CORRECTAMENTE  " -ForegroundColor Green
    Write-Host "==========================================="
    Write-Host ""
    Write-Host "Puedes generar el instalador con:" -ForegroundColor Green
    Write-Host "  npm run tauri build"
} else {
    Write-Host "  ENTORNO INCOMPLETO - VER ARRIBA  " -ForegroundColor Red
    Write-Host "==========================================="
    Write-Host ""
    Write-Host "Instala los componentes faltantes antes de continuar." -ForegroundColor Yellow
    Write-Host "Consulta docs/build-instructions.md para mas detalles." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Para mas informacion, ejecuta:"
Write-Host "  npm run tauri info"
Write-Host ""
