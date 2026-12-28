param($exe, $tag)
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public class U {
 [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
 [DllImport("user32.dll")] public static extern void keybd_event(byte k,byte s,uint f,UIntPtr e);
 [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
 [DllImport("user32.dll")] public static extern void mouse_event(uint f,int x,int y,uint d,UIntPtr e);
 [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h,int c);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
 [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
 [StructLayout(LayoutKind.Sequential)] public struct R { public int l,t,r,b; }
 delegate bool P(IntPtr h, IntPtr l);
 [DllImport("user32.dll")] static extern bool EnumWindows(P p, IntPtr l);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
 public static IntPtr Set = IntPtr.Zero;
 public static string Wins(int pid) { var s=""; var fg=GetForegroundWindow(); EnumWindows((h,l)=>{ uint q; GetWindowThreadProcessId(h,out q); R r; if(q==pid && IsWindowVisible(h) && GetWindowRect(h,out r)) { var b=new StringBuilder(200); GetWindowTextW(h,b,200); if(b.Length==0) return true; if(b.ToString().Contains("\u8bbe\u7f6e")) Set=h; s+="\n    "+b+" ["+r.l+","+r.t+","+(r.r-r.l)+"x"+(r.b-r.t)+"]"+(IsIconic(h)?" MINIMIZED":"")+(IsZoomed(h)?" maximized":"")+(h==fg?" <focus>":""); } return true; }, IntPtr.Zero); return s; }
 static void K(byte k,bool up){ keybd_event(k,0,up?2u:0u,UIntPtr.Zero); System.Threading.Thread.Sleep(60); }
 public static void WinD(){ K(0x5B,false); K(0x44,false); K(0x44,true); K(0x5B,true); }
}
"@
[U]::SetProcessDPIAware() | Out-Null
[Console]::OutputEncoding=[Text.Encoding]::UTF8
$d = "$env:APPDATA\com.clipline.app"; Remove-Item -Recurse -Force $d -ErrorAction SilentlyContinue; New-Item -ItemType Directory -Force $d | Out-Null
$n1 = @{id="n1";tint="blue";body="Shopping`n- [ ] eggs`n- [x] milk";pinned=$false;ts=1798450000000}
$n2 = @{id="n2";tint="green";body="Pinned note";pinned=$false;ts=1798450000000}
$desk = @(,@{id="pin1";spec=@{kind="note";ref="n2"};x=740;y=500;w=260;h=200;top=$true})
@{clips=@();notes=@($n1,$n2);done=@();cats=@(@{tint="blue";name="Work"},@{tint="green";name="Home"});desk=$desk} | ConvertTo-Json -Depth 8 | Set-Content "$d\data.json" -Encoding utf8
'{"lang":"en","seen_version":"9.9.9","update_mode":"off"}' | Set-Content "$d\settings.json" -Encoding utf8
$p = Start-Process ".\$exe" -PassThru
function L($n) { "[$tag] ${n}:$([U]::Wins($p.Id))" }
$script:i=0
function T($c, $s=5) { $script:i++; Set-Clipboard "T:$c $($script:i)"; Start-Sleep $s }
function K($k, $s=1) { [Windows.Forms.SendKeys]::SendWait($k); Start-Sleep $s }
function D { $j = Get-Content "$d\data.json" -Raw | ConvertFrom-Json; "    notes: " + (($j.notes | % { "$($_.id.Substring(0,2)):$($_.tint):" + ($_.body | ConvertTo-Json) }) -join " | "); "    desk: " + (($j.desk | % { "$($_.id.Substring(0,4)) $($_.spec.ref.Substring(0,2)) $($_.x),$($_.y) $($_.w)x$($_.h)" }) -join " | ") }
function Shot($n) { $b=[Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object Drawing.Bitmap $b.Width,$b.Height; $q=[Drawing.Graphics]::FromImage($i); $q.CopyFromScreen(0,0,0,0,$i.Size); $q.Dispose(); $e=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|?{$_.MimeType -eq "image/jpeg"}; $a=New-Object Drawing.Imaging.EncoderParameters 1; $a.Param[0]=New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality),([long]70); $m=New-Object IO.MemoryStream; $i.Save($m,$e[0],$a); "@@@$n " + [Convert]::ToBase64String($m.ToArray()) }
function Drag([int]$x,[int]$y,[int]$dx,[int]$dy) {
  [U]::SetCursorPos($x,$y)|Out-Null; Start-Sleep -Milliseconds 400; [U]::mouse_event(2,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 300
  1..10 | % { [U]::SetCursorPos($x+[int]($dx*$_/10),$y+[int]($dy*$_/10))|Out-Null; Start-Sleep -Milliseconds 60 }
  [U]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep 1 }
function Click([int]$x,[int]$y,$n=1) { [U]::SetCursorPos($x,$y)|Out-Null; Start-Sleep -Milliseconds 300; 1..$n | % { [U]::mouse_event(2,0,0,0,[UIntPtr]::Zero); [U]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 80 }; Start-Sleep 1 }
function Rect($t) { $m=[regex]::Match([U]::Wins($p.Id), [regex]::Escape($t)+" \[(-?\d+),(-?\d+),(\d+)x(\d+)\]"); 1..4 | % { [int]$m.Groups[$_].Value } }
[U]::SetCursorPos(500,740)|Out-Null
Start-Sleep 20; L "0 start"
T new 6; L "1 new note"
K "hello from the editor" 2; D; Shot new
$r = Rect "Note $([char]0x2014) ClipLine"; Drag ($r[0]+200) ($r[1]+30) -180 60; L "2 dragged by the top strip (-180,+60)"
$r = Rect "Note $([char]0x2014) ClipLine"; Drag ($r[0]+$r[2]-2) ($r[1]+200) 60 0; L "3 right edge +60"
[U]::WinD(); Start-Sleep 3; L "4 Win+D"; [U]::WinD(); Start-Sleep 3; L "5 Win+D again"
K "{ESC}" 2; L "6 Esc"; D
T edit 5; L "7 edit n1: size remembered?"; K "{ENTER}bread" 0; K "%{F4}" 2; L "8 Alt+F4 right after typing"; D
T edit 5; L "9 edit n1 again"; K "^{HOME}" 0; K "X" 0; K "^s" 2; D
Click 860 640 2; Start-Sleep 1; L "10 double click on the pinned note"; K " edited" 2; Shot pinned; D
K "{ESC}" 2; L "11 Esc: back to its size"; D; Shot view
T pinned 4; L "12 edit it from the line"; K "{ESC}" 2; L "13 Esc"
T cats 4; L "14 manage categories"; Shot cats
K "{ESC}" 1; [U]::SetCursorPos(500,740)|Out-Null; Start-Sleep 3
T new 5; K "stay here" 1; $r = Rect "Note $([char]0x2014) ClipLine"; Click ($r[0]+$r[2]-115) ($r[1]+29); Start-Sleep 2; L "15 Pin in the editing window"; D; Shot stay
Stop-Process -Id $p.Id -Force; Start-Sleep 3; Set-Clipboard "x"; $p = Start-Process ".\$exe" -PassThru; Start-Sleep 20; L "16 after a restart"; Shot again
"debug: $(if (Test-Path clipline-debug.log) { (Get-Content clipline-debug.log | Select-String 'error|panic' | Select-Object -Last 5) -join '; ' })"
Stop-Process -Id $p.Id -Force
