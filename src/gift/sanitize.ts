const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Strip HTML / scripts so user text never executes as markup. */
export function sanitizeText(input: string, maxLength: number): string {
  return input
    .replace(CONTROL_CHARS, '')
    .replace(/[<>&"'`]/g, (ch) => {
      switch (ch) {
        case '<':
          return '‹';
        case '>':
          return '›';
        case '&':
          return '＆';
        case '"':
          return '“';
        case "'":
          return '’';
        case '`':
          return '′';
        default:
          return '';
      }
    })
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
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
