const ANCHOR_SELECTOR = '#live-chat-message-input';
const CHAT_IFRAME_SELECTOR = 'iframe#chatframe';

const INPUT_CANDIDATES = [
  '[contenteditable="true"]',
  '#input',
  '[aria-label]',
  'div[contenteditable]',
];

const SEND_CANDIDATES = [
  '#send-button button',
  '#send-button yt-button-shape button',
  'yt-button-renderer#send-button button',
  '#send-button',
  'button[aria-label]',
];

export function findAnchor(doc: Document = document): Element | null {
  return doc.querySelector(ANCHOR_SELECTOR);
}

export function findAnchorWithIframe(): { anchor: Element; doc: Document } | null {
  const mainAnchor = findAnchor(document);
  if (mainAnchor) return { anchor: mainAnchor, doc: document };

  const iframe = document.querySelector(CHAT_IFRAME_SELECTOR) as HTMLIFrameElement | null;
  if (iframe?.contentDocument) {
    const iframeAnchor = findAnchor(iframe.contentDocument);
    if (iframeAnchor) return { anchor: iframeAnchor, doc: iframe.contentDocument };
  }

  return null;
}

export function findInput(anchor: Element): HTMLElement | null {
  for (const sel of INPUT_CANDIDATES) {
    const el = anchor.querySelector(sel);
    if (el) return el as HTMLElement;
  }
  return null;
}

export function findSendButton(anchor: Element): HTMLElement | null {
  for (const sel of SEND_CANDIDATES) {
    const el = anchor.querySelector(sel);
    if (el) return el as HTMLElement;
  }
  return null;
}
