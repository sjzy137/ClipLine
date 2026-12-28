param($exe, $tag)
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type @"
using System; using System.Runtime.InteropServices;
public class U {
 [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
 [DllImport("user32.dll")] public static extern void mouse_event(uint f,int x,int y,uint d,UIntPtr e);
 [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
"@
[U]::SetProcessDPIAware() | Out-Null
$d = "$env:APPDATA\com.clipline.app"; Remove-Item -Recurse -Force $d -ErrorAction SilentlyContinue; New-Item -ItemType Directory -Force $d | Out-Null
# a mid-grey backdrop, so borders and shadows show
$bg = Start-Process pwsh -PassThru -ArgumentList '-NoProfile','-WindowStyle','Hidden','-Command','Add-Type -AssemblyName System.Windows.Forms; $f=New-Object Windows.Forms.Form; $f.FormBorderStyle="None"; $f.WindowState="Maximized"; $f.BackColor="#8fb39a"; $f.ShowInTaskbar=$false; [Windows.Forms.Application]::Run($f)'
Start-Sleep 4
$b = New-Object Drawing.Bitmap 300,190; $g=[Drawing.Graphics]::FromImage($b); $g.Clear([Drawing.Color]::White); $g.FillRectangle([Drawing.Brushes]::SteelBlue,20,40,120,90); $b.Save("$pwd\pic.png"); $g.Dispose()
$pic = "$pwd\pic.png"
$clips = @(
 @{id="a";kind="text";vis="text";text="Weekly meeting moved to Thursday 3 pm, same room.";pinned=$false;ts=1798450000000},
 @{id="b";kind="image";vis="image";path=$pic;w=300;h=190;text="";pinned=$false;ts=1798450000000})
$desk = @(
 @{id="pin1";spec=@{kind="image";path=$pic;w=300;h=190};x=40;y=440;w=312;h=216;top=$true},
 @{id="pin2";spec=@{kind="text";text="A pinned text card"};x=400;y=440;w=270;h=200;top=$true})
@{clips=$clips;notes=@();done=@();cats=@();desk=$desk} | ConvertTo-Json -Depth 8 | Set-Content "$d\data.json" -Encoding utf8
'{"lang":"en","seen_version":"9.9.9","update_mode":"off"}' | Set-Content "$d\settings.json" -Encoding utf8
New-Item -ItemType File -Force clipline-debug.log | Out-Null
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=9333 --remote-allow-origins=*"
$p = Start-Process ".\$exe" -PassThru
Start-Sleep 14
function Shot($n) {
  $s=[Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object Drawing.Bitmap $s.Width,$s.Height
  $q=[Drawing.Graphics]::FromImage($i); $q.CopyFromScreen(0,0,0,0,$i.Size); $q.Dispose(); $i.Save("$pwd\$tag-$n.png"); $i.Dispose()
}
function Drag($x,$y,$dx,$dy) {
  [U]::SetCursorPos($x,$y)|Out-Null; Start-Sleep -Milliseconds 400; [U]::mouse_event(2,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 300
  1..10 | % { [U]::SetCursorPos($x+[int]($dx*$_/10),$y+[int]($dy*$_/10))|Out-Null; Start-Sleep -Milliseconds 60 }
  [U]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep 1
}
[U]::SetCursorPos(1000,700)|Out-Null
Shot 1
node tools/tmp/cdp.js open; Start-Sleep 4; Shot 2
if ($tag -eq "new") {
  $r = (node tools/tmp/cdp.js where | Select-Object -Last 1) -split ","; "text window: $r"
  $x=[int]$r[0]; $y=[int]$r[1]; $w=[int]$r[2]; $h=[int]$r[3]
  Drag ($x+60) ($y+24) -200 -220; "after drag by the strip: $(node tools/tmp/cdp.js where)"
  $r = (node tools/tmp/cdp.js where | Select-Object -Last 1) -split ","; $x=[int]$r[0]; $y=[int]$r[1]
  Drag ($x+$w-2) ($y+[int]($h/2)) 80 0; "after drag of the right edge: $(node tools/tmp/cdp.js where)"
  "again: $(node tools/tmp/cdp.js again)"; Start-Sleep 2; "desk: $(node tools/tmp/cdp.js desk)"
  [U]::SetCursorPos(1000,700)|Out-Null; Shot 3
}
Stop-Process -Id $p.Id -Force; Stop-Process -Id $bg.Id -Force; Start-Sleep 3
Get-ChildItem "$pwd\$tag-*.png" | % { "@@@$($_.Name) " + [Convert]::ToBase64String([IO.File]::ReadAllBytes($_.FullName)) }
