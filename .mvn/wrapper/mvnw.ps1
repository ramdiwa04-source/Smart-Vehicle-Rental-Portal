param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]] $MavenArgs
)
$ErrorActionPreference = 'Stop'
$MavenVersion = '3.9.11'
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$WrapperHome = Join-Path $ProjectRoot '.mvn\wrapper'
$MavenHome = Join-Path $WrapperHome "apache-maven-$MavenVersion"
$MavenCmd = Join-Path $MavenHome 'bin\mvn.cmd'
if (-not (Get-Command java.exe -ErrorAction SilentlyContinue)) {
    Write-Error 'Java was not found. Install a JDK (Java 17 or newer) and reopen VS Code.'
    exit 1
}
if (-not (Test-Path $MavenCmd)) {
    $ZipPath = Join-Path $WrapperHome "apache-maven-$MavenVersion-bin.zip"
    $DownloadUrl = "https://archive.apache.org/dist/maven/maven-3/$MavenVersion/binaries/apache-maven-$MavenVersion-bin.zip"
    Write-Host "Maven $MavenVersion is not installed globally. Downloading the project-local Maven tools..." -ForegroundColor Cyan
    try {
        Invoke-WebRequest -Uri $DownloadUrl -OutFile $ZipPath
        Expand-Archive -LiteralPath $ZipPath -DestinationPath $WrapperHome -Force
        Remove-Item $ZipPath -Force
    } catch {
        Write-Error "Could not download Maven. Check your internet connection and retry. Details: $_"
        exit 1
    }
}
if (-not (Test-Path $MavenCmd)) {
    Write-Error "Maven files were not found at $MavenCmd"
    exit 1
}
& $MavenCmd @MavenArgs
exit $LASTEXITCODE
