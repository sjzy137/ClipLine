Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$f = New-Object Windows.Forms.Form; $f.FormBorderStyle = 'None'; $f.StartPosition='Manual'; $f.Location='0,0'; $f.Size='1100,800'; $f.BackColor = '#8fb39a'; $f.ShowInTaskbar = $false
[Windows.Forms.Application]::Run($f)
