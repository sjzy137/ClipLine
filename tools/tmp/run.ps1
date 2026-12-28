param($exe, $tag)
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type @"
using System; using System.Runtime.InteropServices;
public class U {
 [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
 [DllImport("user32.dll")] public static extern void mouse_event(uint f,int x,int y,uint d,UIntPtr e);
 [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
 [StructLayout(LayoutKind.Sequential)] public struct R { public int l,t,r,b; }
 delegate bool P(IntPtr h, IntPtr l);
 [DllImport("user32.dll")] static extern bool EnumWindows(P p, IntPtr l);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
 public static string Wins(int pid) { var s=""; EnumWindows((h,l)=>{ uint q; GetWindowThreadProcessId(h,out q); R r; if(q==pid && IsWindowVisible(h) && GetWindowRect(h,out r) && r.r-r.l<900 && r.b-r.t>60) s+=(s==""?"":";")+r.l+","+r.t+","+(r.r-r.l)+","+(r.b-r.t); return true; }, IntPtr.Zero); return s; }
}
"@
[U]::SetProcessDPIAware() | Out-Null
$d = "$env:APPDATA\com.clipline.app"; Remove-Item -Recurse -Force $d -ErrorAction SilentlyContinue; New-Item -ItemType Directory -Force $d | Out-Null
# a mid-grey backdrop, so borders and shadows show
$bg = Start-Process pwsh -PassThru -WindowStyle Hidden -ArgumentList '-NoProfile','-File',"$pwd\tools\tmp\bg.ps1"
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
$p = Start-Process ".\$exe" -PassThru; $t0 = Get-Date
Start-Sleep 15
function Shot($n) {
  $s=[Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object Drawing.Bitmap $s.Width,$s.Height
  $q=[Drawing.Graphics]::FromImage($i); $q.CopyFromScreen(0,0,0,0,$i.Size); $q.Dispose(); $i.Save("$pwd\$tag-$n.png"); $i.Dispose()
}
function Drag([int]$x,[int]$y,[int]$dx,[int]$dy) {
  [U]::SetCursorPos($x,$y)|Out-Null; Start-Sleep -Milliseconds 400; [U]::mouse_event(2,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 300
  1..10 | % { [U]::SetCursorPos($x+[int]($dx*$_/10),$y+[int]($dy*$_/10))|Out-Null; Start-Sleep -Milliseconds 60 }
  [U]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep 1
}
[U]::SetCursorPos(1000,700)|Out-Null
Shot 1
"$tag windows: $([U]::Wins($p.Id))"
if ($tag -eq "new") {
  function Txt { $script:r = (([U]::Wins($p.Id) -split ";") | ? { $q=$_ -split ","; -not ($q[0] -eq "40" -and $q[1] -eq "440") -and -not ($q[0] -eq "400" -and $q[1] -eq "440") } | Select-Object -First 1) -split ","; "$r" }
  foreach ($k in 1..20) { Txt | Out-Null; if ($r.Count -eq 4) { break }; Start-Sleep 1 }; Start-Sleep 3
  "text window: $(Txt)"; Txt | Out-Null;
  $x=[int]$r[0]; $y=[int]$r[1]; Drag ($x+30) ($y+48) 120 0; "after drag on the text: $(Txt)"; Shot sel; $x=[int]$r[0]; $y=[int]$r[1]; $w=[int]$r[2]; $h=[int]$r[3]
  Drag ($x+60) ($y+24) -200 -220; "after drag by the strip: $(Txt)"; Txt | Out-Null; $x=[int]$r[0]; $y=[int]$r[1]
  Drag ($x+$w-2) ($y+[int]($h/2)) 80 0; "after drag of the right edge: $(Txt)"
  [U]::SetCursorPos(1000,700)|Out-Null; Shot 2
  while (((Get-Date)-$t0).TotalSeconds -lt 65) { Start-Sleep 1 }
  "after a second click: $([U]::Wins($p.Id))"; Start-Sleep 1; [Windows.Forms.SendKeys]::SendWait("{ESC}"); Start-Sleep 2; "after Esc: $([U]::Wins($p.Id))"; "desk: $((Get-Content "$d\data.json" -Raw | ConvertFrom-Json).desk | ConvertTo-Json -Compress -Depth 6)"
}
Stop-Process -Id $p.Id -Force; Stop-Process -Id $bg.Id -Force -ErrorAction SilentlyContinue; Start-Sleep 3
Get-ChildItem "$pwd\$tag-*.png" | % { "@@@$($_.Name) " + [Convert]::ToBase64String([IO.File]::ReadAllBytes($_.FullName)) }
