param([switch]$Package, [switch]$Test)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
function Invoke-JavizBuildTool([string]$Tool, [string[]]$Arguments) {
    & $Tool @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Tool ($LASTEXITCODE)" }
}
$null = New-Item -Type Directory -Force -Path 'out'
Invoke-JavizBuildTool "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" @('/nologo','/target:winexe','/codepage:65001','/win32manifest:tools\FolderPicker.manifest','/out:out\FolderPicker.exe','tools\FolderPicker.cs')
$sources = @(Get-ChildItem 'src/javiz/*.java' -File | ForEach-Object { $_.FullName })
Invoke-JavizBuildTool javac (@('--release','21','-encoding','UTF-8','-d','out') + $sources)
if ($Test) {
    $tests = @(Get-ChildItem 'test/javiz/*.java' -File | ForEach-Object { $_.FullName })
    Invoke-JavizBuildTool javac (@('--release','21','-encoding','UTF-8','-cp','out','-d','out/test') + $tests)
    Invoke-JavizBuildTool java @('-ea','-cp','out/test;out','javiz.AnalyzerTest')
    Invoke-JavizBuildTool java @('-ea','-cp','out/test;out','javiz.PatternTest')
}
if (!$Package) { return }
$version = '1.6.0'
$dest = Join-Path $PSScriptRoot "build/$version"
if (Test-Path -LiteralPath "$dest/Javiz") {
    $dest = Join-Path $dest (Get-Date -Format 'yyyyMMdd-HHmmss')
}
$stage = Join-Path $PSScriptRoot ('out/pkg-' + [guid]::NewGuid().ToString('N'))
$null = New-Item -Type Directory -Path $stage
$classes = Join-Path $stage 'classes'
$inputFolder = Join-Path $stage 'input'
$null = New-Item -Type Directory -Path $inputFolder
Invoke-JavizBuildTool javac (@('--release','21','-encoding','UTF-8','-d',$classes) + $sources)
Invoke-JavizBuildTool jar @('--create','--file',"$inputFolder/javiz.jar",'--main-class','javiz.Main','-C',$classes,'.','web')
Copy-Item -Recurse -LiteralPath 'order-service','pattern-catalog' -Destination $inputFolder
$cinema = New-Item -Type Directory -Path "$inputFolder/kino-orbita"
Copy-Item -Recurse -LiteralPath 'kino-orbita/src','kino-orbita/pom.xml' -Destination $cinema.FullName
Copy-Item -LiteralPath 'out/FolderPicker.exe' -Destination $inputFolder
Invoke-JavizBuildTool jpackage @('--type','app-image','--name','Javiz','--app-version',$version,'--dest',$dest,
    '--input',$inputFolder,'--main-jar','javiz.jar','--main-class','javiz.Main','--icon','web/logo.ico',
    '--add-modules','java.desktop,jdk.compiler,jdk.httpserver,jdk.charsets,jdk.localedata,java.logging')
Write-Output "$dest\Javiz\Javiz.exe"
