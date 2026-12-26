/* WebKitGTK as an engine (native/engine.h). One source for its two interfaces, built once for each:
 *
 *   webkitgtk-6.0    GTK 4: preferred
 *   webkit2gtk-4.1   GTK 3: for systems that have only this
 */
#include <gtk/gtk.h>
#include <string.h>
#if GTK_CHECK_VERSION(4, 0, 0)
#include <webkit/webkit.h>
#define NAME "webkitgtk-6.0"
#else
#include <webkit2/webkit2.h>
#define NAME "webkit2gtk-4.1"
#endif

#include "../engine.h"
#include "bridge.h" /* js/bridge.js as kBridge, written by scripts/app.sh */

static const AlloyHost *host;
static GMainLoop *loop;
static char *origin; /* of the app's page, with a slash at the end */

/* ---- on the main thread ---- */

static gboolean on_message(WebKitUserContentManager *manager, JSCValue *value, WebKitScriptMessageReply *reply, gpointer data) {
  char *text = jsc_value_to_string(value);
  host->message(text, strlen(text), webkit_script_message_reply_ref(reply));
  g_free(text);
  return TRUE;
}

static void on_request(WebKitURISchemeRequest *request, gpointer data) {
  host->request(webkit_uri_scheme_request_get_path(request), g_object_ref(request));
}

/* The page and its frames stay on the app's own page: anything else would get the bridge too. */
static gboolean on_policy(WebKitWebView *view, WebKitPolicyDecision *decision, WebKitPolicyDecisionType type, gpointer data) {
  if (type == WEBKIT_POLICY_DECISION_TYPE_RESPONSE) return FALSE;
  WebKitNavigationAction *action = webkit_navigation_policy_decision_get_navigation_action(WEBKIT_NAVIGATION_POLICY_DECISION(decision));
  const char *uri = webkit_uri_request_get_uri(webkit_navigation_action_get_request(action));
  if (type == WEBKIT_POLICY_DECISION_TYPE_NAVIGATION_ACTION && g_str_has_prefix(uri, origin)) return FALSE;
  webkit_policy_decision_ignore(decision);
  return TRUE;
}

#if GTK_CHECK_VERSION(4, 0, 0)
static gboolean on_close(GtkWindow *window, gpointer data) {
#else
static gboolean on_close(GtkWidget *window, GdkEvent *event, gpointer data) {
#endif
  g_main_loop_quit(loop);
  return FALSE;
}

typedef struct {
  char *title;
  char *url;
  int width, height;
} Open;

static gboolean open_window(gpointer data) {
  Open *o = data;
  const char *path = strchr(strstr(o->url, "://") ? strstr(o->url, "://") + 3 : o->url, '/');
  g_free(origin);
  origin = path ? g_strndup(o->url, path + 1 - o->url) : g_strconcat(o->url, "/", NULL);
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

#if GTK_CHECK_VERSION(4, 0, 0)
  GtkWidget *window = gtk_window_new();
  gtk_window_set_child(GTK_WINDOW(window), view);
  g_signal_connect(window, "close-request", G_CALLBACK(on_close), NULL);
#else
  GtkWidget *window = gtk_window_new(GTK_WINDOW_TOPLEVEL);
  gtk_container_add(GTK_CONTAINER(window), view);
  g_signal_connect(window, "delete-event", G_CALLBACK(on_close), NULL);
  gtk_widget_show(view);
#endif
  gtk_window_set_title(GTK_WINDOW(window), o->title);
  gtk_window_set_default_size(GTK_WINDOW(window), o->width, o->height);
  webkit_web_view_load_uri(WEBKIT_WEB_VIEW(view), o->url);
  gtk_window_present(GTK_WINDOW(window));

  g_free(o->title);
  g_free(o->url);
  g_free(o);
  return G_SOURCE_REMOVE;
}

typedef struct {
  WebKitScriptMessageReply *reply;
  int ok;
  char *text;
} Answer;

static gboolean send_answer(gpointer data) {
  Answer *a = data;
  if (a->ok) {
    JSCContext *context = jsc_context_new();
    JSCValue *value = jsc_value_new_string(context, a->text);
    webkit_script_message_reply_return_value(a->reply, value);
    g_object_unref(value);
    g_object_unref(context);
  } else {
    webkit_script_message_reply_return_error_message(a->reply, a->text);
  }
  webkit_script_message_reply_unref(a->reply);
  g_free(a->text);
  g_free(a);
  return G_SOURCE_REMOVE;
}

typedef struct {
  WebKitURISchemeRequest *request;
  int status;
  char *kind;
  char *policy;
  GBytes *body;
} File;

static gboolean send_file(gpointer data) {
  File *f = data;
  GInputStream *stream = g_memory_input_stream_new_from_bytes(f->body);
  WebKitURISchemeResponse *response = webkit_uri_scheme_response_new(stream, g_bytes_get_size(f->body));
  webkit_uri_scheme_response_set_status(response, f->status, NULL);
  webkit_uri_scheme_response_set_content_type(response, f->kind);
  SoupMessageHeaders *headers = soup_message_headers_new(SOUP_MESSAGE_HEADERS_RESPONSE);
  soup_message_headers_append(headers, "Content-Security-Policy", f->policy);
  webkit_uri_scheme_response_set_http_headers(response, headers); /* takes them */
  webkit_uri_scheme_request_finish_with_response(f->request, response);
  g_object_unref(response);
  g_object_unref(stream);
  g_object_unref(f->request);
  g_bytes_unref(f->body);
  g_free(f->kind);
  g_free(f->policy);
  g_free(f);
  return G_SOURCE_REMOVE;
}

static gboolean end(gpointer data) {
  g_main_loop_quit(loop);
  return G_SOURCE_REMOVE;
}

static const char *start(const AlloyHost *h) {
  host = h;
#if GTK_CHECK_VERSION(4, 0, 0)
  if (!gtk_init_check()) return "no display to open a window on";
#else
  if (!gtk_init_check(NULL, NULL)) return "no display to open a window on";
#endif
  loop = g_main_loop_new(NULL, FALSE);
  WebKitWebContext *context = webkit_web_context_get_default();
  webkit_web_context_register_uri_scheme(context, "alloy", on_request, NULL, NULL);
  /* As https is: module scripts, crypto.subtle and the like need it. */
  webkit_security_manager_register_uri_scheme_as_secure(webkit_web_context_get_security_manager(context), "alloy");
  webkit_security_manager_register_uri_scheme_as_cors_enabled(webkit_web_context_get_security_manager(context), "alloy");
  return NULL;
}

static void run(void) { g_main_loop_run(loop); }

/* ---- from any thread ---- */

static void open_(const char *title, const char *url, int32_t width, int32_t height) {
  Open *o = g_new0(Open, 1);
  o->title = g_strdup(title);
  o->url = g_strdup(url);
  o->width = width;
  o->height = height;
  g_idle_add(open_window, o);
}

static void answer(void *reply, int32_t ok, const uint8_t *text, uint64_t len) {
  Answer *a = g_new0(Answer, 1);
  a->reply = reply;
  a->ok = ok;
  a->text = g_strndup((const char *)text, len);
  g_idle_add(send_answer, a);
}

static void serve(void *request, int32_t status, const char *kind, const char *policy, const uint8_t *body, uint64_t len) {
  File *f = g_new0(File, 1);
  f->request = request;
  f->status = status;
  f->kind = g_strdup(kind);
  f->policy = g_strdup(policy);
  f->body = g_bytes_new(body, len);
  g_idle_add(send_file, f);
}

static void quit(void) { g_idle_add(end, NULL); }

__attribute__((visibility("default"))) const AlloyEngine *alloy_engine(void) {
  static const AlloyEngine engine = {ALLOY_ENGINE_VERSION, NAME, start, run, open_, answer, serve, quit};
  return &engine;
}
