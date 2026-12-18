import opentype from 'opentype.js';

export type GoogleFontCategory = 'sans-serif' | 'serif' | 'display' | 'handwriting' | 'monospace';

export interface GoogleFontEntry {
  family: string;
  category: GoogleFontCategory;
  weights: number[];
}

export const CURATED_GOOGLE_FONTS: GoogleFontEntry[] = [
  // Sans-serif
  { family: 'Outfit', category: 'sans-serif', weights: [300, 400, 500, 600, 700, 800, 900] },
  { family: 'Plus Jakarta Sans', category: 'sans-serif', weights: [400, 500, 600, 700, 800] },
  { family: 'Space Grotesk', category: 'sans-serif', weights: [300, 400, 500, 600, 700] },
  { family: 'DM Sans', category: 'sans-serif', weights: [400, 500, 600, 700, 800] },
  { family: 'Manrope', category: 'sans-serif', weights: [400, 500, 600, 700, 800] },
  { family: 'Montserrat', category: 'sans-serif', weights: [300, 400, 500, 600, 700, 800, 900] },
  { family: 'Poppins', category: 'sans-serif', weights: [300, 400, 500, 600, 700, 800, 900] },
  { family: 'Sora', category: 'sans-serif', weights: [300, 400, 500, 600, 700, 800] },
  { family: 'Urbanist', category: 'sans-serif', weights: [300, 400, 500, 600, 700, 800, 900] },
  { family: 'Raleway', category: 'sans-serif', weights: [300, 400, 500, 600, 700, 800, 900] },
  { family: 'Rubik', category: 'sans-serif', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Work Sans', category: 'sans-serif', weights: [300, 400, 500, 600, 700, 800] },
  { family: 'Archivo', category: 'sans-serif', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Inter', category: 'sans-serif', weights: [300, 400, 500, 600, 700, 800, 900] },
  { family: 'Figtree', category: 'sans-serif', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Bricolage Grotesque', category: 'sans-serif', weights: [400, 500, 600, 700, 800] },
  { family: 'Albert Sans', category: 'sans-serif', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Jost', category: 'sans-serif', weights: [300, 400, 500, 600, 700, 800, 900] },
  { family: 'Lexend', category: 'sans-serif', weights: [300, 400, 500, 600, 700, 800] },
  { family: 'Red Hat Display', category: 'sans-serif', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Epilogue', category: 'sans-serif', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Barlow', category: 'sans-serif', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Lato', category: 'sans-serif', weights: [300, 400, 700, 900] },
  { family: 'Quicksand', category: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'Exo 2', category: 'sans-serif', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Josefin Sans', category: 'sans-serif', weights: [300, 400, 500, 600, 700] },
  { family: 'Kanit', category: 'sans-serif', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Oswald', category: 'sans-serif', weights: [400, 500, 600, 700] },
  // Display
  { family: 'Syne', category: 'display', weights: [400, 500, 600, 700, 800] },
  { family: 'Unbounded', category: 'display', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Bebas Neue', category: 'display', weights: [400] },
  { family: 'Anton', category: 'display', weights: [400] },
  { family: 'Righteous', category: 'display', weights: [400] },
  { family: 'Cinzel', category: 'display', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Orbitron', category: 'display', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Audiowide', category: 'display', weights: [400] },
  { family: 'Michroma', category: 'display', weights: [400] },
  { family: 'Comfortaa', category: 'display', weights: [400, 500, 600, 700] },
  { family: 'Abril Fatface', category: 'display', weights: [400] },
  { family: 'Alfa Slab One', category: 'display', weights: [400] },
  { family: 'Chakra Petch', category: 'display', weights: [400, 500, 600, 700] },
  { family: 'Syncopate', category: 'display', weights: [400, 700] },
  { family: 'Russo One', category: 'display', weights: [400] },
  { family: 'Bungee', category: 'display', weights: [400] },
  { family: 'Press Start 2P', category: 'display', weights: [400] },
  { family: 'Silkscreen', category: 'display', weights: [400, 700] },
  // Serif
  { family: 'Playfair Display', category: 'serif', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Cormorant Garamond', category: 'serif', weights: [400, 500, 600, 700] },
  { family: 'DM Serif Display', category: 'serif', weights: [400] },
  { family: 'Bodoni Moda', category: 'serif', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Libre Baskerville', category: 'serif', weights: [400, 700] },
  { family: 'Lora', category: 'serif', weights: [400, 500, 600, 700] },
  { family: 'Merriweather', category: 'serif', weights: [400, 700, 900] },
  { family: 'Newsreader', category: 'serif', weights: [400, 500, 600, 700] },
  { family: 'EB Garamond', category: 'serif', weights: [400, 500, 600, 700, 800] },
  { family: 'Spectral', category: 'serif', weights: [400, 500, 600, 700, 800] },
  { family: 'Prata', category: 'serif', weights: [400] },
  { family: 'Yeseva One', category: 'serif', weights: [400] },
  // Monospace
  { family: 'JetBrains Mono', category: 'monospace', weights: [400, 500, 600, 700, 800] },
  { family: 'IBM Plex Mono', category: 'monospace', weights: [400, 500, 600, 700] },
  { family: 'Space Mono', category: 'monospace', weights: [400, 700] },
  { family: 'DM Mono', category: 'monospace', weights: [400, 500] },
  { family: 'Roboto Mono', category: 'monospace', weights: [400, 500, 600, 700] },
  { family: 'Fira Code', category: 'monospace', weights: [400, 500, 600, 700] },
  // Handwriting
  { family: 'Caveat', category: 'handwriting', weights: [400, 500, 600, 700] },
  { family: 'Pacifico', category: 'handwriting', weights: [400] },
  { family: 'Dancing Script', category: 'handwriting', weights: [400, 500, 600, 700] },
  { family: 'Permanent Marker', category: 'handwriting', weights: [400] },
];

const GOOGLE_FONTS_CATALOG_URLS = [
  'https://cdn.jsdelivr.net/npm/google-font-metadata@latest/data/google-fonts-v2.json',
  'https://cdn.jsdelivr.net/npm/google-fonts-complete@latest/api-response.json',
];

function normalizeCategory(raw: unknown): GoogleFontCategory {
  const s = String(raw || '').toLowerCase();
  if (s.includes('sans')) return 'sans-serif';
  if (s.includes('serif')) return 'serif';
  if (s.includes('mono')) return 'monospace';
  if (s.includes('hand') || s.includes('script')) return 'handwriting';
  return 'display';
}

function parseWeights(raw: unknown): number[] {
  const found = new Set<number>();
  if (Array.isArray(raw)) {
    for (const v of raw) {
      const m = String(v).match(/\d{3}/);
      if (m) found.add(Number(m[0]));
      else if (String(v) === 'regular') found.add(400);
    }
  } else if (raw && typeof raw === 'object') {
    for (const k of Object.keys(raw as Record<string, unknown>)) {
      const m = k.match(/\d{3}/);
      if (m) found.add(Number(m[0]));
    }
  }
  if (found.size === 0) found.add(400);
  return Array.from(found).sort((a, b) => a - b);
}

let cachedCatalog: GoogleFontEntry[] | null = null;
let catalogSource: 'full' | 'fallback' = 'fallback';

export async function loadGoogleFontsCatalog(): Promise<{
  fonts: GoogleFontEntry[];
  source: 'full' | 'fallback';
}> {
  if (cachedCatalog) {
    return { fonts: cachedCatalog, source: catalogSource };
  }

  for (const url of GOOGLE_FONTS_CATALOG_URLS) {
    try {
      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) continue;
      const data = await res.json();
      const map = new Map<string, GoogleFontEntry>();

      if (Array.isArray(data?.items)) {
        for (const item of data.items) {
          if (!item?.family) continue;
          map.set(item.family, {
            family: String(item.family),
            category: normalizeCategory(item.category),
            weights: parseWeights(item.variants),
          });
        }
      } else if (data && typeof data === 'object') {
        for (const val of Object.values(data as Record<string, Record<string, unknown>>)) {
          if (!val?.family) continue;
          map.set(String(val.family), {
            family: String(val.family),
            category: normalizeCategory(val.category),
            weights: parseWeights(val.weights ?? val.variants),
          });
        }
      }

      if (map.size > 200) {
        // Ensure curated favorites exist at top priority with clean weights
        for (const fav of CURATED_GOOGLE_FONTS) {
          if (!map.has(fav.family)) map.set(fav.family, fav);
        }
        cachedCatalog = Array.from(map.values()).sort((a, b) => a.family.localeCompare(b.family));
        catalogSource = 'full';
        return { fonts: cachedCatalog, source: 'full' };
      }
    } catch {
      // try next mirror
    }
  }

  cachedCatalog = [...CURATED_GOOGLE_FONTS];
  catalogSource = 'fallback';
  return { fonts: cachedCatalog, source: 'fallback' };
}

const loadedFamilies = new Set<string>(['Outfit', 'JetBrains Mono']);

/** Dynamically inject a Google Fonts stylesheet for a user-selected lockup family */
export function ensureGoogleFontLoaded(family: string, weights: number[] = [300, 400, 500, 600, 700, 800, 900]): void {
  if (typeof document === 'undefined' || !family) return;
  const key = family.trim();
  if (!key || loadedFamilies.has(key)) return;
  loadedFamilies.add(key);

  const encoded = encodeURIComponent(key).replace(/%20/g, '+');
  const wStr = Array.from(new Set(weights)).sort((a, b) => a - b).join(';');
  const href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@${wStr}&display=swap`;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.binksyFont = key;
  document.head.appendChild(link);
}

const parsedFontCache = new Map<string, opentype.Font | null>();

/**
 * Fetch the TTF/OTF font binary from Google Fonts CSS (using a legacy User-Agent/plain fetch
 * that yields TTF URLs in Google Fonts v1/v2 or jsDelivr fontsource) and parse with opentype.js
 * so SVG lockups can be exported as true vector outlines.
 */
export async function loadOpentypeFont(family: string, weight = 700): Promise<opentype.Font | null> {
  const cacheKey = `${family}:${weight}`;
  if (parsedFontCache.has(cacheKey)) {
    return parsedFontCache.get(cacheKey) ?? null;
  }

  const slug = family.toLowerCase().trim().replace(/\s+/g, '-');
  const candidateUrls: string[] = [];

  // 1. Try Google Fonts CSS endpoint for TTF/WOFF URL
  try {
    const encoded = encodeURIComponent(family).replace(/%20/g, '+');
    const cssRes = await fetch(`https://fonts.googleapis.com/css?family=${encoded}:${weight}`);
    if (cssRes.ok) {
      const css = await cssRes.text();
      const matches = [...css.matchAll(/url\((https?:\/\/[^)]+\.(?:ttf|otf|woff))\)/gi)];
      for (const m of matches) {
        candidateUrls.push(m[1]);
      }
    }
  } catch {
    // fallback below
  }

  // 2. Fallback to jsDelivr @fontsource WOFF (opentype.js supports TTF, OTF, and WOFF 1.0!)
  candidateUrls.push(
    `https://cdn.jsdelivr.net/npm/@fontsource/${slug}/files/${slug}-latin-${weight}-normal.woff`,
    `https://cdn.jsdelivr.net/npm/@fontsource/${slug}/files/${slug}-latin-400-normal.woff`,
  );

  for (const url of candidateUrls) {
    try {
      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) continue;
      const buf = await res.arrayBuffer();
      const font = opentype.parse(buf);
      parsedFontCache.set(cacheKey, font);
      return font;
    } catch {
      // try next URL
    }
  }

  parsedFontCache.set(cacheKey, null);
  return null;
}

/** Render a line of text into an SVG `<path d="..." />` string aligned horizontally at (x, baselineY) */
export function textToSvgOutlinePath(
  font: opentype.Font,
  text: string,
  fontSize: number,
  letterSpacingPx: number,
  x: number,
  baselineY: number,
  align: 'start' | 'center' | 'end',
): { d: string; width: number } {
  const glyphs = font.stringToGlyphs(text);
  const scale = fontSize / font.unitsPerEm;
  let totalWidth = 0;
  for (let i = 0; i < glyphs.length; i++) {
    const g = glyphs[i];
    totalWidth += (g.advanceWidth ?? 0) * scale;
    if (i < glyphs.length - 1) {
      const kern = font.getKerningValue(g, glyphs[i + 1]) * scale;
      totalWidth += kern + letterSpacingPx;
    }
  }

  let cursorX = x;
  if (align === 'center') cursorX = x - totalWidth / 2;
  else if (align === 'end') cursorX = x - totalWidth;

  const path = new opentype.Path();
  for (let i = 0; i < glyphs.length; i++) {
    const g = glyphs[i];
    const gPath = g.getPath(cursorX, baselineY, fontSize);
    path.extend(gPath);
    cursorX += (g.advanceWidth ?? 0) * scale;
    if (i < glyphs.length - 1) {
      cursorX += font.getKerningValue(g, glyphs[i + 1]) * scale + letterSpacingPx;
    }
  }
  return { d: path.toPathData(2), width: totalWidth };
}
