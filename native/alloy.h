/* What host.ei calls, implemented by native/host.c on top of a rendering engine (native/engine.h).
 *
 * Threads. native main() owns the process's main thread, where AppKit, GTK and WebView2 want their UI,
 * and runs the Eider app on a thread of its own. Every function here may be called from any thread;
 * the ones that touch the UI post their work to the main thread and return at once.
 *
 * Byte lists arrive as a pointer and a length, valid only during the call. */
#ifndef ALLOY_H
#define ALLOY_H
#include <stdbool.h>
#include <stdint.h>

/* The app: `export fn app_main()` of the program. */
void eider_app_main(void);

/* A window on alloy://app/, whose files alloy_next then asks for. In a development build (ALLOY_DEV) the
 * environment's ALLOY_DEV_URL, a dev server, takes its place. */
void alloy_open(const char *title, int32_t width, int32_t height);

/* Waits for a call from the page or a request for a file. Its id, or 0 when the app has ended. */
uint64_t alloy_next(void);
bool alloy_is_file(uint64_t id);

/* The text of a call, or the path of a file. */
uint64_t alloy_size(uint64_t id);
void alloy_read(uint64_t id, uint8_t *out, uint64_t len);

/* Answers call `id`, once: with a value (ok = 1) or an error (ok = 0), both UTF-8. */
void alloy_reply(uint64_t id, int32_t ok, const uint8_t *answer, uint64_t len);

/* Answers file `id`, once: `kind` is its content type, `policy` its Content-Security-Policy. */
void alloy_serve(uint64_t id, int32_t status, const char *kind, const uint8_t *policy, uint64_t policy_len,
                 const uint8_t *body, uint64_t len);

void alloy_quit(void);

#endif
