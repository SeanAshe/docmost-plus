import {
  ALL_EXCALIDRAW_HAND_FONT_SUBSETS,
  EXCALIFONT_SUBSETS,
  XIAOLAI_SUBSETS,
} from './excalidraw-font-manifest';
import type { FontSubsetEntry } from './excalidraw-font-manifest';
import type { TreeDiagramData, TreeNode } from './types';

export type { FontSubsetEntry };
export {
  ALL_EXCALIDRAW_HAND_FONT_SUBSETS,
  EXCALIFONT_SUBSETS,
  XIAOLAI_SUBSETS,
};

const STYLE_ELEMENT_ID = 'docmost-mindtree-excalidraw-fonts';

// Vite emits these .woff2 files as lazy static assets (never inlined into JS bundle beyond tiny files)
// and resolves URLs cleanly in both packages/mindmap-plugin playground and apps/client production builds.
const excalifontModules = import.meta.glob<string>(
  '../../../node_modules/@excalidraw/excalidraw/dist/prod/fonts/Excalifont/*.woff2',
  { query: '?url', import: 'default', eager: true },
);

const xiaolaiModules = import.meta.glob<string>(
  '../../../node_modules/@excalidraw/excalidraw/dist/prod/fonts/Xiaolai/*.woff2',
  { query: '?url', import: 'default', eager: true },
);

const fontUrlByFile = new Map<string, string>();
for (const [key, url] of Object.entries(excalifontModules)) {
  const fileName = key.split('/').pop();
  if (fileName && typeof url === 'string') {
    fontUrlByFile.set(`Excalifont/${fileName}`, url);
  }
}
for (const [key, url] of Object.entries(xiaolaiModules)) {
  const fileName = key.split('/').pop();
  if (fileName && typeof url === 'string') {
    fontUrlByFile.set(`Xiaolai/${fileName}`, url);
  }
}

export function getExcalidrawFontAssetUrl(file: string): string | undefined {
  return fontUrlByFile.get(file);
}

// ---------------------------------------------------------------------------
// Unicode-Range Parsing & Matching
// ---------------------------------------------------------------------------

export type UnicodeInterval = readonly [start: number, end: number];

const parsedRangeCache = new Map<string, UnicodeInterval[]>();

export function parseUnicodeRange(rangeStr: string): UnicodeInterval[] {
  const cached = parsedRangeCache.get(rangeStr);
  if (cached) return cached;

  const intervals: UnicodeInterval[] = [];
  const parts = rangeStr.split(',');
  for (const rawPart of parts) {
    const token = rawPart.trim().replace(/^U\+/i, '');
    if (!token) continue;
    if (token.includes('-')) {
      const [startHex, endHex] = token.split('-');
      const start = parseInt(startHex, 16);
      const end = parseInt(endHex, 16);
      if (!Number.isNaN(start) && !Number.isNaN(end)) {
        intervals.push([start, end]);
      }
    } else if (token.includes('?')) {
      const start = parseInt(token.replace(/\?/g, '0'), 16);
      const end = parseInt(token.replace(/\?/g, 'F'), 16);
      if (!Number.isNaN(start) && !Number.isNaN(end)) {
        intervals.push([start, end]);
      }
    } else {
      const cp = parseInt(token, 16);
      if (!Number.isNaN(cp)) {
        intervals.push([cp, cp]);
      }
    }
  }

  parsedRangeCache.set(rangeStr, intervals);
  return intervals;
}

export function codePointInRange(cp: number, rangeStr: string): boolean {
  const intervals = parseUnicodeRange(rangeStr);
  for (let i = 0; i < intervals.length; i += 1) {
    const [start, end] = intervals[i];
    if (cp >= start && cp <= end) {
      return true;
    }
  }
  return false;
}

/**
 * Matches ONLY the minimal Excalifont (Latin/symbols) and Xiaolai (Chinese hand-drawn)
 * unicode-range `.woff2` subsets needed to render `text`.
 */
export function matchFontSubsetsForText(text: string): FontSubsetEntry[] {
  if (!text) return [];
  const uniqueCodePoints = new Set<number>();
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && cp !== 0x0a && cp !== 0x0d) {
      uniqueCodePoints.add(cp);
    }
  }
  if (uniqueCodePoints.size === 0) return [];

  const matchedFiles = new Set<string>();
  const matchedEntries: FontSubsetEntry[] = [];

  for (const cp of uniqueCodePoints) {
    let coveredByExcalifont = false;
    for (const entry of EXCALIFONT_SUBSETS) {
      if (codePointInRange(cp, entry.unicodeRange)) {
        coveredByExcalifont = true;
        if (!matchedFiles.has(entry.file)) {
          matchedFiles.add(entry.file);
          matchedEntries.push(entry);
        }
        break;
      }
    }
    if (!coveredByExcalifont) {
      for (const entry of XIAOLAI_SUBSETS) {
        if (codePointInRange(cp, entry.unicodeRange)) {
          if (!matchedFiles.has(entry.file)) {
            matchedFiles.add(entry.file);
            matchedEntries.push(entry);
          }
          break;
        }
      }
    }
  }

  return matchedEntries;
}

/**
 * Collects all label text from nodes using `fontFamily: 'hand-drawn'`.
 */
export function collectHandDrawnText(data: TreeDiagramData): string {
  const chunks: string[] = [];
  function walk(node: TreeNode) {
    if (node.style?.fontFamily === 'hand-drawn' && node.label) {
      chunks.push(node.label);
    }
    if (node.children) {
      for (const child of node.children) {
        walk(child);
      }
    }
  }
  walk(data.root);
  return chunks.join('');
}

// ---------------------------------------------------------------------------
// Browser @font-face Registration (lazy via unicode-range)
// ---------------------------------------------------------------------------

export function buildBrowserFontFaceCss(): string {
  const rules: string[] = [];
  for (const entry of ALL_EXCALIDRAW_HAND_FONT_SUBSETS) {
    const url = fontUrlByFile.get(entry.file);
    if (!url) continue;
    rules.push(
      `@font-face{font-family:"${entry.family}";src:url("${url}") format("woff2");font-weight:400;font-style:normal;font-display:swap;unicode-range:${entry.unicodeRange};}`,
    );
  }
  return rules.join('\n');
}

export function registerExcalidrawFonts(): void {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(STYLE_ELEMENT_ID)) return;

  const css = buildBrowserFontFaceCss();
  if (!css) return;

  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ELEMENT_ID;
  styleEl.textContent = css;
  document.head.appendChild(styleEl);
}

// ---------------------------------------------------------------------------
// Inline Data-URI @font-face CSS for Standalone SVG (<img> safe)
// ---------------------------------------------------------------------------

const dataUriCache = new Map<string, string>();

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function fetchFontAsDataUri(url: string): Promise<string | null> {
  if (url.startsWith('data:')) {
    return url;
  }
  const cached = dataUriCache.get(url);
  if (cached) return cached;
  if (typeof fetch !== 'function') return null;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    const dataUri = `data:font/woff2;base64,${arrayBufferToBase64(buf)}`;
    dataUriCache.set(url, dataUri);
    return dataUri;
  } catch {
    return null;
  }
}

export function buildEmbeddedFontFaceRule(
  entry: FontSubsetEntry,
  dataUri: string,
): string {
  return `@font-face{font-family:"${entry.family}";src:url("${dataUri}") format("woff2");font-weight:400;font-style:normal;unicode-range:${entry.unicodeRange};}`;
}

/**
 * Fetches & base64-encodes ONLY the Excalifont / Xiaolai `.woff2` subsets needed
 * for `text`, returning `<style>` CSS ready to embed inside standalone SVG `<defs>`.
 */
export async function buildEmbeddedFontCssForText(
  text: string,
  loader?: (entry: FontSubsetEntry, assetUrl: string | undefined) => Promise<string | null>,
): Promise<string> {
  const subsets = matchFontSubsetsForText(text);
  if (subsets.length === 0) return '';

  const rules = await Promise.all(
    subsets.map(async (entry) => {
      const assetUrl = fontUrlByFile.get(entry.file);
      const dataUri = loader
        ? await loader(entry, assetUrl)
        : assetUrl
          ? await fetchFontAsDataUri(assetUrl)
          : null;
      if (!dataUri) return null;
      return buildEmbeddedFontFaceRule(entry, dataUri);
    }),
  );

  return rules.filter((r): r is string => Boolean(r)).join('\n');
}

export async function buildEmbeddedFontCssForTree(
  data: TreeDiagramData,
  loader?: (entry: FontSubsetEntry, assetUrl: string | undefined) => Promise<string | null>,
): Promise<string> {
  const handDrawnText = collectHandDrawnText(data);
  if (!handDrawnText) return '';
  return buildEmbeddedFontCssForText(handDrawnText, loader);
}
