/* Runs a program on a desktop and window station of its own, which nobody sees, and ends it and all it has started after some seconds:
 *
 *   desk <seconds> <program> [arguments]
 *
 * Its windows, keyboard and clipboard are not those of the user. Exits as the program does, with 124 when
 * the time was over. With DESK_USER=<directory> it is the user as well, as scripts/window.sh is on Linux: it does what the program writes into the
 * file `do` there, and writes what came of it into a file of that name. There is no real mouse here, so it tells the windows of keys and clicks.
 * With DESK_SHOT=<file.bmp> it writes a picture of the program's largest window there, DESK_SHOT_AFTER milliseconds after the start.
 */
#define _WIN32_WINNT 0x0a00
#include <windows.h>
#include <winsafer.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Whether it is to be seen. IsWindowVisible says no for all on a station that has no screen. */
static int shown(HWND w) { return (GetWindowLongPtrA(w, GWL_STYLE) & WS_VISIBLE) != 0; }

static HWND largest;
static long area;
static BOOL CALLBACK look(HWND w, LPARAM l) {
  RECT r;
  (void)l;
  if (shown(w) && GetWindowRect(w, &r)) {
    long a = (r.right - r.left) * (r.bottom - r.top);
    if (a > area) { area = a; largest = w; }
  }
  return TRUE;
}

static void shot(HDESK desk, const char *path) {
  area = 0;
  largest = 0;
  EnumDesktopWindows(desk, look, 0);
  if (!largest) { fprintf(stderr, "desk: no window\n"); return; }
  RECT r;
  GetWindowRect(largest, &r);
  int w = r.right - r.left, h = r.bottom - r.top;
  HDC screen = GetDC(0), dc = CreateCompatibleDC(screen);
  BITMAPINFO b = {{sizeof(BITMAPINFOHEADER), w, -h, 1, 32, BI_RGB, 0, 0, 0, 0, 0}, {{0, 0, 0, 0}}};
  void *bits;
  HBITMAP map = CreateDIBSection(dc, &b, DIB_RGB_COLORS, &bits, 0, 0);
  SelectObject(dc, map);
  PrintWindow(largest, dc, 2); /* PW_RENDERFULLCONTENT */
  GdiFlush();
  BITMAPFILEHEADER f = {0x4d42, 54 + w * h * 4, 0, 0, 54};
  FILE *out = fopen(path, "wb");
  if (out) {
    fwrite(&f, 1, 14, out);
    fwrite(&b.bmiHeader, 1, 40, out);
    fwrite(bits, 1, (size_t)w * h * 4, out);
    fclose(out);
  }
}

/* ---- the user */

struct find { const char *class, *title; DWORD process; HWND found; };
static BOOL CALLBACK match(HWND w, LPARAM l) {
  struct find *f = (struct find *)l;
  char class[80], title[200];
  GetClassNameA(w, class, sizeof class);
  GetWindowTextA(w, title, sizeof title);
  if (shown(w) && !strcmp(class, f->class) && (!f->title || !strcmp(title, f->title))) { f->found = w; return FALSE; }
  return TRUE;
}
/* The visible window of this class, and with this title. Waits for it. */
static HWND window(HDESK desk, const char *class, const char *title) {
  struct find f = {class, title, 0, 0};
  for (int i = 0; i < 100 && !f.found; i++) {
    EnumDesktopWindows(desk, match, (LPARAM)&f);
    if (!f.found) Sleep(50);
  }
  return f.found;
}
static BOOL CALLBACK child(HWND w, LPARAM l) {
  struct find *f = (struct find *)l;
  char class[80];
  GetClassNameA(w, class, sizeof class);
  if (!strcmp(class, f->class) && shown(w)) { f->found = w; return FALSE; }
  return TRUE;
}
static HWND inside(HWND w, const char *class) {
  struct find f = {class, 0, 0, 0};
  EnumChildWindows(w, child, (LPARAM)&f);
  return f.found;
}

/* A key for a page, with Ctrl. The keys that are held are a matter of the thread that has the window. */
static void with_ctrl(HWND main, int key) {
  GUITHREADINFO g = {0};
  g.cbSize = sizeof g;
  GetGUIThreadInfo(GetWindowThreadProcessId(main, 0), &g);
  HWND page = g.hwndFocus;
  DWORD other = GetWindowThreadProcessId(page, 0);
  BYTE keys[256] = {0};
  AttachThreadInput(GetCurrentThreadId(), other, TRUE);
  keys[VK_CONTROL] = keys[VK_LCONTROL] = 0x80;
  SetKeyboardState(keys);
  PostMessageA(page, WM_KEYDOWN, VK_CONTROL, 0x1d0001);
  LPARAM code = 1 | (LPARAM)MapVirtualKeyA((UINT)key, 0) << 16;
  PostMessageA(page, WM_KEYDOWN, (WPARAM)key, code);
  Sleep(300);
  PostMessageA(page, WM_KEYUP, (WPARAM)key, code | 0xc0000000);
  PostMessageA(page, WM_KEYUP, VK_CONTROL, 0xc01d0001);
  Sleep(100);
  memset(keys, 0, sizeof keys);
  SetKeyboardState(keys);
  AttachThreadInput(GetCurrentThreadId(), other, FALSE);
}

static void put(const char *dir, const char *name, const char *text) {
  char path[600], new[640];
  snprintf(path, sizeof path, "%s/%s", dir, name);
  snprintf(new, sizeof new, "%s.new", path);
  FILE *f = fopen(new, "wb");
  if (!f) return;
  fputs(text, f);
  fclose(f);
  MoveFileExA(new, path, MOVEFILE_REPLACE_EXISTING);
}

/* With DESK_REAL the app is on the desktop that a person would see, whose taskbar and pointer are real. */
static void screen(const char *path) {
  int w = GetSystemMetrics(SM_CXSCREEN), h = GetSystemMetrics(SM_CYSCREEN);
  HDC from = GetDC(0), dc = CreateCompatibleDC(from);
  BITMAPINFO b = {{sizeof(BITMAPINFOHEADER), w, -h, 1, 24, BI_RGB, 0, 0, 0, 0, 0}, {{0, 0, 0, 0}}};
  void *bits;
  HBITMAP map = CreateDIBSection(dc, &b, DIB_RGB_COLORS, &bits, 0, 0);
  SelectObject(dc, map);
  BitBlt(dc, 0, 0, w, h, from, 0, 0, SRCCOPY);
  GdiFlush();
  DWORD size = (DWORD)((w * 3 + 3) / 4 * 4 * h);
  BITMAPFILEHEADER f = {0x4d42, 54 + size, 0, 0, 54};
  FILE *out = fopen(path, "wb");
  if (!out) return;
  fwrite(&f, 1, 14, out);
  fwrite(&b.bmiHeader, 1, 40, out);
  fwrite(bits, 1, size, out);
  fclose(out);
}

/* A dialog of this process that is there with its fields: others have dialogs too, and Windows makes one out of several windows of this class.
   'f': one for files, 'm': a message, 'a': any. */
struct ask { DWORD process; char kind; HWND found; };
static BOOL CALLBACK asks(HWND w, LPARAM l) {
  struct ask *a = (struct ask *)l;
  char class[80];
  DWORD of = 0;
  GetClassNameA(w, class, sizeof class);
  GetWindowThreadProcessId(w, &of);
  if (strcmp(class, "#32770") || of != a->process || !shown(w) || !inside(w, "DirectUIHWND")) return TRUE;
  if (a->kind != 'a' && (a->kind == 'f') != (inside(w, "Edit") != 0)) return TRUE;
  a->found = w;
  return FALSE;
}
static HWND dialog(HDESK desk, DWORD process, char kind) {
  struct ask a = {process, kind, 0};
  EnumDesktopWindows(desk, asks, (LPARAM)&a);
  return a.found;
}

static HDESK desktop;
static char last[80] = ""; /* what the user was asked for */
static DWORD WINAPI user(void *to) {
  const char *dir = to;
  char what[80], path[600], did[1000];
  SetThreadDesktop(desktop);
  for (;; Sleep(50)) {
    snprintf(path, sizeof path, "%s/do", dir);
    FILE *f = fopen(path, "rb");
    if (!f) continue;
    size_t n = fread(what, 1, sizeof what - 1, f);
    fclose(f);
    what[n] = 0;
    if (!n || !strcmp(what, last)) continue;
    strcpy(last, what);
    strcpy(did, "done");
    HWND main = window(desktop, "AlloyWindow", "Smoke");
    snprintf(path, sizeof path, "%s/files", dir);
    if (!strcmp(what, "above")) {
      if (!(GetWindowLongA(window(desktop, "AlloyWindow", "Second"), GWL_EXSTYLE) & WS_EX_TOPMOST)) strcpy(did, "not at all");
      else strcpy(did, "above");
    } else if (!strcmp(what, "signs") || !strcmp(what, "through") || !strcmp(what, "carry")) {
      const char *seen = getenv("DESK_REAL");
      strcpy(did, "nobody sees this desktop");
      if (seen) {
        char to[600];
        snprintf(to, sizeof to, "%s/%s.bmp", seen, what);
        strcpy(did, "done");
        Sleep(1000);
        RECT r;
        GetWindowRect(what[0] == 't' ? window(desktop, "AlloyWindow", "Second") : main, &r);
        if (what[0] == 'c') {
          int x = r.left + 200, y = r.top + 200;
          SetCursorPos(x, y);
          Sleep(200);
          mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
          for (int i = 0; i < 12; i++) { Sleep(80); mouse_event(MOUSEEVENTF_MOVE, 15, 8, 0, 0); }
          Sleep(400);
          screen(to);
          mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
        } else screen(to);
        if (what[0] == 't') {
          COLORREF c = GetPixel(GetDC(0), r.left + 200, r.top + 200);
          sprintf(did, "%d %d %d", GetRValue(c), GetGValue(c), GetBValue(c));
        }
      }
    } else if (!strcmp(what, "place")) {
      CreateDirectoryA(path, 0);
      put(path, "one.txt", "one\n");
      put(path, "two.dat", "two\n");
      strcpy(did, path);
    } else if (!strcmp(what, "open")) {
      with_ctrl(main, 'O');
    } else if (!strcmp(what, "paste")) {
      with_ctrl(main, 'A');
      with_ctrl(main, 'V');
    } else if (!strncmp(what, "close", 5)) {
      PostMessageA(window(desktop, "AlloyWindow", "Second"), WM_SYSCOMMAND, SC_CLOSE, 0);
    } else if (!strcmp(what, "pick") || !strncmp(what, "enter", 5) || !strncmp(what, "escape", 6)) {
      char kind = !strncmp(what, "escape", 6) ? 'a' : !strcmp(what, "enter2") ? 'm' : 'f';
      DWORD process = 0;
      GetWindowThreadProcessId(main, &process);
      for (int i = 0; i < 200 && !dialog(desktop, process, kind); i++) Sleep(50);
      Sleep(1200);
      HWND d;
      for (int i = 0; i < 5 && (d = dialog(desktop, process, kind)); i++) {
        if (kind == 'a') {
          PostMessageA(d, WM_SYSCOMMAND, SC_CLOSE, 0);
        } else if (kind == 'm') { /* Enter is for the button that has the focus */
          GUITHREADINFO g = {0};
          g.cbSize = sizeof g;
          GetGUIThreadInfo(GetWindowThreadProcessId(d, 0), &g);
          PostMessageA(g.hwndFocus ? g.hwndFocus : d, WM_KEYDOWN, VK_RETURN, 0x1c0001);
        } else {
          HWND name = GetDlgItem(d, 0x47c); /* cmb13, with the field for the name in it */
          name = name ? inside(name, "Edit") : 0;
          if (!strcmp(what, "pick")) SendMessageA(name ? name : inside(d, "Edit"), WM_SETTEXT, 0, (LPARAM)"one.txt");
          PostMessageA(d, WM_COMMAND, IDOK, (LPARAM)GetDlgItem(d, IDOK));
        }
        fprintf(stderr, "desk: %s, try %d, dialog %p\n", what, i + 1, (void *)d);
        fflush(stderr);
        int j = 0;
        while (IsWindow(d) && shown(d) && j++ < 40) Sleep(50);
        if (j <= 40) break;
      }
    } else if (!strcmp(what, "paste-elsewhere") || !strcmp(what, "copy-elsewhere")) {
      OpenClipboard(0);
      if (what[0] == 'p') {
        HANDLE h = GetClipboardData(CF_UNICODETEXT);
        WCHAR *t = h ? GlobalLock(h) : 0;
        did[0] = 0;
        if (t) { WideCharToMultiByte(CP_UTF8, 0, t, -1, did, sizeof did, 0, 0); GlobalUnlock(h); }
      } else {
        HGLOBAL m = GlobalAlloc(GMEM_MOVEABLE, 32);
        strcpy(GlobalLock(m), "from elsewhere");
        GlobalUnlock(m);
        EmptyClipboard();
        SetClipboardData(CF_TEXT, m);
      }
      CloseClipboard();
    } else if (!strcmp(what, "first")) { /* in a moment: an open menu holds up commands */
      put(dir, what, did);
      window(desktop, "#32768", 0);
      Sleep(300);
      PostMessageA(main, WM_KEYDOWN, VK_DOWN, 0x500001);
      Sleep(100);
      PostMessageA(main, WM_KEYDOWN, VK_RETURN, 0x1c0001);
      continue;
    } else strcpy(did, "the user cannot do that");
    put(dir, what, did);
  }
}

/* WebView2 shows nothing on a desktop like ours to a program with an administrator's rights (error 80070578), though it does on the usual one.
   So with those this starts itself again as a basic user, as `runas /trustlevel:0x20000` does, and gives back what that returns. */
static int again(void) {
  HANDLE own, basic;
  TOKEN_ELEVATION up = {0};
  DWORD size, code = 2;
  if (getenv("DESK_BASIC") || !OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &own)) return -1;
  GetTokenInformation(own, TokenElevation, &up, sizeof up, &size);
  CloseHandle(own);
  if (!up.TokenIsElevated) return -1;
  SAFER_LEVEL_HANDLE level;
  if (!SaferCreateLevel(SAFER_SCOPEID_USER, SAFER_LEVELID_NORMALUSER, SAFER_LEVEL_OPEN, &level, 0) || !SaferComputeTokenFromLevel(level, 0, &basic, 0, 0)) {
    fprintf(stderr, "desk: no basic user: error %lu\\n", GetLastError());
    return 2;
  }
  SaferCloseLevel(level);
  SetEnvironmentVariableA("DESK_BASIC", "1");
  STARTUPINFOA s = {0};
  PROCESS_INFORMATION p;
  s.cb = sizeof s;
  s.dwFlags = STARTF_USESTDHANDLES;
  s.hStdInput = GetStdHandle(STD_INPUT_HANDLE);
  s.hStdOutput = GetStdHandle(STD_OUTPUT_HANDLE);
  s.hStdError = GetStdHandle(STD_ERROR_HANDLE);
  if (!CreateProcessAsUserA(basic, 0, GetCommandLineA(), 0, 0, TRUE, 0, 0, 0, &s, &p)) {
    fprintf(stderr, "desk: does not start as a basic user: error %lu\\n", GetLastError());
    return 2;
  }
  WaitForSingleObject(p.hProcess, INFINITE);
  GetExitCodeProcess(p.hProcess, &code);
  return (int)code;
}

int main(int n, char **a) {
  if (n < 3) { fprintf(stderr, "desk <seconds> <program> [arguments]\n"); return 2; }
  int done = again();
  if (done >= 0) return done;
  SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
  char name[64], station[128] = "", line[32768] = "";
  snprintf(name, sizeof name, "alloy-%lu", GetCurrentProcessId());
  for (char *c = a[2]; *c; c++) if (*c == '/') *c = '\\'; /* CreateProcess wants it so */
  for (int i = 2; i < n; i++) {
    if (strlen(line) + strlen(a[i]) + 4 > sizeof line) return 2;
    strcat(line, i > 2 ? " \"" : "\"");
    strcat(line, a[i]);
    strcat(line, "\"");
  }
  HWINSTA own = getenv("DESK_STATION") ? CreateWindowStationA(0, 0, WINSTA_ALL_ACCESS, 0) : 0;
  DWORD size;
  if (!getenv("DESK_STATION")) {
    snprintf(station, sizeof station, "WinSta0");
  } else if (!own || !SetProcessWindowStation(own) || !GetUserObjectInformationA(own, UOI_NAME, station, sizeof station, &size)) {
    fprintf(stderr, "desk: no window station: error %lu\n", GetLastError());
    return 2;
  }
  if (getenv("DESK_REAL")) strcpy(name, "Default");
  HDESK desk = getenv("DESK_REAL") ? OpenDesktopA(name, 0, FALSE, GENERIC_ALL) : CreateDesktopA(name, 0, 0, 0, GENERIC_ALL, 0);
  if (!desk) { fprintf(stderr, "desk: no desktop: error %lu\n", GetLastError()); return 2; }
  strcat(station, "\\");
  strcat(station, name);
  HANDLE job = CreateJobObjectA(0, 0);
  JOBOBJECT_EXTENDED_LIMIT_INFORMATION limits = {0};
  limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
  SetInformationJobObject(job, JobObjectExtendedLimitInformation, &limits, sizeof limits);
  STARTUPINFOA s = {0};
  PROCESS_INFORMATION p;
  s.cb = sizeof s;
  s.lpDesktop = station;
  s.dwFlags = STARTF_USESTDHANDLES;
  s.hStdInput = GetStdHandle(STD_INPUT_HANDLE);
  s.hStdOutput = GetStdHandle(STD_OUTPUT_HANDLE);
  s.hStdError = GetStdHandle(STD_ERROR_HANDLE);
  if (!CreateProcessA(0, line, 0, 0, TRUE, CREATE_SUSPENDED, 0, 0, &s, &p)) { fprintf(stderr, "desk: %s does not start: error %lu\n", line, GetLastError()); return 2; }
  AssignProcessToJobObject(job, p.hProcess);
  ResumeThread(p.hThread);
  DWORD left = (DWORD)atoi(a[1]) * 1000, code = 124;
  if (getenv("DESK_USER")) { desktop = desk; CreateThread(0, 0, user, getenv("DESK_USER"), 0, 0); }
  const char *to = getenv("DESK_SHOT");
  if (to) {
    DWORD after = getenv("DESK_SHOT_AFTER") ? (DWORD)atoi(getenv("DESK_SHOT_AFTER")) : 3000;
    WaitForSingleObject(p.hProcess, after);
    SetThreadDesktop(desk);
    shot(desk, to);
    left = left > after ? left - after : 0;
  }
  ULONGLONG end = GetTickCount64() + left;
  if (WaitForSingleObject(p.hProcess, left) == WAIT_OBJECT_0) GetExitCodeProcess(p.hProcess, &code);
  else if (getenv("DESK_USER")) {
    fprintf(stderr, "desk: stopped after \"%s\"\n", last);
    char at[600];
    snprintf(at, sizeof at, "%s/stopped.bmp", getenv("DESK_REAL") ? getenv("DESK_REAL") : "");
    if (getenv("DESK_REAL")) screen(at);
  }
  /* An app that starts itself again has ended, and goes on as another process. */
  for (JOBOBJECT_BASIC_ACCOUNTING_INFORMATION all; code == 0 && GetTickCount64() < end; Sleep(50))
    if (!QueryInformationJobObject(job, JobObjectBasicAccountingInformation, &all, sizeof all, 0) || !all.ActiveProcesses) break;
  TerminateJobObject(job, 124);
  return (int)code;
}
