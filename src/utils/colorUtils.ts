export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number; // 0-360
  s: number; // 0-100
  l: number; // 0-100
}

export interface OKLCH {
  l: number; // 0-1 (Lightness)
  c: number; // 0-0.4 (Chroma)
  h: number; // 0-360 (Hue)
}

// Convert HEX string to RGB
export function hexToRgb(hex: string): RGB {
  // Normalize hex
  let cleanHex = hex.replace(/^#/, '');
  if (cleanHex.length === 3) {
    cleanHex = cleanHex.split('').map(char => char + char).join('');
  }
  const num = parseInt(cleanHex, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

// Convert RGB to HEX string
export function rgbToHex({ r, g, b }: RGB): string {
  const clamp = (val: number) => Math.max(0, Math.min(255, Math.round(val)));
  return '#' + ((1 << 24) + (clamp(r) << 16) + (clamp(g) << 8) + clamp(b))
    .toString(16)
    .slice(1)
    .toUpperCase();
}

// Convert RGB to HSL
export function rgbToHsl({ r, g, b }: RGB): HSL {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

// Convert HSL to RGB
export function hslToRgb({ h, s, l }: HSL): RGB {
  h /= 360;
  s /= 100;
  l /= 100;
  let r = l;
  let g = l;
  let b = l;

  if (s !== 0) {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255)
  };
}

// Convert sRGB to OKLCH
export function rgbToOklch({ r, g, b }: RGB): OKLCH {
  // 1. Convert to linear sRGB
  const sRGBtoLinear = (c: number) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };

  const lr = sRGBtoLinear(r);
  const lg = sRGBtoLinear(g);
  const lb = sRGBtoLinear(b);

  // 2. Linear sRGB to LMS
  const l_lms = 0.4122214708 * lr + 0.5363113620 * lg + 0.0514459919 * lb;
  const m_lms = 0.1159079555 * lr + 0.8153401540 * lg + 0.0687520023 * lb;
  const s_lms = 0.0637403487 * lr + 0.2079059758 * lg + 0.7981566170 * lb;

  // 3. Apply non-linear response
  const l_prime = Math.sign(l_lms) * Math.pow(Math.abs(l_lms), 1 / 3);
  const m_prime = Math.sign(m_lms) * Math.pow(Math.abs(m_lms), 1 / 3);
  const s_prime = Math.sign(s_lms) * Math.pow(Math.abs(s_lms), 1 / 3);

  // 4. Convert to Oklab L, a, b
  const L = 0.2104542553 * l_prime + 0.7936177850 * m_prime - 0.0040720468 * s_prime;
  const a = 1.9779984951 * l_prime - 2.4285922050 * m_prime + 0.4505937099 * s_prime;
  const b_coord = 0.0259040371 * l_prime + 0.7827717662 * m_prime - 0.8086757660 * s_prime;

  // 5. Convert to Oklch
  const C = Math.sqrt(a * a + b_coord * b_coord);
  let h = Math.atan2(b_coord, a) * (180 / Math.PI);
  if (h < 0) h += 360;

  // Round values nicely
  return {
    l: Math.round(L * 1000) / 1000,
    c: Math.round(C * 1000) / 1000,
    h: Math.round(h * 10) / 10
  };
}

// Convert OKLCH to RGB (for completeness, standard formula)
export function oklchToRgb({ l: L, c: C, h }: OKLCH): RGB {
  const hRad = h * (Math.PI / 180);
  const a = C * Math.cos(hRad);
  const b = C * Math.sin(hRad);

  // Oklab to LMS'
  const l_prime = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_prime = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_prime = L - 0.0894841775 * a - 1.2914855480 * b;

  // LMS' to LMS
  const l_lms = Math.pow(l_prime, 3);
  const m_lms = Math.pow(m_prime, 3);
  const s_lms = Math.pow(s_prime, 3);

  // LMS to Linear sRGB
  const lr = +4.0767416621 * l_lms - 3.3077115913 * m_lms + 0.2309699292 * s_lms;
  const lg = -1.2684380046 * l_lms + 2.6097574011 * m_lms - 0.3413193965 * s_lms;
  const lb = -0.0041960863 * l_lms - 0.7034186148 * m_lms + 1.7076147010 * s_lms;

  // Linear sRGB to standard sRGB
  const linearToSRGB = (c: number) => {
    return Math.max(0, Math.min(255, Math.round(
      c <= 0.0031308 ? c * 12.92 * 255 : (1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255
    )));
  };

  return {
    r: linearToSRGB(lr),
    g: linearToSRGB(lg),
    b: linearToSRGB(lb)
  };
}

// Convert HEX directly to OKLCH
export function hexToOklch(hex: string): OKLCH {
  return rgbToOklch(hexToRgb(hex));
}

// Convert OKLCH directly to HEX
export function oklchToHex(oklch: OKLCH): string {
  return rgbToHex(oklchToRgb(oklch));
}

// Calculate WCAG Contrast Ratio
export function calculateContrast(hex1: string, hex2: string): number {
  const getLuminance = (hex: string) => {
    const rgb = hexToRgb(hex);
    const parts = [rgb.r, rgb.g, rgb.b].map(val => {
      const s = val / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
  };

  const l1 = getLuminance(hex1);
  const l2 = getLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// Generate harmonized color palette based on base HEX
export function generateHarmonizedPalette(baseHex: string, type: 'complementary' | 'analogous' | 'triadic' | 'monochromatic'): string[] {
  const rgb = hexToRgb(baseHex);
  const hsl = rgbToHsl(rgb);

  switch (type) {
    case 'complementary': {
      const compHue = (hsl.h + 180) % 360;
      return [
        baseHex,
        rgbToHex(hslToRgb({ h: compHue, s: hsl.s, l: hsl.l })),
        rgbToHex(hslToRgb({ h: hsl.h, s: Math.max(10, hsl.s - 20), l: Math.min(95, hsl.l + 10) })),
        rgbToHex(hslToRgb({ h: compHue, s: Math.max(10, hsl.s - 20), l: Math.min(95, hsl.l + 10) })),
        rgbToHex(hslToRgb({ h: hsl.h, s: hsl.s, l: Math.max(10, hsl.l - 20) })),
      ];
    }
    case 'analogous': {
      const h1 = (hsl.h + 30) % 360;
      const h2 = (hsl.h - 30 + 360) % 360;
      return [
        rgbToHex(hslToRgb({ h: h2, s: hsl.s, l: hsl.l })),
        baseHex,
        rgbToHex(hslToRgb({ h: h1, s: hsl.s, l: hsl.l })),
        rgbToHex(hslToRgb({ h: h2, s: Math.max(10, hsl.s - 15), l: Math.max(15, hsl.l - 15) })),
        rgbToHex(hslToRgb({ h: h1, s: Math.max(10, hsl.s - 15), l: Math.max(15, hsl.l - 15) })),
      ];
    }
    case 'triadic': {
      const h1 = (hsl.h + 120) % 360;
      const h2 = (hsl.h + 240) % 360;
      return [
        baseHex,
        rgbToHex(hslToRgb({ h: h1, s: hsl.s, l: hsl.l })),
        rgbToHex(hslToRgb({ h: h2, s: hsl.s, l: hsl.l })),
        rgbToHex(hslToRgb({ h: h1, s: Math.max(10, hsl.s - 20), l: Math.max(15, hsl.l - 15) })),
        rgbToHex(hslToRgb({ h: h2, s: Math.max(10, hsl.s - 20), l: Math.max(15, hsl.l - 15) })),
      ];
    }
    case 'monochromatic': {
      return [
        rgbToHex(hslToRgb({ h: hsl.h, s: hsl.s, l: Math.min(95, hsl.l + 30) })),
        rgbToHex(hslToRgb({ h: hsl.h, s: Math.max(10, hsl.s - 10), l: Math.min(85, hsl.l + 15) })),
        baseHex,
        rgbToHex(hslToRgb({ h: hsl.h, s: hsl.s, l: Math.max(15, hsl.l - 15) })),
        rgbToHex(hslToRgb({ h: hsl.h, s: Math.max(10, hsl.s - 20), l: Math.max(10, hsl.l - 30) })),
      ];
    }
    default:
      return [baseHex];
  }
}
