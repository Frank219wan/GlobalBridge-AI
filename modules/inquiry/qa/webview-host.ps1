param(
    [Parameter(Mandatory=$true)][string]$SdkDirectory,
    [Parameter(Mandatory=$true)][string]$ProfileDirectory,
    [Parameter(Mandatory=$true)][int]$DebugPort,
    [Parameter(Mandatory=$true)][uri]$Page
)
$ErrorActionPreference = 'Stop'
if (!$Page.IsLoopback) { throw 'Use a loopback demo URL.' }
$env:WEBVIEW2_USER_DATA_FOLDER = $ProfileDirectory
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-address=127.0.0.1 --remote-debugging-port=$DebugPort"
$env:PATH = (Join-Path $SdkDirectory 'runtimes/win-x64/native') + ';' + $SdkDirectory + ';' + $env:PATH
Add-Type -AssemblyName System.Windows.Forms
Add-Type -Path (Join-Path $SdkDirectory 'Microsoft.Web.WebView2.Core.dll')
Add-Type -Path (Join-Path $SdkDirectory 'Microsoft.Web.WebView2.WinForms.dll')
$form = New-Object System.Windows.Forms.Form
$form.ShowInTaskbar = $false
$form.Text = 'GlobalBridge C - WebView2 QA'
$form.StartPosition = 'Manual'
$form.Location = New-Object Drawing.Point(-2560, 0)
$form.ClientSize = New-Object Drawing.Size(1050, 800)
$view = New-Object Microsoft.Web.WebView2.WinForms.WebView2
$view.Dock = 'Fill'
$form.Controls.Add($view)
$form.Add_Shown({ $view.Source = $Page })
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 120000
$timer.Add_Tick({ $form.Close() })
$timer.Start()
try { [System.Windows.Forms.Application]::Run($form) }
finally { $timer.Dispose(); $form.Dispose() }
