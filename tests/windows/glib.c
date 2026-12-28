/* What a test that is linked without `alloy build` needs of GLib on Windows (tool/win.ei has the same for an app). */
#include <stdlib.h>
#include <string.h>

void *g_malloc0(size_t size) { return calloc(size, 1); }
void g_free(void *at) { free(at); }
char *g_strndup(const char *from, size_t size) {
  char *to = calloc(size + 1, 1);
  return memcpy(to, from, size);
}
