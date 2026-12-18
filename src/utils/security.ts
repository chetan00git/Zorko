function stripControlChars(input: string, preserveTabNewline: boolean): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    const isAllowedWhitespace = preserveTabNewline && (code === 9 || code === 10 || code === 13);
    if ((code >= 32 && code !== 127) || isAllowedWhitespace) {
      out += input[i];
    }
  }
  return out;
}

/**
 * Strips ASCII control characters and HTML angle brackets from user-supplied text
 * so untrusted strings cannot carry HTML tags or control-sequence payloads.
 */
export function sanitizePlainText(input: string, maxLength?: number): string {
  let cleaned = stripControlChars(input, true);
  // Strip angle brackets to neutralize raw HTML tag fragments
  cleaned = cleaned.replace(/[<>]/g, '').trim();
  if (typeof maxLength === 'number' && maxLength > 0 && cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength).trim();
  }
  return cleaned;
}

/**
 * Validates that an external URL strictly uses `https:` (or `http:` only on localhost),
 * blocking dangerous schemes like `javascript:`, `vbscript:`, or `data:text/html`.
 */
export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Returns a safe image src URL for `<img>` rendering (either safe https/localhost URL
 * or internal Vite asset path), or null if unsafe/invalid.
 */
export function sanitizeImageUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  return isSafeHttpUrl(trimmed) ? trimmed : null;
}

/**
 * Strips PostgREST filter grammar metacharacters before interpolating user search strings
 * into `.or()` filter expressions.
 */
export function sanitizePostgrestSearchTerm(raw: string, maxLength = 80): string {
  return stripControlChars(raw, false)
    .replace(/[,().%*\\]/g, '')
    .trim()
    .slice(0, maxLength);
}
