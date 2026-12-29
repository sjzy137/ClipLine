Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public class W {
 [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
 [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
 [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
 [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int g, bool r);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string t);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, StringBuilder l);
 public static void Key(byte k, bool up){ keybd_event(k,0,up?2u:0u,UIntPtr.Zero); }
 public static string Text(IntPtr h){ var s=new StringBuilder(20000); SendMessage(h,0x000D,(IntPtr)20000,s); return s.ToString(); }
 public static string Title(IntPtr h){ var s=new StringBuilder(300); GetWindowText(h,s,300); return s.ToString(); }
}
"@
$script:n = 0
function Shot($name) {
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0,0,0,0,$i.Size); $g.Dispose()
  $m = New-Object System.IO.MemoryStream; $c = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | ? { $_.MimeType -eq 'image/jpeg' }
  $p = New-Object System.Drawing.Imaging.EncoderParameters 1; $p.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality, [long]55)
  $i.Save($m, $c, $p); $s = [Convert]::ToBase64String($m.ToArray())
  "@@SHOT $name"; for ($k=0; $k -lt $s.Length; $k+=4000) { "@@" + $s.Substring($k, [Math]::Min(4000, $s.Length-$k)) }; "@@END"
}
function Hot($k) { 0x11,0x12,$k | % { [W]::Key($_, $false); Start-Sleep -m 30 }; $k,0x12,0x11 | % { [W]::Key($_, $true); Start-Sleep -m 30 } }
function Front($h) { [W]::Key(0x12,$false); [W]::Key(0x12,$true); [void][W]::SetForegroundWindow($h); Start-Sleep -m 600; [W]::Key(0x1B,$false); [W]::Key(0x1B,$true); Start-Sleep -m 300; "front = " + [W]::Title([W]::GetForegroundWindow()) }
function Cmd($c) { $script:n++; Set-Clipboard "T:$c#$script:n"; Start-Sleep -m 1300 }
$d = "$env:APPDATA\com.clipline.app"; New-Item -ItemType Directory -Force "$d\images" | Out-Null
function Pic($f,$c,$t) { $i = New-Object System.Drawing.Bitmap 360,200; $g=[System.Drawing.Graphics]::FromImage($i); $g.Clear([System.Drawing.Color]::FromName($c)); $g.DrawString($t,(New-Object System.Drawing.Font 'Arial',40),[System.Drawing.Brushes]::White,30,60); $i.Save($f); $g.Dispose() }
Pic "$d\images\a.png" "SteelBlue" "PIC A"; Pic "$d\images\b.png" "SeaGreen" "PIC B"
"1" > "$d\images\doc1.txt"; "2" > "$d\images\doc2.txt"
$now = [DateTimeOffset]::Now.ToUnixTimeMilliseconds()
$st = @{ clips = @(
  @{id="t1";kind="text";vis="text";text="First line AAA";pinned=$false;ts=$now},
  @{id="p1";kind="image";vis="image";path="$d\images\a.png";w=360;h=200;thumb="";pinned=$false;ts=$now},
  @{id="t2";kind="text";vis="text";text="Second BBB`nwith two lines";pinned=$false;ts=$now},
  @{id="p2";kind="image";vis="image";path="$d\images\b.png";w=360;h=200;thumb="";pinned=$false;ts=$now},
  @{id="f1";kind="file";vis="file";files=@("$d\images\doc1.txt");text="x";pinned=$false;ts=$now},
  @{id="f2";kind="file";vis="file";files=@("$d\images\doc2.txt");text="y";pinned=$false;ts=$now},
  @{id="t3";kind="text";vis="text";text="Third CCC";pinned=$false;ts=$now});
  notes = @(@{id="n1";tint="blue";body="Weekly`n- [ ] draft";pinned=$false;ts=$now},@{id="n2";tint=$null;body="Meeting`n1. safety";pinned=$false;ts=$now}); done=@(); desk=@() } | ConvertTo-Json -Depth 6
$u8 = New-Object System.Text.UTF8Encoding $false
[IO.File]::WriteAllText("$d\data.json", $st, $u8)
[IO.File]::WriteAllText("$d\settings.json", '{"lang":"en","seen_version":"1.28.0","hover_enabled":false}', $u8)
$exe = "src-tauri\target\release\clipline.exe"; New-Item -ItemType File -Force "src-tauri\target\release\clipline-debug.log" | Out-Null
[void][W]::SetCursorPos(500,600)
$app = Start-Process $exe -PassThru; Start-Sleep 25
$wp = Start-Process "C:\Program Files\Windows NT\Accessories\wordpad.exe" -PassThru; Start-Sleep 5
$np = Start-Process notepad -PassThru; Start-Sleep 3
$wp.Refresh(); $np.Refresh(); $wh = $wp.MainWindowHandle; $nh = $np.MainWindowHandle
[void][W]::MoveWindow($wh,0,0,1024,740,$true); [void][W]::MoveWindow($nh,500,420,500,300,$true)
$edit = [W]::FindWindowEx($nh,[IntPtr]::Zero,"Edit",$null)


function Spot($css) { Cmd ("where " + $css.Replace("#","~")); $p = (Get-Clipboard -Raw).Trim(); "where $css = $p" | Out-Host; $q = $p.Split(" "); ,@([int]$q[1],[int]$q[2]) }
function Click($css) { $p = Spot $css; [void][W]::SetCursorPos($p[0]-25,$p[1]-25); Start-Sleep -m 250; [void][W]::SetCursorPos($p[0],$p[1]); Start-Sleep -m 250; [W]::mouse_event(2,0,0,0,[UIntPtr]::Zero); Start-Sleep -m 60; [W]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep -m 700 }

function Now($w) { "$w front = " + [W]::Title([W]::GetForegroundWindow()) }
"--- A collage"
Front $nh; Hot 0x43; Start-Sleep 2
Click "#cards .card[data-id=t1] .pick"; Click "#cards .card[data-id=p1] .card-body"; Click "#cards .card[data-id=t2] .card-body"; Click "#pkActs .pillbtn"; Start-Sleep 6; Now "collage"; Shot "collage3"
"--- B again, with the window open"
Front $nh; Hot 0x43; Start-Sleep 2; Click "#cards .card[data-id=p2] .pick"; Click "#pkActs .pillbtn"; Start-Sleep 3; Now "collage add"
"--- C settings from the gear"
Front $nh; Hot 0x43; Start-Sleep 2; Click "#gear"; Start-Sleep 5; Now "settings"; [void][W]::SetCursorPos(500,600); Start-Sleep 2; Now "settings later"
"--- D merged note, typing goes there"
Front $nh; Hot 0x4E; Start-Sleep 2; Click "#cards .card[data-id=n2] .pick"; Click "#cards .card[data-id=n1] .card-body"; Click "#pkActs .main"; Start-Sleep 5; Now "merged"; [void][W]::SetCursorPos(900,650); Start-Sleep 2; Now "merged later"
[System.Windows.Forms.SendKeys]::SendWait("typed "); Start-Sleep 2; Shot "typed"
"notepad = [" + [W]::Text($edit) + "]"
$j = Get-Content "$d\data.json" -Raw | ConvertFrom-Json
"notes = " + (($j.notes | % { $_.body.Replace("`n","/") }) -join " || ")
Stop-Process -Id $app.Id -Force
