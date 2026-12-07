import { computeTreeLayout, LAYOUT_METRICS } from './layout';
import { validateTreeDiagramData } from './tree-ops';
import type { TreeDiagramData } from './types';

export const MINDMAP_METADATA_ATTR = 'data-mindmap-source';

const FONT_FAMILY =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif";

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function decodeUtf8Base64(base64: string): string {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export interface RenderSvgOptions {
  theme?: 'light' | 'dark';
}

/**
 * Renders a `TreeDiagramData` document into a standalone, crisp SVG string
 * with explicit numeric `width`, `height`, and `viewBox` (compatible with Docmost's `drawingSize()`)
 * and embeds the UTF-8 Base64 JSON source inside `<metadata data-mindmap-source="1">...</metadata>`.
 */
export function renderTreeToSvg(
  data: TreeDiagramData,
  options: RenderSvgOptions = {},
): string {
  const theme = options.theme ?? 'light';
  const layout = computeTreeLayout(data);

  const palette =
    theme === 'dark'
      ? {
          bg: '#161b22',
          nodeFill: '#21262d',
          nodeStroke: '#8b949e',
          edgeStroke: '#8b949e',
          textFill: '#f0f6fc',
        }
      : {
          bg: '#ffffff',
          nodeFill: '#ffffff',
          nodeStroke: '#1f2328',
          edgeStroke: '#24292f',
          textFill: '#1f2328',
        };

  const encodedSource = encodeUtf8Base64(JSON.stringify(data));
  const markerId = 'mindmap-arrow';

  const edgesMarkup = layout.edges
    .map(
      (edge) =>
        `    <path d="${edge.path}" fill="none" stroke="${palette.edgeStroke}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#${markerId})" />`,
    )
    .join('\n');

  const nodesMarkup = layout.nodes
    .map((node) => {
      const cx = Math.round((node.x + node.width / 2) * 10) / 10;
      const totalTextH = node.lines.length * LAYOUT_METRICS.lineHeight;
      const firstLineY =
        node.y +
        (node.height - totalTextH) / 2 +
        LAYOUT_METRICS.lineHeight * 0.74;

      const textInner =
        node.lines.length === 1
          ? escapeXml(node.lines[0])
          : node.lines
              .map((line, idx) => {
                const dy = idx === 0 ? 0 : LAYOUT_METRICS.lineHeight;
                return `<tspan x="${cx}" dy="${dy}">${escapeXml(line)}</tspan>`;
              })
              .join('');

      return [
        `    <g data-node-id="${escapeXml(node.id)}">`,
        `      <rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="${LAYOUT_METRICS.nodeRadius}" ry="${LAYOUT_METRICS.nodeRadius}" fill="${palette.nodeFill}" stroke="${palette.nodeStroke}" stroke-width="1.35" />`,
        `      <text x="${cx}" y="${Math.round(firstLineY * 10) / 10}" text-anchor="middle" font-family="${escapeXml(FONT_FAMILY)}" font-size="${LAYOUT_METRICS.fontSize}" font-weight="400" fill="${palette.textFill}">${textInner}</text>`,
        `    </g>`,
      ].join('\n');
    })
    .join('\n');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}">`,
    `  <metadata ${MINDMAP_METADATA_ATTR}="1">${encodedSource}</metadata>`,
    `  <defs>`,
    `    <marker id="${markerId}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">`,
    `      <path d="M 1 1.2 L 7 4 L 1 6.8" fill="none" stroke="${palette.edgeStroke}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" />`,
    `    </marker>`,
    `  </defs>`,
    `  <rect x="0" y="0" width="${layout.width}" height="${layout.height}" fill="${palette.bg}" />`,
    `  <g class="mindmap-edges">`,
    edgesMarkup,
    `  </g>`,
    `  <g class="mindmap-nodes">`,
    nodesMarkup,
    `  </g>`,
    `</svg>`,
  ].join('\n');
}

const METADATA_PATTERN =
  /<metadata\b[^>]*\bdata-mindmap-source\s*=\s*["']1["'][^>]*>([\s\S]*?)<\/metadata>/i;

/**
 * Safely extracts and parses the embedded `TreeDiagramData` JSON from a rendered SVG string.
 * Returns `null` if the SVG does not contain valid mindmap metadata.
 */
export function parseTreeFromSvg(svgText: string): TreeDiagramData | null {
  if (typeof svgText !== 'string' || svgText.length === 0) {
    return null;
  }
  const match = METADATA_PATTERN.exec(svgText);
  if (!match || !match[1]) {
    return null;
  }
  try {
    const jsonText = decodeUtf8Base64(match[1].trim());
    const parsed: unknown = JSON.parse(jsonText);
    return validateTreeDiagramData(parsed);
  } catch {
    return null;
  }
}

/**
 * Loads `TreeDiagramData` from a `Blob` (such as a fetched Docmost attachment `.mindmap.svg`).
 */
export async function loadTreeFromBlob(
  blob: Blob,
): Promise<TreeDiagramData | null> {
  if (!blob) return null;
  try {
    const text =
      typeof blob.text === 'function'
        ? await blob.text()
        : await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result ?? ''));
            reader.onerror = () => reject(reader.error);
            reader.readAsText(blob);
          });
    return parseTreeFromSvg(text);
  } catch {
    return null;
  }
}
