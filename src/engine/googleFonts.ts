import opentype from 'opentype.js';

export type GoogleFontCategory = 'sans-serif' | 'serif' | 'display' | 'handwriting' | 'monospace';
export type FontSource = 'google' | 'local';

export interface GoogleFontEntry {
  family: string;
  category: GoogleFontCategory;
  weights: number[];
  source?: FontSource;
}

interface BrowserFontData {
  family: string;
  fullName: string;
  postscriptName: string;
  style: string;
  blob: () => Promise<Blob>;
}

declare global {
  interface Window {
    queryLocalFonts?: () => Promise<BrowserFontData[]>;
  }
}

const SYSTEM_FONT_PROBES: Array<{ family: string; category: GoogleFontCategory; weights: number[] }> = [
  // macOS & Apple
  { family: 'SF Pro Display', category: 'sans-serif', weights: [300, 400, 500, 600, 700, 800, 900] },
  { family: 'SF Pro Text', category: 'sans-serif', weights: [400, 500, 600, 700] },
  { family: 'SF Mono', category: 'monospace', weights: [400, 500, 600, 700] },
  { family: 'New York', category: 'serif', weights: [400, 500, 600, 700] },
  { family: 'Helvetica Neue', category: 'sans-serif', weights: [300, 400, 500, 700, 800] },
  { family: 'Helvetica', category: 'sans-serif', weights: [300, 400, 700] },
  { family: 'Avenir Next', category: 'sans-serif', weights: [400, 500, 600, 700, 800] },
  { family: 'Avenir', category: 'sans-serif', weights: [300, 400, 500, 700, 800] },
  { family: 'Futura', category: 'sans-serif', weights: [400, 500, 700] },
  { family: 'Gill Sans', category: 'sans-serif', weights: [300, 400, 600, 700] },
  { family: 'Optima', category: 'sans-serif', weights: [400, 700] },
  { family: 'Baskerville', category: 'serif', weights: [400, 600, 700] },
  { family: 'Didot', category: 'serif', weights: [400, 700] },
  { family: 'Palatino', category: 'serif', weights: [400, 700] },
  { family: 'American Typewriter', category: 'serif', weights: [400, 600, 700] },
  { family: 'Copperplate', category: 'display', weights: [400, 700] },
  { family: 'Menlo', category: 'monospace', weights: [400, 700] },
  { family: 'Monaco', category: 'monospace', weights: [400] },
  // Windows & Cross-platform
  { family: 'Segoe UI Variable', category: 'sans-serif', weights: [300, 400, 600, 700] },
  { family: 'Segoe UI', category: 'sans-serif', weights: [300, 400, 600, 700] },
  { family: 'Bahnschrift', category: 'sans-serif', weights: [300, 400, 600, 700] },
  { family: 'Aptos', category: 'sans-serif', weights: [400, 600, 700] },
  { family: 'Calibri', category: 'sans-serif', weights: [300, 400, 700] },
  { family: 'Cambria', category: 'serif', weights: [400, 700] },
  { family: 'Candara', category: 'sans-serif', weights: [400, 700] },
  { family: 'Consolas', category: 'monospace', weights: [400, 700] },
  { family: 'Cascadia Code', category: 'monospace', weights: [400, 600, 700] },
  { family: 'Corbel', category: 'sans-serif', weights: [400, 700] },
  { family: 'Franklin Gothic Medium', category: 'sans-serif', weights: [400, 700] },
  { family: 'Garamond', category: 'serif', weights: [400, 700] },
  { family: 'Georgia', category: 'serif', weights: [400, 700] },
  { family: 'Impact', category: 'display', weights: [400] },
  { family: 'Lucida Console', category: 'monospace', weights: [400] },
  { family: 'Palatino Linotype', category: 'serif', weights: [400, 700] },
  { family: 'Tahoma', category: 'sans-serif', weights: [400, 700] },
  { family: 'Trebuchet MS', category: 'sans-serif', weights: [400, 700] },
  { family: 'Verdana', category: 'sans-serif', weights: [400, 700] },
  { family: 'Arial', category: 'sans-serif', weights: [400, 700, 900] },
  { family: 'Arial Black', category: 'display', weights: [900] },
  { family: 'Times New Roman', category: 'serif', weights: [400, 700] },
  { family: 'Courier New', category: 'monospace', weights: [400, 700] },
];

const localFontDataMap = new Map<string, Array<{ weight: number; data: BrowserFontData }>>();
const uploadedFontBuffers = new Map<string, ArrayBuffer>();
const knownLocalFamilies = new Set<string>();

function styleToWeight(style: string): number {
  const s = style.toLowerCase();
  if (s.includes('thin') || s.includes('hairline')) return 100;
  if (s.includes('extralight') || s.includes('extra light') || s.includes('ultralight')) return 200;
  if (s.includes('light')) return 300;
  if (s.includes('medium')) return 500;
  if (s.includes('semibold') || s.includes('semi bold') || s.includes('demibold') || s.includes('demi')) return 600;
  if (s.includes('extrabold') || s.includes('extra bold') || s.includes('ultrabold') || s.includes('heavy')) return 800;
  if (s.includes('black') || s.includes('ultra')) return 900;
  if (s.includes('bold')) return 700;
  return 400;
}

function guessLocalCategory(family: string): GoogleFontCategory {
  const f = family.toLowerCase();
  if (/(mono|code|consolas|menlo|monaco|courier|terminal)/.test(f)) return 'monospace';
  if (/(serif|garamond|baskerville|didot|georgia|cambria|palatino|times|bodoni|caslon|new york|typewriter)/.test(f)) {
    return 'serif';
  }
  if (/(script|hand|brush|cursive|snell|zapfino|chalk|marker|comic)/.test(f)) return 'handwriting';
  if (/(impact|copperplate|display|poster|stencil|black|condensed|compressed|wide|extended)/.test(f)) {
    return 'display';
  }
  return 'sans-serif';
}

export function isLocalFontFamily(family: string): boolean {
  return knownLocalFamilies.has(family.trim().toLowerCase());
}

export function registerCustomLocalFamily(family: string): GoogleFontEntry {
  const clean = family.trim();
  knownLocalFamilies.add(clean.toLowerCase());
  return {
    family: clean,
    category: guessLocalCategory(clean),
    weights: [300, 400, 500, 600, 700, 800, 900],
    source: 'local',
  };
}

export function supportsQueryLocalFonts(): boolean {
  return typeof window !== 'undefined' && typeof window.queryLocalFonts === 'function';
}

/**
 * Detect genuinely installed macOS & Windows system fonts via Canvas 2D metric comparison
 * (zero permissions required, works on Safari, Firefox, Chrome & Edge).
 */
export function detectInstalledSystemFonts(): GoogleFontEntry[] {
  if (typeof document === 'undefined') return [];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const testString = 'mmmmmmmmmmlliWWWM0123456789';
  const baseFamilies = ['monospace', 'sans-serif', 'serif'] as const;
  const baseWidths = baseFamilies.map((base) => {
    ctx.font = `72px ${base}`;
    return ctx.measureText(testString).width;
  });

  const installed: GoogleFontEntry[] = [];
  for (const probe of SYSTEM_FONT_PROBES) {
    let matched = false;
    for (let i = 0; i < baseFamilies.length; i++) {
      ctx.font = `72px '${probe.family}', ${baseFamilies[i]}`;
      if (Math.abs(ctx.measureText(testString).width - baseWidths[i]) > 0.4) {
        matched = true;
        break;
      }
    }
    if (matched) {
      knownLocalFamilies.add(probe.family.toLowerCase());
      installed.push({ ...probe, source: 'local' });
    }
  }
  return installed;
}

/**
 * Query ALL fonts installed on macOS or Windows via the W3C Local Font Access API
 * (`window.queryLocalFonts`). Caches FontData handles so vector SVG outlining also works.
 */
export async function queryAllLocalComputerFonts(): Promise<{
  status: 'loaded' | 'unsupported' | 'denied';
  fonts: GoogleFontEntry[];
}> {
  if (!supportsQueryLocalFonts()) {
    return { status: 'unsupported', fonts: detectInstalledSystemFonts() };
  }

  try {
    const rawList = await window.queryLocalFonts!();
    const grouped = new Map<string, Set<number>>();

    for (const item of rawList) {
      const fam = (item.family || '').trim();
      if (!fam || fam.startsWith('.')) continue; // skip hidden macOS internal '.' fonts
      const w = styleToWeight(item.style || 'Regular');
      knownLocalFamilies.add(fam.toLowerCase());

      if (!grouped.has(fam)) grouped.set(fam, new Set<number>());
      grouped.get(fam)!.add(w);

      const key = fam.toLowerCase();
      if (!localFontDataMap.has(key)) localFontDataMap.set(key, []);
      localFontDataMap.get(key)!.push({ weight: w, data: item });
    }

    const fonts: GoogleFontEntry[] = Array.from(grouped.entries())
      .map(([family, weightSet]) => ({
        family,
        category: guessLocalCategory(family),
        weights: Array.from(weightSet).sort((a, b) => a - b),
        source: 'local' as const,
      }))
      .sort((a, b) => a.family.localeCompare(b.family));

    return { status: 'loaded', fonts };
  } catch {
    return { status: 'denied', fonts: detectInstalledSystemFonts() };
  }
}

/**
 * Import local .ttf / .otf / .woff / .woff2 font files directly from macOS or Windows disk
 * (works on Safari, Firefox, Chrome & Edge) and register them both in CSS FontFace and opentype cache.
 */
export async function importLocalFontFiles(files: FileList | File[]): Promise<GoogleFontEntry[]> {
  const list = Array.from(files);
  const imported: GoogleFontEntry[] = [];

  for (const file of list) {
    try {
      const buffer = await file.arrayBuffer();
      let familyName = file.name.replace(/\.(ttf|otf|woff2?|ttc)$/i, '').replace(/[_-]+/g, ' ').trim();
      let parsed: opentype.Font | null = null;

      try {
        parsed = opentype.parse(buffer.slice(0));
        const namesObj = parsed.names as unknown as Record<string, Record<string, string> | undefined>;
        const metaName =
          namesObj?.preferredFamily?.en ||
          namesObj?.fontFamily?.en ||
          Object.values(namesObj?.fontFamily ?? {})[0];
        if (typeof metaName === 'string' && metaName.trim().length > 0) {
          familyName = metaName.trim();
        }
      } catch {
        // woff2 or collection can still render via FontFace even if opentype.js cannot parse it directly
      }

      if (!familyName) continue;

      if (typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
        const face = new FontFace(familyName, buffer.slice(0));
        await face.load();
        document.fonts.add(face);
      }

      const key = familyName.toLowerCase();
      knownLocalFamilies.add(key);
      uploadedFontBuffers.set(key, buffer);
      if (parsed) {
        parsedFontCache.set(`${familyName}:400`, parsed);
        parsedFontCache.set(`${familyName}:700`, parsed);
      }

      imported.push({
        family: familyName,
        category: guessLocalCategory(familyName),
        weights: [300, 400, 500, 600, 700, 800, 900],
        source: 'local',
      });
    } catch {
      // skip unreadable file
    }
  }

  return imported;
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

/** Dynamically inject a Google Fonts stylesheet for a user-selected Google family (skips local computer fonts) */
export function ensureGoogleFontLoaded(family: string, weights: number[] = [300, 400, 500, 600, 700, 800, 900]): void {
  if (typeof document === 'undefined' || !family) return;
  const key = family.trim();
  if (!key || loadedFamilies.has(key) || isLocalFontFamily(key)) return;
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

  const lower = family.trim().toLowerCase();

  // 0a. Check directly imported local .ttf/.otf/.woff files
  const uploadedBuf = uploadedFontBuffers.get(lower);
  if (uploadedBuf) {
    try {
      const font = opentype.parse(uploadedBuf.slice(0));
      parsedFontCache.set(cacheKey, font);
      return font;
    } catch {
      // fall through
    }
  }

  // 0b. Check system fonts loaded via window.queryLocalFonts() (macOS / Windows native SFNT blob!)
  const localHandles = localFontDataMap.get(lower);
  if (localHandles && localHandles.length > 0) {
    const sorted = [...localHandles].sort(
      (a, b) => Math.abs(a.weight - weight) - Math.abs(b.weight - weight),
    );
    for (const candidate of sorted) {
      try {
        const blob = await candidate.data.blob();
        const buf = await blob.arrayBuffer();
        const font = opentype.parse(buf);
        parsedFontCache.set(cacheKey, font);
        return font;
      } catch {
        // try next style variant
      }
    }
  }

  if (isLocalFontFamily(family)) {
    parsedFontCache.set(cacheKey, null);
    return null;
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
