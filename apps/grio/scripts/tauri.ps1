# Lance la CLI Tauri dans un environnement MSVC complet (Windows uniquement).
# Utile quand l'installation Visual Studio la plus récente n'a pas les bibliothèques C++
# (erreur LNK1104 « msvcrt.lib ») : on choisit la première installation qui les a.
# Exemple : powershell -File scripts/tauri.ps1 dev
# Pas de bloc param() : un script « avancé » capterait -Debug/-Verbose au lieu de les passer à Tauri.
$Arguments = $args

$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$vcvars = $null
if (Test-Path $vswhere) {
  foreach ($chemin in & $vswhere -all -prerelease -products * -property installationPath) {
    $libs = Get-ChildItem "$chemin\VC\Tools\MSVC\*\lib\x64\msvcrt.lib" -ErrorAction SilentlyContinue
    $bat = "$chemin\VC\Auxiliary\Build\vcvars64.bat"
    if ($libs -and (Test-Path $bat)) { $vcvars = $bat; break }
  }
}
if (-not $vcvars) {
  Write-Error "Aucune installation Visual Studio avec la charge « Développement Desktop C++ » complète."
  exit 1
}
Write-Host "MSVC : $vcvars"
# vcvars64.bat appelle vswhere.exe : on le rend trouvable pour éviter un message d'erreur parasite.
$env:PATH = "$(Split-Path $vswhere);$env:PATH"
Push-Location (Join-Path $PSScriptRoot "..")
try { cmd /c "`"$vcvars`" >nul && npx tauri $($Arguments -join ' ')" ; exit $LASTEXITCODE }
finally { Pop-Location }
