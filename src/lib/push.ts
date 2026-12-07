export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    output[i] = rawData.charCodeAt(i);
  }
  return output;
}

export function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isIosDevice(
  ua = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0,
): boolean {
  if (!ua) return false;
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && maxTouchPoints > 1)
  );
}

export function isInAppBrowser(
  ua = typeof navigator !== 'undefined' ? navigator.userAgent : '',
): boolean {
  if (!ua) return false;
  return /(Instagram|FBAN|FBAV|FB_IAB|FBIOS|TikTok|BytedanceWebview|musical_ly|Snapchat|WhatsApp|LinkedInApp|Twitter|Line\/|;\s*wv\b)/i.test(
    ua,
  );
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
  );
}

export function isIosNotInstalled(): boolean {
  return isIosDevice() && !isStandalonePwa();
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

/**
 * Extracts a human-readable error message from a Supabase Edge Function invoke() error.
 */
export async function extractFunctionErrorMessage(
  err: unknown,
  fallback: string,
): Promise<string> {
  if (!err || typeof err !== 'object') {
    return fallback;
  }

  const candidate = err as { message?: unknown; context?: unknown };
  const ctx = candidate.context as
    | (Response & { clone?: () => Response })
    | Error
    | Record<string, unknown>
    | undefined;

  if (ctx && typeof ctx === 'object') {
    if ('text' in ctx && typeof ctx.text === 'function') {
      try {
        const res = typeof ctx.clone === 'function' ? ctx.clone() : ctx;
        const raw = await res.text();
        if (raw.trim()) {
          try {
            const parsed = JSON.parse(raw) as {
              error?: unknown;
              message?: unknown;
              errors?: unknown;
            };
            if (typeof parsed.error === 'string' && parsed.error.trim()) {
              return parsed.error.trim();
            }
            if (typeof parsed.message === 'string' && parsed.message.trim()) {
              return parsed.message.trim();
            }
            if (Array.isArray(parsed.errors)) {
              const list = parsed.errors.filter(
                (item): item is string => typeof item === 'string' && item.trim().length > 0,
              );
              if (list.length > 0) return list.join(' | ');
            }
          } catch {
            return raw.trim();
          }
        }
      } catch {
        // Ignore body read error and fall back below.
      }
    } else if ('json' in ctx && typeof (ctx as Response).json === 'function') {
      try {
        const parsed = (await (ctx as Response).json()) as {
          error?: unknown;
          message?: unknown;
        };
        if (typeof parsed?.error === 'string' && parsed.error.trim()) {
          return parsed.error.trim();
        }
        if (typeof parsed?.message === 'string' && parsed.message.trim()) {
          return parsed.message.trim();
        }
      } catch {
        // Ignore JSON parse error and fall back below.
      }
    } else if (ctx instanceof Error && ctx.message.trim()) {
      const prefix =
        typeof candidate.message === 'string' && candidate.message.trim()
          ? `${candidate.message.trim()} — `
          : '';
      return `${prefix}${ctx.message.trim()}`;
    }
  }

  if (typeof candidate.message === 'string' && candidate.message.trim()) {
    return candidate.message.trim();
  }

  return fallback;
}
