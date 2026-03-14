import { describe, it } from 'vitest';

describe('insertText', () => {
  it.todo("calls focus() then execCommand('insertText') on the element");
  it.todo('falls back to InputEvent dispatch when execCommand returns false');
});

describe('submitMessage', () => {
  it.todo('clicks the send button when findSendButton returns an element');
  it.todo('dispatches Enter keydown/keyup when no send button found');
});
