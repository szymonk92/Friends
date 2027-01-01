import { fz } from '../tokens';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

it.each(['ink', 'textMute', 'textMute2', 'textMute3', 'textDim', 'textBody', 'warn', 'danger'] as const)(
  '%s is readable on paper (4.5:1)',
  (name) => {
    expect((luminance(fz.paper) + 0.05) / (luminance(fz[name]) + 0.05)).toBeGreaterThanOrEqual(4.5);
  }
);
