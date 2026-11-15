param(
    [switch]$BuildOnly,
    [switch]$LaunchOnly,
    [switch]$DirectIss,
    [switch]$SunToIss
)

$ErrorActionPreference = 'Stop'
if ($BuildOnly -and $LaunchOnly) { throw 'Choose BuildOnly or LaunchOnly, not both.' }
if ($DirectIss -and $SunToIss) { throw 'Choose DirectIss or SunToIss, not both.' }

$pilot = (Resolve-Path -LiteralPath $PSScriptRoot).Path
$universe = (Resolve-Path -LiteralPath (Join-Path $pilot '..\..')).Path
$stage = Join-Path $pilot 'live-dist'
$source = Join-Path $pilot 'variants\iss-uastc-joined.glb'
$expectedHash = '445b11b724b449f974cc4d2c05f50ecdf0120df312ef0751d91df679c4d68b32'
$fallback = Join-Path $universe 'public\models\iss.glb'
$basis = Join-Path $universe 'node_modules\three\examples\jsm\libs\basis'
$hostExe = 'C:\Storage\Screensaver\bin\Debug\net10.0-windows\TheReachScreensaver.exe'

if (-not (Test-Path -LiteralPath $source)) { throw "Pilot model missing: $source" }
if ((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expectedHash) {
    throw 'The accepted ISS variant hash does not match the pilot record.'
}
if (-not (Test-Path -LiteralPath $fallback)) { throw "Production fallback missing: $fallback" }

if (-not $LaunchOnly) {
    foreach ($name in 'basis_transcoder.js', 'basis_transcoder.wasm') {
        if (-not (Test-Path -LiteralPath (Join-Path $basis $name))) { throw "Basis transcoder missing: $name" }
    }
    $previous = @{
        VITE_REACH_DEV_TEST = [Environment]::GetEnvironmentVariable('VITE_REACH_DEV_TEST', 'Process')
        VITE_REACH_ISS_PILOT = [Environment]::GetEnvironmentVariable('VITE_REACH_ISS_PILOT', 'Process')
        REACH_PACKAGE = [Environment]::GetEnvironmentVariable('REACH_PACKAGE', 'Process')
        BUILD_ID = [Environment]::GetEnvironmentVariable('BUILD_ID', 'Process')
    }
    try {
        $env:VITE_REACH_DEV_TEST = '1'
        $env:VITE_REACH_ISS_PILOT = '1'
        $env:REACH_PACKAGE = '1'
        $env:BUILD_ID = 'iss-live-pilot'
        Push-Location $universe
        try {
            & npm.cmd run build -- --outDir $stage
            if ($LASTEXITCODE -ne 0) { throw "Universe pilot build failed with exit code $LASTEXITCODE" }
        } finally { Pop-Location }
    } finally {
        foreach ($name in $previous.Keys) {
            [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process')
        }
    }
    $modelDir = Join-Path $stage 'models'
    $transcoderDir = Join-Path $stage 'basis'
    New-Item -ItemType Directory -Path $modelDir, $transcoderDir -Force | Out-Null
    Copy-Item -LiteralPath $source -Destination (Join-Path $modelDir 'iss-pilot.glb') -Force
    foreach ($name in 'basis_transcoder.js', 'basis_transcoder.wasm') {
        Copy-Item -LiteralPath (Join-Path $basis $name) -Destination (Join-Path $transcoderDir $name) -Force
    }
    @'
NASA Visualization Technology Applications and Development (VTAD)
International Space Station 3D Model
Source: https://science.nasa.gov/resource/international-space-station-3d-model/
Original: https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/i/ISS_stationary.glb
Optimized local derivative: Preview/Spacecraft-Model-Pilot/variants/iss-uastc-joined.glb
NASA media usage: https://www.nasa.gov/nasa-brand-center/images-and-media/
NASA attribution does not imply endorsement.
'@ | Set-Content -LiteralPath (Join-Path $stage 'ISS-PILOT-ATTRIBUTION.txt') -Encoding ascii
}

if (-not (Test-Path -LiteralPath (Join-Path $stage 'index.html'))) { throw 'Isolated bundle is missing index.html.' }
if ((Get-FileHash -LiteralPath (Join-Path $stage 'models\iss-pilot.glb') -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expectedHash) {
    throw 'Staged ISS pilot model hash mismatch.'
}
if ((Get-FileHash -LiteralPath (Join-Path $stage 'models\iss.glb') -Algorithm SHA256).Hash -ne
    (Get-FileHash -LiteralPath $fallback -Algorithm SHA256).Hash) {
    throw 'Staged production ISS fallback differs from the source asset.'
}
Write-Host "ISS pilot bundle ready: $stage"
if ($BuildOnly) { return }

if (-not (Test-Path -LiteralPath $hostExe)) { throw "Existing debug host missing: $hostExe" }
Add-Type -AssemblyName System.Windows.Forms
if ([System.Windows.Forms.Screen]::AllScreens.Count -ne 3) {
    throw 'The live pilot requires exactly three active Windows displays.'
}
$start = [Diagnostics.ProcessStartInfo]::new($hostExe)
$start.UseShellExecute = $false
$start.WorkingDirectory = Split-Path -Parent $hostExe
$start.Arguments = if ($SunToIss) { '--reach-dev-route 6 1 8 /s' }
    elseif ($DirectIss) { '--reach-dev-route 4 1 8 /s' }
    else { '--reach-dev-queue 4 1,41,14 8 /s' }
$start.EnvironmentVariables['REACH_WEB_DIST'] = $stage
$process = [Diagnostics.Process]::Start($start)
if ($null -eq $process) { throw 'Windows did not start the debug screensaver.' }
Write-Host "Launched development route on three displays (process $($process.Id)): $($start.Arguments). Move the mouse or press a key to exit."
