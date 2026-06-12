import { Audio } from 'expo-av';

type SignalCallback = (isOn: boolean) => void;

export class SignalProcessor {
  private recording: Audio.Recording | null = null;
  private cameraActive = false;
  private audioInterval: ReturnType<typeof setInterval> | null = null;
  private lastMeteringValue = -160;
  private sensitivityThreshold = -40;

  setSensitivity(sensitivity: number): void {
    // sensitivity 0-100 maps to threshold -60..-20 dB
    this.sensitivityThreshold = -60 + sensitivity * 0.4;
  }

  async startAudio(onSignal: SignalCallback): Promise<void> {
    try {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      this.recording = new Audio.Recording();
      await this.recording.prepareToRecordAsync({
        ...Audio.RecordingOptionsPresets.HIGH_QUALITY,
        isMeteringEnabled: true,
      });
      await this.recording.startAsync();

      let lastState = false;
      this.audioInterval = setInterval(async () => {
        if (!this.recording) return;
        try {
          const status = await this.recording.getStatusAsync();
          if (status.isRecording && status.metering !== undefined) {
            const isOn = status.metering > this.sensitivityThreshold;
            if (isOn !== lastState) {
              lastState = isOn;
              onSignal(isOn);
            }
          }
        } catch {}
      }, 50);
    } catch (e) {
      // Permission denied or unavailable
    }
  }

  async stopAudio(): Promise<void> {
    if (this.audioInterval) {
      clearInterval(this.audioInterval);
      this.audioInterval = null;
    }
    if (this.recording) {
      try {
        await this.recording.stopAndUnloadAsync();
      } catch {}
      this.recording = null;
    }
  }

  processLuminance(luminance: number, onSignal: SignalCallback): void {
    const threshold = 128 + (50 - this.sensitivityThreshold * 0.5);
    const isOn = luminance > Math.min(threshold, 200);
    onSignal(isOn);
  }
}
