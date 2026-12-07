export type {
  BranchLayout,
  LayoutEdge,
  LayoutNode,
  MindmapEditorHandle,
  MindmapEditorProps,
  TreeDiagramData,
  TreeLayoutResult,
  TreeNode,
} from './types';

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
  cloneDiagramData,
  cloneTree,
  countNodes,
  createNodeId,
  deleteNode,
  findNode,
  findParent,
  updateNodeLabel,
  updateNodeLayout,
  validateTreeDiagramData,
} from './tree-ops';

export { TreeEditorCanvas } from './components/TreeEditorCanvas';
export { IconMindmap } from './components/IconMindmap';
export type { IconMindmapProps } from './components/IconMindmap';
