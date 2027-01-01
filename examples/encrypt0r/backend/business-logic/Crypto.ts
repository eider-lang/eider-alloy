import { EventEmitter } from 'events';
import { pipeline, type Readable, type Writable } from 'stream';

import {
  EVENT_DESTINATION_STREAM_FINISH,
  EVENT_NOTICE,
  EVENT_SOURCE_STREAM_PROGRESS,
} from '../../src/constants';
import type { PickedFile } from '../alloy';
import { getCipher, getDecipher } from './helpers/cipher';
import { compress, decompress } from './helpers/compress';
import {
  getInitializationVector,
  getInitializationVectorStream,
} from './helpers/initialization-vector';
import { calculateProgress } from './helpers/progress';
import { getDestinationStream, getSourceStream } from './helpers/stream';

export interface ICrypto extends EventEmitter {
  encrypt(): Promise<void>;
  decrypt(): Promise<void>;
}

export default class Crypto extends EventEmitter implements ICrypto {
  private source: PickedFile;

  private destination: PickedFile;

  private passphrase: string;

  constructor(
    source: PickedFile,
    destination: PickedFile,
    passphrase: string,
  ) {
    super();
    this.source = source;
    this.destination = destination;
    this.passphrase = passphrase;
  }

  async encrypt(): Promise<void> {
    const totalSize = await this.source.size();
    const initializationVector = getInitializationVector();
    const initializationVectorStream =
      getInitializationVectorStream(initializationVector);
    const cipher = getCipher(this.passphrase, initializationVector);
    const sourceStream = getSourceStream(this.source);
    const destinationStream = getDestinationStream(this.destination);
    pipeline(
      sourceStream,
      compress(),
      cipher,
      initializationVectorStream,
      destinationStream,
      (err) => {
        if (err) {
          console.error(err);
          this.emit(EVENT_NOTICE, 'Oops! Something went wrong!');
        }
      },
    );
    this.handleSourceStream(sourceStream, totalSize);
    this.handleDestinationStream(destinationStream);
  }

  async decrypt(): Promise<void> {
    const totalSize = await this.source.size();
    const initializationVectorStream = getSourceStream(
      this.source,
      0,
      15,
    );
    const sourceStream = getSourceStream(this.source, 16);
    const destinationStream = getDestinationStream(this.destination);
    initializationVectorStream.on('data', (chunk) => {
      const initializationVector = new Uint8Array(chunk as Buffer);
      const decipher = getDecipher(this.passphrase, initializationVector);
      pipeline(
        sourceStream,
        decipher,
        decompress(),
        destinationStream,
        (err) => {
          if (err) {
            console.error(err);
            this.emit(EVENT_NOTICE, 'Oops! Something went wrong!');
          }
        },
      );
      // Not before: a stream with a listener flows, and what comes before the pipeline is there would be lost.
      this.handleSourceStream(sourceStream, totalSize);
    });
    this.handleDestinationStream(destinationStream);
  }

  private handleSourceStream(sourceStream: Readable, totalSize: number) {
    let currentSize = 0;
    sourceStream.on('data', (chunk) => {
      currentSize += chunk.length;
      this.emit(
        EVENT_SOURCE_STREAM_PROGRESS,
        calculateProgress(currentSize, totalSize),
      );
    });
  }

  private handleDestinationStream(destinationStream: Writable) {
    destinationStream.on('finish', () => {
      this.emit(EVENT_DESTINATION_STREAM_FINISH);
    });
  }
}
