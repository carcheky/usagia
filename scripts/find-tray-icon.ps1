<#
  Lista los botones de la barra de tareas de Windows (UI Automation) para que
  la app localice su icono de la bandeja. La ELECCION la hace
  src/main/hover.js (`pickTrayIcon`, probada en scripts/test-local.js): solo
  vale un boton de la bandeja (clase SystemTray.*) cuyo nombre empiece por el
  texto del tooltip. Si la app esta anclada a la barra de tareas, su boton de
  tarea tambien se llama "Usagia: ..." y NO es el icono.

  Devuelve JSON:
    { ok:true, buttons:[ { name, cls, x, y, w, h }, ... ] }   pixeles fisicos
    { ok:false, reason }

  Uso: powershell -NoProfile -ExecutionPolicy Bypass -File find-tray-icon.ps1
#>
param([string]$Marker = 'Usagia')  # se conserva por compatibilidad; no se usa

$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

if (-not ('TrayFinder' -as [type])) {
    Add-Type @"
using System;
using System.Runtime.InteropServices;
public class TrayFinder
{
    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern IntPtr FindWindow(string cls, string title);
}
"@
}

try {
    $taskbar = [TrayFinder]::FindWindow('Shell_TrayWnd', $null)
    if ($taskbar -eq [IntPtr]::Zero) {
        [pscustomobject]@{ ok = $false; reason = 'taskbar no encontrada' } | ConvertTo-Json -Compress
        exit 0
    }

    $root = [System.Windows.Automation.AutomationElement]::FromHandle($taskbar)
    $cond = New-Object System.Windows.Automation.PropertyCondition(
        [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
        [System.Windows.Automation.ControlType]::Button
    )
    $list = @()
    foreach ($b in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $cond)) {
        $r = $b.Current.BoundingRectangle
        if ($r.IsEmpty -or $r.Width -le 0) { continue }
        $list += [pscustomobject]@{
            name = [string]$b.Current.Name
            cls  = [string]$b.Current.ClassName
            x    = [int]$r.X
            y    = [int]$r.Y
            w    = [int]$r.Width
            h    = [int]$r.Height
        }
    }
    [pscustomobject]@{ ok = $true; buttons = $list } | ConvertTo-Json -Compress -Depth 4
}
catch {
    [pscustomobject]@{ ok = $false; reason = $_.Exception.Message } | ConvertTo-Json -Compress
}
