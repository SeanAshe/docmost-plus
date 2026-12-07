import type { LayoutEdge, LayoutPoint, TreeLayoutResult } from './types';

export interface SelectionRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function normalizeRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): SelectionRect {
  const x = Math.min(x1, x2);
  const y = Math.min(y1, y2);
  return {
    x,
    y,
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  };
}

export function rectsIntersect(a: SelectionRect, b: SelectionRect): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

function pointInRect(p: LayoutPoint, r: SelectionRect): boolean {
  return (
    p.x >= r.x &&
    p.x <= r.x + r.width &&
    p.y >= r.y &&
    p.y <= r.y + r.height
  );
}

/**
 * Exact segment-vs-AABB intersection using Liang-Barsky clipping.
 */
export function segmentIntersectsRect(
  p1: LayoutPoint,
  p2: LayoutPoint,
  rect: SelectionRect,
): boolean {
  if (pointInRect(p1, rect) || pointInRect(p2, rect)) return true;

  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const minX = rect.x;
  const maxX = rect.x + rect.width;
  const minY = rect.y;
  const maxY = rect.y + rect.height;

  let t0 = 0;
  let t1 = 1;

  const checks: Array<[number, number]> = [
    [-dx, p1.x - minX],
    [dx, maxX - p1.x],
    [-dy, p1.y - minY],
    [dy, maxY - p1.y],
  ];

  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }

  return t0 <= t1;
}

/**
 * Samples an SVG edge path (`M`, `L`, `Q`, `C`) into polyline points for accurate hit/marquee testing.
 */
export function sampleEdgePathPoints(d: string): LayoutPoint[] {
  const tokens = d.match(/[MLQC]|-?\d+(?:\.\d+)?/g);
  if (!tokens || tokens.length < 3) return [];

  const points: LayoutPoint[] = [];
  let i = 0;
  let curX = 0;
  let curY = 0;

  while (i < tokens.length) {
    const cmd = tokens[i];
    i += 1;
    if (cmd === 'M') {
      curX = Number(tokens[i]);
      curY = Number(tokens[i + 1]);
      i += 2;
      points.push({ x: curX, y: curY });
    } else if (cmd === 'L') {
      curX = Number(tokens[i]);
      curY = Number(tokens[i + 1]);
      i += 2;
      points.push({ x: curX, y: curY });
    } else if (cmd === 'Q') {
      const cx = Number(tokens[i]);
      const cy = Number(tokens[i + 1]);
      const x = Number(tokens[i + 2]);
      const y = Number(tokens[i + 3]);
      i += 4;
      const steps = 4;
      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps;
        const inv = 1 - t;
        points.push({
          x: inv * inv * curX + 2 * inv * t * cx + t * t * x,
          y: inv * inv * curY + 2 * inv * t * cy + t * t * y,
        });
      }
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
      const steps = 8;
      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps;
        const inv = 1 - t;
        points.push({
          x:
            inv * inv * inv * curX +
            3 * inv * inv * t * c1x +
            3 * inv * t * t * c2x +
            t * t * t * x,
          y:
            inv * inv * inv * curY +
            3 * inv * inv * t * c1y +
            3 * inv * t * t * c2y +
            t * t * t * y,
        });
      }
      curX = x;
      curY = y;
    }
  }

  return points;
}

export function edgeIntersectsRect(
  edge: Pick<LayoutEdge, 'path'>,
  rect: SelectionRect,
): boolean {
  const pts = sampleEdgePathPoints(edge.path);
  if (pts.length === 0) return false;
  if (pts.length === 1) return pointInRect(pts[0], rect);

  for (let i = 0; i < pts.length - 1; i += 1) {
    if (segmentIntersectsRect(pts[i], pts[i + 1], rect)) {
      return true;
    }
  }
  return false;
}

export function findElementsInMarquee(
  layout: TreeLayoutResult,
  worldRect: SelectionRect,
): { nodeIds: string[]; edgeIds: string[] } {
  const nodeIds: string[] = [];
  for (const node of layout.nodes) {
    if (
      rectsIntersect(worldRect, {
        x: node.x,
        y: node.y,
        width: node.width,
        height: node.height,
      })
    ) {
      nodeIds.push(node.id);
    }
  }

  const edgeIds: string[] = [];
  for (const edge of layout.edges) {
    if (edgeIntersectsRect(edge, worldRect)) {
      edgeIds.push(edge.toId);
    }
  }

  return { nodeIds, edgeIds };
}
