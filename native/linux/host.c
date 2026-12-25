/* The Linux host: GTK 4 and WebKitGTK 6.0. The contract is native/alloy.h. */
#include "../alloy.h"

#include <gtk/gtk.h>
#include <pthread.h>
#include <string.h>
#include <webkit/webkit.h>

#include "bridge.h" /* js/bridge.js as kBridge, written by scripts/app.sh */

#define PAGE "alloy://app/"

/* A message from the page: queued until alloy_next takes it, then pending until alloy_reply. */
typedef struct Message {
  struct Message *next;
  uint64_t id;
  char *text;
  size_t len;
  WebKitScriptMessageReply *reply;
} Message;

static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t arrived = PTHREAD_COND_INITIALIZER;
static Message *first, *last, *pending;
static uint64_t last_id;
static int ended;
static GMainLoop *loop;

/* ---- on the main thread ---- */

static gboolean on_message(WebKitUserContentManager *manager, JSCValue *value, WebKitScriptMessageReply *reply, gpointer data) {
  Message *m = g_new0(Message, 1);
  m->text = jsc_value_to_string(value);
  m->len = strlen(m->text);
  m->reply = webkit_script_message_reply_ref(reply);
  pthread_mutex_lock(&lock);
  m->id = ++last_id;
  if (last) last->next = m;
  else first = m;
  last = m;
  pthread_cond_signal(&arrived);
  pthread_mutex_unlock(&lock);
  return TRUE;
}

/* The page and its frames stay on the app's own page: anything else would get the bridge too. */
static gboolean on_policy(WebKitWebView *view, WebKitPolicyDecision *decision, WebKitPolicyDecisionType type, gpointer data) {
  if (type == WEBKIT_POLICY_DECISION_TYPE_RESPONSE) return FALSE;
  WebKitNavigationAction *action = webkit_navigation_policy_decision_get_navigation_action(WEBKIT_NAVIGATION_POLICY_DECISION(decision));
  const char *uri = webkit_uri_request_get_uri(webkit_navigation_action_get_request(action));
  if (type == WEBKIT_POLICY_DECISION_TYPE_NAVIGATION_ACTION && g_str_has_prefix(uri, PAGE)) return FALSE;
  webkit_policy_decision_ignore(decision);
  return TRUE;
}

static gboolean on_close(GtkWindow *window, gpointer data) {
  g_main_loop_quit(loop);
  return FALSE;
}

typedef struct {
  char *title;
  GBytes *html;
  int width, height;
} Open;

static gboolean open_window(gpointer data) {
  Open *o = data;
  WebKitUserContentManager *manager = webkit_user_content_manager_new();
  WebKitUserScript *bridge = webkit_user_script_new(kBridge, WEBKIT_USER_CONTENT_INJECT_TOP_FRAME,
                                                    WEBKIT_USER_SCRIPT_INJECT_AT_DOCUMENT_START, NULL, NULL);
  g_signal_connect(manager, "script-message-with-reply-received::alloy", G_CALLBACK(on_message), NULL);
  webkit_user_content_manager_register_script_message_handler_with_reply(manager, "alloy", NULL);
  webkit_user_content_manager_add_script(manager, bridge);
  webkit_user_script_unref(bridge);

  GtkWidget *view = g_object_new(WEBKIT_TYPE_WEB_VIEW, "user-content-manager", manager, NULL);
  g_object_unref(manager);
  g_signal_connect(view, "decide-policy", G_CALLBACK(on_policy), NULL);
  if (g_getenv("ALLOY_CONSOLE")) webkit_settings_set_enable_write_console_messages_to_stdout(webkit_web_view_get_settings(WEBKIT_WEB_VIEW(view)), TRUE);

  GtkWidget *window = gtk_window_new();
  gtk_window_set_title(GTK_WINDOW(window), o->title);
  gtk_window_set_default_size(GTK_WINDOW(window), o->width, o->height);
  gtk_window_set_child(GTK_WINDOW(window), view);
  g_signal_connect(window, "close-request", G_CALLBACK(on_close), NULL);
  webkit_web_view_load_bytes(WEBKIT_WEB_VIEW(view), o->html, "text/html", "UTF-8", PAGE);
  gtk_window_present(GTK_WINDOW(window));

  g_free(o->title);
  g_bytes_unref(o->html);
  g_free(o);
  return G_SOURCE_REMOVE;
}

typedef struct {
  uint64_t id;
  int ok;
  char *text;
} Answer;

static gboolean send_answer(gpointer data) {
  Answer *a = data;
  pthread_mutex_lock(&lock);
  Message **at = &pending;
  while (*at && (*at)->id != a->id) at = &(*at)->next;
  Message *m = *at;
  if (m) *at = m->next;
  pthread_mutex_unlock(&lock);
  if (m) {
    if (a->ok) {
      JSCContext *context = jsc_context_new();
      JSCValue *value = jsc_value_new_string(context, a->text);
      webkit_script_message_reply_return_value(m->reply, value);
      g_object_unref(value);
      g_object_unref(context);
    } else {
      webkit_script_message_reply_return_error_message(m->reply, a->text);
    }
    webkit_script_message_reply_unref(m->reply);
    g_free(m->text);
    g_free(m);
  }
  g_free(a->text);
  g_free(a);
  return G_SOURCE_REMOVE;
}

static gboolean quit(gpointer data) {
  g_main_loop_quit(loop);
  return G_SOURCE_REMOVE;
}

/* ---- from Eider's threads ---- */

void alloy_open(const char *title, const uint8_t *html, uint64_t html_len, int32_t width, int32_t height) {
  Open *o = g_new0(Open, 1);
  o->title = g_strdup(title);
  o->html = g_bytes_new(html, html_len);
  o->width = width;
  o->height = height;
  g_idle_add(open_window, o);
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

/* With the lock held. */
static Message *find(uint64_t id) {
  Message *m = pending;
  while (m && m->id != id) m = m->next;
  return m;
}

uint64_t alloy_size(uint64_t id) {
  pthread_mutex_lock(&lock);
  Message *m = find(id);
  uint64_t len = m ? m->len : 0;
  pthread_mutex_unlock(&lock);
  return len;
}

void alloy_read(uint64_t id, uint8_t *out, uint64_t len) {
  pthread_mutex_lock(&lock);
  Message *m = find(id);
  if (m) memcpy(out, m->text, MIN(len, m->len));
  pthread_mutex_unlock(&lock);
}

void alloy_reply(uint64_t id, int32_t ok, const uint8_t *answer, uint64_t len) {
  Answer *a = g_new0(Answer, 1);
  a->id = id;
  a->ok = ok;
  a->text = g_strndup((const char *)answer, len);
  g_idle_add(send_answer, a);
}

void alloy_quit(void) { g_idle_add(quit, NULL); }

/* ---- the program ---- */

static void *run_app(void *arg) {
  eider_app_main();
  alloy_quit();
  return NULL;
}

int main(void) {
  if (!gtk_init_check()) {
    fprintf(stderr, "alloy: no display to open a window on\n");
    return 1;
  }
  loop = g_main_loop_new(NULL, FALSE);
  pthread_t app;
  if (pthread_create(&app, NULL, run_app, NULL) != 0) {
    fprintf(stderr, "alloy: cannot start the app's thread\n");
    return 1;
  }
  g_main_loop_run(loop);
  pthread_mutex_lock(&lock);
  ended = 1;
  pthread_cond_broadcast(&arrived);
  pthread_mutex_unlock(&lock);
  pthread_join(app, NULL);
  return 0;
}
