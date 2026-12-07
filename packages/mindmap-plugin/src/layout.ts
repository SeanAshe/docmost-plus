import {
  getArrowTipOffset,
  getFontSizePx,
  getLineHeightPx,
  resolveEdgeStyle,
  resolveNodeStyle,
} from './style-utils';
import type {
  ArrowheadStyle,
  BranchLayout,
  EdgeRouting,
  FontFamilyKey,
  LayoutEdge,
  LayoutNode,
  LayoutPoint,
  NodeStyle,
  ResolvedNodeStyle,
  TreeDiagramData,
  TreeLayoutResult,
  TreeNode,
} from './types';

export const LAYOUT_METRICS = {
  fontSize: 14,
  lineHeight: 19,
  padX: 12,
  padY: 6,
  minNodeWidth: 46,
  minNodeHeight: 32,
  nodeRadius: 8,
  horizontalSiblingGap: 18,
  horizontalLevelGap: 34,
  verticalSpineMaxOffset: 22,
  verticalIndent: 26,
  verticalTopGap: 14,
  verticalSiblingGap: 10,
  inlineGap: 28,
  inlineSiblingGap: 10,
  cornerRadius: 6,
  arrowTipOffset: 1.5,
  canvasPadding: 32,
} as const;

export function estimateLineWidth(
  text: string,
  fontSize: number = LAYOUT_METRICS.fontSize,
  fontFamily: FontFamilyKey = 'normal',
): number {
  let width = 0;
  const isMono = fontFamily === 'code';
  const handScale = fontFamily === 'hand-drawn' ? 1.06 : 1;

  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (isWideCharacter(cp)) {
      width += fontSize * 1.04 * handScale;
    } else if (isMono) {
      width += fontSize * 0.64;
    } else if (
      ch === 'i' ||
      ch === 'l' ||
      ch === 'I' ||
      ch === '!' ||
      ch === '.' ||
      ch === ',' ||
      ch === ':' ||
      ch === ';' ||
      ch === '|' ||
      ch === ' ' ||
      ch === '(' ||
      ch === ')' ||
      ch === '[' ||
      ch === ']'
    ) {
      width += fontSize * 0.38 * handScale;
    } else if (
      ch === 'W' ||
      ch === 'M' ||
      ch === 'm' ||
      ch === 'w' ||
      ch === '@' ||
      ch === '%'
    ) {
      width += fontSize * 0.78 * handScale;
    } else if (cp >= 0x41 && cp <= 0x5a) {
      width += fontSize * 0.66 * handScale;
    } else {
      width += fontSize * 0.58 * handScale;
    }
  }
  return width;
}

function isWideCharacter(cp: number): boolean {
  return (
    (cp >= 0x1100 && cp <= 0x115f) ||
    (cp >= 0x2e80 && cp <= 0x303e) ||
    (cp >= 0x3040 && cp <= 0xa4cf) ||
    (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xfe10 && cp <= 0xfe6f) ||
    (cp >= 0xff00 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x20000 && cp <= 0x2fffd) ||
    (cp >= 0x30000 && cp <= 0x3fffd)
  );
}

export function measureNodeBox(
  labelOrNode: string | TreeNode,
  styleOverride?: NodeStyle,
): {
  width: number;
  height: number;
  lines: string[];
  padX: number;
  fontSizePx: number;
  lineHeightPx: number;
} {
  const label = typeof labelOrNode === 'string' ? labelOrNode : labelOrNode.label;
  const rawStyle =
    styleOverride ??
    (typeof labelOrNode === 'string' ? undefined : labelOrNode.style);
  const resolved = resolveNodeStyle(rawStyle);
  const fontSizePx = getFontSizePx(resolved.fontSize);
  const lineHeightPx = getLineHeightPx(resolved.fontSize);

  const strokePad =
    resolved.strokeWidth === 4 ? 4 : resolved.strokeWidth === 2 ? 2 : 0;
  const roughPad =
    resolved.roughness === 2 ? 3 : resolved.roughness === 1 ? 1 : 0;
  const padX = Math.round(
    LAYOUT_METRICS.padX +
      Math.max(0, (fontSizePx - 14) * 0.35) +
      strokePad +
      roughPad,
  );
  const padY = Math.round(
    LAYOUT_METRICS.padY +
      Math.max(0, (fontSizePx - 14) * 0.25) +
      strokePad * 0.6 +
      roughPad * 0.5,
  );

  const rawLines = label.length > 0 ? label.split(/\r?\n/) : [''];
  const lines = rawLines.length > 0 ? rawLines : [''];
  let maxLineW = 0;
  for (const line of lines) {
    const w = estimateLineWidth(line, fontSizePx, resolved.fontFamily);
    if (w > maxLineW) maxLineW = w;
  }

  const minWidth = Math.max(
    LAYOUT_METRICS.minNodeWidth,
    Math.round(fontSizePx * 3.2),
  );
  const minHeight = Math.max(
    LAYOUT_METRICS.minNodeHeight,
    lineHeightPx + padY * 2,
  );

  const width = Math.max(minWidth, Math.ceil(maxLineW + padX * 2 + 4));
  const height = Math.max(
    minHeight,
    Math.ceil(lines.length * lineHeightPx + padY * 2),
  );

  return { width, height, lines, padX, fontSizePx, lineHeightPx };
}

interface SubtreePlacement {
  node: TreeNode;
  layout: BranchLayout;
  style: ResolvedNodeStyle;
  boxW: number;
  boxH: number;
  padX: number;
  fontSizePx: number;
  lineHeightPx: number;
  lines: string[];
  boxX: number;
  boxY: number;
  width: number;
  height: number;
  children: Array<{
    offsetX: number;
    offsetY: number;
    subtree: SubtreePlacement;
  }>;
}

function layoutSubtree(node: TreeNode): SubtreePlacement {
  const layout: BranchLayout = node.layout ?? 'horizontal';
  const style = resolveNodeStyle(node.style);
  const { width: boxW, height: boxH, lines, padX, fontSizePx, lineHeightPx } =
    measureNodeBox(node);
  const rawChildren = node.children ?? [];

  if (rawChildren.length === 0) {
    return {
      node,
      layout,
      style,
      boxW,
      boxH,
      padX,
      fontSizePx,
      lineHeightPx,
      lines,
      boxX: 0,
      boxY: 0,
      width: boxW,
      height: boxH,
      children: [],
    };
  }

  const childSubtrees = rawChildren.map(layoutSubtree);

  if (layout === 'horizontal') {
    const hGap = LAYOUT_METRICS.horizontalSiblingGap;
    const vGap = LAYOUT_METRICS.horizontalLevelGap;
    const childY = boxH + vGap;

    const placed: Array<{
      offsetX: number;
      offsetY: number;
      subtree: SubtreePlacement;
    }> = [];

    let cursorX = 0;
    let maxChildH = 0;
    for (let i = 0; i < childSubtrees.length; i += 1) {
      const sub = childSubtrees[i];
      if (i > 0) cursorX += hGap;
      placed.push({ offsetX: cursorX, offsetY: childY, subtree: sub });
      cursorX += sub.width;
      if (sub.height > maxChildH) maxChildH = sub.height;
    }

    const first = placed[0];
    const last = placed[placed.length - 1];
    const firstCenter =
      first.offsetX + first.subtree.boxX + first.subtree.boxW / 2;
    const lastCenter =
      last.offsetX + last.subtree.boxX + last.subtree.boxW / 2;
    const centerTarget = (firstCenter + lastCenter) / 2;

    let boxX = centerTarget - boxW / 2;
    if (boxX < 0) {
      const shift = -boxX;
      boxX = 0;
      for (const item of placed) {
        item.offsetX += shift;
      }
      cursorX += shift;
    }

    const totalW = Math.max(boxX + boxW, cursorX);
    const totalH = childY + maxChildH;

    return {
      node,
      layout,
      style,
      boxW,
      boxH,
      padX,
      fontSizePx,
      lineHeightPx,
      lines,
      boxX: roundCoord(boxX),
      boxY: 0,
      width: roundCoord(totalW),
      height: roundCoord(totalH),
      children: placed,
    };
  }

  if (layout === 'vertical') {
    const spineOffsetX = Math.min(
      boxW / 2,
      LAYOUT_METRICS.verticalSpineMaxOffset,
    );
    const childStartX = roundCoord(spineOffsetX + LAYOUT_METRICS.verticalIndent);

    const placed: Array<{
      offsetX: number;
      offsetY: number;
      subtree: SubtreePlacement;
    }> = [];

    let cursorY = boxH + LAYOUT_METRICS.verticalTopGap;
    let maxChildRight = boxW;

    for (let i = 0; i < childSubtrees.length; i += 1) {
      const sub = childSubtrees[i];
      if (i > 0) cursorY += LAYOUT_METRICS.verticalSiblingGap;
      placed.push({ offsetX: childStartX, offsetY: cursorY, subtree: sub });
      cursorY += sub.height;
      const right = childStartX + sub.width;
      if (right > maxChildRight) maxChildRight = right;
    }

    return {
      node,
      layout,
      style,
      boxW,
      boxH,
      padX,
      fontSizePx,
      lineHeightPx,
      lines,
      boxX: 0,
      boxY: 0,
      width: roundCoord(maxChildRight),
      height: roundCoord(cursorY),
      children: placed,
    };
  }

  // 'inline' layout
  const childStartX = boxW + LAYOUT_METRICS.inlineGap;
  const placed: Array<{
    offsetX: number;
    offsetY: number;
    subtree: SubtreePlacement;
  }> = [];

  let cursorY = 0;
  let maxChildW = 0;

  for (let i = 0; i < childSubtrees.length; i += 1) {
    const sub = childSubtrees[i];
    if (i > 0) cursorY += LAYOUT_METRICS.inlineSiblingGap;
    placed.push({ offsetX: childStartX, offsetY: cursorY, subtree: sub });
    cursorY += sub.height;
    if (sub.width > maxChildW) maxChildW = sub.width;
  }

  const first = placed[0];
  const last = placed[placed.length - 1];
  const firstCenterY =
    first.offsetY + first.subtree.boxY + first.subtree.boxH / 2;
  const lastCenterY =
    last.offsetY + last.subtree.boxY + last.subtree.boxH / 2;
  const centerTargetY = (firstCenterY + lastCenterY) / 2;

  let boxY = centerTargetY - boxH / 2;
  if (boxY < 0) {
    const shift = -boxY;
    boxY = 0;
    for (const item of placed) {
      item.offsetY += shift;
    }
    cursorY += shift;
  }

  const totalW = childStartX + maxChildW;
  const totalH = Math.max(boxY + boxH, cursorY);

  return {
    node,
    layout,
    style,
    boxW,
    boxH,
    padX,
    fontSizePx,
    lineHeightPx,
    lines,
    boxX: 0,
    boxY: roundCoord(boxY),
    width: roundCoord(totalW),
    height: roundCoord(totalH),
    children: placed,
  };
}

function roundCoord(value: number): number {
  return Math.round(value * 10) / 10;
}

interface EdgePathGeometry {
  path: string;
  startPoint: LayoutPoint;
  endPoint: LayoutPoint;
}

function buildHorizontalEdgePath(
  parent: LayoutNode,
  child: LayoutNode,
  routing: EdgeRouting,
  startArrowhead: ArrowheadStyle,
  endArrowhead: ArrowheadStyle,
): EdgePathGeometry {
  const px = roundCoord(parent.x + parent.width / 2);
  const startY = roundCoord(
    parent.y + parent.height + getArrowTipOffset(startArrowhead),
  );
  const cx = roundCoord(child.x + child.width / 2);
  const endY = roundCoord(child.y - getArrowTipOffset(endArrowhead));

  const startPoint: LayoutPoint = { x: px, y: startY };
  const endPoint: LayoutPoint = { x: cx, y: endY };

  const dx = cx - px;
  if (Math.abs(dx) < 1) {
    return { path: `M ${px} ${startY} L ${cx} ${endY}`, startPoint, endPoint };
  }

  if (routing === 'curved') {
    const midY = roundCoord(startY + (endY - startY) * 0.55);
    return {
      path: `M ${px} ${startY} C ${px} ${midY} ${cx} ${midY} ${cx} ${endY}`,
      startPoint,
      endPoint,
    };
  }

  const busY = roundCoord(startY + (endY - startY) * 0.48);

  if (routing === 'sharp') {
    return {
      path: `M ${px} ${startY} L ${px} ${busY} L ${cx} ${busY} L ${cx} ${endY}`,
      startPoint,
      endPoint,
    };
  }

  const dir = dx > 0 ? 1 : -1;
  const maxR = LAYOUT_METRICS.cornerRadius;
  const r1 = roundCoord(
    Math.min(maxR, Math.abs(dx) / 2, Math.max(0, busY - startY)),
  );
  const r2 = roundCoord(
    Math.min(maxR, Math.abs(dx) / 2, Math.max(0, endY - busY)),
  );

  return {
    path: [
      `M ${px} ${startY}`,
      `L ${px} ${roundCoord(busY - r1)}`,
      `Q ${px} ${busY} ${roundCoord(px + dir * r1)} ${busY}`,
      `L ${roundCoord(cx - dir * r2)} ${busY}`,
      `Q ${cx} ${busY} ${cx} ${roundCoord(busY + r2)}`,
      `L ${cx} ${endY}`,
    ].join(' '),
    startPoint,
    endPoint,
  };
}

function buildVerticalEdgePath(
  parent: LayoutNode,
  child: LayoutNode,
  routing: EdgeRouting,
  startArrowhead: ArrowheadStyle,
  endArrowhead: ArrowheadStyle,
): EdgePathGeometry {
  const spineX = roundCoord(
    parent.x + Math.min(parent.width / 2, LAYOUT_METRICS.verticalSpineMaxOffset),
  );
  const startY = roundCoord(
    parent.y + parent.height + getArrowTipOffset(startArrowhead),
  );
  const endX = roundCoord(child.x - getArrowTipOffset(endArrowhead));
  const cy = roundCoord(child.y + child.height / 2);

  const startPoint: LayoutPoint = { x: spineX, y: startY };
  const endPoint: LayoutPoint = { x: endX, y: cy };

  if (routing === 'curved') {
    const dy = cy - startY;
    const bendY = roundCoord(cy - Math.min(18, Math.max(0, dy * 0.35)));
    const ctrlX = roundCoord(spineX + (endX - spineX) * 0.45);
    return {
      path: `M ${spineX} ${startY} L ${spineX} ${bendY} C ${spineX} ${cy} ${ctrlX} ${cy} ${endX} ${cy}`,
      startPoint,
      endPoint,
    };
  }

  if (routing === 'sharp') {
    return {
      path: `M ${spineX} ${startY} L ${spineX} ${cy} L ${endX} ${cy}`,
      startPoint,
      endPoint,
    };
  }

  const dx = endX - spineX;
  const dy = cy - startY;
  const r = roundCoord(
    Math.min(
      LAYOUT_METRICS.cornerRadius,
      Math.max(0, dx - 3),
      Math.max(0, dy),
    ),
  );

  if (r <= 0.5) {
    return {
      path: `M ${spineX} ${startY} L ${spineX} ${cy} L ${endX} ${cy}`,
      startPoint,
      endPoint,
    };
  }

  return {
    path: [
      `M ${spineX} ${startY}`,
      `L ${spineX} ${roundCoord(cy - r)}`,
      `Q ${spineX} ${cy} ${roundCoord(spineX + r)} ${cy}`,
      `L ${endX} ${cy}`,
    ].join(' '),
    startPoint,
    endPoint,
  };
}

function buildInlineEdgePath(
  parent: LayoutNode,
  child: LayoutNode,
  routing: EdgeRouting,
  startArrowhead: ArrowheadStyle,
  endArrowhead: ArrowheadStyle,
): EdgePathGeometry {
  const startX = roundCoord(
    parent.x + parent.width + getArrowTipOffset(startArrowhead),
  );
  const py = roundCoord(parent.y + parent.height / 2);
  const endX = roundCoord(child.x - getArrowTipOffset(endArrowhead));
  const cy = roundCoord(child.y + child.height / 2);

  const startPoint: LayoutPoint = { x: startX, y: py };
  const endPoint: LayoutPoint = { x: endX, y: cy };

  const dy = cy - py;
  if (Math.abs(dy) < 1) {
    return { path: `M ${startX} ${py} L ${endX} ${cy}`, startPoint, endPoint };
  }

  if (routing === 'curved') {
    const midX = roundCoord(startX + (endX - startX) * 0.55);
    return {
      path: `M ${startX} ${py} C ${midX} ${py} ${midX} ${cy} ${endX} ${cy}`,
      startPoint,
      endPoint,
    };
  }

  const busX = roundCoord(startX + (endX - startX) * 0.45);

  if (routing === 'sharp') {
    return {
      path: `M ${startX} ${py} L ${busX} ${py} L ${busX} ${cy} L ${endX} ${cy}`,
      startPoint,
      endPoint,
    };
  }

  const dir = dy > 0 ? 1 : -1;
  const maxR = LAYOUT_METRICS.cornerRadius;
  const r1 = roundCoord(
    Math.min(maxR, Math.abs(dy) / 2, Math.max(0, busX - startX)),
  );
  const r2 = roundCoord(
    Math.min(maxR, Math.abs(dy) / 2, Math.max(0, endX - busX)),
  );

  return {
    path: [
      `M ${startX} ${py}`,
      `L ${roundCoord(busX - r1)} ${py}`,
      `Q ${busX} ${py} ${busX} ${roundCoord(py + dir * r1)}`,
      `L ${busX} ${roundCoord(cy - dir * r2)}`,
      `Q ${busX} ${cy} ${roundCoord(busX + r2)} ${cy}`,
      `L ${endX} ${cy}`,
    ].join(' '),
    startPoint,
    endPoint,
  };
}

export function computeTreeLayout(data: TreeDiagramData): TreeLayoutResult {
  const padding = LAYOUT_METRICS.canvasPadding;
  const rootPlacement = layoutSubtree(data.root);

  const nodes: LayoutNode[] = [];
  const edges: LayoutEdge[] = [];

  function collect(
    placement: SubtreePlacement,
    originX: number,
    originY: number,
    depth: number,
    parentId: string | null,
  ): LayoutNode {
    const layoutNode: LayoutNode = {
      id: placement.node.id,
      label: placement.node.label,
      layout: placement.layout,
      style: placement.style,
      rawStyle: placement.node.style,
      x: roundCoord(originX + placement.boxX),
      y: roundCoord(originY + placement.boxY),
      width: placement.boxW,
      height: placement.boxH,
      padX: placement.padX,
      fontSizePx: placement.fontSizePx,
      lineHeightPx: placement.lineHeightPx,
      depth,
      parentId,
      childCount: placement.children.length,
      lines: placement.lines,
    };
    nodes.push(layoutNode);

    for (const childItem of placement.children) {
      const childNode = collect(
        childItem.subtree,
        originX + childItem.offsetX,
        originY + childItem.offsetY,
        depth + 1,
        layoutNode.id,
      );

      const resolvedEdge = resolveEdgeStyle(
        childItem.subtree.node.incomingEdgeStyle,
        placement.node.style,
      );

      let geom: EdgePathGeometry;
      if (placement.layout === 'vertical') {
        geom = buildVerticalEdgePath(
          layoutNode,
          childNode,
          resolvedEdge.routing,
          resolvedEdge.startArrowhead,
          resolvedEdge.endArrowhead,
        );
      } else if (placement.layout === 'inline') {
        geom = buildInlineEdgePath(
          layoutNode,
          childNode,
          resolvedEdge.routing,
          resolvedEdge.startArrowhead,
          resolvedEdge.endArrowhead,
        );
      } else {
        geom = buildHorizontalEdgePath(
          layoutNode,
          childNode,
          resolvedEdge.routing,
          resolvedEdge.startArrowhead,
          resolvedEdge.endArrowhead,
        );
      }

      edges.push({
        id: `${layoutNode.id}->${childNode.id}`,
        fromId: layoutNode.id,
        toId: childNode.id,
        path: geom.path,
        layout: placement.layout,
        style: resolvedEdge,
        rawStyle: childItem.subtree.node.incomingEdgeStyle,
        startPoint: geom.startPoint,
        endPoint: geom.endPoint,
        edgeStyle: resolvedEdge.routing,
        arrowhead: resolvedEdge.endArrowhead,
        startArrowhead: resolvedEdge.startArrowhead,
        edgeColor: resolvedEdge.color,
        hasCustomEdgeColor: resolvedEdge.hasCustomColor,
        roughness: resolvedEdge.roughness,
        strokeStyle: resolvedEdge.strokeStyle,
        strokeWidth: resolvedEdge.strokeWidth,
        opacity: resolvedEdge.opacity,
      });
    }

    return layoutNode;
  }

  collect(rootPlacement, padding, padding, 0, null);

  const width = Math.max(120, Math.ceil(rootPlacement.width + padding * 2));
  const height = Math.max(80, Math.ceil(rootPlacement.height + padding * 2));

  return {
    width,
    height,
    nodes,
    edges,
    padding,
  };
}
