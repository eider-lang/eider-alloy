#!/usr/bin/python3
"""A desktop for scripts/system.sh: the services that an app asks over D-Bus, and a user of them. On one bus, which is also the
system's for the test. `test.desk` is what the test tells it to do."""
import os, signal, subprocess, sys
from gi.repository import Gio, GLib

bus = Gio.bus_get_sync(Gio.BusType.SESSION)
V = GLib.Variant
said = []  # what the app has asked for
item = None


def xml(name, methods, props=''):
    out = ''
    for m, (a, b) in methods.items():
        out += f"<method name='{m}'>" + ''.join(f"<arg type='{t}' direction='in'/>" for t in a) + ''.join(f"<arg type='{t}' direction='out'/>" for t in b) + '</method>'
    return Gio.DBusNodeInfo.new_for_xml(f"<node><interface name='{name}'>{out}{props}</interface></node>").interfaces[0]


def offer(name, path, interface, methods, answer, props=None):
    p = ''.join(f"<property name='{k}' type='{v.get_type_string()}' access='read'/>" for k, v in (props or {}).items())

    def call(conn, sender, path, iface, method, args, inv):
        try:
            inv.return_value(answer(method, args.unpack(), sender))
        except Exception as e:
            inv.return_dbus_error('test.Error', repr(e))
    bus.register_object(path, xml(interface, methods, p), call, lambda c, s, p, i, k: props[k], None)
    Gio.bus_own_name_on_connection(bus, name, 0, None, None)


def signal_(path, iface, member, args):
    bus.emit_signal(None, path, iface, member, args)
    return False


def notify(method, args, sender):
    said.append(f'{method} {args}')
    if method == 'Notify':
        GLib.timeout_add(100, signal_, '/org/freedesktop/Notifications', 'org.freedesktop.Notifications', 'ActionInvoked', V('(us)', (7, args[5][2])))
        return V('(u)', (7,))


offer('org.freedesktop.Notifications', '/org/freedesktop/Notifications', 'org.freedesktop.Notifications',
      {'Notify': (['s', 'u', 's', 's', 's', 'as', 'a{sv}', 'i'], ['u']), 'CloseNotification': (['u'], [])}, notify)


def portal(method, args, sender):
    return V('(v)', (V('v', {'color-scheme': V('u', 2), 'accent-color': V('(ddd)', (0.2, 0.5, 1.0)), 'contrast': V('u', 1), 'reduced-motion': V('u', 1)}[args[1]]),))


offer('org.freedesktop.portal.Desktop', '/org/freedesktop/portal/desktop', 'org.freedesktop.portal.Settings', {'Read': (['s', 's'], ['v'])}, portal)

bound = []


def shortcuts(method, args, sender):
    if method == 'CreateSession':
        path = '/org/freedesktop/portal/desktop/request/x/' + args[0]['handle_token']
        GLib.timeout_add(100, signal_, path, 'org.freedesktop.portal.Request', 'Response', V('(ua{sv})', (0, {'session_handle': V('s', '/session/' + args[0]['session_handle_token'])})))
        return V('(o)', (path,))
    bound.append(f'{method} {args}')
    return V('(o)', ('/org/freedesktop/portal/desktop/request/x/bind',)) if method == 'BindShortcuts' else None


offer('org.freedesktop.portal.Desktop', '/org/freedesktop/portal/desktop', 'org.freedesktop.portal.GlobalShortcuts',
      {'CreateSession': (['a{sv}'], ['o']), 'BindShortcuts': (['o', 'a(sa{sv})', 's', 'a{sv}'], ['o'])}, shortcuts, {'version': V('u', 1)})
offer('org.freedesktop.portal.Desktop', '/org/freedesktop/portal/desktop', 'org.freedesktop.host.portal.Registry', {'Register': (['s', 'a{sv}'], [])}, shortcuts)


def note(back):
    def f(method, args, sender):
        said.append(f'{method} {args}')
        return back(method)
    return f


offer('org.freedesktop.FileManager1', '/org/freedesktop/FileManager1', 'org.freedesktop.FileManager1', {'ShowItems': (['as', 's'], [])}, note(lambda m: None))
offer('org.freedesktop.ScreenSaver', '/org/freedesktop/ScreenSaver', 'org.freedesktop.ScreenSaver',
      {'Inhibit': (['s', 's'], ['u']), 'UnInhibit': (['u'], [])}, note(lambda m: V('(u)', (5,)) if m == 'Inhibit' else None))
offer('org.freedesktop.UPower', '/org/freedesktop/UPower/devices/DisplayDevice', 'org.freedesktop.UPower.Device', {}, None,
      {'IsPresent': V('b', True), 'Percentage': V('d', 73.6), 'State': V('u', 2)})
offer('org.freedesktop.login1', '/org/freedesktop/login1', 'org.freedesktop.login1.Manager', {}, None)


def watch(method, args, sender):
    global item
    item = sender
    return None


def tray():
    offer('org.kde.StatusNotifierWatcher', '/StatusNotifierWatcher', 'org.kde.StatusNotifierWatcher', {'RegisterStatusNotifierItem': (['s'], [])}, watch,
          {'IsStatusNotifierHostRegistered': V('b', True)})


def ask(path, iface, member, args, then):
    def done(c, r):
        try:
            then(c.call_finish(r).unpack())
        except GLib.Error as e:
            then(e.message)
    bus.call(item, path, iface, member, args, None, 0, 5000, None, done)


def processes(app):
    """The page's processes of `app`, however deep in a sandbox."""
    parent, name = {}, {}
    for p in filter(str.isdigit, os.listdir('/proc')):
        try:
            text = open(f'/proc/{p}/stat').read()
        except OSError:
            continue
        if text[text.rindex(')') + 2] == 'Z':
            continue  # that of before a restart, which had the same parent
        name[int(p)] = text[text.index('(') + 1:text.rindex(')')]
        parent[int(p)] = int(text[text.rindex(')') + 2:].split()[1])
    out = []
    for p in name:
        at = p
        while at in parent and at != app:
            at = parent[at]
        if at == app and name[p].startswith('WebKitWebPro'):
            out.append(p)
    return out


def desk(conn, sender, path, iface, method, args, inv):
    words = args.unpack()[0]
    what = words[0]
    reply = lambda x: inv.return_value(V('(s)', (str(x),)))
    pid = bus.call_sync('org.freedesktop.DBus', '/', 'org.freedesktop.DBus', 'GetConnectionUnixProcessID', V('(s)', (sender,)), None, 0, -1, None).unpack()[0]
    if what == 'said':
        reply('; '.join(said))
        said.clear()
    elif what == 'dark':
        signal_('/org/freedesktop/portal/desktop', 'org.freedesktop.portal.Settings', 'SettingChanged', V('(ssv)', ('org.freedesktop.appearance', 'color-scheme', V('u', 1))))
        reply('')
    elif what == 'shortcuts':
        reply('; '.join(bound))
    elif what == 'press':
        signal_('/org/freedesktop/portal/desktop', 'org.freedesktop.portal.GlobalShortcuts', 'Activated', V('(osta{sv})', ('/session/alloy', 'note', 0, {})))
        reply('')
    elif what == 'sleep':
        for on in (True, False):
            signal_('/org/freedesktop/login1', 'org.freedesktop.login1.Manager', 'PrepareForSleep', V('(b)', (on,)))
        reply('')
    elif what == 'lock':
        signal_('/org/freedesktop/ScreenSaver', 'org.freedesktop.ScreenSaver', 'ActiveChanged', V('(b)', (True,)))
        reply('')
    elif what == 'tray':
        tray()
        reply('')
    elif what == 'dock':
        Gio.bus_own_name_on_connection(bus, 'com.canonical.Unity', 0, None, None)
        reply('')
    elif what == 'item':
        ask('/StatusNotifierItem', 'org.freedesktop.DBus.Properties', 'GetAll', V('(s)', ('org.kde.StatusNotifierItem',)), lambda r: reply(sorted(r[0].items()) if isinstance(r, tuple) else r))
    elif what == 'layout':
        ask('/MenuBar', 'com.canonical.dbusmenu', 'GetLayout', V('(iias)', (0, -1, [])), reply)
    elif what == 'group':
        ask('/MenuBar', 'com.canonical.dbusmenu', 'GetGroupProperties', V('(aias)', ([1], [])), reply)
    elif what == 'click':
        ask('/MenuBar', 'com.canonical.dbusmenu', 'Event', V('(isvu)', (int(words[1]), 'clicked', V('i', 0), 0)), reply)
    elif what == 'activate':
        ask('/StatusNotifierItem', 'org.kde.StatusNotifierItem', 'Activate', V('(ii)', (0, 0)), reply)
    elif what == 'start':  # the app a second time, from a directory with a file
        p = subprocess.Popen([os.readlink(f'/proc/{pid}/exe'), *words[2:]], cwd=words[1], stdout=subprocess.PIPE)
        GLib.child_watch_add(0, p.pid, lambda pid, status: reply(status))
    elif what == 'crash':
        all_ = processes(pid)
        for p in all_:
            os.kill(p, signal.SIGKILL)
        reply(len(all_))
    elif what == 'end':
        reply('')
        GLib.timeout_add(100, lambda: os.kill(pid, signal.SIGTERM))


bus.signal_subscribe(None, 'com.canonical.Unity.LauncherEntry', 'Update', None, None, 0, lambda c, sender, path, i, member, args: said.append(f'{member} {args}'))
bus.register_object('/test/desk', xml('test.desk', {'Do': (['as'], ['s'])}), desk, None, None)
Gio.bus_own_name_on_connection(bus, 'test.desk', 0, None, None)
GLib.MainLoop().run()
