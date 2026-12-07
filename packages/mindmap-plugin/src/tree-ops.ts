import {
  cleanEdgeStyle,
  cleanNodeStyle,
  sanitizeEdgeStyle,
  sanitizeNodeStyle,
} from './style-utils';
import type {
  BranchLayout,
  EdgeStyle,
  NodeStyle,
  TreeDiagramData,
  TreeNode,
} from './types';

const VALID_LAYOUTS = new Set<BranchLayout>(['horizontal', 'vertical', 'inline']);

let idCounter = 0;

export function createNodeId(prefix = 'n'): string {
  idCounter += 1;
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${Date.now().toString(36)}_${idCounter}_${rand}`;
}

export function cloneTree(node: TreeNode): TreeNode {
  const cleanedStyle = cleanNodeStyle(node.style);
  const cleanedEdge = cleanEdgeStyle(node.incomingEdgeStyle);
  return {
    id: node.id,
    label: node.label,
    ...(node.layout ? { layout: node.layout } : {}),
    ...(cleanedStyle ? { style: { ...cleanedStyle } } : {}),
    ...(cleanedEdge ? { incomingEdgeStyle: { ...cleanedEdge } } : {}),
    ...(node.children && node.children.length > 0
      ? { children: node.children.map(cloneTree) }
      : {}),
  };
}

function cloneTreeWithFreshIds(node: TreeNode): TreeNode {
  const cleanedStyle = cleanNodeStyle(node.style);
  const cleanedEdge = cleanEdgeStyle(node.incomingEdgeStyle);
  return {
    id: createNodeId(),
    label: node.label,
    ...(node.layout ? { layout: node.layout } : {}),
    ...(cleanedStyle ? { style: { ...cleanedStyle } } : {}),
    ...(cleanedEdge ? { incomingEdgeStyle: { ...cleanedEdge } } : {}),
    ...(node.children && node.children.length > 0
      ? { children: node.children.map(cloneTreeWithFreshIds) }
      : {}),
  };
}

export function cloneDiagramData(data: TreeDiagramData): TreeDiagramData {
  return {
    version: 1,
    root: cloneTree(data.root),
  };
}

export function findNode(root: TreeNode, id: string): TreeNode | null {
  if (root.id === id) return root;
  if (!root.children) return null;
  for (const child of root.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

export function findParent(
  root: TreeNode,
  targetId: string,
): { parent: TreeNode; index: number } | null {
  if (!root.children) return null;
  for (let i = 0; i < root.children.length; i += 1) {
    const child = root.children[i];
    if (child.id === targetId) {
      return { parent: root, index: i };
    }
    const nested = findParent(child, targetId);
    if (nested) return nested;
  }
  return null;
}

export function collectAllNodeIds(root: TreeNode): string[] {
  const ids: string[] = [];
  function walk(node: TreeNode) {
    ids.push(node.id);
    if (node.children) {
      for (const child of node.children) walk(child);
    }
  }
  walk(root);
  return ids;
}

/**
 * Returns the target node ID for every edge in the tree (i.e. every non-root node ID).
 */
export function collectAllEdgeIds(root: TreeNode): string[] {
  const ids: string[] = [];
  function walk(node: TreeNode, isRoot: boolean) {
    if (!isRoot) ids.push(node.id);
    if (node.children) {
      for (const child of node.children) walk(child, false);
    }
  }
  walk(root, true);
  return ids;
}

export function updateNodeLabel(
  root: TreeNode,
  id: string,
  label: string,
): TreeNode {
  if (root.id === id) {
    return { ...root, label };
  }
  if (!root.children || root.children.length === 0) {
    return root;
  }
  let changed = false;
  const nextChildren = root.children.map((child) => {
    const updated = updateNodeLabel(child, id, label);
    if (updated !== child) changed = true;
    return updated;
  });
  return changed ? { ...root, children: nextChildren } : root;
}

export function updateNodeLayout(
  root: TreeNode,
  id: string,
  layout: BranchLayout,
): TreeNode {
  if (root.id === id) {
    return { ...root, layout };
  }
  if (!root.children || root.children.length === 0) {
    return root;
  }
  let changed = false;
  const nextChildren = root.children.map((child) => {
    const updated = updateNodeLayout(child, id, layout);
    if (updated !== child) changed = true;
    return updated;
  });
  return changed ? { ...root, children: nextChildren } : root;
}

function mapTree(
  node: TreeNode,
  transform: (target: TreeNode) => TreeNode,
): TreeNode {
  const nextSelf = transform(node);
  if (!nextSelf.children || nextSelf.children.length === 0) {
    return nextSelf;
  }
  let childrenChanged = false;
  const nextChildren = nextSelf.children.map((child) => {
    const updated = mapTree(child, transform);
    if (updated !== child) childrenChanged = true;
    return updated;
  });
  if (!childrenChanged) return nextSelf;
  return { ...nextSelf, children: nextChildren };
}

function mapTreeById(
  node: TreeNode,
  id: string,
  transform: (target: TreeNode) => TreeNode,
): TreeNode {
  if (node.id === id) {
    return transform(node);
  }
  if (!node.children || node.children.length === 0) {
    return node;
  }
  let changed = false;
  const nextChildren = node.children.map((child) => {
    const updated = mapTreeById(child, id, transform);
    if (updated !== child) changed = true;
    return updated;
  });
  return changed ? { ...node, children: nextChildren } : node;
}

function rebuildNode(
  node: TreeNode,
  overrides: {
    style?: NodeStyle | null;
    incomingEdgeStyle?: EdgeStyle | null;
    layout?: BranchLayout;
    children?: TreeNode[];
  },
): TreeNode {
  const nextStyle =
    overrides.style === null
      ? undefined
      : overrides.style !== undefined
        ? cleanNodeStyle(overrides.style)
        : cleanNodeStyle(node.style);
  const nextEdgeStyle =
    overrides.incomingEdgeStyle === null
      ? undefined
      : overrides.incomingEdgeStyle !== undefined
        ? cleanEdgeStyle(overrides.incomingEdgeStyle)
        : cleanEdgeStyle(node.incomingEdgeStyle);
  const nextLayout = overrides.layout ?? node.layout;
  const nextChildren =
    overrides.children !== undefined ? overrides.children : node.children;

  return {
    id: node.id,
    label: node.label,
    ...(nextLayout ? { layout: nextLayout } : {}),
    ...(nextStyle ? { style: nextStyle } : {}),
    ...(nextEdgeStyle ? { incomingEdgeStyle: nextEdgeStyle } : {}),
    ...(nextChildren && nextChildren.length > 0
      ? { children: nextChildren }
      : {}),
  };
}

export function updateNodeStyle(
  data: TreeDiagramData,
  nodeId: string,
  patch: Partial<NodeStyle>,
): TreeDiagramData {
  return updateNodesStyle(data, [nodeId], patch);
}

export function updateNodesStyle(
  data: TreeDiagramData,
  nodeIds: string[],
  patch: Partial<NodeStyle>,
): TreeDiagramData {
  if (nodeIds.length === 0) return data;
  const idSet = new Set(nodeIds);
  const nextRoot = mapTree(data.root, (node) => {
    if (!idSet.has(node.id)) return node;
    const merged: NodeStyle = {
      ...(node.style ?? {}),
      ...patch,
    };
    const cleaned = cleanNodeStyle(merged);
    return rebuildNode(node, { style: cleaned ?? null });
  });
  return nextRoot === data.root ? data : { version: 1, root: nextRoot };
}

export function resetNodeStyle(
  data: TreeDiagramData,
  nodeId: string,
): TreeDiagramData {
  return resetNodesStyle(data, [nodeId]);
}

export function resetNodesStyle(
  data: TreeDiagramData,
  nodeIds: string[],
): TreeDiagramData {
  if (nodeIds.length === 0) return data;
  const idSet = new Set(nodeIds);
  const nextRoot = mapTree(data.root, (node) => {
    if (!idSet.has(node.id) || !node.style) return node;
    return rebuildNode(node, { style: null });
  });
  return nextRoot === data.root ? data : { version: 1, root: nextRoot };
}

export function updateNodesLayout(
  data: TreeDiagramData,
  nodeIds: string[],
  layout: BranchLayout,
): TreeDiagramData {
  if (nodeIds.length === 0) return data;
  const idSet = new Set(nodeIds);
  const nextRoot = mapTree(data.root, (node) => {
    if (!idSet.has(node.id) || (node.layout ?? 'horizontal') === layout) {
      return node;
    }
    return rebuildNode(node, { layout });
  });
  return nextRoot === data.root ? data : { version: 1, root: nextRoot };
}

export function applyStyleToDescendants(
  data: TreeDiagramData,
  nodeId: string,
  style: NodeStyle,
): TreeDiagramData {
  const cleaned = cleanNodeStyle(style);

  function applyAll(node: TreeNode): TreeNode {
    const styledChildren =
      node.children && node.children.length > 0
        ? node.children.map(applyAll)
        : undefined;
    return rebuildNode(node, {
      style: cleaned ? { ...cleaned } : null,
      children: styledChildren ?? [],
    });
  }

  const nextRoot = mapTreeById(data.root, nodeId, (target) => applyAll(target));
  return nextRoot === data.root ? data : { version: 1, root: nextRoot };
}

export function applyStyleToSiblings(
  data: TreeDiagramData,
  nodeId: string,
  style: NodeStyle,
): TreeDiagramData {
  const cleaned = cleanNodeStyle(style);
  if (data.root.id === nodeId) {
    return updateNodeStyle(data, nodeId, cleaned ?? {});
  }
  const parentInfo = findParent(data.root, nodeId);
  if (!parentInfo) return data;

  const nextRoot = mapTreeById(data.root, parentInfo.parent.id, (parent) => {
    if (!parent.children || parent.children.length === 0) return parent;
    return {
      ...parent,
      children: parent.children.map((sibling) =>
        rebuildNode(sibling, {
          style: cleaned ? { ...cleaned } : null,
        }),
      ),
    };
  });
  return nextRoot === data.root ? data : { version: 1, root: nextRoot };
}

// ---------------------------------------------------------------------------
// Independent Per-Edge & Batch Edge Style Operations
// ---------------------------------------------------------------------------

export function updateEdgeStyle(
  data: TreeDiagramData,
  targetNodeIds: string[],
  patch: Partial<EdgeStyle>,
): TreeDiagramData {
  if (targetNodeIds.length === 0) return data;
  const idSet = new Set(targetNodeIds);
  idSet.delete(data.root.id); // root has no incoming edge
  if (idSet.size === 0) return data;

  const nextRoot = mapTree(data.root, (node) => {
    if (!idSet.has(node.id)) return node;
    const merged: EdgeStyle = {
      ...(node.incomingEdgeStyle ?? {}),
      ...patch,
    };
    const cleaned = cleanEdgeStyle(merged);
    return rebuildNode(node, { incomingEdgeStyle: cleaned ?? null });
  });
  return nextRoot === data.root ? data : { version: 1, root: nextRoot };
}

export function resetEdgeStyle(
  data: TreeDiagramData,
  targetNodeIds: string[],
): TreeDiagramData {
  if (targetNodeIds.length === 0) return data;
  const idSet = new Set(targetNodeIds);
  idSet.delete(data.root.id);
  if (idSet.size === 0) return data;

  const nextRoot = mapTree(data.root, (node) => {
    if (!idSet.has(node.id) || !node.incomingEdgeStyle) return node;
    return rebuildNode(node, { incomingEdgeStyle: null });
  });
  return nextRoot === data.root ? data : { version: 1, root: nextRoot };
}

export function applyEdgeStyleToAll(
  data: TreeDiagramData,
  style: EdgeStyle,
): TreeDiagramData {
  const cleaned = cleanEdgeStyle(style);
  const nextRoot = mapTree(data.root, (node) => {
    if (node.id === data.root.id) return node;
    return rebuildNode(node, {
      incomingEdgeStyle: cleaned ? { ...cleaned } : null,
    });
  });
  return nextRoot === data.root ? data : { version: 1, root: nextRoot };
}

export function duplicateNode(
  data: TreeDiagramData,
  nodeId: string,
): { data: TreeDiagramData; newNodeId: string } | null {
  if (data.root.id === nodeId) return null;
  const parentInfo = findParent(data.root, nodeId);
  if (!parentInfo) return null;

  const original = parentInfo.parent.children?.[parentInfo.index];
  if (!original) return null;

  const cloned = cloneTreeWithFreshIds(original);
  const nextRoot = mapTreeById(data.root, parentInfo.parent.id, (parent) => {
    const nextChildren = [...(parent.children ?? [])];
    nextChildren.splice(parentInfo.index + 1, 0, cloned);
    return { ...parent, children: nextChildren };
  });

  return {
    data: { version: 1, root: nextRoot },
    newNodeId: cloned.id,
  };
}

export function addChildNode(
  root: TreeNode,
  parentId: string,
  label = '新节点',
  newId?: string,
): { root: TreeNode; newNodeId: string } {
  const newNodeId = newId ?? createNodeId();
  const newNode: TreeNode = { id: newNodeId, label };

  function insert(node: TreeNode): TreeNode {
    if (node.id === parentId) {
      const existing = node.children ?? [];
      return {
        ...node,
        children: [...existing, newNode],
      };
    }
    if (!node.children || node.children.length === 0) {
      return node;
    }
    let changed = false;
    const nextChildren = node.children.map((child) => {
      const updated = insert(child);
      if (updated !== child) changed = true;
      return updated;
    });
    return changed ? { ...node, children: nextChildren } : node;
  }

  return { root: insert(root), newNodeId };
}

export function addSiblingNode(
  root: TreeNode,
  targetId: string,
  label = '新节点',
  newId?: string,
): { root: TreeNode; newNodeId: string } | null {
  if (root.id === targetId) {
    return null;
  }
  const newNodeId = newId ?? createNodeId();
  const newNode: TreeNode = { id: newNodeId, label };
  let inserted = false;

  function insert(node: TreeNode): TreeNode {
    if (!node.children || node.children.length === 0) {
      return node;
    }
    const idx = node.children.findIndex((c) => c.id === targetId);
    if (idx !== -1) {
      inserted = true;
      const nextChildren = [...node.children];
      nextChildren.splice(idx + 1, 0, newNode);
      return { ...node, children: nextChildren };
    }
    let changed = false;
    const nextChildren = node.children.map((child) => {
      const updated = insert(child);
      if (updated !== child) changed = true;
      return updated;
    });
    return changed ? { ...node, children: nextChildren } : node;
  }

  const nextRoot = insert(root);
  return inserted ? { root: nextRoot, newNodeId } : null;
}

export function deleteNode(
  root: TreeNode,
  targetId: string,
): { root: TreeNode; nextSelectedId: string } | null {
  if (root.id === targetId) {
    return null;
  }

  let nextSelectedId = root.id;
  let removed = false;

  function remove(node: TreeNode): TreeNode {
    if (!node.children || node.children.length === 0) {
      return node;
    }
    const idx = node.children.findIndex((c) => c.id === targetId);
    if (idx !== -1) {
      removed = true;
      const nextChildren = node.children.filter((c) => c.id !== targetId);
      if (nextChildren.length > 0) {
        nextSelectedId = nextChildren[Math.max(0, idx - 1)].id;
      } else {
        nextSelectedId = node.id;
      }
      return rebuildNode(node, { children: nextChildren });
    }
    let changed = false;
    const nextChildren = node.children.map((child) => {
      const updated = remove(child);
      if (updated !== child) changed = true;
      return updated;
    });
    return changed ? { ...node, children: nextChildren } : node;
  }

  const nextRoot = remove(root);
  return removed ? { root: nextRoot, nextSelectedId } : null;
}

export function deleteNodes(
  data: TreeDiagramData,
  nodeIds: string[],
): { data: TreeDiagramData; nextSelectedIds: string[] } | null {
  const toDelete = new Set(nodeIds);
  toDelete.delete(data.root.id);
  if (toDelete.size === 0) return null;

  let removedAny = false;
  let fallbackId = data.root.id;

  function prune(node: TreeNode): TreeNode {
    if (!node.children || node.children.length === 0) return node;
    let changed = false;
    const kept: TreeNode[] = [];
    for (const child of node.children) {
      if (toDelete.has(child.id)) {
        removedAny = true;
        changed = true;
        fallbackId = node.id;
      } else {
        const prunedChild = prune(child);
        if (prunedChild !== child) changed = true;
        kept.push(prunedChild);
      }
    }
    if (!changed) return node;
    if (kept.length > 0 && fallbackId === node.id) {
      fallbackId = kept[0].id;
    }
    return rebuildNode(node, { children: kept });
  }

  const nextRoot = prune(data.root);
  if (!removedAny) return null;
  const finalSelection = findNode(nextRoot, fallbackId)
    ? fallbackId
    : nextRoot.id;
  return {
    data: { version: 1, root: nextRoot },
    nextSelectedIds: [finalSelection],
  };
}

export function countNodes(root: TreeNode): number {
  let total = 1;
  if (root.children) {
    for (const child of root.children) {
      total += countNodes(child);
    }
  }
  return total;
}

function validateTreeNode(raw: unknown): TreeNode | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || obj.id.trim().length === 0) return null;
  if (typeof obj.label !== 'string') return null;

  let layout: BranchLayout | undefined;
  if (obj.layout !== undefined) {
    if (
      typeof obj.layout !== 'string' ||
      !VALID_LAYOUTS.has(obj.layout as BranchLayout)
    ) {
      return null;
    }
    layout = obj.layout as BranchLayout;
  }

  const validatedStyle = sanitizeNodeStyle(obj.style);
  if (validatedStyle === null) return null;

  const validatedEdgeStyle = sanitizeEdgeStyle(obj.incomingEdgeStyle);
  if (validatedEdgeStyle === null) return null;

  let children: TreeNode[] | undefined;
  if (obj.children !== undefined) {
    if (!Array.isArray(obj.children)) return null;
    children = [];
    for (const item of obj.children) {
      const validChild = validateTreeNode(item);
      if (!validChild) return null;
      children.push(validChild);
    }
  }

  return {
    id: obj.id,
    label: obj.label,
    ...(layout ? { layout } : {}),
    ...(validatedStyle ? { style: validatedStyle } : {}),
    ...(validatedEdgeStyle ? { incomingEdgeStyle: validatedEdgeStyle } : {}),
    ...(children && children.length > 0 ? { children } : {}),
  };
}

export function validateTreeDiagramData(raw: unknown): TreeDiagramData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) return null;
  const root = validateTreeNode(obj.root);
  if (!root) return null;
  return { version: 1, root };
}
