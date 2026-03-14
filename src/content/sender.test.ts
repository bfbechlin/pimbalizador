import { describe, it, expect, vi, afterEach } from 'vitest';
import { insertText, submitMessage } from './sender';

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('insertText', () => {
  it("calls focus() then execCommand('insertText') on the element", () => {
    const el = document.createElement('div');
    el.setAttribute('contenteditable', 'true');
    document.body.appendChild(el);

    const focusSpy = vi.spyOn(el, 'focus');
    document.execCommand = vi.fn().mockReturnValue(true);

    const result = insertText(el, 'hello');

    expect(focusSpy).toHaveBeenCalled();
    expect(document.execCommand).toHaveBeenCalledWith('insertText', false, 'hello');
    expect(result).toBe(true);
  });

  it('falls back to InputEvent dispatch when execCommand returns false', () => {
    const el = document.createElement('div');
    el.setAttribute('contenteditable', 'true');
    document.body.appendChild(el);

    document.execCommand = vi.fn().mockReturnValue(false);
    const dispatchSpy = vi.spyOn(el, 'dispatchEvent');

    const result = insertText(el, 'world');

    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'input', inputType: 'insertText' })
    );
    expect(result).toBe(true);
  });
});

describe('submitMessage', () => {
  it('clicks the send button when findSendButton returns an element', () => {
    const anchor = document.createElement('div');
    const wrapper = document.createElement('div');
    wrapper.id = 'send-button';
    const btn = document.createElement('button');
    wrapper.appendChild(btn);
    anchor.appendChild(wrapper);
    document.body.appendChild(anchor);

    const clickSpy = vi.spyOn(btn, 'click');
    const result = submitMessage(anchor);

    expect(clickSpy).toHaveBeenCalled();
    expect(result).toBe(true);
  });

  it('dispatches Enter keydown/keyup when no send button found', () => {
    const anchor = document.createElement('div');
    const input = document.createElement('div');
    input.setAttribute('contenteditable', 'true');
    anchor.appendChild(input);
    document.body.appendChild(anchor);

    const events: string[] = [];
    input.addEventListener('keydown', (e) => events.push(`keydown:${(e as KeyboardEvent).key}`));
    input.addEventListener('keyup', (e) => events.push(`keyup:${(e as KeyboardEvent).key}`));

    const result = submitMessage(anchor);

    expect(events).toEqual(['keydown:Enter', 'keyup:Enter']);
    expect(result).toBe(true);
  });
});
