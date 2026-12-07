import { buildEmbeddedFontCssForTree } from './excalidraw-fonts';
import { computeTreeLayout } from './layout';
import {
  buildRoughEdgePath,
  buildRoughRectFillPath,
  buildRoughRectStrokes,
  computeTextAnchorAndX,
  getArrowMarkerId,
  getCornerRadius,
  getFillPatternId,
  getFontFamilyStack,
  getRenderStrokeWidth,
  getStrokeDasharray,
} from './style-utils';
import { validateTreeDiagramData } from './tree-ops';
import type { ArrowheadStyle, FillStyle, TreeDiagramData } from './types';

export const MINDMAP_METADATA_ATTR = 'data-mindmap-source';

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
  /** Optional `@font-face` CSS injected into `<defs><style>` for standalone `<img>` font rendering. */
  embeddedFontCss?: string;
}

function renderMarkerDef(
  id: string,
  arrowhead: Exclude<ArrowheadStyle, 'none'>,
  color: string,
): string {
  if (arrowhead === 'triangle') {
    return [
      `    <marker id="${escapeXml(id)}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">`,
      `      <path d="M 1 1.2 L 7.2 4 L 1 6.8 Z" fill="${escapeXml(color)}" />`,
      `    </marker>`,
    ].join('\n');
  }
  if (arrowhead === 'dot') {
    return [
      `    <marker id="${escapeXml(id)}" viewBox="0 0 8 8" refX="5.5" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">`,
      `      <circle cx="4" cy="4" r="2.5" fill="${escapeXml(color)}" />`,
      `    </marker>`,
    ].join('\n');
  }
  return [
    `    <marker id="${escapeXml(id)}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">`,
    `      <path d="M 1 1.2 L 7 4 L 1 6.8" fill="none" stroke="${escapeXml(color)}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" />`,
    `    </marker>`,
  ].join('\n');
}

function renderPatternDef(
  id: string,
  fillStyle: Exclude<FillStyle, 'solid'>,
  color: string,
): string {
  if (fillStyle === 'cross-hatch') {
    return [
      `    <pattern id="${escapeXml(id)}" width="8" height="8" patternUnits="userSpaceOnUse">`,
      `      <path d="M -2 2 L 2 -2 M 0 8 L 8 0 M 6 10 L 10 6 M -2 6 L 2 10 M 0 0 L 8 8 M 6 -2 L 10 2" stroke="${escapeXml(color)}" stroke-width="1.35" stroke-linecap="round" />`,
      `    </pattern>`,
    ].join('\n');
  }
  return [
    `    <pattern id="${escapeXml(id)}" width="8" height="8" patternUnits="userSpaceOnUse">`,
    `      <path d="M -2 2 L 2 -2 M 0 8 L 8 0 M 6 10 L 10 6" stroke="${escapeXml(color)}" stroke-width="1.5" stroke-linecap="round" />`,
    `    </pattern>`,
  ].join('\n');
}

/**
 * Renders a `TreeDiagramData` document into a standalone, crisp SVG string
 * with explicit numeric `width`, `height`, and `viewBox` (compatible with Docmost's `drawingSize()`),
 * full per-node and per-edge Excalidraw style parity (patterns, rough paths, strokes, fonts, alignment,
 * start/end arrowheads, optional embedded `@font-face` CSS),
 * and embeds the UTF-8 Base64 JSON source inside `<metadata data-mindmap-source="1">...</metadata>`.
 */
export function renderTreeToSvg(
  data: TreeDiagramData,
  options: RenderSvgOptions = {},
): string {
  const theme = options.theme ?? 'light';
  const layout = computeTreeLayout(data);
  const idPrefix = 'mm';

  const fallbackPalette =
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
          nodeStroke: '#1e1e1e',
          edgeStroke: '#475569',
          textFill: '#1e1e1e',
        };

  const markerDefs = new Map<
    string,
    { arrowhead: Exclude<ArrowheadStyle, 'none'>; color: string }
  >();
  const patternDefs = new Map<
    string,
    { fillStyle: Exclude<FillStyle, 'solid'>; color: string }
  >();

  // Always include default arrow marker for consistency
  const defaultMarkerId = getArrowMarkerId(
    idPrefix,
    'arrow',
    fallbackPalette.edgeStroke,
  );
  markerDefs.set(defaultMarkerId, {
    arrowhead: 'arrow',
    color: fallbackPalette.edgeStroke,
  });

  const edgesMarkup = layout.edges
    .map((edge) => {
      const es = edge.style;
      const color = es.hasCustomColor ? es.color : fallbackPalette.edgeStroke;
      const strokeW = getRenderStrokeWidth(es.strokeWidth);
      const dash = getStrokeDasharray(es.strokeStyle);
      const pathD = buildRoughEdgePath(edge.path, es.roughness, edge.id);

      let markerStartAttr = '';
      if (es.startArrowhead !== 'none') {
        const mkId = getArrowMarkerId(idPrefix, es.startArrowhead, color);
        if (!markerDefs.has(mkId)) {
          markerDefs.set(mkId, { arrowhead: es.startArrowhead, color });
        }
        markerStartAttr = ` marker-start="url(#${escapeXml(mkId)})"`;
      }

      let markerEndAttr = '';
      if (es.endArrowhead !== 'none') {
        const mkId = getArrowMarkerId(idPrefix, es.endArrowhead, color);
        if (!markerDefs.has(mkId)) {
          markerDefs.set(mkId, { arrowhead: es.endArrowhead, color });
        }
        markerEndAttr = ` marker-end="url(#${escapeXml(mkId)})"`;
      }

      const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
      const opacityAttr =
        es.opacity < 100 ? ` opacity="${Math.round(es.opacity) / 100}"` : '';

      return `    <path data-edge-id="${escapeXml(edge.toId)}" d="${pathD}" fill="none" stroke="${escapeXml(color)}" stroke-width="${strokeW}"${dashAttr}${opacityAttr} stroke-linecap="round" stroke-linejoin="round"${markerStartAttr}${markerEndAttr} />`;
    })
    .join('\n');

  const nodesMarkup = layout.nodes
    .map((node) => {
      const s = node.style;
      const strokeColor = s.hasCustomStrokeColor
        ? s.strokeColor
        : fallbackPalette.nodeStroke;
      const bgColor = s.hasCustomBackgroundColor
        ? s.backgroundColor
        : fallbackPalette.nodeFill;
      const textColor = s.hasCustomTextColor
        ? s.textColor
        : s.hasCustomStrokeColor
          ? s.strokeColor
          : fallbackPalette.textFill;

      const strokeW = getRenderStrokeWidth(s.strokeWidth);
      const dash = getStrokeDasharray(s.strokeStyle);
      const radius = getCornerRadius(s.roundness);
      const fontFamily = getFontFamilyStack(s.fontFamily);

      let fillAttr = 'none';
      if (bgColor !== 'transparent') {
        if (s.fillStyle === 'solid') {
          fillAttr = bgColor;
        } else {
          const patId = getFillPatternId(idPrefix, s.fillStyle, bgColor);
          if (!patternDefs.has(patId)) {
            patternDefs.set(patId, { fillStyle: s.fillStyle, color: bgColor });
          }
          fillAttr = `url(#${patId})`;
        }
      }

      const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
      const opacityAttr =
        s.opacity < 100 ? ` opacity="${Math.round(s.opacity) / 100}"` : '';

      const shapeLines: string[] = [];
      if (s.roughness === 0) {
        shapeLines.push(
          `      <rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="${radius}" ry="${radius}" fill="${escapeXml(fillAttr)}" stroke="${escapeXml(strokeColor)}" stroke-width="${strokeW}"${dashAttr} />`,
        );
      } else {
        if (fillAttr !== 'none') {
          const fillPath = buildRoughRectFillPath(
            node.x,
            node.y,
            node.width,
            node.height,
            radius,
            s.roughness,
            node.id,
          );
          shapeLines.push(
            `      <path d="${fillPath}" fill="${escapeXml(fillAttr)}" stroke="none" />`,
          );
        }
        const strokes = buildRoughRectStrokes(
          node.x,
          node.y,
          node.width,
          node.height,
          radius,
          s.roughness,
          node.id,
        );
        strokes.forEach((d, idx) => {
          const passW =
            idx === 0
              ? strokeW
              : Math.max(0.9, Math.round(strokeW * 0.78 * 100) / 100);
          shapeLines.push(
            `      <path d="${d}" fill="none" stroke="${escapeXml(strokeColor)}" stroke-width="${passW}"${dashAttr} stroke-linecap="round" stroke-linejoin="round" />`,
          );
        });
      }

      const { textX, textAnchor } = computeTextAnchorAndX(
        node.x,
        node.width,
        node.padX,
        s.textAlign,
      );
      const totalTextH = node.lines.length * node.lineHeightPx;
      const firstLineY =
        node.y + (node.height - totalTextH) / 2 + node.lineHeightPx * 0.74;

      const textInner =
        node.lines.length === 1
          ? escapeXml(node.lines[0])
          : node.lines
              .map((line, idx) => {
                const dy = idx === 0 ? 0 : node.lineHeightPx;
                return `<tspan x="${textX}" dy="${dy}">${escapeXml(line)}</tspan>`;
              })
              .join('');

      return [
        `    <g data-node-id="${escapeXml(node.id)}"${opacityAttr}>`,
        ...shapeLines,
        `      <text x="${textX}" y="${Math.round(firstLineY * 10) / 10}" text-anchor="${textAnchor}" font-family="${escapeXml(fontFamily)}" font-size="${node.fontSizePx}" font-weight="${node.depth === 0 ? 500 : 400}" fill="${escapeXml(textColor)}">${textInner}</text>`,
        `    </g>`,
      ].join('\n');
    })
    .join('\n');

  const defsEntries: string[] = [];
  if (options.embeddedFontCss && options.embeddedFontCss.trim().length > 0) {
    // Wrap CSS in CDATA so quotes/characters remain valid XML inside SVG <style>.
    defsEntries.push(
      `    <style><![CDATA[\n${options.embeddedFontCss}\n    ]]></style>`,
    );
  }
  for (const [id, spec] of markerDefs.entries()) {
    defsEntries.push(renderMarkerDef(id, spec.arrowhead, spec.color));
  }
  for (const [id, spec] of patternDefs.entries()) {
    defsEntries.push(renderPatternDef(id, spec.fillStyle, spec.color));
  }

  const encodedSource = encodeUtf8Base64(JSON.stringify(data));

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}">`,
    `  <metadata ${MINDMAP_METADATA_ATTR}="1">${encodedSource}</metadata>`,
    `  <defs>`,
    ...defsEntries,
    `  </defs>`,
    `  <rect x="0" y="0" width="${layout.width}" height="${layout.height}" fill="${fallbackPalette.bg}" />`,
    `  <g class="mindmap-edges">`,
    edgesMarkup,
    `  </g>`,
    `  <g class="mindmap-nodes">`,
    nodesMarkup,
    `  </g>`,
    `</svg>`,
  ].join('\n');
}

/**
 * Async SVG exporter that embeds ONLY the needed Excalifont / Xiaolai `.woff2` unicode-range subsets
 * as inline base64 `@font-face` rules so `<img src="...mindmap.svg" />` renders authentic hand-drawn
 * Chinese & Latin typography in Docmost even though browsers block external font URLs in `<img>`.
 */
export async function renderTreeToSvgWithFonts(
  data: TreeDiagramData,
  options: Omit<RenderSvgOptions, 'embeddedFontCss'> = {},
): Promise<string> {
  const embeddedFontCss = await buildEmbeddedFontCssForTree(data);
  return renderTreeToSvg(data, { ...options, embeddedFontCss });
}

const METADATA_PATTERN =
  /<metadata\b[^>]*\bdata-mindmap-source\s*=\s*["']1["'][^>]*>([\s\S]*?)<\/metadata>/i;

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
