import { tr } from '@/lib/i18n/labels';
import { z } from 'zod';

export const SOCIAL_PLATFORMS = [
  'instagram',
  'facebook',
  'tiktok',
  'twitter',
  'linkedin',
  'threads',
  'other',
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export type SocialLink = {
  platform: SocialPlatform;
  handle: string;
  url?: string;
  label?: string;
};

const socialLinkSchema = z.object({
  platform: z.string(),
  // Wider than a bare @handle: an opaque Facebook "Copy link" URL (no username)
  // is stored verbatim as the handle so it stays visible and saves.
  handle: z.string().trim().min(1).max(200),
  // Opened as is, so http(s) only; without it the url is built from the handle.
  url: z.string().url().regex(/^https?:/i).max(500).optional().catch(undefined),
  label: z.string().trim().max(40).optional().catch(undefined),
});

/** Links come from the AI, imports and old versions: repair or drop one, never the whole list. */
function cleanLinks(raw: unknown): SocialLink[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item): SocialLink[] => {
    const parsed = socialLinkSchema.safeParse(item);
    if (!parsed.success) return [];
    const { platform, handle, url, label } = parsed.data;
    const known = SOCIAL_PLATFORMS.find((p) => p === platform);
    const name = label ?? (known ? undefined : platform.slice(0, 40) || undefined);
    return [{ platform: known ?? 'other', handle, ...(url && { url }), ...(name && { label: name }) }];
  });
}

const PLATFORM_META: Record<
  SocialPlatform,
  { label: string; icon: string; baseUrl: (handle: string) => string; hostMatch: RegExp }
> = {
  instagram: {
    label: 'Instagram',
    icon: 'instagram',
    baseUrl: (h) => `https://instagram.com/${stripAt(h)}`,
    hostMatch: /(?:^|\.)instagram\.com$/i,
  },
  facebook: {
    label: 'Facebook',
    icon: 'facebook',
    baseUrl: (h) => `https://facebook.com/${stripAt(h)}`,
    hostMatch: /(?:^|\.)facebook\.com$/i,
  },
  tiktok: {
    label: 'TikTok',
    icon: 'music-note',
    baseUrl: (h) => `https://tiktok.com/@${stripAt(h)}`,
    hostMatch: /(?:^|\.)tiktok\.com$/i,
  },
  twitter: {
    label: 'X / Twitter',
    icon: 'twitter',
    baseUrl: (h) => `https://x.com/${stripAt(h)}`,
    hostMatch: /(?:^|\.)(?:twitter|x)\.com$/i,
  },
  linkedin: {
    label: 'LinkedIn',
    icon: 'linkedin',
    baseUrl: (h) => `https://linkedin.com/in/${stripAt(h)}`,
    hostMatch: /(?:^|\.)linkedin\.com$/i,
  },
  threads: {
    label: 'Threads',
    icon: 'at',
    baseUrl: (h) => `https://threads.net/@${stripAt(h)}`,
    hostMatch: /(?:^|\.)threads\.(?:net|com)$/i,
  },
  other: {
    label: 'Other',
    icon: 'link-variant',
    baseUrl: (h) => (h.startsWith('http') ? h : `https://${h}`),
    hostMatch: /^$/,
  },
};

function stripAt(h: string): string {
  return h.replace(/^@+/, '');
}

export function platformLabel(p: SocialPlatform): string {
  return p === 'other' ? tr('socialEditor.other', 'Other') : PLATFORM_META[p].label;
}

export function platformIcon(p: SocialPlatform): string {
  return PLATFORM_META[p].icon;
}

export function buildSocialUrl(link: SocialLink): string {
  if (link.url) return link.url;
  return PLATFORM_META[link.platform].baseUrl(link.handle);
}

function detectPlatformFromUrl(input: string): SocialPlatform | null {
  try {
    const url = new URL(input.trim());
    for (const p of SOCIAL_PLATFORMS) {
      if (p === 'other') continue;
      if (PLATFORM_META[p].hostMatch.test(url.hostname)) return p;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Normalises pasted text into a {handle, url?} pair.
 * Accepts:
 *   "@agata"                                  -> { handle: "@agata" }
 *   "agata"                                   -> { handle: "@agata" }
 *   "https://instagram.com/agata"             -> { handle: "@agata", url: ... }
 *   "https://www.instagram.com/agata.test/?hl=en" -> { handle: "@agata.test", url: ... }
 *   "https://tiktok.com/@agata"               -> { handle: "@agata", url: ... }
 *   "https://linkedin.com/in/szymon-k"        -> { handle: "szymon-k", url: ... }
 */
export function parseSocialInput(
  raw: string,
  platformHint?: SocialPlatform
): { handle: string; url?: string; platform?: SocialPlatform } {
  const trimmed = raw.trim();
  if (!trimmed) return { handle: '' };

  // URL form
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const detected = detectPlatformFromUrl(trimmed) ?? platformHint;
      const segments = url.pathname.split('/').filter(Boolean);
      let candidate = segments[0] ?? '';
      // LinkedIn: /in/<handle>
      if (detected === 'linkedin' && segments[0] === 'in') candidate = segments[1] ?? '';
      // Facebook "Copy link" gives an opaque redirect (/share/…, /profile.php?id=…)
      // with no username in it — don't fabricate an "@share" handle.
      if (detected === 'facebook' && (candidate === 'share' || candidate === 'profile.php')) {
        candidate = '';
      }
      // TikTok / Threads: /@<handle>
      if (candidate.startsWith('@')) candidate = candidate.slice(1);
      const cleanUrl = stripQueryFragments(url);
      // No username in the URL → keep the pasted URL itself as the handle so it
      // stays visible and saves (the field accepts a full URL); the link still
      // opens via `url`. User can replace it with the real name.
      const handle = candidate ? `@${candidate}` : cleanUrl;
      return { handle, url: cleanUrl, platform: detected ?? undefined };
    } catch {
      // fallthrough
    }
  }

  // Plain handle form
  const cleaned = trimmed.replace(/\s+/g, '');
  return { handle: cleaned.startsWith('@') ? cleaned : `@${cleaned}` };
}

function stripQueryFragments(url: URL): string {
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}

export function parseSocialLinksJson(raw: string | null | undefined): SocialLink[] {
  if (!raw) return [];
  try {
    return cleanLinks(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function serializeSocialLinks(links: SocialLink[]): string | null {
  const cleaned = cleanLinks(links);
  return cleaned.length ? JSON.stringify(cleaned) : null;
}
