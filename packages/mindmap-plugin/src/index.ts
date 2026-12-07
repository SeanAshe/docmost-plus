export type {
  ArrowheadStyle,
  BranchLayout,
  EdgeRouting,
  EdgeStyle,
  FillStyle,
  FontFamilyKey,
  FontSizeKey,
  LayoutEdge,
  LayoutNode,
  LayoutPoint,
  MindmapEditorHandle,
  MindmapEditorProps,
  NodeStyle,
  ResolvedEdgeStyle,
  ResolvedNodeStyle,
  Roughness,
  Roundness,
  StrokeStyle,
  StrokeWidth,
  TextAlign,
  TreeDiagramData,
  TreeLayoutResult,
  TreeNode,
} from './types';

export {
  buildRoughEdgePath,
  buildRoughRectFillPath,
  buildRoughRectStrokes,
  cleanEdgeStyle,
  cleanNodeStyle,
  computeTextAnchorAndX,
  DEFAULT_EDGE_STYLE,
  DEFAULT_NODE_STYLE,
  FONT_FAMILY_STACK,
  FONT_SIZE_PX,
  getArrowMarkerId,
  getArrowTipOffset,
  getCornerRadius,
  getFillPatternId,
  getFontFamilyStack,
  getFontSizePx,
  getLineHeightPx,
  getRenderStrokeWidth,
  getStrokeDasharray,
  isValidColorString,
  resolveEdgeStyle,
  resolveNodeStyle,
  sanitizeEdgeStyle,
  sanitizeNodeStyle,
  STROKE_DASHARRAY,
} from './style-utils';

export {
  ALL_EXCALIDRAW_HAND_FONT_SUBSETS,
  buildBrowserFontFaceCss,
  buildEmbeddedFontCssForText,
  buildEmbeddedFontCssForTree,
  buildEmbeddedFontFaceRule,
  codePointInRange,
  collectHandDrawnText,
  EXCALIFONT_SUBSETS,
  getExcalidrawFontAssetUrl,
  matchFontSubsetsForText,
  parseUnicodeRange,
  registerExcalidrawFonts,
  XIAOLAI_SUBSETS,
} from './excalidraw-fonts';
export type { FontSubsetEntry, UnicodeInterval } from './excalidraw-fonts';

export {
  edgeIntersectsRect,
  findElementsInMarquee,
  normalizeRect,
  rectsIntersect,
  sampleEdgePathPoints,
  segmentIntersectsRect,
} from './selection-geometry';
export type { SelectionRect } from './selection-geometry';

export {
  computeTreeLayout,
  estimateLineWidth,
  LAYOUT_METRICS,
  measureNodeBox,
} from './layout';

export {
  escapeXml,
  loadTreeFromBlob,
  MINDMAP_METADATA_ATTR,
  parseTreeFromSvg,
  renderTreeToSvg,
  renderTreeToSvgWithFonts,
} from './svg-codec';
export type { RenderSvgOptions } from './svg-codec';

export {
  createDefaultTree,
  createSampleOrgTree,
  SAMPLE_ORG_TREE,
} from './sample-data';

export {
  addChildNode,
  addSiblingNode,
  applyEdgeStyleToAll,
  applyStyleToDescendants,
  applyStyleToSiblings,
  cloneDiagramData,
  cloneTree,
  collectAllEdgeIds,
  collectAllNodeIds,
  countNodes,
  createNodeId,
  deleteNode,
  deleteNodes,
  duplicateNode,
  findNode,
  findParent,
  resetEdgeStyle,
  resetNodesStyle,
  resetNodeStyle,
  updateEdgeStyle,
  updateNodeLabel,
  updateNodeLayout,
  updateNodesLayout,
  updateNodesStyle,
  updateNodeStyle,
  validateTreeDiagramData,
} from './tree-ops';

export { TreeEditorCanvas } from './components/TreeEditorCanvas';
export { StylePanel } from './components/StylePanel';
export type {
  SelectedEdgeItem,
  SelectedNodeItem,
  StylePanelProps,
} from './components/StylePanel';
export { IconMindmap } from './components/IconMindmap';
export type { IconMindmapProps } from './components/IconMindmap';
