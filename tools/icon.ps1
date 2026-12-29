Add-Type -AssemblyName System.Drawing
$img = [Drawing.Bitmap]::new(256,256)
$g = [Drawing.Graphics]::FromImage($img)
$g.SmoothingMode = 'AntiAlias'
$g.ScaleTransform(7,7)
function Paint-JavizPolygon($Color, $Coords) {
    $brush = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($Color))
    $points = for ($i=0; $i -lt $Coords.Length; $i+=2) {
        [Drawing.PointF]::new($Coords[$i],$Coords[$i+1])
    }
    $g.FillPolygon($brush, [Drawing.PointF[]]$points)
    $brush.Dispose()
}
Paint-JavizPolygon '#67edd6' @(4,10,18,2,32,10,18,18)
Paint-JavizPolygon '#33ccba' @(4,14.5,18,22.5,32,14.5,32,19.5,18,28,4,19.5)
Paint-JavizPolygon '#159987' @(4,23.5,18,31.5,32,23.5,32,27.5,18,36,4,27.5)
$stream = [System.IO.MemoryStream]::new()
$img.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
$writer = [System.IO.BinaryWriter]::new([System.IO.File]::Create("$PSScriptRoot\..\web\logo.ico"))
$writer.Write([byte[]]@(0,0,1,0,1,0,0,0,0,0,1,0,32,0))
$writer.Write([int]$stream.Length)
$writer.Write(22)
$writer.Write($stream.ToArray())
$writer.Dispose()
$stream.Dispose()
$g.Dispose()
$img.Dispose()
