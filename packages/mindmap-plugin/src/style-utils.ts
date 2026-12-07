import type {
  ArrowheadStyle,
  EdgeRouting,
  EdgeStyle,
  FillStyle,
  FontFamilyKey,
  FontSizeKey,
  NodeStyle,
  ResolvedEdgeStyle,
  ResolvedNodeStyle,
  Roughness,
  Roundness,
  StrokeStyle,
  StrokeWidth,
  TextAlign,
} from './types';

export const DEFAULT_NODE_STYLE: Readonly<Required<NodeStyle>> = {
  strokeColor: '#1e1e1e',
  backgroundColor: '#ffffff',
  fillStyle: 'solid',
  strokeWidth: 1,
  strokeStyle: 'solid',
  roughness: 0,
  roundness: 'round',
  fontFamily: 'normal',
  fontSize: 'M',
  textAlign: 'center',
  textColor: '#1e1e1e',
  opacity: 100,
  edgeStyle: 'elbow',
  arrowhead: 'arrow',
  edgeColor: '#475569',
};

export const DEFAULT_EDGE_STYLE: Readonly<Required<EdgeStyle>> = {
  color: '#475569',
  strokeWidth: 1,
  strokeStyle: 'solid',
  roughness: 0,
  routing: 'elbow',
  startArrowhead: 'none',
  endArrowhead: 'arrow',
  opacity: 100,
};

export const FONT_SIZE_PX: Record<FontSizeKey, number> = {
  S: 12,
  M: 14,
  L: 18,
  XL: 24,
};

export const FONT_FAMILY_STACK: Record<FontFamilyKey, string> = {
  normal:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif",
  'hand-drawn':
    "'Excalifont', 'Xiaolai', 'Segoe Print', 'KaiTi', cursive",
  code: "'Cascadia Code', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
};

export const STROKE_DASHARRAY: Record<StrokeStyle, string | undefined> = {
  solid: undefined,
  dashed: '8 5',
  dotted: '2 5',
};

const VALID_FILL_STYLES = new Set<FillStyle>([
  'solid',
  'hachure',
  'cross-hatch',
]);
const VALID_STROKE_WIDTHS = new Set<StrokeWidth>([1, 2, 4]);
const VALID_STROKE_STYLES = new Set<StrokeStyle>([
  'solid',
  'dashed',
  'dotted',
]);
const VALID_ROUGHNESS = new Set<Roughness>([0, 1, 2]);
const VALID_ROUNDNESS = new Set<Roundness>(['sharp', 'round']);
const VALID_FONT_FAMILIES = new Set<FontFamilyKey>([
  'normal',
  'hand-drawn',
  'code',
]);
const VALID_FONT_SIZES = new Set<FontSizeKey>(['S', 'M', 'L', 'XL']);
const VALID_TEXT_ALIGNS = new Set<TextAlign>(['left', 'center', 'right']);
const VALID_EDGE_ROUTINGS = new Set<EdgeRouting>(['elbow', 'sharp', 'curved']);
const VALID_ARROWHEADS = new Set<ArrowheadStyle>([
  'none',
  'arrow',
  'triangle',
  'dot',
]);

const SAFE_COLOR_PATTERN =
  /^(transparent|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8})$/;

export function isValidColorString(value: unknown): value is string {
  return typeof value === 'string' && SAFE_COLOR_PATTERN.test(value.trim());
}

export function getFontSizePx(size: FontSizeKey = 'M'): number {
  return FONT_SIZE_PX[size] ?? FONT_SIZE_PX.M;
}

export function getLineHeightPx(size: FontSizeKey = 'M'): number {
  return Math.round(getFontSizePx(size) * 1.38);
}

export function getFontFamilyStack(family: FontFamilyKey = 'normal'): string {
  return FONT_FAMILY_STACK[family] ?? FONT_FAMILY_STACK.normal;
}

export function getCornerRadius(roundness: Roundness = 'round'): number {
  return roundness === 'sharp' ? 0 : 8;
}

export function getStrokeDasharray(
  strokeStyle: StrokeStyle = 'solid',
): string | undefined {
  return STROKE_DASHARRAY[strokeStyle];
}

export function getRenderStrokeWidth(strokeWidth: StrokeWidth = 1): number {
  if (strokeWidth === 4) return 3.6;
  if (strokeWidth === 2) return 2.2;
  return 1.35;
}

export function getArrowTipOffset(arrowhead: ArrowheadStyle = 'arrow'): number {
  if (arrowhead === 'none') return 0;
  if (arrowhead === 'dot') return 2.5;
  return 1.5;
}

export function resolveNodeStyle(style?: NodeStyle): ResolvedNodeStyle {
  const strokeColor =
    style?.strokeColor && isValidColorString(style.strokeColor)
      ? style.strokeColor
      : DEFAULT_NODE_STYLE.strokeColor;
  const backgroundColor =
    style?.backgroundColor && isValidColorString(style.backgroundColor)
      ? style.backgroundColor
      : DEFAULT_NODE_STYLE.backgroundColor;
  const hasCustomTextColor = Boolean(
    style?.textColor && isValidColorString(style.textColor),
  );
  const textColor = hasCustomTextColor ? style!.textColor! : strokeColor;
  const hasCustomEdgeColor = Boolean(
    style?.edgeColor && isValidColorString(style.edgeColor),
  );
  const edgeColor = hasCustomEdgeColor
    ? style!.edgeColor!
    : DEFAULT_NODE_STYLE.edgeColor;
  const rawOpacity =
    typeof style?.opacity === 'number' && Number.isFinite(style.opacity)
      ? Math.max(0, Math.min(100, Math.round(style.opacity)))
      : DEFAULT_NODE_STYLE.opacity;

  return {
    strokeColor,
    backgroundColor,
    fillStyle:
      style?.fillStyle && VALID_FILL_STYLES.has(style.fillStyle)
        ? style.fillStyle
        : DEFAULT_NODE_STYLE.fillStyle,
    strokeWidth:
      style?.strokeWidth && VALID_STROKE_WIDTHS.has(style.strokeWidth)
        ? style.strokeWidth
        : DEFAULT_NODE_STYLE.strokeWidth,
    strokeStyle:
      style?.strokeStyle && VALID_STROKE_STYLES.has(style.strokeStyle)
        ? style.strokeStyle
        : DEFAULT_NODE_STYLE.strokeStyle,
    roughness:
      style?.roughness !== undefined && VALID_ROUGHNESS.has(style.roughness)
        ? style.roughness
        : DEFAULT_NODE_STYLE.roughness,
    roundness:
      style?.roundness && VALID_ROUNDNESS.has(style.roundness)
        ? style.roundness
        : DEFAULT_NODE_STYLE.roundness,
    fontFamily:
      style?.fontFamily && VALID_FONT_FAMILIES.has(style.fontFamily)
        ? style.fontFamily
        : DEFAULT_NODE_STYLE.fontFamily,
    fontSize:
      style?.fontSize && VALID_FONT_SIZES.has(style.fontSize)
        ? style.fontSize
        : DEFAULT_NODE_STYLE.fontSize,
    textAlign:
      style?.textAlign && VALID_TEXT_ALIGNS.has(style.textAlign)
        ? style.textAlign
        : DEFAULT_NODE_STYLE.textAlign,
    textColor,
    hasCustomTextColor,
    hasCustomStrokeColor: Boolean(
      style?.strokeColor && isValidColorString(style.strokeColor),
    ),
    hasCustomBackgroundColor: Boolean(
      style?.backgroundColor && isValidColorString(style.backgroundColor),
    ),
    hasCustomEdgeColor,
    opacity: rawOpacity,
    edgeStyle:
      style?.edgeStyle && VALID_EDGE_ROUTINGS.has(style.edgeStyle)
        ? style.edgeStyle
        : DEFAULT_NODE_STYLE.edgeStyle,
    arrowhead:
      style?.arrowhead && VALID_ARROWHEADS.has(style.arrowhead)
        ? style.arrowhead
        : DEFAULT_NODE_STYLE.arrowhead,
    edgeColor,
  };
}

/**
 * Resolves an edge's visual style with precedence:
 * child `incomingEdgeStyle` > parent legacy `style.edgeColor`/`edgeStyle`/`arrowhead` > `DEFAULT_EDGE_STYLE`.
 */
export function resolveEdgeStyle(
  childIncoming?: EdgeStyle,
  parentStyle?: NodeStyle,
): ResolvedEdgeStyle {
  const childColorValid =
    childIncoming?.color && isValidColorString(childIncoming.color);
  const parentColorValid =
    parentStyle?.edgeColor && isValidColorString(parentStyle.edgeColor);

  const hasCustomColor = Boolean(childColorValid || parentColorValid);
  const color = childColorValid
    ? childIncoming!.color!
    : parentColorValid
      ? parentStyle!.edgeColor!
      : DEFAULT_EDGE_STYLE.color;

  const routing: EdgeRouting =
    childIncoming?.routing && VALID_EDGE_ROUTINGS.has(childIncoming.routing)
      ? childIncoming.routing
      : parentStyle?.edgeStyle && VALID_EDGE_ROUTINGS.has(parentStyle.edgeStyle)
        ? parentStyle.edgeStyle
        : DEFAULT_EDGE_STYLE.routing;

  const endArrowhead: ArrowheadStyle =
    childIncoming?.endArrowhead &&
    VALID_ARROWHEADS.has(childIncoming.endArrowhead)
      ? childIncoming.endArrowhead
      : parentStyle?.arrowhead && VALID_ARROWHEADS.has(parentStyle.arrowhead)
        ? parentStyle.arrowhead
        : DEFAULT_EDGE_STYLE.endArrowhead;

  const startArrowhead: ArrowheadStyle =
    childIncoming?.startArrowhead &&
    VALID_ARROWHEADS.has(childIncoming.startArrowhead)
      ? childIncoming.startArrowhead
      : DEFAULT_EDGE_STYLE.startArrowhead;

  const strokeWidth: StrokeWidth =
    childIncoming?.strokeWidth &&
    VALID_STROKE_WIDTHS.has(childIncoming.strokeWidth)
      ? childIncoming.strokeWidth
      : DEFAULT_EDGE_STYLE.strokeWidth;

  const strokeStyle: StrokeStyle =
    childIncoming?.strokeStyle &&
    VALID_STROKE_STYLES.has(childIncoming.strokeStyle)
      ? childIncoming.strokeStyle
      : DEFAULT_EDGE_STYLE.strokeStyle;

  const roughness: Roughness =
    childIncoming?.roughness !== undefined &&
    VALID_ROUGHNESS.has(childIncoming.roughness)
      ? childIncoming.roughness
      : DEFAULT_EDGE_STYLE.roughness;

  const opacity =
    typeof childIncoming?.opacity === 'number' &&
    Number.isFinite(childIncoming.opacity)
      ? Math.max(0, Math.min(100, Math.round(childIncoming.opacity)))
      : DEFAULT_EDGE_STYLE.opacity;

  return {
    color,
    hasCustomColor,
    strokeWidth,
    strokeStyle,
    roughness,
    routing,
    startArrowhead,
    endArrowhead,
    opacity,
  };
}

/**
 * Validates and normalizes an untrusted `style` object (for JSON import & SVG metadata decoding).
 * Returns `undefined` if empty; returns `null` if `raw` is invalid.
 */
export function sanitizeNodeStyle(raw: unknown): NodeStyle | undefined | null {
  if (raw === undefined) return undefined;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const obj = raw as Record<string, unknown>;
  const out: NodeStyle = {};

  if (obj.strokeColor !== undefined) {
    if (!isValidColorString(obj.strokeColor)) return null;
    out.strokeColor = obj.strokeColor.trim();
  }
  if (obj.backgroundColor !== undefined) {
    if (!isValidColorString(obj.backgroundColor)) return null;
    out.backgroundColor = obj.backgroundColor.trim();
  }
  if (obj.fillStyle !== undefined) {
    if (
      typeof obj.fillStyle !== 'string' ||
      !VALID_FILL_STYLES.has(obj.fillStyle as FillStyle)
    ) {
      return null;
    }
    out.fillStyle = obj.fillStyle as FillStyle;
  }
  if (obj.strokeWidth !== undefined) {
    if (
      typeof obj.strokeWidth !== 'number' ||
      !VALID_STROKE_WIDTHS.has(obj.strokeWidth as StrokeWidth)
    ) {
      return null;
    }
    out.strokeWidth = obj.strokeWidth as StrokeWidth;
  }
  if (obj.strokeStyle !== undefined) {
    if (
      typeof obj.strokeStyle !== 'string' ||
      !VALID_STROKE_STYLES.has(obj.strokeStyle as StrokeStyle)
    ) {
      return null;
    }
    out.strokeStyle = obj.strokeStyle as StrokeStyle;
  }
  if (obj.roughness !== undefined) {
    if (
      typeof obj.roughness !== 'number' ||
      !VALID_ROUGHNESS.has(obj.roughness as Roughness)
    ) {
      return null;
    }
    out.roughness = obj.roughness as Roughness;
  }
  if (obj.roundness !== undefined) {
    if (
      typeof obj.roundness !== 'string' ||
      !VALID_ROUNDNESS.has(obj.roundness as Roundness)
    ) {
      return null;
    }
    out.roundness = obj.roundness as Roundness;
  }
  if (obj.fontFamily !== undefined) {
    if (
      typeof obj.fontFamily !== 'string' ||
      !VALID_FONT_FAMILIES.has(obj.fontFamily as FontFamilyKey)
    ) {
      return null;
    }
    out.fontFamily = obj.fontFamily as FontFamilyKey;
  }
  if (obj.fontSize !== undefined) {
    if (
      typeof obj.fontSize !== 'string' ||
      !VALID_FONT_SIZES.has(obj.fontSize as FontSizeKey)
    ) {
      return null;
    }
    out.fontSize = obj.fontSize as FontSizeKey;
  }
  if (obj.textAlign !== undefined) {
    if (
      typeof obj.textAlign !== 'string' ||
      !VALID_TEXT_ALIGNS.has(obj.textAlign as TextAlign)
    ) {
      return null;
    }
    out.textAlign = obj.textAlign as TextAlign;
  }
  if (obj.textColor !== undefined) {
    if (!isValidColorString(obj.textColor)) return null;
    out.textColor = obj.textColor.trim();
  }
  if (obj.opacity !== undefined) {
    if (typeof obj.opacity !== 'number' || !Number.isFinite(obj.opacity)) {
      return null;
    }
    out.opacity = Math.max(0, Math.min(100, Math.round(obj.opacity)));
  }
  if (obj.edgeStyle !== undefined) {
    if (
      typeof obj.edgeStyle !== 'string' ||
      !VALID_EDGE_ROUTINGS.has(obj.edgeStyle as EdgeRouting)
    ) {
      return null;
    }
    out.edgeStyle = obj.edgeStyle as EdgeRouting;
  }
  if (obj.arrowhead !== undefined) {
    if (
      typeof obj.arrowhead !== 'string' ||
      !VALID_ARROWHEADS.has(obj.arrowhead as ArrowheadStyle)
    ) {
      return null;
    }
    out.arrowhead = obj.arrowhead as ArrowheadStyle;
  }
  if (obj.edgeColor !== undefined) {
    if (!isValidColorString(obj.edgeColor)) return null;
    out.edgeColor = obj.edgeColor.trim();
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

export function sanitizeEdgeStyle(raw: unknown): EdgeStyle | undefined | null {
  if (raw === undefined) return undefined;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const obj = raw as Record<string, unknown>;
  const out: EdgeStyle = {};

  if (obj.color !== undefined) {
    if (!isValidColorString(obj.color)) return null;
    out.color = obj.color.trim();
  }
  if (obj.strokeWidth !== undefined) {
    if (
      typeof obj.strokeWidth !== 'number' ||
      !VALID_STROKE_WIDTHS.has(obj.strokeWidth as StrokeWidth)
    ) {
      return null;
    }
    out.strokeWidth = obj.strokeWidth as StrokeWidth;
  }
  if (obj.strokeStyle !== undefined) {
    if (
      typeof obj.strokeStyle !== 'string' ||
      !VALID_STROKE_STYLES.has(obj.strokeStyle as StrokeStyle)
    ) {
      return null;
    }
    out.strokeStyle = obj.strokeStyle as StrokeStyle;
  }
  if (obj.roughness !== undefined) {
    if (
      typeof obj.roughness !== 'number' ||
      !VALID_ROUGHNESS.has(obj.roughness as Roughness)
    ) {
      return null;
    }
    out.roughness = obj.roughness as Roughness;
  }
  if (obj.routing !== undefined) {
    if (
      typeof obj.routing !== 'string' ||
      !VALID_EDGE_ROUTINGS.has(obj.routing as EdgeRouting)
    ) {
      return null;
    }
    out.routing = obj.routing as EdgeRouting;
  }
  if (obj.startArrowhead !== undefined) {
    if (
      typeof obj.startArrowhead !== 'string' ||
      !VALID_ARROWHEADS.has(obj.startArrowhead as ArrowheadStyle)
    ) {
      return null;
    }
    out.startArrowhead = obj.startArrowhead as ArrowheadStyle;
  }
  if (obj.endArrowhead !== undefined) {
    if (
      typeof obj.endArrowhead !== 'string' ||
      !VALID_ARROWHEADS.has(obj.endArrowhead as ArrowheadStyle)
    ) {
      return null;
    }
    out.endArrowhead = obj.endArrowhead as ArrowheadStyle;
  }
  if (obj.opacity !== undefined) {
    if (typeof obj.opacity !== 'number' || !Number.isFinite(obj.opacity)) {
      return null;
    }
    out.opacity = Math.max(0, Math.min(100, Math.round(obj.opacity)));
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

export function cleanNodeStyle(style?: NodeStyle): NodeStyle | undefined {
  if (!style) return undefined;
  const cleaned: NodeStyle = {};
  (Object.keys(style) as Array<keyof NodeStyle>).forEach((key) => {
    const val = style[key];
    if (val !== undefined) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (cleaned as any)[key] = val;
    }
  });
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

export function cleanEdgeStyle(style?: EdgeStyle): EdgeStyle | undefined {
  if (!style) return undefined;
  const cleaned: EdgeStyle = {};
  (Object.keys(style) as Array<keyof EdgeStyle>).forEach((key) => {
    const val = style[key];
    if (val !== undefined) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (cleaned as any)[key] = val;
    }
  });
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

// ---------------------------------------------------------------------------
// Deterministic Seeded PRNG & Excalidraw Hand-Drawn Path Generators
// ---------------------------------------------------------------------------

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function createSeededRandom(seed: string): () => number {
  let state = hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function r1(n: number): number {
  return Math.round(n * 10) / 10;
}

interface Pt {
  x: number;
  y: number;
}

function buildRoundedRectOutlinePoints(
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): Pt[] {
  const cr = Math.min(radius, w / 2, h / 2);
  if (cr <= 0.5) {
    return [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
    ];
  }
  const pts: Pt[] = [];
  const arcSteps = 3;
  const corners: Array<{ cx: number; cy: number; start: number; end: number }> =
    [
      { cx: x + w - cr, cy: y + cr, start: -Math.PI / 2, end: 0 },
      { cx: x + w - cr, cy: y + h - cr, start: 0, end: Math.PI / 2 },
      { cx: x + cr, cy: y + h - cr, start: Math.PI / 2, end: Math.PI },
      { cx: x + cr, cy: y + cr, start: Math.PI, end: (3 * Math.PI) / 2 },
    ];
  for (const c of corners) {
    for (let i = 0; i <= arcSteps; i += 1) {
      const a = c.start + ((c.end - c.start) * i) / arcSteps;
      pts.push({
        x: c.cx + Math.cos(a) * cr,
        y: c.cy + Math.sin(a) * cr,
      });
    }
  }
  return pts;
}

function jitterSegmentPath(
  a: Pt,
  b: Pt,
  amp: number,
  rand: () => number,
  isFirst: boolean,
): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const jitter = () => (rand() * 2 - 1) * amp;

  if (len < 10) {
    const endX = r1(b.x + jitter() * 0.45);
    const endY = r1(b.y + jitter() * 0.45);
    return isFirst
      ? `M ${r1(a.x + jitter() * 0.45)} ${r1(a.y + jitter() * 0.45)} L ${endX} ${endY}`
      : `L ${endX} ${endY}`;
  }

  const bow = Math.min(amp * 1.15, len * 0.045);
  const midX = (a.x + b.x) / 2 + (rand() * 2 - 1) * bow;
  const midY = (a.y + b.y) / 2 + (rand() * 2 - 1) * bow;
  const endX = b.x + jitter() * 0.6;
  const endY = b.y + jitter() * 0.6;
  const startPrefix = isFirst
    ? `M ${r1(a.x + jitter() * 0.6)} ${r1(a.y + jitter() * 0.6)} `
    : '';
  return `${startPrefix}Q ${r1(midX)} ${r1(midY)} ${r1(endX)} ${r1(endY)}`;
}

export function buildRoughRectStrokes(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  roughness: Roughness,
  seed: string,
): string[] {
  if (roughness === 0) return [];
  const basePts = buildRoundedRectOutlinePoints(x, y, width, height, radius);
  const amp = roughness === 1 ? 1.15 : 2.3;
  const passes = 2;
  const paths: string[] = [];

  for (let pass = 0; pass < passes; pass += 1) {
    const rand = createSeededRandom(`${seed}:rect:${roughness}:${pass}`);
    const passAmp = pass === 0 ? amp : amp * 0.8;
    const parts: string[] = [];
    for (let i = 0; i < basePts.length; i += 1) {
      const a = basePts[i];
      const b = basePts[(i + 1) % basePts.length];
      parts.push(jitterSegmentPath(a, b, passAmp, rand, i === 0));
    }
    paths.push(parts.join(' '));
  }

  return paths;
}

export function buildRoughRectFillPath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  roughness: Roughness,
  seed: string,
): string {
  const basePts = buildRoundedRectOutlinePoints(x, y, width, height, radius);
  const rand = createSeededRandom(`${seed}:fill:${roughness}`);
  const amp = roughness === 1 ? 0.85 : 1.75;
  const parts: string[] = [];
  for (let i = 0; i < basePts.length; i += 1) {
    const a = basePts[i];
    const b = basePts[(i + 1) % basePts.length];
    parts.push(jitterSegmentPath(a, b, amp, rand, i === 0));
  }
  return `${parts.join(' ')} Z`;
}

export function buildRoughEdgePath(
  d: string,
  roughness: Roughness,
  seed: string,
): string {
  if (roughness === 0) return d;
  const tokens = d.match(/[MLQC]|-?\d+(?:\.\d+)?/g);
  if (!tokens || tokens.length < 3) return d;

  const rand = createSeededRandom(`${seed}:edge:${roughness}`);
  const amp = roughness === 1 ? 1.2 : 2.5;
  const jitter = () => (rand() * 2 - 1) * amp;

  const out: string[] = [];
  let i = 0;
  let curX = 0;
  let curY = 0;

  while (i < tokens.length) {
    const cmd = tokens[i];
    i += 1;
    if (cmd === 'M') {
      const x = Number(tokens[i]);
      const y = Number(tokens[i + 1]);
      i += 2;
      curX = x;
      curY = y;
      out.push(`M ${r1(x)} ${r1(y)}`);
    } else if (cmd === 'L') {
      const x = Number(tokens[i]);
      const y = Number(tokens[i + 1]);
      i += 2;
      const isLast = i >= tokens.length;
      const len = Math.hypot(x - curX, y - curY);
      if (len >= 12) {
        const bow = Math.min(amp * 1.15, len * 0.055);
        const mx = (curX + x) / 2 + (rand() * 2 - 1) * bow;
        const my = (curY + y) / 2 + (rand() * 2 - 1) * bow;
        const ex = isLast ? x : x + jitter() * 0.35;
        const ey = isLast ? y : y + jitter() * 0.35;
        out.push(`Q ${r1(mx)} ${r1(my)} ${r1(ex)} ${r1(ey)}`);
      } else {
        const ex = isLast ? x : x + jitter() * 0.25;
        const ey = isLast ? y : y + jitter() * 0.25;
        out.push(`L ${r1(ex)} ${r1(ey)}`);
      }
      curX = x;
      curY = y;
    } else if (cmd === 'Q') {
      const cx = Number(tokens[i]);
      const cy = Number(tokens[i + 1]);
      const x = Number(tokens[i + 2]);
      const y = Number(tokens[i + 3]);
      i += 4;
      const isLast = i >= tokens.length;
      out.push(
        `Q ${r1(cx + jitter() * 0.6)} ${r1(cy + jitter() * 0.6)} ${r1(isLast ? x : x + jitter() * 0.3)} ${r1(isLast ? y : y + jitter() * 0.3)}`,
      );
      curX = x;
      curY = y;
    } else if (cmd === 'C') {
      const c1x = Number(tokens[i]);
      const c1y = Number(tokens[i + 1]);
      const c2x = Number(tokens[i + 2]);
      const c2y = Number(tokens[i + 3]);
      const x = Number(tokens[i + 4]);
      const y = Number(tokens[i + 5]);
      i += 6;
      const isLast = i >= tokens.length;
      out.push(
        `C ${r1(c1x + jitter())} ${r1(c1y + jitter())} ${r1(c2x + jitter())} ${r1(c2y + jitter())} ${r1(isLast ? x : x + jitter() * 0.3)} ${r1(isLast ? y : y + jitter() * 0.3)}`,
      );
      curX = x;
      curY = y;
    }
  }

  return out.join(' ');
}

// ---------------------------------------------------------------------------
// Fill Pattern & Arrowhead Marker Key Helpers (shared by Canvas + SVG Export)
// ---------------------------------------------------------------------------

export function sanitizeIdSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function getFillPatternId(
  prefix: string,
  fillStyle: FillStyle,
  color: string,
): string {
  return `${prefix}-pat-${fillStyle}-${sanitizeIdSegment(color)}`;
}

export function getArrowMarkerId(
  prefix: string,
  arrowhead: Exclude<ArrowheadStyle, 'none'>,
  color: string,
): string {
  return `${prefix}-mk-${arrowhead}-${sanitizeIdSegment(color)}`;
}

export function computeTextAnchorAndX(
  x: number,
  width: number,
  padX: number,
  textAlign: TextAlign,
): { textX: number; textAnchor: 'start' | 'middle' | 'end' } {
  if (textAlign === 'left') {
    return { textX: r1(x + padX), textAnchor: 'start' };
  }
  if (textAlign === 'right') {
    return { textX: r1(x + width - padX), textAnchor: 'end' };
  }
  return { textX: r1(x + width / 2), textAnchor: 'middle' };
}
