import type { Readable, Writable } from 'stream';

import type { PickedFile } from '../../alloy';

export const getSourceStream = (
  file: PickedFile,
  start?: number,
  end?: number,
): Readable => {
  return file.reader({ start, end });
};

export const getDestinationStream = (file: PickedFile): Writable => {
  return file.writer();
};
