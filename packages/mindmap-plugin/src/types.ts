import type { CSSProperties } from 'react';

export type BranchLayout = 'horizontal' | 'vertical' | 'inline';

export interface TreeNode {
  id: string;
  label: string;
  /** How this node's direct children are arranged. Defaults to 'horizontal'. */
  layout?: BranchLayout;
  children?: TreeNode[];
}

export interface TreeDiagramData {
  version: 1;
  root: TreeNode;
}

export interface LayoutNode {
  id: string;
  label: string;
  layout: BranchLayout;
  x: number;
  y: number;
  width: number;
  height: number;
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
