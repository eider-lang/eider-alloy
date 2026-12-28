/* A web server for the files of a directory, for scripts/updates.sh:  serve <directory>. It prints its port, and for each request a line on stderr. */
#include <winsock2.h>
#include <stdio.h>
#include <string.h>

int main(int n, char **a) {
  WSADATA w;
  struct sockaddr_in at = {0};
  int size = sizeof at;
  if (n != 2 || WSAStartup(0x202, &w)) return 2;
  SOCKET s = socket(AF_INET, SOCK_STREAM, 0);
  at.sin_family = AF_INET;
  at.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
  if (bind(s, (struct sockaddr *)&at, sizeof at) || listen(s, 16) || getsockname(s, (struct sockaddr *)&at, &size)) return 2;
  printf("%d\n", ntohs(at.sin_port));
  fflush(stdout);
  for (;;) {
    static char b[65536];
    char path[1200], name[1000] = "";
    int got = 0, r;
    SOCKET c = accept(s, 0, 0);
    while (got < 8000 && (r = recv(c, b + got, 8000 - got, 0)) > 0) {
      b[got += r] = 0;
      if (strstr(b, "\r\n\r\n")) break;
    }
    if (got > 0 && sscanf(b, "GET /%999[^ ?]", name) == 1 && !strstr(name, "..") && !strchr(name, ':')) {
      fprintf(stderr, "GET /%s\n", name);
      fflush(stderr);
      snprintf(path, sizeof path, "%s/%s", a[1], name);
      FILE *f = fopen(path, "rb");
      long all = 0;
      if (f) { fseek(f, 0, SEEK_END); all = ftell(f); rewind(f); }
      r = snprintf(b, sizeof b, "HTTP/1.1 %s\r\nContent-Length: %ld\r\nConnection: close\r\n\r\n", f ? "200 OK" : "404 Not Found", all);
      send(c, b, r, 0);
      while (f && (r = (int)fread(b, 1, sizeof b, f)) > 0) if (send(c, b, r, 0) <= 0) break;
      if (f) fclose(f);
    }
    shutdown(c, SD_SEND);
    while (recv(c, b, sizeof b, 0) > 0) {}
    closesocket(c);
  }
}
