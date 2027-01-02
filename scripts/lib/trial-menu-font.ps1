# 試跑用,不收進正式版:讀或改這台 Windows 的系統介面字型(Chrome 的 system-ui 讀它),用來模擬繁中版 Windows
param([string]$Face = '')
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class Menu {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public struct LF { public int h, w, e, o, weight; public byte i, u, s, cs, op, cp, q, pf; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string face; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public struct NCM { public uint size; public int bw, sw, sh, cw, ch; public LF caption; public int scw, sch; public LF small; public int mw, mh; public LF menu, status, message; public int pbw; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern bool SystemParametersInfoW(uint action, uint size, ref NCM data, uint flags);
  public static string Run(string face) {
    var n = new NCM(); n.size = (uint)Marshal.SizeOf(typeof(NCM));
    if (!SystemParametersInfoW(0x29, n.size, ref n, 0)) return "read failed " + Marshal.GetLastWin32Error();
    var before = n.menu.face;
    if (face.Length == 0) return before;
    n.menu.face = face; n.message.face = face; n.caption.face = face; n.small.face = face; n.status.face = face;
    if (!SystemParametersInfoW(0x2A, n.size, ref n, 3)) return before + " -> write failed " + Marshal.GetLastWin32Error();
    SystemParametersInfoW(0x29, n.size, ref n, 0);
    return before + " -> " + n.menu.face;
  }
}
'@
Write-Output ("menu font: " + [Menu]::Run($Face))
Write-Output ("ui culture: " + (Get-UICulture).Name + ", system locale: " + (Get-WinSystemLocale).Name + ", culture: " + (Get-Culture).Name)
