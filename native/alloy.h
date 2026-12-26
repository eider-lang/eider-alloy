/* What host.ei calls, implemented by native/host.c on top of a rendering engine (native/engine.h).
 *
 * Threads. native main() owns the process's main thread, where AppKit, GTK and WebView2 want their UI,
 * and runs the Eider app on a thread of its own. Every function here may be called from any thread;
 * the ones that touch the UI post their work to the main thread and return at once.
 *
 * Byte lists arrive as a pointer and a length, valid only during the call. */
#ifndef ALLOY_H
#define ALLOY_H
#include <stdint.h>

/* The app: `export fn app_main()` of the program. */
void eider_app_main(void);

void alloy_open(const char *title, const uint8_t *html, uint64_t html_len, int32_t width, int32_t height);

/* Waits for a message from the page. Its id, or 0 when the app has ended. */
uint64_t alloy_next(void);
uint64_t alloy_size(uint64_t id);
void alloy_read(uint64_t id, uint8_t *out, uint64_t len);

/* Answers message `id`, once: with a value (ok = 1) or an error (ok = 0), both UTF-8. */
void alloy_reply(uint64_t id, int32_t ok, const uint8_t *answer, uint64_t len);

void alloy_quit(void);

#endif
