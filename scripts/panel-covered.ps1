<#
  Esta TAPADO el panel de Usagia por otra ventana? Lo usa src/main/covered.js
  al hacer clic en el icono con el panel abierto (con chincheta o sin ella):
  tapado -> el clic lo sube al frente; a la vista -> el clic lo cierra
  (panel-logic.accionAlClicar). Con chincheta el panel es topmost, asi que
  solo lo pueden tapar otras ventanas "siempre encima".

  Electron no lo sabe, y el panel es transparente, asi que WindowFromPoint
  no sirve. Se recorre el z-order de las
  ventanas de nivel superior DESDE ARRIBA hasta llegar al HWND del panel y se
  mira cuanto de su rectangulo tapan las que estan por encima. Solo cuentan
  las ventanas visibles, no minimizadas, no "cloaked" por DWM (otros
  escritorios virtuales, apps UWP suspendidas), sin WS_EX_TOOLWINDOW ni
  WS_EX_TRANSPARENT, no "layered" con opacidad 0 (invisibles), que no son de la propia Usagia (mismo proceso) ni del
  shell (barra de tareas, escritorio, desbordamiento de la bandeja...).

  La superficie tapada se mide en una rejilla de GRID x GRID puntos del
  panel (union de todas las ventanas, sin contar dos veces lo que se solapa).
  Tapado = fraccion >= MinFraction (10 %).

  Salida (una linea JSON):
    { ok:true, covered:bool, fraction:0..1, by:"titulo [clase]" }
    { ok:false, reason }

  Uso: panel-covered.ps1 -Hwnd <decimal>
    Una consulta y sale (~0,5 s, casi todo arranque de PowerShell y Add-Type).
    La app lo lanza una vez por clic: no se deja ningun PowerShell vivo.
#>
param(
    [string]$Hwnd = '',
    [double]$MinFraction = 0.10
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

if (-not ('UsagiaCovered' -as [type])) {
    Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public class UsagiaCovered
{
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left, Top, Right, Bottom; }

    [DllImport("user32.dll")] static extern IntPtr GetTopWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hWnd, uint cmd);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hWnd, out RECT r);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int index);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr hWnd, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr hWnd, StringBuilder s, int n);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hWnd, int attr, out int value, int size);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr ctx);
    [DllImport("user32.dll")] static extern bool GetLayeredWindowAttributes(IntPtr hWnd, out uint key, out byte alpha, out uint flags);

    const uint GW_HWNDNEXT = 2;
    const int GWL_EXSTYLE = -20;
    const long WS_EX_TRANSPARENT = 0x20;
    const long WS_EX_TOOLWINDOW = 0x80;
    const long WS_EX_LAYERED = 0x80000;
    const uint LWA_ALPHA = 0x2;
    const int DWMWA_CLOAKED = 14;
    public const int GRID = 24;

    // Ventanas del shell que estan "encima" pero no tapan nada que importe.
    static readonly HashSet<string> ShellClasses = new HashSet<string> {
        "Shell_TrayWnd", "Shell_SecondaryTrayWnd", "Progman", "WorkerW",
        "NotifyIconOverflowWindow", "TopLevelWindowForOverflowXamlIsland",
        "Windows.UI.Core.CoreWindow", "XamlExplorerHostIslandWindow",
        "ForegroundStaging", "MultitaskingViewFrame", "TaskListThumbnailWnd",
        "tooltips_class32", "SysShadow", "Xaml_WindowedPopupClass"
    };

    static string Cls(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
    static string Title(IntPtr h) { var s = new StringBuilder(256); GetWindowText(h, s, 256); return s.ToString(); }

    static bool Cloaked(IntPtr h)
    {
        int v;
        return DwmGetWindowAttribute(h, DWMWA_CLOAKED, out v, 4) == 0 && v != 0;
    }

    // Ventana "layered" con opacidad 0: visible para Windows pero no se ve.
    // HASS.Agent deja una asi, "siempre encima", sobre la esquina de la
    // bandeja, y contaba como si tapara el panel (el clic lo subia en vez
    // de cerrarlo).
    static bool Invisible(IntPtr h)
    {
        uint key, flags; byte alpha;
        return GetLayeredWindowAttributes(h, out key, out alpha, out flags) && (flags & LWA_ALPHA) != 0 && alpha == 0;
    }

    static string Esc(string s)
    {
        var b = new StringBuilder();
        foreach (char c in s)
        {
            if (c == '"' || c == '\\') { b.Append('\\').Append(c); }
            else if (c < 0x20) { b.AppendFormat("\\u{0:x4}", (int)c); }
            else b.Append(c);
        }
        return b.ToString();
    }

    public static string Check(long panelHandle, double minFraction)
    {
        // Pixeles fisicos para TODAS las ventanas (si no, Windows virtualiza
        // los rectangulos de las ventanas DPI-aware y no casan entre si).
        try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch { }

        IntPtr panel = new IntPtr(panelHandle);
        if (!IsWindow(panel)) return "{\"ok\":false,\"reason\":\"hwnd no valido\"}";
        RECT pr;
        if (!GetWindowRect(panel, out pr) || pr.Right <= pr.Left || pr.Bottom <= pr.Top)
            return "{\"ok\":false,\"reason\":\"panel sin rectangulo\"}";
        uint ownPid;
        GetWindowThreadProcessId(panel, out ownPid);

        double pw = pr.Right - pr.Left, ph = pr.Bottom - pr.Top;
        bool[] hit = new bool[GRID * GRID];
        var perWindow = new Dictionary<IntPtr, int>();
        var names = new Dictionary<IntPtr, string>();
        bool found = false;

        for (IntPtr h = GetTopWindow(IntPtr.Zero); h != IntPtr.Zero; h = GetWindow(h, GW_HWNDNEXT))
        {
            if (h == panel) { found = true; break; }
            if (!IsWindowVisible(h) || IsIconic(h) || Cloaked(h)) continue;
            uint pid;
            GetWindowThreadProcessId(h, out pid);
            if (pid == ownPid) continue;
            long ex = GetWindowLongPtr(h, GWL_EXSTYLE).ToInt64();
            if ((ex & WS_EX_TOOLWINDOW) != 0 || (ex & WS_EX_TRANSPARENT) != 0) continue;
            if ((ex & WS_EX_LAYERED) != 0 && Invisible(h)) continue;
            string cls = Cls(h);
            if (ShellClasses.Contains(cls)) continue;
            RECT r;
            if (!GetWindowRect(h, out r) || r.Right <= r.Left || r.Bottom <= r.Top) continue;
            if (r.Right <= pr.Left || r.Left >= pr.Right || r.Bottom <= pr.Top || r.Top >= pr.Bottom) continue;

            int mine = 0;
            for (int i = 0; i < GRID; i++)
            {
                double y = pr.Top + (i + 0.5) * ph / GRID;
                if (y < r.Top || y >= r.Bottom) continue;
                for (int j = 0; j < GRID; j++)
                {
                    double x = pr.Left + (j + 0.5) * pw / GRID;
                    if (x < r.Left || x >= r.Right) continue;
                    int k = i * GRID + j;
                    if (!hit[k]) { hit[k] = true; mine++; }
                }
            }
            if (mine > 0) { perWindow[h] = mine; names[h] = Title(h) + " [" + cls + "]"; }
        }
        if (!found) return "{\"ok\":false,\"reason\":\"el panel no esta en el z-order\"}";

        int total = 0;
        foreach (bool b in hit) if (b) total++;
        double fraction = (double)total / (GRID * GRID);
        string by = "";
        int best = 0;
        foreach (var kv in perWindow) if (kv.Value > best) { best = kv.Value; by = names[kv.Key]; }
        bool covered = fraction >= minFraction;
        return "{\"ok\":true,\"covered\":" + (covered ? "true" : "false") +
               ",\"fraction\":" + fraction.ToString("0.###", System.Globalization.CultureInfo.InvariantCulture) +
               ",\"by\":\"" + Esc(by) + "\"}";
    }
}
"@
}

function Invoke-Check([string]$text) {
    try {
        $value = [long]::Parse($text.Trim())
        return [UsagiaCovered]::Check($value, $MinFraction)
    }
    catch {
        $msg = ($_.Exception.Message -replace '[\\"]', "'")
        return '{"ok":false,"reason":"' + $msg + '"}'
    }
}

Invoke-Check $Hwnd
