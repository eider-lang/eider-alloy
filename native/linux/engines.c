/* Which engine a Linux system gets. Each is a shared library inside the program (scripts/app.sh), because
 * two versions of GTK cannot be in one process: only the one that is used gets loaded.
 *
 * An engine whose libraries are not installed does not load, and the next is tried. ALLOY_ENGINE=<name>
 * takes that one or none. ALLOY_ENGINE_LOG=1 says on stderr what was tried. */
#define _GNU_SOURCE
#include <dlfcn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <unistd.h>

#include "../engine.h"

typedef struct {
  const char *name;
  const unsigned char *start, *end;
} Library;

#include "engines.h" /* kLibraries: the engines in this program, the preferred first; by scripts/app.sh */

#define COUNT (sizeof kLibraries / sizeof *kLibraries)

/* The engine, or NULL and why in `why`. */
static const AlloyEngine *load(const Library *library, char *why, size_t size) {
  int fd = memfd_create(library->name, MFD_CLOEXEC);
  if (fd < 0) {
    snprintf(why, size, "no memory file for it");
    return NULL;
  }
  for (const unsigned char *at = library->start; at < library->end;) {
    ssize_t n = write(fd, at, library->end - at);
    if (n <= 0) {
      snprintf(why, size, "cannot unpack it");
      close(fd);
      return NULL;
    }
    at += n;
  }
  char path[64];
  snprintf(path, sizeof path, "/proc/self/fd/%d", fd);
  void *handle = dlopen(path, RTLD_NOW | RTLD_LOCAL);
  if (!handle) snprintf(why, size, "%s", dlerror());
  close(fd);
  if (!handle) return NULL;
  AlloyEngineEntry entry = (AlloyEngineEntry)dlsym(handle, ALLOY_ENGINE_SYMBOL);
  const AlloyEngine *engine = entry ? entry() : NULL;
  if (engine && engine->version == ALLOY_ENGINE_VERSION) return engine;
  snprintf(why, size, "it was built for another host");
  dlclose(handle);
  return NULL;
}

const AlloyEngine *alloy_choose_engine(void) {
  const char *only = getenv("ALLOY_ENGINE");
  int log = getenv("ALLOY_ENGINE_LOG") != NULL;
  char why[COUNT][512];
  int tried = 0;
  for (size_t i = 0; i < COUNT; i++) {
    why[i][0] = 0;
    if (only && *only && strcmp(only, kLibraries[i].name) != 0) continue;
    tried = 1;
    const AlloyEngine *engine = load(&kLibraries[i], why[i], sizeof why[i]);
    if (log) fprintf(stderr, "alloy: engine %s: %s\n", kLibraries[i].name, engine ? "used" : why[i]);
    if (engine) return engine;
  }
  if (tried) fprintf(stderr, "alloy: this system has no web engine for the app. Install WebKitGTK. Tried:\n");
  else fprintf(stderr, "alloy: ALLOY_ENGINE=%s is not in this app, which has:\n", only);
  for (size_t i = 0; i < COUNT; i++)
    if (!tried || why[i][0]) fprintf(stderr, "  %s%s%s\n", kLibraries[i].name, why[i][0] ? ": " : "", why[i]);
  return NULL;
}
