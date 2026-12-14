// Control characters except \n (\u000A) and \r (\u000D), which are handled separately.
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Cleans user text without altering what the person typed.
 * HTML safety is guaranteed at output time by escapeHtml() / escapeText(),
 * so characters like & " ' < > are kept as-is.
 *
 * - `multiline: false` (default): everything collapses to one line.
 * - `multiline: true`: line breaks are kept (max one empty line in a row).
 *
 * Truncation works on code points, so emoji are never cut in half.
 */
export function sanitizeText(
  input: string,
  maxLength: number,
  options: { multiline?: boolean } = {},
): string {
  let text = input.replace(/\r\n?/g, '\n').replace(CONTROL_CHARS, '');

  if (options.multiline) {
    text = text
      .split('\n')
      .map((line) => line.replace(/[^\S\n]+/g, ' ').trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n');
  } else {
    text = text.replace(/\s+/g, ' ');
  }

  return Array.from(text.trim()).slice(0, maxLength).join('');
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const LIMITS = {
  recipientName: 40,
  senderName: 40,
  message: 280,
} as const;
