/**
 * Copies text to the clipboard. navigator.clipboard only exists in secure
 * contexts (HTTPS or localhost), so plain-HTTP deployments use execCommand.
 */
export const copyText = async (text: string): Promise<void> => {
  if (navigator.clipboard) {
    return navigator.clipboard.writeText(text);
  }

  const previousFocus = document.activeElement as HTMLElement | null;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.readOnly = true;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  previousFocus?.focus();

  if (!copied) throw new Error('Copy is not supported by this browser.');
};
