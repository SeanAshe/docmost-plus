import type { CSSProperties } from 'react';

export type BranchLayout = 'horizontal' | 'vertical' | 'inline';

export type FillStyle = 'solid' | 'hachure' | 'cross-hatch';
export type StrokeWidth = 1 | 2 | 4;
export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type Roughness = 0 | 1 | 2;
export type Roundness = 'sharp' | 'round';
export type FontFamilyKey = 'normal' | 'hand-drawn' | 'code';
export type FontSizeKey = 'S' | 'M' | 'L' | 'XL';
export type TextAlign = 'left' | 'center' | 'right';
export type EdgeRouting = 'elbow' | 'sharp' | 'curved';
export type ArrowheadStyle = 'none' | 'arrow' | 'triangle' | 'dot';

export interface EdgeStyle {
  color?: string;
  strokeWidth?: StrokeWidth;
  strokeStyle?: StrokeStyle;
  roughness?: Roughness;
  routing?: EdgeRouting;
  startArrowhead?: ArrowheadStyle;
  endArrowhead?: ArrowheadStyle;
  opacity?: number;
}

export interface ResolvedEdgeStyle {
  color: string;
  hasCustomColor: boolean;
  strokeWidth: StrokeWidth;
  strokeStyle: StrokeStyle;
  roughness: Roughness;
  routing: EdgeRouting;
  startArrowhead: ArrowheadStyle;
  endArrowhead: ArrowheadStyle;
  opacity: number;
}

export interface NodeStyle {
  strokeColor?: string;
  backgroundColor?: string;
  fillStyle?: FillStyle;
  strokeWidth?: StrokeWidth;
  strokeStyle?: StrokeStyle;
  roughness?: Roughness;
  roundness?: Roundness;
  fontFamily?: FontFamilyKey;
  fontSize?: FontSizeKey;
  textAlign?: TextAlign;
  textColor?: string;
  opacity?: number;
  /** Legacy outgoing branch routing fallback (overridden by child.incomingEdgeStyle.routing). */
  edgeStyle?: EdgeRouting;
  /** Legacy outgoing branch end-arrowhead fallback (overridden by child.incomingEdgeStyle.endArrowhead). */
  arrowhead?: ArrowheadStyle;
  /** Legacy outgoing branch color fallback (overridden by child.incomingEdgeStyle.color). */
  edgeColor?: string;
}

export interface ResolvedNodeStyle {
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: StrokeWidth;
  strokeStyle: StrokeStyle;
  roughness: Roughness;
  roundness: Roundness;
  fontFamily: FontFamilyKey;
  fontSize: FontSizeKey;
  textAlign: TextAlign;
  textColor: string;
  hasCustomTextColor: boolean;
  hasCustomStrokeColor: boolean;
  hasCustomBackgroundColor: boolean;
  hasCustomEdgeColor: boolean;
  opacity: number;
  edgeStyle: EdgeRouting;
  arrowhead: ArrowheadStyle;
  edgeColor: string;
}

export interface TreeNode {
  id: string;
  label: string;
  /** How this node's direct children are arranged. Defaults to 'horizontal'. */
  layout?: BranchLayout;
  /** Optional per-node Excalidraw-compatible visual style. */
  style?: NodeStyle;
  /** Optional independent visual style for the incoming connector edge from parent to this node. */
  incomingEdgeStyle?: EdgeStyle;
  children?: TreeNode[];
}

export interface TreeDiagramData {
  version: 1;
  root: TreeNode;
}

export interface LayoutPoint {
  x: number;
  y: number;
}

export interface LayoutNode {
  id: string;
  label: string;
  layout: BranchLayout;
  style: ResolvedNodeStyle;
  rawStyle?: NodeStyle;
  x: number;
  y: number;
  width: number;
  height: number;
  padX: number;
  fontSizePx: number;
  lineHeightPx: number;
  depth: number;
  parentId: string | null;
  childCount: number;
  lines: string[];
}

export interface LayoutEdge {
  id: string;
  fromId: string;
  toId: string;
  path: string;
  layout: BranchLayout;
  style: ResolvedEdgeStyle;
  rawStyle?: EdgeStyle;
  startPoint: LayoutPoint;
  endPoint: LayoutPoint;
  /** Convenience mirrors of `style` for backward compatibility. */
  edgeStyle: EdgeRouting;
  arrowhead: ArrowheadStyle;
  startArrowhead: ArrowheadStyle;
  edgeColor: string;
  hasCustomEdgeColor: boolean;
  roughness: Roughness;
  strokeStyle: StrokeStyle;
  strokeWidth: StrokeWidth;
  opacity: number;
}

export interface TreeLayoutResult {
  width: number;
  height: number;
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  padding: number;
}

export interface MindmapEditorProps {
  initialData?: TreeDiagramData | null;
  theme?: 'light' | 'dark';
  onChange?: () => void;
  readOnly?: boolean;
  className?: string;
  style?: CSSProperties;
}

export interface MindmapEditorHandle {
  exportSvg: () => Promise<string>;
  getData: () => TreeDiagramData;
  setData: (data: TreeDiagramData) => void;
  fitToView: () => void;
}
