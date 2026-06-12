import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { textToSequence, getTimings } from './MorseCodeEngine';
import { TimingSequenceItem } from '../types';

const SAMPLE_RATE = 44100;

function writeUint32LE(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value, true);
}

function writeUint16LE(view: DataView, offset: number, value: number): void {
  view.setUint16(offset, value, true);
}

function generateWav(sequence: TimingSequenceItem[], frequency: number): string {
  const totalDurationMs = sequence.reduce((sum, item) => sum + item.duration, 0);
  const totalSamples = Math.ceil((totalDurationMs / 1000) * SAMPLE_RATE);
  const dataSize = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // RIFF header
  view.setUint8(0, 0x52); view.setUint8(1, 0x49); view.setUint8(2, 0x46); view.setUint8(3, 0x46);
  writeUint32LE(view, 4, 36 + dataSize);
  view.setUint8(8, 0x57); view.setUint8(9, 0x41); view.setUint8(10, 0x56); view.setUint8(11, 0x45);
  view.setUint8(12, 0x66); view.setUint8(13, 0x6d); view.setUint8(14, 0x74); view.setUint8(15, 0x20);
  writeUint32LE(view, 16, 16);
  writeUint16LE(view, 20, 1);
  writeUint16LE(view, 22, 1);
  writeUint32LE(view, 24, SAMPLE_RATE);
  writeUint32LE(view, 28, SAMPLE_RATE * 2);
  writeUint16LE(view, 32, 2);
  writeUint16LE(view, 34, 16);
  view.setUint8(36, 0x64); view.setUint8(37, 0x61); view.setUint8(38, 0x74); view.setUint8(39, 0x61);
  writeUint32LE(view, 40, dataSize);

  let sampleOffset = 0;
  const twoPI = 2 * Math.PI;

  for (const item of sequence) {
    const numSamples = Math.ceil((item.duration / 1000) * SAMPLE_RATE);
    if (item.type === 'on') {
      // Apply a short fade-in/out envelope (4ms) to avoid clicks
      const fadeSamples = Math.min(Math.ceil(0.004 * SAMPLE_RATE), Math.floor(numSamples / 2));
      for (let i = 0; i < numSamples; i++) {
        let envelope = 1.0;
        if (i < fadeSamples) {
          envelope = i / fadeSamples;
        } else if (i >= numSamples - fadeSamples) {
          envelope = (numSamples - i) / fadeSamples;
        }
        const sample = Math.round(envelope * 32767 * Math.sin(twoPI * frequency * (sampleOffset + i) / SAMPLE_RATE));
        const clipped = Math.max(-32768, Math.min(32767, sample));
        view.setInt16(44 + (sampleOffset + i) * 2, clipped, true);
      }
    }
    sampleOffset += numSamples;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export class AudioTransmitter {
  private sound: Audio.Sound | null = null;
  private stopped = false;
  private paused = false;
  private tempUri: string | null = null;

  async start(
    text: string,
    wpm: number,
    frequency: number,
    onProgress: (charIndex: number) => void,
    onComplete: () => void,
    continuous = false
  ): Promise<void> {
    this.stopped = false;
    this.paused = false;

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
    });

    const transmit = async () => {
      if (this.stopped) return;

      const sequence = textToSequence(text, wpm);
      if (sequence.length === 0) {
        onComplete();
        return;
      }

      try {
        const base64 = generateWav(sequence, frequency);
        const uri = FileSystem.cacheDirectory + `morse_${Date.now()}.wav`;
        this.tempUri = uri;
        await FileSystem.writeAsStringAsync(uri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });

        const { sound } = await Audio.Sound.createAsync({ uri });
        this.sound = sound;

        if (this.stopped) {
          await sound.unloadAsync();
          return;
        }

        await sound.playAsync();

        await new Promise<void>((resolve) => {
          sound.setOnPlaybackStatusUpdate((status) => {
            if (status.isLoaded && status.didJustFinish) {
              resolve();
            }
          });
        });

        await sound.unloadAsync();
        this.sound = null;

        if (this.tempUri) {
          await FileSystem.deleteAsync(this.tempUri, { idempotent: true }).catch(() => {});
          this.tempUri = null;
        }

        if (!this.stopped && continuous) {
          await new Promise((r) => setTimeout(r, getTimings(wpm).wordGap));
          await transmit();
        } else if (!this.stopped) {
          onComplete();
        }
      } catch (e) {
        onComplete();
      }
    };

    await transmit();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.sound) {
      try {
        await this.sound.stopAsync();
        await this.sound.unloadAsync();
      } catch {}
      this.sound = null;
    }
    if (this.tempUri) {
      await FileSystem.deleteAsync(this.tempUri, { idempotent: true }).catch(() => {});
      this.tempUri = null;
    }
  }

  async pause(): Promise<void> {
    this.paused = true;
    if (this.sound) {
      try {
        await this.sound.pauseAsync();
      } catch {}
    }
  }

  async resume(): Promise<void> {
    this.paused = false;
    if (this.sound) {
      try {
        await this.sound.playAsync();
      } catch {}
    }
  }
}
