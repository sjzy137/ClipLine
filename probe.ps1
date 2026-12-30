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
Start-Process $exe; Start-Sleep 25; Mem "started"
# 1. HTML + RTF put there by PowerShell
$frag = '<b>Bold words</b> and <a href="https://example.com/">a link</a>'
$pre = "<html><body>`r`n<!--StartFragment-->"; $post = "<!--EndFragment-->`r`n</body></html>"
$h0 = "Version:0.9`r`nStartHTML:0000000105`r`nEndHTML:{0:D10}`r`nStartFragment:{1:D10}`r`nEndFragment:{2:D10}`r`n"
$hl = ($h0 -f 0,0,0).Length; $html = ($h0 -f ($hl+$pre.Length+$frag.Length+$post.Length),($hl+$pre.Length),($hl+$pre.Length+$frag.Length)).Replace("0000000105",("{0:D10}" -f $hl)) + $pre + $frag + $post
$d = New-Object Windows.Forms.DataObject; $d.SetData("HTML Format", (New-Object IO.MemoryStream (,[Text.Encoding]::UTF8.GetBytes($html)))); $d.SetText("Bold words and a link"); [Windows.Forms.Clipboard]::SetDataObject($d, $true)
Start-Sleep 2; $s = State; $c = $s.clips[0]; "card: $($c | select kind,text,src,app,rich | ConvertTo-Json -Compress)"
Check "one card, HTML kept" ($s.clips.Count -eq 1 -and @($c.rich).Count -eq 1 -and (Test-Path $c.rich[0])) $s.clips.Count
Check "source" ($c.app -eq "powershell") $c.app
Check "stored byte for byte" ([IO.File]::ReadAllText($c.rich[0]) -eq $html) ""
# 2. back on the clipboard
Set-Clipboard "T:rich:Bold words"; Start-Sleep 3
$o = [Windows.Forms.Clipboard]::GetDataObject(); "formats: $($o.GetFormats($false) -join ', ')"
Check "HTML and text back" ([Windows.Forms.Clipboard]::GetText("Html") -like "*<b>Bold words</b>*" -and [Windows.Forms.Clipboard]::GetText() -eq "Bold words and a link") ([Windows.Forms.Clipboard]::GetText("Html"))
$s = State; Check "not hung again" ($s.clips.Count -eq 1) $s.clips.Count
# 3. WordPad: RTF only, made when asked for
$rtf = "$pwd\t.rtf"; '{\rtf1\ansi{\fonttbl{\f0 Arial;}}\f0\fs28 Plain start {\b heavy part} and {\i slanted} end.\par}' | Out-File $rtf -Encoding ascii
Start-Process "$env:ProgramFiles\Windows NT\Accessories\wordpad.exe" "`"$rtf`""; Start-Sleep 6; Front "WordPad"; Snap "1-wordpad"
Key 0x11,0x41; Key 0x11,0x43; Start-Sleep 3; $s = State; $c = $s.clips[0]; "card: $($c | select kind,text,src,app,rich | ConvertTo-Json -Compress)"
Check "WordPad: one card with formatting" ($s.clips.Count -eq 2 -and $c.kind -eq "text" -and @($c.rich).Count -ge 1) "$($s.clips.Count) $($s.clips | % kind)"
Check "WordPad: source" ($c.app -eq "wordpad") "$($c.src) $($c.app)"
Set-Clipboard "T:rich:heavy"; Start-Sleep 3; Front "WordPad"; Key 0x11,0x41; Key 0x2E; Key 0x11,0x56; Start-Sleep 2; Snap "2-pasted"
Set-Clipboard "x"; Start-Sleep 1; Key 0x11,0x41; Key 0x11,0x43; Start-Sleep 2; $r = [Windows.Forms.Clipboard]::GetText("Rtf"); Check "pasted with bold and italics" ($r -match '\\b[ \\]' -and $r -match '\\i[ \\]' -and $r -match 'heavy part') $r
# 4. Edge
$page = "$pwd\t.html"; '<!doctype html><title>Probe page</title><h1>Web heading</h1><p>Text with <b>weight</b> and a <a href="https://example.com/x">link</a>.</p>' | Out-File $page -Encoding ascii
Start-Process msedge "--no-first-run --disable-sync `"file:///$($page.Replace('\','/'))`""; Start-Sleep 14; Front "Probe page"; [U]::SetCursorPos(600,600); [U]::mouse_event(2,0,0,0,[UIntPtr]::Zero); [U]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep 1; Key 0x11,0x41; Key 0x11,0x43; Start-Sleep 3; Snap "3-edge"
$s = State; $c = $s.clips[0]; "card: $($c | select kind,text,src,app,rich | ConvertTo-Json -Compress)"
Check "Edge: source and HTML" ($c.app -eq "msedge" -and @($c.rich).Count -eq 1 -and $c.text -like "*Web heading*") "$($c.src) $($c.app)"
Get-Process msedge -ErrorAction SilentlyContinue | Stop-Process -Force
# 5. broken lines
Set-Clipboard "The drilling team completed the well ahead of`r`nschedule and without any incident at all."; Start-Sleep 2; Set-Clipboard "T:join:drilling"; Start-Sleep 2
$t = Get-Clipboard -Raw; Check "lines joined, on the clipboard" ($t.Trim() -eq "The drilling team completed the well ahead of schedule and without any incident at all.") $t
# 6. pictures
function Pic($w,$h,[string[]]$lines) { $b = New-Object Drawing.Bitmap $w,$h; $g = [Drawing.Graphics]::FromImage($b); $g.Clear([Drawing.Color]::White); $f = New-Object Drawing.Font "Segoe UI",20; $y=20; foreach($l in $lines){ $g.DrawString($l,$f,[Drawing.Brushes]::Black,20,$y); $y+=46 }; $g.Dispose(); [Windows.Forms.Clipboard]::SetImage($b); $b.Dispose() }
Mem "before pictures"; Pic 700 300 "Invoice 48213","Payment received","Thank you"
for($i=0;$i -lt 40;$i++){ $s = State; if($s.clips[0].kind -eq "image" -and $s.clips[0].ocr -ne $null){break} }; $c = $s.clips[0]
"card: $($c | select kind,ocr,src,app | ConvertTo-Json -Compress)"; Check "words in the picture on the card" ($c.ocr -match "48213" -and $c.ocr -match "Payment") $c.ocr; Mem "after 1 picture"
for($k=1;$k -le 10;$k++){ $L = 1..20 | % { "Row $_ of page $k has the number $($k*1000+$_) and more words after it" }; Pic 1920 1080 $L; Start-Sleep -m 1500 }
for($i=0;$i -lt 90;$i++){ $s = State; if(@($s.clips | ? { $_.kind -eq "image" -and $_.ocr -ne $null }).Count -ge 11){break} }
Check "ten more" (@($s.clips | ? { $_.kind -eq "image" -and $_.ocr }).Count -eq 11) @($s.clips | ? { $_.ocr }).Count; Mem "after 11 pictures"; Start-Sleep 30; Mem "30 s later"
Check "no copies left in temp" (@(Get-ChildItem "$env:TEMP\ClipLine" -Filter ocr-*.png -ErrorAction SilentlyContinue).Count -eq 0) ""
Set-Clipboard "T:find:48213"; Start-Sleep 5; Snap "4-find"; Set-Clipboard "T:find:x"; Start-Sleep 2
# 7. not idle: nothing is read
Pic 500 200 "Zebra 777"; for($i=0;$i -lt 30;$i++){ [U]::SetCursorPos(300+$i,300); [U]::mouse_event(1,1,0,0,[UIntPtr]::Zero); Start-Sleep -m 200 }; $s = State; Check "waits while the mouse moves" ($s.clips[0].kind -eq "image" -and $s.clips[0].ocr -eq $null) $s.clips[0].ocr
# 8. off: forgotten; an unused file goes, a used one stays after a restart
Get-Process clipline | Stop-Process -Force; Start-Sleep 2; $s = State
$f = "$cfg\rich\orphan.html"; "x" | Out-File $f; (Get-Item $f).LastWriteTime = (Get-Date).AddHours(-1); Get-ChildItem "$cfg\rich" | % { $_.LastWriteTime = (Get-Date).AddHours(-1) }; $have = @($s.clips | ? { $_.rich } | % { $_.rich })
Start-Process $exe; Start-Sleep 45; Check "unused file removed, used ones kept ($($have.Count))" (-not (Test-Path $f) -and @($have | ? { -not (Test-Path $_) }).Count -eq 0) ((Get-ChildItem "$cfg\rich").Name -join ", ")
Mem "restarted"
Get-Content $log | Select-String "\[pic\]|clipboard:" | select -Last 60
"$ok ok, $bad bad"
$enc = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | ? { $_.MimeType -eq "image/jpeg" }
$ep = New-Object Drawing.Imaging.EncoderParameters 1; $ep.Param[0] = New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality), 50L
foreach($n in "2-pasted","3-edge","4-find") { $f="$pwd\out\$n.png"; if(Test-Path $f){ $i=[Drawing.Image]::FromFile($f); $m=New-Object IO.MemoryStream; $i.Save($m,$enc,$ep); $s=[Convert]::ToBase64String($m.ToArray()); for($k=0;$k -lt $s.Length;$k+=4000){ "@@$n@@" + $s.Substring($k,[Math]::Min(4000,$s.Length-$k)) } } }
