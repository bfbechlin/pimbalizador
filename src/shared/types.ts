export interface MessageItem {
  id: string;
  text: string;
  weight: number;
}

export interface MessageList {
  id: string;
  name: string;
  messages: MessageItem[];
}

export interface SendConfig {
  msgsPerMin: number;
  variancePct: number;
  mode: 'random' | 'weighted' | 'sequential';
  activeListIds: string[];
}

export interface StorageSchema {
  lists: MessageList[];
  config: SendConfig;
  runState: 'running' | 'stopped';
  debug: boolean;
}
