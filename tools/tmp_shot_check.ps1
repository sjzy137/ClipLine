param([string]$Exe, [string]$Out)
$ErrorActionPreference = "Continue"
New-Item -ItemType Directory -Force $Out | Out-Null
Add-Type -ReferencedAssemblies System.Drawing,System.Windows.Forms @"
using System; using System.Collections.Generic; using System.Diagnostics; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices; using System.Threading;
public static class K {
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, int d, UIntPtr e);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public static void Key(params byte[] ks) { foreach (var k in ks) keybd_event(k,0,0,UIntPtr.Zero); for (int i=ks.Length-1;i>=0;i--) keybd_event(ks[i],0,2,UIntPtr.Zero); }
  static Bitmap Grab() { var b = System.Windows.Forms.Screen.PrimaryScreen.Bounds; var m = new Bitmap(b.Width,b.Height,PixelFormat.Format32bppRgb); using (var g = Graphics.FromImage(m)) g.CopyFromScreen(0,0,0,0,m.Size); return m; }
  public static void Save(string p) { using (var m = Grab()) m.Save(p, ImageFormat.Png); }
  // average brightness of a grid of points, and how many are pure black
  static string Look(Bitmap m, out int black) { black=0; long s=0; int n=0; for (int y=20;y<m.Height-60;y+=37) for (int x=20;x<m.Width;x+=41) { var c=m.GetPixel(x,y); int v=(c.R+c.G+c.B)/3; s+=v; n++; if (v<3) black++; } black=black*100/n; return (s/n).ToString(); }
  public static void Run(string dir, string tag, int ms, bool drag) {
    var sw = Stopwatch.StartNew(); string last=""; int shots=0; var log=new List<string>(); int worst=0; bool pressed=false, up=false;
    Key(0x11,0x12,0x53);
    while (sw.ElapsedMilliseconds < ms) {
      long t=sw.ElapsedMilliseconds; int blk; string v; using (var m=Grab()) { v=Look(m,out blk); worst=Math.Max(worst,blk);
        if (v!=last && shots<14) { m.Save(System.IO.Path.Combine(dir, tag+"_"+t.ToString("0000")+".png"), ImageFormat.Png); shots++; } }
      if (v!=last) log.Add(t+" ms: brightness "+v+", black "+blk+"%"); last=v;
      if (drag && !pressed && t>170) { SetCursorPos(300,250); Thread.Sleep(20); mouse_event(2,0,0,0,UIntPtr.Zero); Thread.Sleep(20); SetCursorPos(420,330); Thread.Sleep(20); SetCursorPos(620,430); pressed=true; }
      else if (drag && pressed && !up && t>300) { mouse_event(4,0,0,0,UIntPtr.Zero); up=true; log.Add(t+" ms: button up"); }
    }
    Console.WriteLine("== "+tag+": most black "+worst+"%"); foreach (var l in log) Console.WriteLine("   "+l);
  }
}
"@
[K]::SetProcessDPIAware() | Out-Null
$bg = Start-Process powershell -PassThru -ArgumentList '-NoProfile','-Command',"Add-Type -AssemblyName System.Windows.Forms; `$f=New-Object Windows.Forms.Form; `$f.FormBorderStyle='None'; `$f.WindowState='Maximized'; `$f.BackColor='White'; `$l=New-Object Windows.Forms.Label; `$l.Text='Drilling report 2026: rig SP-119 finished the well in 42 days.'+[char]10+'Please send the weekly summary before Friday.'; `$l.Font=New-Object Drawing.Font('Segoe UI',18); `$l.AutoSize=`$true; `$l.Left=60; `$l.Top=260; `$f.Controls.Add(`$l); [void]`$f.ShowDialog()"
Start-Sleep 4
$dir = Split-Path $Exe; New-Item -ItemType File -Force (Join-Path $dir "clipline-debug.log") | Out-Null
$p = Start-Process $Exe -PassThru
Start-Sleep 9
[K]::Save("$Out/0_before.png")
[K]::SetCursorPos(500, 400) | Out-Null
function Show($f) { $m=[Drawing.Image]::FromFile("$Out/$f.png"); $t=New-Object Drawing.Bitmap $m; $ms=New-Object IO.MemoryStream; $enc=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | ? { $_.MimeType -eq 'image/jpeg' }; $ep=New-Object Drawing.Imaging.EncoderParameters 1; $ep.Param[0]=New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality),([long]60); $t.Save($ms,$enc,$ep); $b=[Convert]::ToBase64String($ms.ToArray()); $n=0; for($i=0;$i -lt $b.Length;$i+=3000){ "IMG $f $n "+$b.Substring($i,[Math]::Min(3000,$b.Length-$i)); $n++ } }
# the line down, then a screenshot
Set-Clipboard "A card on the line"; Start-Sleep 1
[K]::Key(0x11,0x12,0x56); Start-Sleep 2; [K]::Save("$Out/a_line.png"); Show "a_line"
[K]::Run($Out, "1_line", 3000, $true); [K]::Save("$Out/b_shot.png"); Show "b_shot"
[K]::Key(0x57); Start-Sleep 5; [K]::Save("$Out/c_ocr.png"); Show "c_ocr"
Get-Clipboard | ForEach-Object { "CLIP $_" }
[K]::Key(0x1B); Start-Sleep 1; [K]::Key(0x1B); Start-Sleep 1
[K]::Run($Out, "2_pin", 2500, $true)
[K]::Key(0x50); Start-Sleep 3; [K]::SetCursorPos(900,650) | Out-Null; [K]::mouse_event(2,0,0,0,[UIntPtr]::Zero); [K]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep 10; [K]::Save("$Out/d_pin.png"); Show "d_pin"
Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe' or Name like 'clipline%' or Name like 'ClipLine%'" | Measure-Object -Property WorkingSetSize -Sum | ForEach-Object { "processes $($_.Count), working set $([int]($_.Sum/1MB)) MB" }
Copy-Item (Join-Path $dir "clipline-debug.log") "$Out/debug.log" -ErrorAction SilentlyContinue
Get-Content "$Out/debug.log" | Select-String "shot:|mem|frozen|panic|ocr" | Select-Object -First 80
"still running: $(-not $p.HasExited)"
Stop-Process -Id $p.Id -Force; Stop-Process -Id $bg.Id -Force
