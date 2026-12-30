param([switch]$Package, [switch]$Test)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
function Invoke-JavizBuildTool([string]$Tool, [string[]]$Arguments) {
    & $Tool @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Tool ($LASTEXITCODE)" }
}
$null = New-Item -Type Directory -Force -Path 'out'
$yaml = 'snakeyaml-2.5.jar'
$hash = 'E6682ACF1ACE77508EF13649CBF4F8D09D2CF5457BDB61D25FFB6AC0233D78DD'
$cache = Join-Path $env:USERPROFILE ".m2/repository/org/yaml/snakeyaml/2.5/$yaml"
if (!(Test-Path -LiteralPath "out/$yaml")) {
    if (Test-Path -LiteralPath $cache) {
        Copy-Item -LiteralPath $cache -Destination "out/$yaml"
    } else {
        Invoke-WebRequest -UseBasicParsing -Uri "https://repo.maven.apache.org/maven2/org/yaml/snakeyaml/2.5/$yaml" -OutFile "out/$yaml"
    }
}
if ((Get-FileHash -LiteralPath "out/$yaml" -Algorithm SHA256).Hash -ne $hash) { throw "SHA-256: out/$yaml" }
Invoke-JavizBuildTool "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" @('/nologo','/target:winexe','/codepage:65001','/win32manifest:tools\FolderPicker.manifest','/out:out\FolderPicker.exe','tools\FolderPicker.cs')
$sources = @(Get-ChildItem 'src/javiz/*.java' -File | ForEach-Object { $_.FullName })
Invoke-JavizBuildTool javac (@('--release','21','-encoding','UTF-8','-cp',"out/$yaml",'-d','out') + $sources)
if ($Test) {
    $tests = @(Get-ChildItem 'test/javiz/*.java' -File | ForEach-Object { $_.FullName })
    Invoke-JavizBuildTool javac (@('--release','21','-encoding','UTF-8','-cp','out','-d','out/test') + $tests)
    foreach ($suite in 'AnalyzerTest','PatternTest','ConfigurationTest') {
        Invoke-JavizBuildTool java @('-ea','-cp',"out/test;out;out/$yaml","javiz.$suite")
    }
}
if (!$Package) { return }
$version = '1.7.1'
$dest = Join-Path $PSScriptRoot "build/$version"
if (Test-Path -LiteralPath "$dest/Javiz") {
    $dest = Join-Path $dest (Get-Date -Format 'yyyyMMdd-HHmmss')
}
$stage = Join-Path $PSScriptRoot ('out/pkg-' + [guid]::NewGuid().ToString('N'))
$null = New-Item -Type Directory -Path $stage
$classes = Join-Path $stage 'classes'
$inputFolder = Join-Path $stage 'input'
$null = New-Item -Type Directory -Path $inputFolder
Invoke-JavizBuildTool javac (@('--release','21','-encoding','UTF-8','-cp',"out/$yaml",'-d',$classes) + $sources)
Invoke-JavizBuildTool jar @('--create','--file',"$inputFolder/javiz.jar",'--main-class','javiz.Main','-C',$classes,'.','web')
Copy-Item -LiteralPath "out/$yaml",'tools/SnakeYAML.LICENSE' -Destination $inputFolder
Copy-Item -Recurse -LiteralPath 'order-service','pattern-catalog' -Destination $inputFolder
$cinema = New-Item -Type Directory -Path "$inputFolder/kino-orbita"
Copy-Item -Recurse -LiteralPath 'kino-orbita/src','kino-orbita/pom.xml' -Destination $cinema.FullName
Copy-Item -LiteralPath 'out/FolderPicker.exe' -Destination $inputFolder
Invoke-JavizBuildTool jpackage @('--type','app-image','--name','Javiz','--app-version',$version,'--dest',$dest,
    '--input',$inputFolder,'--main-jar','javiz.jar','--main-class','javiz.Main','--icon','web/logo.ico',
    '--add-modules','java.desktop,jdk.compiler,jdk.httpserver,jdk.charsets,jdk.localedata,java.logging')
Write-Output "$dest\Javiz\Javiz.exe"
