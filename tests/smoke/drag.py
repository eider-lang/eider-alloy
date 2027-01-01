# A small window to drag a file from: python3 drag.py <file>. Or what a dot of the screen is: python3 drag.py pixel <x> <y>.
# For the user of scripts/window.sh.
import sys
import gi
gi.require_version('Gdk', '3.0')
gi.require_version('Gtk', '3.0')
from gi.repository import Gdk, GLib, Gtk

if sys.argv[1] == 'pixel':
    dot = Gdk.pixbuf_get_from_window(Gdk.get_default_root_window(), int(sys.argv[2]), int(sys.argv[3]), 1, 1)
    print(*dot.get_pixels()[:3])
    sys.exit()
w = Gtk.Window(type=Gtk.WindowType.POPUP)
w.set_default_size(80, 80)
w.move(940, 680)
box = Gtk.EventBox()
box.add(Gtk.Label(label='file'))
box.drag_source_set(Gdk.ModifierType.BUTTON1_MASK, [], Gdk.DragAction.COPY)
box.drag_source_add_uri_targets()
box.connect('drag-data-get', lambda b, c, data, info, time: data.set_uris([GLib.filename_to_uri(sys.argv[1], None)]))
w.add(box)
w.show_all()
GLib.timeout_add_seconds(8, Gtk.main_quit)
Gtk.main()
