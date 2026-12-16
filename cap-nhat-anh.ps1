# Thu nho anh trong thu muc anh/ roi nhung thang vao photos.js (de mo index.html bang cach bam dup van hien anh)
Add-Type -AssemblyName System.Drawing
Set-Location -LiteralPath $PSScriptRoot
$max = 1000
$files = Get-ChildItem 'anh' -File | Where-Object { $_.Extension -match '^\.(jpe?g|png|gif|bmp)$' } | Sort-Object Name
$codec = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality), ([long]84)
$lines = @('// Tu tao boi cap-nhat-anh.bat - dung sua tay', 'const PHOTOS = [')
$count = 0
foreach ($f in $files) {
  try {
    $img = [Drawing.Image]::FromFile($f.FullName)
    if ($img.PropertyIdList -contains 0x0112) {
      switch ($img.GetPropertyItem(0x0112).Value[0]) {
        3 { $img.RotateFlip('Rotate180FlipNone') }
        6 { $img.RotateFlip('Rotate90FlipNone') }
        8 { $img.RotateFlip('Rotate270FlipNone') }
      }
    }
    $k = [Math]::Min(1, $max / [Math]::Max($img.Width, $img.Height))
    $w = [int]($img.Width * $k); $h = [int]($img.Height * $k)
    $bmp = New-Object Drawing.Bitmap $w, $h
    $g = [Drawing.Graphics]::FromImage($bmp)
    $g.Clear([Drawing.Color]::White)
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.PixelOffsetMode = 'HighQuality'
    $g.DrawImage($img, 0, 0, $w, $h)
    $ms = New-Object IO.MemoryStream
    $bmp.Save($ms, $codec, $ep)
    $name = $f.Name -replace "'", "\'"
    $lines += "  { file: '$name', src: 'data:image/jpeg;base64,$([Convert]::ToBase64String($ms.ToArray()))' },"
    $count++
    $g.Dispose(); $bmp.Dispose(); $img.Dispose(); $ms.Dispose()
  } catch { Write-Host "Bo qua $($f.Name): khong doc duoc anh" }
}
$lines += '];'
[IO.File]::WriteAllText("$PSScriptRoot\photos.js", ($lines -join "`n") + "`n", (New-Object Text.UTF8Encoding $false))
Write-Host "Da cap nhat photos.js voi $count anh"
