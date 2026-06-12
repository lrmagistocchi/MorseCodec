import { MORSE_CODE, REVERSE_MORSE } from '../constants/morse';
import { TimingSequenceItem, Timings } from '../types';

export function textToMorse(text: string): string {
  const words = text.toUpperCase().split(' ');
  return words
    .map((word) =>
      word
        .split('')
        .map((char) => MORSE_CODE[char] ?? '')
        .filter(Boolean)
        .join(' ')
    )
    .filter(Boolean)
    .join(' / ');
}

export function morseToText(morse: string): string {
  const words = morse.trim().split(' / ');
  return words
    .map((word) =>
      word
        .split(' ')
        .map((code) => REVERSE_MORSE[code.trim()] ?? '?')
        .join('')
    )
    .join(' ');
}

export function getTimings(wpm: number): Timings {
  const dit = Math.round(1200 / wpm);
  return {
    dit,
    dah: dit * 3,
    intraCharGap: dit,
    charGap: dit * 3,
    wordGap: dit * 7,
  };
}

export function textToSequence(text: string, wpm: number): TimingSequenceItem[] {
  const timings = getTimings(wpm);
  const sequence: TimingSequenceItem[] = [];
  const words = text.toUpperCase().split(' ');

  words.forEach((word, wordIndex) => {
    const chars = word.split('').filter((c) => MORSE_CODE[c]);

    chars.forEach((char, charIndex) => {
      const code = MORSE_CODE[char];
      if (!code) return;

      const symbols = code.split('');
      symbols.forEach((symbol, symbolIndex) => {
        sequence.push({
          type: 'on',
          duration: symbol === '.' ? timings.dit : timings.dah,
        });

        if (symbolIndex < symbols.length - 1) {
          sequence.push({ type: 'off', duration: timings.intraCharGap });
        }
      });

      if (charIndex < chars.length - 1) {
        sequence.push({ type: 'off', duration: timings.charGap });
      }
    });

    if (wordIndex < words.length - 1) {
      sequence.push({ type: 'off', duration: timings.wordGap });
    }
  });

  return sequence;
}

export function getCharacterAtIndex(text: string, sequenceIndex: number): string {
  const timings = getTimings(20);
  const words = text.toUpperCase().split(' ');
  let idx = 0;

  for (const word of words) {
    for (const char of word) {
      if (!MORSE_CODE[char]) continue;
      const code = MORSE_CODE[char];
      const symbolCount = code.split('').length;
      const seqCount = symbolCount * 2 - 1 + 2;
      if (sequenceIndex < idx + seqCount) return char;
      idx += seqCount;
    }
    idx += 1;
  }

  return '';
}
