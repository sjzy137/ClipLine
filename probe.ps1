Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public class U {
 [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
 [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
 [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string t);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, StringBuilder l);
 public delegate bool P(IntPtr h, IntPtr l);
 [DllImport("user32.dll")] static extern bool EnumWindows(P p, IntPtr l);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
 public struct R { public int L,T,Rr,B; }
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
 public static List<string> Wins(){ var o=new List<string>(); EnumWindows((h,l)=>{ if(IsWindowVisible(h)){ var s=new StringBuilder(200); GetWindowText(h,s,200); R r; GetWindowRect(h,out r); if(s.Length>0) o.Add(s+"|"+r.L+"|"+r.T+"|"+(r.Rr-r.L)+"|"+(r.B-r.T)); } return true; }, IntPtr.Zero); return o; }
}
"@
New-Item -ItemType Directory -Force out | Out-Null
$ok = 0; $bad = 0
function Check($n, $c, $x) { if ($c) { $script:ok++; "ok   $n" } else { $script:bad++; "BAD  $n   $x" } }
function Snap($n) { $b = New-Object Drawing.Bitmap 1024,768; $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0,0,0,0,$b.Size); $b.Save("$pwd\out\$n.png"); $g.Dispose(); $b.Dispose() }
function Key([int[]]$k) { foreach($c in $k){[U]::keybd_event($c,0,0,[UIntPtr]::Zero)}; Start-Sleep -m 40; [array]::Reverse($k); foreach($c in $k){[U]::keybd_event($c,0,2,[UIntPtr]::Zero)}; Start-Sleep -m 60 }
function Drag($a,$b,$c,$d) { [U]::SetCursorPos($a,$b); Start-Sleep -m 80; [U]::mouse_event(2,0,0,0,[UIntPtr]::Zero); Start-Sleep -m 60; for($i=1;$i -le 8;$i++){ [U]::SetCursorPos($a+($c-$a)*$i/8,$b+($d-$b)*$i/8); Start-Sleep -m 25 }; [U]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep -m 150 }
function WaitWin($t,$s=25) { for($i=0;$i -lt $s*5;$i++){ $w=[U]::Wins() | ? { $_ -like "*$t*" } | select -First 1; if($w){return $w}; Start-Sleep -m 200 }; return $null }
function NoWin($t,$s=15) { for($i=0;$i -lt $s*5;$i++){ if(-not ([U]::Wins() | ? { $_ -like "*$t*" })){return $true}; Start-Sleep -m 200 }; return $false }
$cfg = "$env:APPDATA\com.clipline.app"; $img = "$cfg\images"
function Pics { @(Get-ChildItem $img -Filter *.png -ErrorAction SilentlyContinue | sort LastWriteTime) }
function WaitPics($n) { for($i=0;$i -lt 60;$i++){ if((Pics).Count -ge $n){ Start-Sleep -m 500; return }; Start-Sleep -m 250 } }
function Size($f) { $i=[Drawing.Image]::FromFile($f.FullName); $s="$($i.Width)x$($i.Height)"; $i.Dispose(); $s }
$exe = "$pwd\src-tauri\target\release\clipline.exe"
New-Item -ItemType Directory -Force $cfg | Out-Null
'{"lang":"en","seen_version":"1.28.0","hover_enabled":false}' | Out-File "$cfg\settings.json" -Encoding ascii
function State { Start-Sleep -m 900; Get-Content "$cfg\data.json" -Raw -Encoding UTF8 | ConvertFrom-Json }
function Mem($n) { $p = Get-Process clipline; "MEM  $n  ws=$([int]($p.WorkingSet64/1MB)) private=$([int]($p.PrivateMemorySize64/1MB)) peak=$([int]($p.PeakWorkingSet64/1MB)) MB" }
function Front($t) { (New-Object -ComObject WScript.Shell).AppActivate($t); Start-Sleep -m 700 }
$exe = "$pwd\src-tauri\target\release\clipline.exe"
New-Item -ItemType Directory -Force $cfg | Out-Null
'{"lang":"en","seen_version":"1.30.0","hover_enabled":false,"update_mode":"off"}' | Out-File "$cfg\settings.json" -Encoding ascii
$log = "$pwd\src-tauri\target\release\clipline-debug.log"; New-Item -ItemType File -Force $log | Out-Null
function Pic($w,$h,[string[]]$lines) { $b = New-Object Drawing.Bitmap $w,$h; $g = [Drawing.Graphics]::FromImage($b); $g.Clear([Drawing.Color]::White); $f = New-Object Drawing.Font "Segoe UI",20; $y=20; foreach($l in $lines){ $g.DrawString($l,$f,[Drawing.Brushes]::Black,20,$y); $y+=46 }; $g.Dispose(); [Windows.Forms.Clipboard]::SetImage($b); $b.Dispose() }

foreach($on in "false","true","false","true") {
 Get-Process clipline -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2; Remove-Item "$cfg\data.json","$cfg\images" -Recurse -Force -ErrorAction SilentlyContinue
 ('{"lang":"en","seen_version":"1.30.0","hover_enabled":false,"update_mode":"off","pic_text":' + $on + '}') | Out-File "$cfg\settings.json" -Encoding ascii
 Start-Process $exe; Start-Sleep 20; Mem "pic_text=$on started"
 for($k=1;$k -le 10;$k++){ $L = 1..20 | % { "Row $_ of page $k has the number $($k*1000+$_) and more words after it" }; Pic 1920 1080 $L; Start-Sleep -m 3500 }
 Start-Sleep 12; Mem "pic_text=$on 10 pictures"; Start-Sleep 40; Mem "pic_text=$on 40 s later"
}
Get-Content $log | Select-String "\[pic\]" | select -Last 5
