import { dirname } from 'node:path';

import {
  EVENT_DESTINATION_STREAM_FINISH,
  EVENT_NOTICE,
  EVENT_SOURCE_STREAM_PROGRESS,
} from '../src/constants';
import { backend, dialog, event, type PickedFile, refuse, windows } from './alloy';
import Crypto from './business-logic/Crypto';

const notice = event<string>();
const file = event<string>();
let source: PickedFile | undefined;

windows.onDrop(({ files }) => {
  if (!files[0]) return;
  source = files[0];
  return file.emit(source.path);
});

const handleMode = async (mode: 'encrypt' | 'decrypt', passphrase: string) => {
  if (!source) throw refuse('Drag a file here first');
  const destination = await dialog.save({
    title: 'Save',
    folder: dirname(source.path),
    name:
      mode === 'encrypt' ? `${source.name}.enc` : source.name.replace('.enc', ''),
  });
  if (!destination) return;
  const crypto = new Crypto(source, destination, passphrase);
  const verb = mode === 'encrypt' ? 'Encrypting' : 'Decrypting';
  crypto.on(EVENT_NOTICE, (data) => notice.emit(data));
  crypto.on(EVENT_SOURCE_STREAM_PROGRESS, (progress) =>
    notice.emit(`${verb}...${progress}%`),
  );
  crypto.on(EVENT_DESTINATION_STREAM_FINISH, () =>
    notice.emit(`Done! File has been saved to: ${destination.path}`),
  );
  await crypto[mode]();
};

export default backend({
  commands: {
    encrypt: ({ passphrase }: { passphrase: string }) =>
      handleMode('encrypt', passphrase),
    decrypt: ({ passphrase }: { passphrase: string }) =>
      handleMode('decrypt', passphrase),
    log: (what: { message: string; filePath?: string }) => console.log(what),
  },
  events: { notice, file },
});
