# Week 3 lab setup only. It does NOT perform either participant's experiment.
[CmdletBinding()]
param([string]$Root = 'D:\Ailab-PeerLab')
$ErrorActionPreference = 'Stop'
Get-Command git -ErrorAction Stop | Out-Null
$Root = [IO.Path]::GetFullPath($Root)
if ([IO.Path]::GetPathRoot($Root).TrimEnd('\') -eq $Root.TrimEnd('\')) {
    throw 'Choose a new subdirectory, not a drive root.'
}
if (Test-Path -LiteralPath $Root) {
    throw "Directory already exists. Choose another -Root; nothing was overwritten: $Root"
}
function Invoke-LabGit {
    & git @args
    if ($LASTEXITCODE -ne 0) {
        throw "Git setup command failed (exit $LASTEXITCODE). Inspect the partial lab directory; no automatic cleanup is performed."
    }
}
New-Item -ItemType Directory -Path $Root | Out-Null
$lab = Join-Path $Root 'Week3'
New-Item -ItemType Directory -Path $lab | Out-Null
$remote = Join-Path $lab 'remote.git'
$seed = Join-Path $lab 'baseline-setup'
$a = Join-Path $lab 'A'
$b = Join-Path $lab 'B'
Invoke-LabGit init --bare --initial-branch=main "$remote"
Invoke-LabGit init --initial-branch=main "$seed"
Set-Content -LiteralPath (Join-Path $seed 'decision.txt') -Value 'theme=green' -Encoding ascii
Invoke-LabGit -C "$seed" add decision.txt
Invoke-LabGit -C "$seed" -c 'user.name=Experiment setup' -c 'user.email=setup@example.invalid' commit -m 'Lab setup: common baseline'
Invoke-LabGit -C "$seed" remote add origin "$remote"
Invoke-LabGit -C "$seed" push -u origin main
Invoke-LabGit clone "$remote" "$a"
Invoke-LabGit clone "$remote" "$b"
New-Item -ItemType Directory -Path (Join-Path $Root 'Week12') | Out-Null
New-Item -ItemType Directory -Path (Join-Path $Root 'Evidence') | Out-Null
Write-Host 'Baseline A:'
Invoke-LabGit -C "$a" rev-parse HEAD
Write-Host 'Baseline B:'
Invoke-LabGit -C "$b" rev-parse HEAD
Write-Host "Ready: $Root"
Write-Host 'Both participants must complete their own edits, commits, pushes, conflict resolution and screenshots.'
Write-Host 'This local bare remote is a mechanics practice lab, not evidence of a school GitLab server or a real human experiment.'
