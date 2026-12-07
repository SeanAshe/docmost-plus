import type {
  BranchLayout,
  LayoutEdge,
  LayoutNode,
  TreeDiagramData,
  TreeLayoutResult,
  TreeNode,
} from './types';

export const LAYOUT_METRICS = {
  fontSize: 13,
  lineHeight: 18,
  padX: 12,
  padY: 6,
  minNodeWidth: 44,
  minNodeHeight: 30,
  nodeRadius: 6,
  horizontalSiblingGap: 18,
  horizontalLevelGap: 32,
  verticalSpineMaxOffset: 22,
  verticalIndent: 24,
  verticalTopGap: 14,
  verticalSiblingGap: 10,
  inlineGap: 26,
  inlineSiblingGap: 10,
  cornerRadius: 6,
  arrowTipOffset: 1.5,
  canvasPadding: 28,
} as const;

/**
 * Estimates the rendered pixel width of a single line of text at `fontSize`.
 * Handles CJK full-width characters, full-width punctuation, and proportional ASCII accurately.
 */
export function estimateLineWidth(
  text: string,
  fontSize: number = LAYOUT_METRICS.fontSize,
): number {
  let width = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (isWideCharacter(cp)) {
      width += fontSize * 1.04;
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
      width += fontSize * 0.38;
    } else if (
      ch === 'W' ||
      ch === 'M' ||
      ch === 'm' ||
      ch === 'w' ||
      ch === '@' ||
      ch === '%'
    ) {
      width += fontSize * 0.78;
    } else if (cp >= 0x41 && cp <= 0x5a) {
      // Uppercase ASCII
      width += fontSize * 0.66;
    } else {
      width += fontSize * 0.58;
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

export function measureNodeBox(label: string): {
  width: number;
  height: number;
  lines: string[];
} {
  const rawLines = label.length > 0 ? label.split(/\r?\n/) : [''];
  const lines = rawLines.length > 0 ? rawLines : [''];
  let maxLineW = 0;
  for (const line of lines) {
    const w = estimateLineWidth(line, LAYOUT_METRICS.fontSize);
    if (w > maxLineW) maxLineW = w;
  }
  const width = Math.max(
    LAYOUT_METRICS.minNodeWidth,
    Math.ceil(maxLineW + LAYOUT_METRICS.padX * 2 + 4),
  );
  const height = Math.max(
    LAYOUT_METRICS.minNodeHeight,
    lines.length * LAYOUT_METRICS.lineHeight + LAYOUT_METRICS.padY * 2,
  );
  return { width, height, lines };
}

interface SubtreePlacement {
  node: TreeNode;
  layout: BranchLayout;
  boxW: number;
  boxH: number;
  lines: string[];
  /** Node's own box position relative to this subtree's top-left (0, 0). */
  boxX: number;
  boxY: number;
  /** Total bounding dimensions of this subtree. */
  width: number;
  height: number;
  /** Positioned child subtrees relative to this subtree's top-left (0, 0). */
  children: Array<{
    offsetX: number;
    offsetY: number;
    subtree: SubtreePlacement;
  }>;
}

function layoutSubtree(node: TreeNode): SubtreePlacement {
  const layout: BranchLayout = node.layout ?? 'horizontal';
  const { width: boxW, height: boxH, lines } = measureNodeBox(node.label);
  const rawChildren = node.children ?? [];

  if (rawChildren.length === 0) {
    return {
      node,
      layout,
      boxW,
      boxH,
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
    const firstCenter = first.offsetX + first.subtree.boxX + first.subtree.boxW / 2;
    const lastCenter = last.offsetX + last.subtree.boxX + last.subtree.boxW / 2;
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
      boxW,
      boxH,
      lines,
      boxX: roundCoord(boxX),
      boxY: 0,
      width: roundCoord(totalW),
      height: roundCoord(totalH),
      children: placed,
    };
  }

  if (layout === 'vertical') {
    const spineOffsetX = Math.min(boxW / 2, LAYOUT_METRICS.verticalSpineMaxOffset);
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
      boxW,
      boxH,
      lines,
      boxX: 0,
      boxY: 0,
      width: roundCoord(maxChildRight),
      height: roundCoord(cursorY),
      children: placed,
    };
  }

  // 'inline' layout: children extend to the right of parent.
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
  const firstCenterY = first.offsetY + first.subtree.boxY + first.subtree.boxH / 2;
  const lastCenterY = last.offsetY + last.subtree.boxY + last.subtree.boxH / 2;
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
    boxW,
    boxH,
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

function buildHorizontalEdgePath(
  parent: LayoutNode,
  child: LayoutNode,
): string {
  const px = roundCoord(parent.x + parent.width / 2);
  const pBottom = roundCoord(parent.y + parent.height);
  const cx = roundCoord(child.x + child.width / 2);
  const endY = roundCoord(child.y - LAYOUT_METRICS.arrowTipOffset);

  const dx = cx - px;
  if (Math.abs(dx) < 1) {
    return `M ${px} ${pBottom} L ${cx} ${endY}`;
  }

  const busY = roundCoord(
    pBottom + (child.y - pBottom) * 0.48,
  );
  const dir = dx > 0 ? 1 : -1;
  const maxR = LAYOUT_METRICS.cornerRadius;
  const r1 = roundCoord(
    Math.min(maxR, Math.abs(dx) / 2, Math.max(0, busY - pBottom)),
  );
  const r2 = roundCoord(
    Math.min(maxR, Math.abs(dx) / 2, Math.max(0, endY - busY)),
  );

  return [
    `M ${px} ${pBottom}`,
    `L ${px} ${roundCoord(busY - r1)}`,
    `Q ${px} ${busY} ${roundCoord(px + dir * r1)} ${busY}`,
    `L ${roundCoord(cx - dir * r2)} ${busY}`,
    `Q ${cx} ${busY} ${cx} ${roundCoord(busY + r2)}`,
    `L ${cx} ${endY}`,
  ].join(' ');
}

function buildVerticalEdgePath(
  parent: LayoutNode,
  child: LayoutNode,
): string {
  const spineX = roundCoord(
    parent.x + Math.min(parent.width / 2, LAYOUT_METRICS.verticalSpineMaxOffset),
  );
  const pBottom = roundCoord(parent.y + parent.height);
  const endX = roundCoord(child.x - LAYOUT_METRICS.arrowTipOffset);
  const cy = roundCoord(child.y + child.height / 2);

  const dx = endX - spineX;
  const dy = cy - pBottom;
  const r = roundCoord(
    Math.min(
      LAYOUT_METRICS.cornerRadius,
      Math.max(0, dx - 3),
      Math.max(0, dy),
    ),
  );

  if (r <= 0.5) {
    return `M ${spineX} ${pBottom} L ${spineX} ${cy} L ${endX} ${cy}`;
  }

  return [
    `M ${spineX} ${pBottom}`,
    `L ${spineX} ${roundCoord(cy - r)}`,
    `Q ${spineX} ${cy} ${roundCoord(spineX + r)} ${cy}`,
    `L ${endX} ${cy}`,
  ].join(' ');
}

function buildInlineEdgePath(
  parent: LayoutNode,
  child: LayoutNode,
): string {
  const pRight = roundCoord(parent.x + parent.width);
  const py = roundCoord(parent.y + parent.height / 2);
  const endX = roundCoord(child.x - LAYOUT_METRICS.arrowTipOffset);
  const cy = roundCoord(child.y + child.height / 2);

  const dy = cy - py;
  if (Math.abs(dy) < 1) {
    return `M ${pRight} ${py} L ${endX} ${cy}`;
  }

  const busX = roundCoord(pRight + (endX - pRight) * 0.45);
  const dir = dy > 0 ? 1 : -1;
  const maxR = LAYOUT_METRICS.cornerRadius;
  const r1 = roundCoord(
    Math.min(maxR, Math.abs(dy) / 2, Math.max(0, busX - pRight)),
  );
  const r2 = roundCoord(
    Math.min(maxR, Math.abs(dy) / 2, Math.max(0, endX - busX)),
  );

  return [
    `M ${pRight} ${py}`,
    `L ${roundCoord(busX - r1)} ${py}`,
    `Q ${busX} ${py} ${busX} ${roundCoord(py + dir * r1)}`,
    `L ${busX} ${roundCoord(cy - dir * r2)}`,
    `Q ${busX} ${cy} ${roundCoord(busX + r2)} ${cy}`,
    `L ${endX} ${cy}`,
  ].join(' ');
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
      x: roundCoord(originX + placement.boxX),
      y: roundCoord(originY + placement.boxY),
      width: placement.boxW,
      height: placement.boxH,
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

      let path: string;
      if (placement.layout === 'vertical') {
        path = buildVerticalEdgePath(layoutNode, childNode);
      } else if (placement.layout === 'inline') {
        path = buildInlineEdgePath(layoutNode, childNode);
      } else {
        path = buildHorizontalEdgePath(layoutNode, childNode);
      }

      edges.push({
        id: `${layoutNode.id}->${childNode.id}`,
        fromId: layoutNode.id,
        toId: childNode.id,
        path,
        layout: placement.layout,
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
