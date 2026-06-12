export type TransmissionMode = 'flashlight' | 'sound' | 'manual';

export type ReceiveMode = 'camera' | 'microphone';

export interface Message {
  id: number;
  timestamp: number;
  type: 'sent' | 'received';
  method: TransmissionMode | ReceiveMode;
  text: string;
  morse: string;
}

export interface Settings {
  wpm: number;
  frequency: number;
  sensitivity: number;
  darkMode: boolean;
  haptics: boolean;
  keepScreenOn: boolean;
  defaultTransmitMode: TransmissionMode;
  defaultReceiveMode: ReceiveMode;
  autoStopTimeout: number;
}

export interface HistoryFilter {
  type: 'all' | 'sent' | 'received';
  search: string;
}

export interface TimingSequenceItem {
  type: 'on' | 'off';
  duration: number;
}

export interface Timings {
  dit: number;
  dah: number;
  charGap: number;
  wordGap: number;
  intraCharGap: number;
}
