export type ToContent =
  | { type: 'PING' }
  | { type: 'SEND_TEST'; text: string };

export type ToPopup =
  | { type: 'PONG' }
  | { type: 'STATUS'; status: 'active' | 'not-found' | 'error'; detail?: string };
