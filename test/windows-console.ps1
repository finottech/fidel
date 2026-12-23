# Opens a real Windows console, starts Fidel in it, types Amharic with the keyboard, and reads the screen back.
#   powershell -File test/windows-console.ps1 <fidel.exe> <folder for the result>
param([string]$Program, [string]$Out)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.Diagnostics; using System.Runtime.InteropServices; using System.Text; using System.Threading;
public static class Con {
  [DllImport("kernel32")] static extern bool FreeConsole();
  [DllImport("kernel32")] static extern bool AllocConsole();
  [DllImport("kernel32", CharSet=CharSet.Unicode, SetLastError=true)] static extern IntPtr CreateFileW(string n, uint a, uint s, ref SA sa, uint c, uint f, IntPtr t);
  [DllImport("kernel32")] static extern bool SetStdHandle(int n, IntPtr h);
  [DllImport("kernel32", CharSet=CharSet.Unicode)] static extern bool ReadConsoleOutputCharacterW(IntPtr h, StringBuilder b, uint n, uint at, out uint got);
  [DllImport("kernel32")] static extern bool WriteConsoleInputW(IntPtr h, [In] REC[] r, uint n, out uint done);
  [DllImport("kernel32", CharSet=CharSet.Unicode, SetLastError=true)] static extern bool CreateProcessW(string a, StringBuilder c, IntPtr pa, IntPtr ta, bool inherit, uint fl, IntPtr env, string dir, ref SI si, out PI pi);
  [DllImport("kernel32")] static extern uint WaitForSingleObject(IntPtr h, uint ms);
  [DllImport("kernel32")] static extern bool TerminateProcess(IntPtr h, uint c);
  [DllImport("kernel32")] static extern bool GetExitCodeProcess(IntPtr h, out uint c);
  [StructLayout(LayoutKind.Sequential)] struct SA { public int n; public IntPtr d; public int inherit; }
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] struct SI { public int cb; public string r, d, t; public int x, y, xs, ys, xc, yc, fa, fl; public short sw, r2; public IntPtr p2, i, o, e; }
  [StructLayout(LayoutKind.Sequential)] struct PI { public IntPtr p, t; public int pid, tid; }
  [StructLayout(LayoutKind.Explicit, CharSet=CharSet.Unicode)] public struct REC { [FieldOffset(0)] public ushort type; [FieldOffset(4)] public int down; [FieldOffset(8)] public ushort rep; [FieldOffset(10)] public ushort vk; [FieldOffset(12)] public ushort scan; [FieldOffset(14)] public char ch; [FieldOffset(16)] public uint state; }
  static IntPtr i, o;
  static void Type(string s) {
    foreach (char c in s) { var r = new REC[2]; for (int k = 0; k < 2; k++) { r[k].type = 1; r[k].down = 1 - k; r[k].rep = 1; r[k].ch = c; r[k].vk = (ushort)(c == '\r' ? 13 : c == '\b' ? 8 : 0); } uint d; WriteConsoleInputW(i, r, 2, out d); Thread.Sleep(15); }
  }
  public static string Run(string command, string[] typed) {
    FreeConsole(); AllocConsole();
    var sa = new SA { n = Marshal.SizeOf(typeof(SA)), inherit = 1 };
    i = CreateFileW("CONIN$", 0xC0000000, 3, ref sa, 3, 0, IntPtr.Zero); o = CreateFileW("CONOUT$", 0xC0000000, 3, ref sa, 3, 0, IntPtr.Zero);
    var si = new SI { fl = 0x100, i = i, o = o, e = o }; si.cb = Marshal.SizeOf(typeof(SI)); PI pi;
    if (!CreateProcessW(null, new StringBuilder(command), IntPtr.Zero, IntPtr.Zero, true, 0, IntPtr.Zero, null, ref si, out pi)) return "could not start: " + Marshal.GetLastWin32Error();
    Thread.Sleep(2500); foreach (var t in typed) { Type(t); Thread.Sleep(700); }
    uint code = 999; if (WaitForSingleObject(pi.p, 8000) != 0) { TerminateProcess(pi.p, 1); } else GetExitCodeProcess(pi.p, out code);
    var b = new StringBuilder(8000); uint got; ReadConsoleOutputCharacterW(o, b, 8000, 0, out got);
    return "exit " + code + "\n" + b.ToString(0, (int)got);
  }
}
'@
$selam = -join [char[]](0x1230, 0x120B, 0x121D)   # Amharic for hello, written so this file's own encoding cannot matter
$dir = New-Item -ItemType Directory -Force $Out
$file = Join-Path $dir 'console.fidel'
$code = "let a = ask(`"? `")`nlet s = ask_secret(`"secret? `")`nprint(`"<`" + a + `">`", length(a), reveal(s) == a, length(reveal(s)))`nprint(`"$selam`")`n"
[IO.File]::WriteAllText($file, $code, (New-Object Text.UTF8Encoding $false))
$screen = [Con]::Run("`"$Program`" `"$file`"", @("$selam`r", "${selam}x`b`r"))
[IO.File]::WriteAllText((Join-Path $dir 'screen.txt'), $screen, (New-Object Text.UTF8Encoding $false))
if ($screen.StartsWith('exit 0') -and $screen.Contains("<$selam> 3 true 3")) { [IO.File]::WriteAllText((Join-Path $dir 'console.txt'), 'console ok') } else { [IO.File]::WriteAllText((Join-Path $dir 'console.txt'), 'CONSOLE FAILED') }
