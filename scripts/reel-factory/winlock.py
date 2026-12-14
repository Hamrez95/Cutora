"""Windows byte-range locks and read-only process status for the upstream state engine."""
import ctypes
from ctypes import wintypes
import errno
import msvcrt
import time

LOCK_EX, LOCK_NB, LOCK_UN = 1, 2, 4

def flock(file, mode):
    file.seek(0)
    if mode == LOCK_UN:
        msvcrt.locking(file.fileno(), msvcrt.LK_UNLCK, 1)
        return
    while True:
        try:
            msvcrt.locking(file.fileno(), msvcrt.LK_NBLCK, 1)
            return
        except OSError as exc:
            if exc.errno not in (errno.EACCES, errno.EDEADLK):
                raise
            if mode & LOCK_NB:
                raise BlockingIOError(errno.EACCES, "lock held") from exc
            time.sleep(0.1)

def process_running(pid):
    if not isinstance(pid, int) or pid <= 0:
        return False
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    kernel.OpenProcess.restype = wintypes.HANDLE
    kernel.WaitForSingleObject.argtypes = [wintypes.HANDLE, wintypes.DWORD]
    kernel.WaitForSingleObject.restype = wintypes.DWORD
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]
    handle = kernel.OpenProcess(0x00100000, False, pid)
    if not handle:
        return ctypes.get_last_error() != 87
    try:
        return kernel.WaitForSingleObject(handle, 0) != 0
    finally:
        kernel.CloseHandle(handle)
