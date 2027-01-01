import $ from 'jquery';

import {
  EVENT_DECRYPT,
  EVENT_ENCRYPT,
  EVENT_FILE,
  EVENT_LOG,
  EVENT_NOTICE,
} from '../constants';

$(() => {
  const $window = $(window);
  const $areaChoices = $('#area_choices');
  const $areaDrag = $('#area_drag');
  const $filePath = $('#file_path');
  const $fieldNotice = $('.notice');
  const $btnChoice = $('.btn--choice');
  const $btnReset = $('#choice_reset');
  const $btnEncrypt = $('#btn_encrypt');
  const $btnDecrypt = $('#btn_decrypt');
  const $fieldPassphrase = $('#passphrase');

  $btnChoice.on('click', (e) => {
    const $that = $(e.target);
    $areaChoices.hide();
    $areaDrag.show();
    $btnReset.show();
    $fieldPassphrase.show();
    if ($that.attr('id') === 'choice_encrypt') {
      $window.trigger(EVENT_LOG, {
        message: 'choice_encrypt',
      });
      $btnEncrypt.show();
      $btnDecrypt.hide();
    } else {
      $window.trigger(EVENT_LOG, {
        message: 'choice_decrypt',
      });
      $btnEncrypt.hide();
      $btnDecrypt.show();
    }
  });

  $btnReset.on('click', () => {
    $areaChoices.show();
    $areaDrag.hide();
    $btnReset.hide();
    $btnEncrypt.hide();
    $btnDecrypt.hide();
    $fieldNotice.empty();
    $filePath.empty();
    $fieldPassphrase.val('').hide();
    $window.trigger(EVENT_LOG, {
      message: 'choice_reset',
    });
  });

  // The backend has the file: the page gets its path to show it.
  $window.on(EVENT_FILE, (e, path: string) => {
    $fieldNotice.empty();
    $filePath.text(path);
    $window.trigger(EVENT_LOG, {
      message: 'drag_drop',
      filePath: path,
    });
  });

  $btnEncrypt.on('click', () => {
    const passphrase = $fieldPassphrase.val();
    if (passphrase) {
      $window.trigger(EVENT_ENCRYPT, {
        passphrase,
      });
    } else {
      $fieldNotice.html('Passphrase is required');
    }
  });

  $btnDecrypt.on('click', () => {
    const passphrase = $fieldPassphrase.val();
    if (passphrase) {
      $window.trigger(EVENT_DECRYPT, {
        passphrase,
      });
    } else {
      $fieldNotice.html('Passphrase is required');
    }
  });

  $window.on(EVENT_NOTICE, (e, data) => {
    $fieldNotice.text(data);
  });
});
