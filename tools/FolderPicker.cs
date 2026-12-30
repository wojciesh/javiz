using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

// Standardowe okno wyboru folderu Windows. Zwraca tylko ścieżkę wskazaną przez użytkownika.
internal static class FolderPicker
{
    [ComImport, Guid("DC1C5A9C-E88A-4DDE-A5A1-60F82A20AEF7")]
    private class FileOpenDialog {}

    [ComImport, Guid("42F85136-DB7E-439C-85F1-E4075D135FC8"),
        InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IFileDialog {
        [PreserveSig] int Show(IntPtr parent);
        void SetFileTypes(uint count, IntPtr list);
        void SetFileTypeIndex(uint index);
        void GetFileTypeIndex(out uint index);
        void Advise(IntPtr listener, out uint cookie);
        void Unadvise(uint cookie);
        void SetOptions(uint flags);
        void GetOptions(out uint flags);
        void SetDefaultFolder(IShellItem item);
        void SetFolder(IShellItem item);
        void GetFolder(out IShellItem item);
        void GetCurrentSelection(out IShellItem item);
        void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string name);
        void GetFileName(out IntPtr name);
        void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string name);
        void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string name);
        void SetFileNameLabel([MarshalAs(UnmanagedType.LPWStr)] string name);
        void GetResult(out IShellItem item);
        void AddPlace(IShellItem item, uint alignment);
    }

    [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"),
        InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IShellItem {
        void BindToHandler(IntPtr context, ref Guid handler, ref Guid id, out IntPtr result);
        void GetParent(out IShellItem parent);
        void GetDisplayName(uint format, [MarshalAs(UnmanagedType.LPWStr)] out string name);
    }

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int length);

    private static int ShowDialog(IFileDialog dialog) {
        // Właścicielem jest okno, w którym kliknięto „Otwórz projekt”.
        var foreground = GetForegroundWindow();
        var title = new StringBuilder(512);
        GetWindowText(foreground, title, title.Capacity);
        if (title.ToString().Contains(" · Javiz")) return dialog.Show(foreground);

        // Przeglądarka może ukryć tytuł karty. Nie blokuj wtedy obcego okna.
        using (var owner = new Form {
            ShowInTaskbar = false, FormBorderStyle = FormBorderStyle.None,
            StartPosition = FormStartPosition.Manual, Location = Cursor.Position,
            Width = 1, Height = 1, Opacity = 0, TopMost = true
        }) {
            owner.Show();
            return dialog.Show(owner.Handle);
        }
    }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern int SHCreateItemFromParsingName(string path, IntPtr context, ref Guid iid, out IShellItem item);

    private static void AddDemo(IFileDialog dialog, string path, bool startInDemo) {
        if (!Directory.Exists(path)) return;
        Guid iid = typeof(IShellItem).GUID;
        IShellItem shortcut;
        if (SHCreateItemFromParsingName(path, IntPtr.Zero, ref iid, out shortcut) != 0) return;
        try {
            if (startInDemo) dialog.SetFolder(shortcut);
            else dialog.AddPlace(shortcut, 1); // FDAP_TOP, tylko w tym oknie
        }
        catch (COMException) { /* Okno nadal pozwala wybrać katalog ręcznie. */ }
        finally { Marshal.ReleaseComObject(shortcut); }
    }

    [STAThread]
    public static int Main(string[] args) {
        try {
            var dialog = (IFileDialog)new FileOpenDialog();
            uint flags;
            dialog.GetOptions(out flags);
            // FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM | FOS_PATHMUSTEXIST | FOS_DONTADDTORECENT
            dialog.SetOptions(flags | 0x20 | 0x40 | 0x800 | 0x2000000);
            dialog.SetTitle("Javiz — wybierz katalog projektu Java");
            if (args.Length >= 1) AddDemo(dialog, args[0], args.Length > 1 && args[1] == "demo");
            int result = ShowDialog(dialog);
            if (result == unchecked((int)0x800704C7)) return 0;
            Marshal.ThrowExceptionForHR(result);
            IShellItem item;
            dialog.GetResult(out item);
            string folder;
            item.GetDisplayName(0x80058000, out folder);
            byte[] data = Encoding.UTF8.GetBytes(folder);
            using (var stream = Console.OpenStandardOutput()) stream.Write(data, 0, data.Length);
            return 0;
        } catch (Exception) {
            return 1;
        }
    }
}
