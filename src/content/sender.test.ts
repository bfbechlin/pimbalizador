import { describe, it, expect, vi, afterEach } from 'vitest';
import { insertText, submitMessage } from './sender';

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.clearAllTimers();
});

describe('insertText', () => {
  it('focuses and inserts text via execCommand, returns true when text lands', () => {
    const anchor = document.createElement('div');
    const el = document.createElement('div');
    el.setAttribute('contenteditable', '');
    anchor.appendChild(el);
    document.body.appendChild(anchor);

    document.execCommand = vi.fn().mockImplementation((_cmd, _ui, text) => {
      el.textContent = text as string;
      return true;
    });

    const result = insertText(anchor, 'hello');

    expect(document.execCommand).toHaveBeenCalledWith('insertText', false, 'hello');
    expect(result).toBe(true);
  });

  it('returns false when no contenteditable element accepts the text', () => {
    const anchor = document.createElement('div');
    document.body.appendChild(anchor);

    document.execCommand = vi.fn().mockReturnValue(false);

    const result = insertText(anchor, 'hello');

    expect(result).toBe(false);
  });

  it('dispatches generic input event after successful insert', () => {
    const anchor = document.createElement('div');
    const el = document.createElement('div');
    el.setAttribute('contenteditable', '');
    anchor.appendChild(el);
    document.body.appendChild(anchor);

    document.execCommand = vi.fn().mockImplementation((_cmd, _ui, text) => {
      el.textContent = text as string;
      return true;
    });
    const dispatchSpy = vi.spyOn(el, 'dispatchEvent');

    insertText(anchor, 'hello');

    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'input', bubbles: true }),
    );
  });
});

describe('submitMessage', () => {
  it('clicks #send-button button after 200ms delay when not disabled', () => {
    vi.useFakeTimers();
    const anchor = document.createElement('div');
    const wrapper = document.createElement('div');
    wrapper.id = 'send-button';
    const btn = document.createElement('button');
    wrapper.appendChild(btn);
    anchor.appendChild(wrapper);
    document.body.appendChild(anchor);

    const clickSpy = vi.spyOn(btn, 'click');
    submitMessage(anchor);

    expect(clickSpy).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(clickSpy).toHaveBeenCalled();
  });

  it('does not click when button is disabled', () => {
    vi.useFakeTimers();
    const anchor = document.createElement('div');
    const wrapper = document.createElement('div');
    wrapper.id = 'send-button';
    const btn = document.createElement('button');
    btn.disabled = true;
    wrapper.appendChild(btn);
    anchor.appendChild(wrapper);
    document.body.appendChild(anchor);

    const clickSpy = vi.spyOn(btn, 'click');
    submitMessage(anchor);
    vi.advanceTimersByTime(200);

    expect(clickSpy).not.toHaveBeenCalled();
  });
});
