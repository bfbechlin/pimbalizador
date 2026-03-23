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
  debug: boolean;
}

export type ChatStatus = 'active' | 'not-found' | 'error' | 'unknown';

export function tabStateKey(tabId: number): string {
  return `tab_state_${tabId}`;
}
export function tabConfigKey(tabId: number): string {
  return `tab_config_${tabId}`;
}
export function tabChatKey(tabId: number): string {
  return `tab_chat_${tabId}`;
}
export function tabSessionKey(tabId: number): string {
  return `tab_session_${tabId}`;
}
