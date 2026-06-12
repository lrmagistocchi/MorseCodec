import { REVERSE_MORSE } from '../constants/morse';
import { getTimings } from './MorseCodeEngine';

export class MorseDecoder {
  private wpm = 20;
  private currentSymbols: string[] = [];
  private decodedText = '';
  private currentWord = '';
  private lastSignalTime = 0;
  private lastWasOn = false;
  private signalStartTime = 0;
  private interCharTimer: ReturnType<typeof setTimeout> | null = null;
  private interWordTimer: ReturnType<typeof setTimeout> | null = null;

  setWpm(wpm: number): void {
    this.wpm = wpm;
  }

  processSignal(isOn: boolean, timestamp: number): void {
    if (isOn === this.lastWasOn) return;

    const timings = getTimings(this.wpm);

    if (isOn) {
      this.clearTimers();
      this.signalStartTime = timestamp;
    } else {
      const duration = timestamp - this.signalStartTime;
      const symbol = duration < timings.dah * 0.6 ? '.' : '-';
      this.currentSymbols.push(symbol);

      // Intra-char gap timer
      this.interCharTimer = setTimeout(() => {
        this.finalizeChar();
      }, timings.charGap * 1.5);

      // Inter-word gap timer
      this.interWordTimer = setTimeout(() => {
        this.finalizeWord();
      }, timings.wordGap * 1.5);
    }

    this.lastWasOn = isOn;
    this.lastSignalTime = timestamp;
  }

  private clearTimers(): void {
    if (this.interCharTimer) {
      clearTimeout(this.interCharTimer);
      this.interCharTimer = null;
    }
    if (this.interWordTimer) {
      clearTimeout(this.interWordTimer);
      this.interWordTimer = null;
    }
  }

  private finalizeChar(): void {
    if (this.currentSymbols.length === 0) return;
    const code = this.currentSymbols.join('');
    const char = REVERSE_MORSE[code] ?? '?';
    this.currentWord += char;
    this.currentSymbols = [];
  }

  private finalizeWord(): void {
    this.finalizeChar();
    if (this.currentWord.length > 0) {
      if (this.decodedText.length > 0) {
        this.decodedText += ' ';
      }
      this.decodedText += this.currentWord;
      this.currentWord = '';
    }
  }

  getCurrentBuffer(): string {
    const inProgress = this.currentSymbols.join('');
    const partial = this.currentWord + (inProgress ? `[${inProgress}]` : '');
    if (this.decodedText && partial) {
      return this.decodedText + ' ' + partial;
    }
    return this.decodedText + partial;
  }

  getDecodedText(): string {
    return this.decodedText + (this.currentWord ? (this.decodedText ? ' ' : '') + this.currentWord : '');
  }

  reset(): void {
    this.clearTimers();
    this.currentSymbols = [];
    this.decodedText = '';
    this.currentWord = '';
    this.lastWasOn = false;
    this.signalStartTime = 0;
    this.lastSignalTime = 0;
  }
}
