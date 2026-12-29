using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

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
    }

    [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"),
        InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IShellItem {
        void BindToHandler(IntPtr context, ref Guid handler, ref Guid id, out IntPtr result);
        void GetParent(out IShellItem parent);
        void GetDisplayName(uint format, [MarshalAs(UnmanagedType.LPWStr)] out string name);
    }

    [STAThread]
    public static int Main() {
        try {
            var dialog = (IFileDialog)new FileOpenDialog();
            uint flags;
            dialog.GetOptions(out flags);
            // FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM | FOS_PATHMUSTEXIST | FOS_DONTADDTORECENT
            dialog.SetOptions(flags | 0x20 | 0x40 | 0x800 | 0x2000000);
            dialog.SetTitle("Javiz — wybierz katalog projektu Java");
            int result = dialog.Show(IntPtr.Zero);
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
