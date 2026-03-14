import { describe, it, expect, afterEach } from 'vitest';
import { findAnchorWithIframe, findInput, findSendButton } from './selector';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('findAnchorWithIframe', () => {
  it('returns null when no anchor in document or iframe', () => {
    expect(findAnchorWithIframe()).toBeNull();
  });

  it('returns anchor when #live-chat-message-input present in document', () => {
    const anchor = document.createElement('div');
    anchor.id = 'live-chat-message-input';
    document.body.appendChild(anchor);

    const result = findAnchorWithIframe();
    expect(result).not.toBeNull();
    expect(result!.anchor).toBe(anchor);
    expect(result!.doc).toBe(document);
  });

  it('tries iframe.contentDocument when main doc has no anchor', () => {
    const iframe = document.createElement('iframe');
    iframe.id = 'chatframe';
    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentDocument!;
    const anchor = iframeDoc.createElement('div');
    anchor.id = 'live-chat-message-input';
    iframeDoc.body.appendChild(anchor);

    const result = findAnchorWithIframe();
    expect(result).not.toBeNull();
    expect(result!.anchor).toBe(anchor);
    expect(result!.doc).toBe(iframeDoc);
  });
});

describe('findInput', () => {
  it('returns null when anchor has no matching candidates', () => {
    const anchor = document.createElement('div');
    expect(findInput(anchor)).toBeNull();
  });

  it('returns first matching element from INPUT_CANDIDATES priority list', () => {
    const anchor = document.createElement('div');
    const el = document.createElement('div');
    el.setAttribute('contenteditable', 'true');
    anchor.appendChild(el);
    expect(findInput(anchor)).toBe(el);
  });
});

describe('findSendButton', () => {
  it('returns null when anchor has no send button candidates', () => {
    const anchor = document.createElement('div');
    expect(findSendButton(anchor)).toBeNull();
  });

  it('returns send button when #send-button button is present', () => {
    const anchor = document.createElement('div');
    const wrapper = document.createElement('div');
    wrapper.id = 'send-button';
    const btn = document.createElement('button');
    wrapper.appendChild(btn);
    anchor.appendChild(wrapper);
    expect(findSendButton(anchor)).toBe(btn);
  });
});
