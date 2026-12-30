<#
  Ventana de prueba para scripts/test-local.js (detector de panel tapado,
  scripts/panel-covered.ps1). Abre un formulario WinForms en el rectangulo
  dado, escribe su HWND (decimal) en una linea y se cierra sola a los
  -Seconds segundos (la prueba la mata antes).

  -Opacity 0 reproduce la ventana invisible «siempre encima» de HASS.Agent
  (WS_EX_LAYERED con alfa 0), que el detector contaba como si tapara el panel.
#>
param(
    [int]$X = 100, [int]$Y = 100, [int]$W = 300, [int]$H = 200,
    [double]$Opacity = 1.0,
    [switch]$TopMost,
    [int]$Seconds = 20
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms

$form = New-Object System.Windows.Forms.Form
$form.FormBorderStyle = 'None'
$form.StartPosition = 'Manual'
$form.ShowInTaskbar = $true
$form.Bounds = New-Object System.Drawing.Rectangle($X, $Y, $W, $H)
$form.TopMost = [bool]$TopMost
$form.Opacity = $Opacity
$form.Text = 'usagia-test-window'

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = [Math]::Max(1, $Seconds) * 1000
$timer.Add_Tick({ $form.Close() })
$form.Add_Shown({
    # Puesto antes de mostrarla no siempre se aplica (lanzada desde Node sale
    # sin WS_EX_TOPMOST): se reaplica ya con la ventana creada.
    if ($TopMost) { $form.TopMost = $false; $form.TopMost = $true }
    [Console]::Out.WriteLine($form.Handle.ToInt64())
    [Console]::Out.Flush()
    $timer.Start()
})
[System.Windows.Forms.Application]::Run($form)
