/* The host: main, the thread of the Eider app, and the queue between that and the page. It implements
 * native/alloy.h on top of whichever engine native/engine.h gives it. POSIX threads; no toolkit. */
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "alloy.h"
#include "engine.h"

/* A message from the page: queued until alloy_next takes it, then pending until alloy_reply. */
typedef struct Message {
  struct Message *next;
  uint64_t id;
  void *reply;
  bool file;
  uint64_t len;
  char text[];
} Message;

static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t arrived = PTHREAD_COND_INITIALIZER;
static Message *first, *last, *pending;
static uint64_t last_id;
static int ended;
static const AlloyEngine *engine;

static void add(bool file, const char *text, uint64_t len, void *reply) {
  Message *m = malloc(sizeof *m + len);
  if (!m) abort();
  m->next = NULL;
  m->reply = reply;
  m->file = file;
  m->len = len;
  memcpy(m->text, text, len);
  pthread_mutex_lock(&lock);
  m->id = ++last_id;
  if (last) last->next = m;
  else first = m;
  last = m;
  pthread_cond_signal(&arrived);
  pthread_mutex_unlock(&lock);
}

static void on_message(const char *text, uint64_t len, void *reply) { add(false, text, len, reply); }

static void on_request(const char *path, void *request) { add(true, path, strlen(path), request); }

/* Where the pending message `id` hangs, or the end of the list. With the lock held. */
static Message **find(uint64_t id) {
  Message **at = &pending;
  while (*at && (*at)->id != id) at = &(*at)->next;
  return at;
}

void alloy_open(const char *title, int32_t width, int32_t height) {
  const char *url = "alloy://app/";
#ifdef ALLOY_DEV
  const char *dev = getenv("ALLOY_DEV_URL");
  if (dev && *dev) url = dev;
#endif
  engine->open(title, url, width, height);
}

uint64_t alloy_next(void) {
  pthread_mutex_lock(&lock);
  while (!first && !ended) pthread_cond_wait(&arrived, &lock);
  uint64_t id = 0;
  if (!ended) {
    Message *m = first;
    first = m->next;
    if (!first) last = NULL;
    m->next = pending;
    pending = m;
    id = m->id;
  }
  pthread_mutex_unlock(&lock);
  return id;
}

bool alloy_is_file(uint64_t id) {
  pthread_mutex_lock(&lock);
  Message *m = *find(id);
  bool file = m && m->file;
  pthread_mutex_unlock(&lock);
  return file;
}

uint64_t alloy_size(uint64_t id) {
  pthread_mutex_lock(&lock);
  Message *m = *find(id);
  uint64_t len = m ? m->len : 0;
  pthread_mutex_unlock(&lock);
  return len;
}

void alloy_read(uint64_t id, uint8_t *out, uint64_t len) {
  pthread_mutex_lock(&lock);
  Message *m = *find(id);
  if (m) memcpy(out, m->text, len < m->len ? len : m->len);
  pthread_mutex_unlock(&lock);
}

/* Takes the pending message `id` out of the list, if it is of that kind. */
static Message *take(uint64_t id, bool file) {
  pthread_mutex_lock(&lock);
  Message **at = find(id);
  Message *m = *at;
  if (m && m->file == file) *at = m->next;
  else m = NULL;
  pthread_mutex_unlock(&lock);
  return m;
}

void alloy_serve(uint64_t id, int32_t status, const char *kind, const uint8_t *policy, uint64_t policy_len,
                 const uint8_t *body, uint64_t len) {
  Message *m = take(id, true);
  if (!m) return;
  char *text = malloc(policy_len + 1);
  if (!text) abort();
  memcpy(text, policy, policy_len);
  text[policy_len] = 0;
  engine->serve(m->reply, status, kind, text, body, len);
  free(text);
  free(m);
}

void alloy_reply(uint64_t id, int32_t ok, const uint8_t *answer, uint64_t len) {
  Message *m = take(id, false);
  if (!m) return;
  engine->answer(m->reply, ok, answer, len);
  free(m);
}

void alloy_quit(void) { engine->quit(); }

static void *run_app(void *arg) {
  (void)arg;
  eider_app_main();
  engine->quit();
  return NULL;
}

int main(void) {
  static const AlloyHost host = {on_message, on_request};
  engine = alloy_choose_engine();
  if (!engine) return 1;
  const char *why = engine->start(&host);
  if (why) {
    fprintf(stderr, "alloy: %s: %s\n", engine->name, why);
    return 1;
  }
  pthread_t app;
  if (pthread_create(&app, NULL, run_app, NULL) != 0) {
    fprintf(stderr, "alloy: cannot start the app's thread\n");
    return 1;
  }
  engine->run();
  pthread_mutex_lock(&lock);
  ended = 1;
  pthread_cond_broadcast(&arrived);
  pthread_mutex_unlock(&lock);
  pthread_join(app, NULL);
  return 0;
}
