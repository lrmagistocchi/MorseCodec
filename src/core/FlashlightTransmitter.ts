import Torch from 'expo-torch';
import { textToSequence, getTimings } from './MorseCodeEngine';

export class FlashlightTransmitter {
  private stopped = false;
  private paused = false;
  private pauseResolve: (() => void) | null = null;

  async start(
    text: string,
    wpm: number,
    onProgress: (charIndex: number) => void,
    onComplete: () => void,
    continuous = false
  ): Promise<void> {
    this.stopped = false;
    this.paused = false;

    const transmit = async () => {
      if (this.stopped) return;

      const sequence = textToSequence(text, wpm);
      if (sequence.length === 0) {
        onComplete();
        return;
      }

      for (let i = 0; i < sequence.length; i++) {
        if (this.stopped) break;

        while (this.paused) {
          await new Promise<void>((resolve) => {
            this.pauseResolve = resolve;
          });
        }

        const item = sequence[i];

        try {
          if (item.type === 'on') {
            Torch.switchState(true);
          } else {
            Torch.switchState(false);
          }
        } catch {}

        await new Promise((resolve) => setTimeout(resolve, item.duration));
      }

      try {
        Torch.switchState(false);
      } catch {}

      if (!this.stopped && continuous) {
        const timings = getTimings(wpm);
        await new Promise((resolve) => setTimeout(resolve, timings.wordGap));
        await transmit();
      } else if (!this.stopped) {
        onComplete();
      }
    };

    await transmit();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.paused && this.pauseResolve) {
      this.paused = false;
      this.pauseResolve();
      this.pauseResolve = null;
    }
    try {
      Torch.switchState(false);
    } catch {}
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
    if (this.pauseResolve) {
      this.pauseResolve();
      this.pauseResolve = null;
    }
  }
}
