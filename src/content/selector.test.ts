import { describe, it } from 'vitest';

describe('findAnchorWithIframe', () => {
  it.todo('returns null when no anchor in document or iframe');
  it.todo('returns anchor when #live-chat-message-input present in document');
  it.todo('tries iframe.contentDocument when main doc has no anchor');
});

describe('findInput', () => {
  it.todo('returns null when anchor has no matching candidates');
  it.todo('returns first matching element from INPUT_CANDIDATES priority list');
});

describe('findSendButton', () => {
  it.todo('returns null when anchor has no send button candidates');
});
