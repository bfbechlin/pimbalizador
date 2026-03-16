import { findInput, findSendButton } from './selector';

export function insertText(el: HTMLElement, text: string): boolean {
  el.focus();
  if (document.execCommand('insertText', false, text)) {
    return true;
  }
  el.textContent = text;
  el.dispatchEvent(new InputEvent('input', {
    bubbles: true,
    cancelable: true,
    inputType: 'insertText',
    data: text,
  }));
  return true;
}

export function submitMessage(anchor: Element): boolean {
  const btn = findSendButton(anchor);
  if (btn) {
    btn.click();
    return true;
  }
  const input = findInput(anchor);
  if (input) {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true, composed: true }));
    input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', keyCode: 13, bubbles: true, composed: true }));
    return true;
  }
  return false;
}
