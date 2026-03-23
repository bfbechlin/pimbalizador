import type { SendConfig, MessageItem } from './types';

type StartPayload = {
  config: SendConfig;
  messages: MessageItem[];
  mode: SendConfig['mode'];
  activeListName?: string;
};

export type ToContent =
  | { type: 'PING' }
  | { type: 'GET_STATUS' }
  | { type: 'SEND_TEST'; text: string }
  | { type: 'START'; payload: StartPayload }
  | { type: 'STOP' };

export type ToPopup =
  | { type: 'PONG' }
  | {
      type: 'STATUS';
      status: 'active' | 'not-found' | 'error' | 'retrying' | 'slow-mode-wait';
      detail?: string;
      next_send_at?: number;
      next_message?: string;
    };

export type ToBackground =
  | { type: 'GET_TAB_ID' }
  | { type: 'ANALYTICS_EVENT'; eventName: string; params: Record<string, unknown> };

export type FromBackground = { type: 'TAB_ID_RESPONSE'; tabId: number };
