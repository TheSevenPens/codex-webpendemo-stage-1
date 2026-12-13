param([int]$BrowserId,[int]$X,[int]$Y)
$ErrorActionPreference="Stop"
Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Threading;
using System.Text;
public class TabletTest {
  [StructLayout(LayoutKind.Explicit,Size=144)]
  struct Contact {
    [FieldOffset(0)] public int kind;
    [FieldOffset(8)] public int pointerType;
    [FieldOffset(20)] public int flags;
    [FieldOffset(40)] public int x;
    [FieldOffset(44)] public int y;
    [FieldOffset(104)] public int pen;
    [FieldOffset(108)] public int mask;
    [FieldOffset(112)] public int pressure;
    [FieldOffset(116)] public int rotation;
    [FieldOffset(120)] public int tilt;
  }
  [StructLayout(LayoutKind.Sequential)]
  struct Rect { public int left,top,right,bottom; }
  [DllImport("user32")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32")] static extern int GetSystemMetrics(int metric);
  [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32")] static extern int GetWindowThreadProcessId(IntPtr h,out int p);
  [DllImport("user32")] static extern int GetWindowText(IntPtr h,StringBuilder name,int n);
  [DllImport("user32")] static extern IntPtr FindWindowEx(IntPtr h,IntPtr after,string cls,string title);
  [DllImport("user32")] static extern bool GetWindowRect(IntPtr h,out Rect rect);
  [DllImport("user32")] static extern IntPtr WindowFromPoint(long xy);
  [DllImport("user32")] static extern IntPtr GetAncestor(IntPtr h,int kind);
  [DllImport("user32")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr mode);
  [DllImport("user32",SetLastError=true)] static extern IntPtr CreateSyntheticPointerDevice(int kind,int count,int mode);
  [DllImport("user32",SetLastError=true)] static extern bool InjectSyntheticPointerInput(IntPtr device,ref Contact contact,int count);
  [DllImport("user32")] static extern void DestroySyntheticPointerDevice(IntPtr device);
  public static void Run(int pid,int x,int y) {
    SetThreadDpiAwarenessContext(new IntPtr(-4));
    var h=GetForegroundWindow();
    int p;
    GetWindowThreadProcessId(h,out p);
    var title=new StringBuilder(256);
    GetWindowText(h,title,256);
    if(p!=pid || !(title.ToString().StartsWith("Pen Check") || title.ToString().StartsWith("Pen Studio"))) throw new Exception("Test window not foreground");
    var view=FindWindowEx(h,IntPtr.Zero,"Chrome_RenderWidgetHostHWND",null);
    while(view!=IntPtr.Zero && !IsWindowVisible(view)) view=FindWindowEx(h,view,"Chrome_RenderWidgetHostHWND",null);
    Rect r;
    if(view==IntPtr.Zero || !GetWindowRect(view,out r)) throw new Exception("No render window");
    Console.WriteLine("Virtual origin "+GetSystemMetrics(76)+","+GetSystemMetrics(77));
    var dev=CreateSyntheticPointerDevice(3,1,3);
    if(dev==IntPtr.Zero)throw new Exception("Device creation failed");
    try {
      for(int k=0;k<2;k++) for(int i=0;i<=33;i++){
        var c=new Contact();
        c.kind=c.pointerType=3;
        c.x=r.left+x+3*i;
        c.y=r.top+y+60*k;
        c.flags=0x2000 | (i==0?0x20002:i==32?0x40002:i==33?0x20000:i==1?0x10006:0x20006);
        c.mask=15;
        c.pen=k==1?6:0;
        c.pressure=i>0 && i<32 ? 24*i : 0;
        c.rotation=225;
        c.tilt=30;
        if(GetForegroundWindow()!=h || c.x>=r.right || c.y>=r.bottom ||
           GetAncestor(WindowFromPoint(((long)c.y<<32)|(uint)c.x),2)!=h)throw new Exception("Injection target changed at "+i+" "+c.x+","+c.y+" view "+r.left+","+r.top+" "+r.right+","+r.bottom);
        c.x-=GetSystemMetrics(76);
        c.y-=GetSystemMetrics(77);
        if(!InjectSyntheticPointerInput(dev,ref c,1))throw new Exception("Injection failed "+Marshal.GetLastWin32Error());
        Thread.Sleep(6);
      }
    } finally { DestroySyntheticPointerDevice(dev); }
  }
}
'@
[TabletTest]::Run($BrowserId,$X,$Y)
