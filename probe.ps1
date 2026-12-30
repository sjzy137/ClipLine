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
New-Item -ItemType File -Force "$pwd\src-tauri\target\release\clipline-debug.log" | Out-Null
Start-Process notepad; Start-Sleep 2
Start-Process $exe; Start-Sleep 20
$log = "$pwd\src-tauri\target\release\clipline-debug.log"
function Handed { @(Select-String -Path $log -Pattern "handed over" -ErrorAction SilentlyContinue).Count }
function Shot { $n = Handed; Key 0x11,0x12,0x53; $n }
function WaitHand($n) { for($i=0;$i -lt 60;$i++){ if((Handed) -gt $n){return}; Start-Sleep -m 200 } }
# 1. a first region
[U]::SetCursorPos(500,400); $n = Shot; WaitHand $n; Start-Sleep -m 600; Snap "1-first"
Drag 200 150 620 430; Snap "2-selected"; Key 0x0D; WaitPics 1
$a = Size (Pics)[-1]; Check "first shot saved" ($a -eq "420x280") $a
Start-Sleep 1; $j = Get-Content "$cfg\last-shot.json" -Raw; "last-shot.json: $j"; Check "region remembered" ($j -match "\[200,150,420,280\]") $j
# 2. R after loading
[U]::SetCursorPos(700,600); $n = Shot; WaitHand $n; Start-Sleep -m 500; Snap "3-hint"; $old = (Pics)[-1].Name; Key 0x52; Start-Sleep -m 400; Snap "4-R"; Key 0x0D; Start-Sleep 3
$b = Size (Pics)[-1]; Check "R after loading: same region" (((Pics)[-1].Name -ne $old) -and $b -eq "420x280") "$b $old"
# 3. R on the frozen picture
Start-Sleep 1; $old = (Pics)[-1].Name; $n = Shot; Start-Sleep -m 150; $early = (Handed) -eq $n; Key 0x52; WaitHand $n; Start-Sleep -m 600; Snap "5-early"; Key 0x0D; Start-Sleep 3
$c = Size (Pics)[-1]; Check "R while still loading (early=$early)" (((Pics)[-1].Name -ne $old) -and $c -eq "420x280") "$c $old"
Start-Sleep 1; $np0 = Get-Process notepad | select -First 1; $edit = [U]::FindWindowEx($np0.MainWindowHandle, [IntPtr]::Zero, "Edit", $null)
function NoteText { $b = New-Object Text.StringBuilder 200; [U]::SendMessage($edit, 0x000D, [IntPtr]200, $b) | Out-Null; $b.ToString() }
$txt = NoteText; Check "nothing typed into the program underneath" ($edit -ne [IntPtr]::Zero -and $txt -eq "") "[$txt] $edit"
(New-Object -ComObject WScript.Shell).AppActivate($np0.Id) | Out-Null; Start-Sleep 1; Key 0x52; Start-Sleep -m 500
$txt = NoteText; Check "R types again afterwards" ($txt -eq "r") "[$txt]"; Key 0x08
# 4. the whole desktop does not count as a region
Start-Sleep 1; $n = Shot; WaitHand $n; Start-Sleep -m 500; Key 0x44; Start-Sleep 4
$j = Get-Content "$cfg\last-shot.json" -Raw; Check "whole desktop is no region" ($j -match "\[200,150,420,280\]") $j
# 5. after a restart; then annotate
Get-Process clipline | Stop-Process -Force; Start-Sleep 3; Start-Process $exe; Start-Sleep 15
$n = Shot; WaitHand $n; Start-Sleep -m 500; Key 0x52; Start-Sleep -m 400; Key 0x45
$w = WaitWin "Annotate"; Check "annotate window, English title" ($w -ne $null) ([U]::Wins() -join "; "); Start-Sleep 4
$q = $w.Split("|"); $ox=[int]$q[1]; $oy=[int]$q[2]; $ow=[int]$q[3]; $oh=[int]$q[4]; "annotate: $w"
$cx=$ox+$ow/2; $cy=$oy+$oh/2+45
Snap "6-annotate"
Key 0x48; Drag ($cx-150) ($cy-60) ($cx+100) ($cy-60)
Key 0x4C; Drag ($cx-150) ($cy) ($cx+100) ($cy+20)
Key 0x42; Drag ($cx-150) ($cy+40) ($cx-50) ($cy+80)
Key 0x53; Drag ($cx-170) ($cy-90) ($cx+130) ($cy+100); Snap "7-marks"
Key 0x56; Drag ($cx-25) ($cy+10) ($cx+15) ($cy+40); Snap "8-moved"
$before = (Pics).Count; Key 0x11,0x53; WaitPics ($before+1); Check "annotated picture saved" ((Pics).Count -eq $before+1) (Pics).Count; Check "window closed" (NoWin "Annotate") ""
Copy-Item (Pics)[-1].FullName out\9-annotated.png
# 6. pages
$before = (Pics).Count; Set-Clipboard "T:collage"; $w = WaitWin "Collage"; Check "collage window" ($w -ne $null) ""; Start-Sleep 7; Snap "10-collage"; "collage: $w"
$q = $w.Split("|"); [U]::SetCursorPos([int]$q[1]+[int]$q[3]/2,[int]$q[2]+12); [U]::mouse_event(2,0,0,0,[UIntPtr]::Zero); [U]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep -m 500
$dir = "C:\pg"; New-Item -ItemType Directory -Force $dir | Out-Null; "x" | Out-File "$dir\t-2.png"
Key 0x78; for($i=0;$i -lt 60;$i++){ if([U]::Wins() | ? { $_ -like "*Save*" }){break}; Start-Sleep -m 250 }; Start-Sleep 2; [U]::Wins() -join " ; "; Snap "11-saveas"; [Windows.Forms.SendKeys]::SendWait("$dir\t.png"); Start-Sleep -m 500; Key 0x0D; Start-Sleep 5; Snap "12-saved"
$f = @(Get-ChildItem $dir | sort Name | % Name); "files: $($f -join ', ')"; Check "saved beside the file that was there" (($f -contains "t (2)-1.png") -and ($f -contains "t (2)-2.png") -and (Get-Item "$dir\t-2.png").Length -lt 20) ($f -join ", ")
Key 0x0D; Start-Sleep 6
$new = @(Pics)[$before..999]; $np = $new.Count; Check "pages hung" ($np -ge 2 -and $np -eq ($f.Count-1)) "$np / $($f.Count)"
$sz = @($new | % { Size $_ } | sort -Unique); Check "pages are 3:4" ($sz.Count -eq 1 -and $sz[0] -eq "1080x1440") ($sz -join ", ")
$cl = [Windows.Forms.Clipboard]::GetFileDropList(); Check "copied together, page 1 first" ($cl.Count -eq $np -and $cl[0] -eq $new[-1].FullName) "$($cl.Count): $($cl -join ', ')"
Start-Sleep 2; $d = Get-Content "$cfg\data.json" -Raw -Encoding UTF8 | ConvertFrom-Json
Check "page 1 leftmost, no extra file card" ($d.clips[0].path -eq $new[-1].FullName -and $d.clips[$np-1].path -eq $new[0].FullName -and -not ($d.clips | ? { $_.kind -eq "file" })) ($d.clips | select -First ($np+1) | % { "$($_.kind) $($_.path)" })
$k=1; foreach($p in $cl){ Copy-Item $p "out\page-$k.png"; $k++ }
Key 0x11,0x12,0x43; Start-Sleep 3; Snap "13-line"
Get-Content $log -Tail 60 | Out-File out\log.txt
"$ok ok, $bad bad"
$enc = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | ? { $_.MimeType -eq "image/jpeg" }
$ep = New-Object Drawing.Imaging.EncoderParameters 1; $ep.Param[0] = New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality), 55L
foreach($n in "3-hint","5-early","7-marks","8-moved","10-collage","11-saveas","12-saved","13-line","page-1","page-2") { $f="$pwd\out\$n.png"; if(Test-Path $f){ $i=[Drawing.Image]::FromFile($f); $m=New-Object IO.MemoryStream; $i.Save($m,$enc,$ep); $s=[Convert]::ToBase64String($m.ToArray()); for($k=0;$k -lt $s.Length;$k+=4000){ "@@$n@@" + $s.Substring($k,[Math]::Min(4000,$s.Length-$k)) } } }
