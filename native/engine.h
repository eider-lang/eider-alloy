/* What shows the page: the contract between the host (native/host.c) and a rendering engine.
 *
 * An app can carry several engines. When it starts, the host takes the first that this system can
 * load (native/linux/engines.c) and uses only that one, for the life of the process. Apps do not see which.
 *
 * The host knows nothing of any toolkit; an engine knows nothing of Eider. */
#ifndef ALLOY_ENGINE_H
#define ALLOY_ENGINE_H
#include <stdint.h>

/* Changes with this file: a host refuses an engine that was built for another. */
#define ALLOY_ENGINE_VERSION 3

typedef struct {
  /* The page has sent a message. `reply` is the engine's, and comes back once in `answer`, or never when
   * the app ends first. The text is copied. From the UI thread. */
  void (*message)(const char *text, uint64_t len, void *reply);

  /* The page wants the file at `path` of alloy://app/ (percent-encoded). `request` comes back in `serve`. */
  void (*request)(const char *path, void *request);
} AlloyHost;

typedef struct {
  uint32_t version;
  const char *name;

  /* On the main thread. `start` gives NULL, or why it cannot open windows. `run` returns after `quit`,
   * or when the last window has closed. */
  const char *(*start)(const AlloyHost *host);
  void (*run)(void);

  /* From any thread: these copy what they are given, hand it to the main thread and return at once. */
  /* `url` is the page to begin with. The window stays on its origin, and only there is the bridge. */
  void (*open)(const char *title, const char *url, int32_t width, int32_t height);
  void (*answer)(void *reply, int32_t ok, const uint8_t *text, uint64_t len);
  /* `kind` and `policy` are the headers Content-Type and Content-Security-Policy; the engine must enforce both. */
  void (*serve)(void *request, int32_t status, const char *kind, const char *policy, const uint8_t *body, uint64_t len);
  void (*quit)(void);
} AlloyEngine;

/* What an engine's library exports. */
#define ALLOY_ENGINE_SYMBOL "alloy_engine"
typedef const AlloyEngine *(*AlloyEngineEntry)(void);

/* The engine for this system, loaded, or NULL after saying on stderr what is missing. Each platform has one. */
const AlloyEngine *alloy_choose_engine(void);

#endif
