import $ from 'jquery';

import {
  EVENT_DECRYPT,
  EVENT_ENCRYPT,
  EVENT_FILE,
  EVENT_LOG,
  EVENT_NOTICE,
} from '../constants';

const $window = $(window);
const show = (text: string) => $window.trigger(EVENT_NOTICE, text);
const failed = (error: Error) => show(error.message);

$window.on(EVENT_LOG, (e, data) => void alloy.invoke('log', data));
$window.on(EVENT_ENCRYPT, (e, data) => void alloy.invoke('encrypt', data).catch(failed));
$window.on(EVENT_DECRYPT, (e, data) => void alloy.invoke('decrypt', data).catch(failed));

alloy.on('notice', show);
alloy.on('file', (path) => $window.trigger(EVENT_FILE, path));
