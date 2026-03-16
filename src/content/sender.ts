export function insertText(anchor: Element, text: string, doc: Document = document): boolean {
  const candidates = anchor.querySelectorAll<HTMLElement>('[contenteditable]');
  for (const el of candidates) {
    try {
      el.focus();
      doc.execCommand('insertText', false, text);
      if (el.textContent?.trim().includes(text.trim())) {
        el.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
        return true;
      }
    } catch {
      // try next
    }
  }
  return false;
}

export function submitMessage(anchor: Element): void {
  setTimeout(() => {
    const btn = anchor.querySelector<HTMLButtonElement>('#send-button button');
    if (btn && !btn.disabled) btn.click();
  }, 200);
}
