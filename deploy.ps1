# Deploy slightlydistracted.dev to Vercel.
#
# The deploy directory's BASENAME becomes the Vercel project name on the first
# `deploy --yes`, and `--name` is gone in CLI 56 — so the source lives in .\site
# but is staged into a temp dir literally named `slightlydistracted` before deploy.
# Same shape as scripts\deploy-autoslide-receiver.ps1 in the Eitri repo.
#
# The token is read from credman and never printed.
$ErrorActionPreference = "Stop"

$py    = "C:\Users\Tony\Documents\AI_Voice_Eitri\.venv\Scripts\python.exe"
$scope = "monkeys-with-a-keyboard"
$proj  = "slightlydistracted"
$src   = Join-Path $PSScriptRoot "site"

if (-not (Test-Path $src)) { throw "no site dir at $src" }

# stage: mirror .\site into $TEMP\slightlydistracted, wiping any previous stage so a
# deleted page never survives as a ghost on the live site.
$dir = Join-Path $env:TEMP $proj
if (Test-Path $dir) { Remove-Item -Recurse -Force $dir }
New-Item -ItemType Directory -Force -Path $dir | Out-Null
Copy-Item -Path (Join-Path $src "*") -Destination $dir -Recurse -Force

$count = (Get-ChildItem -Recurse -File $dir | Measure-Object).Count
Write-Output "staged $count files -> $dir"

$VT = & $py -m eitri.secrets get vercel_token --reveal
Set-Location $dir

& vercel deploy --prod --yes --token=$VT --scope $scope
Remove-Variable VT -ErrorAction SilentlyContinue

Write-Output "PROD=https://$proj.vercel.app"
