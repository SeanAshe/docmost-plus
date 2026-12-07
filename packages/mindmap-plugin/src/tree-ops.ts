import type { BranchLayout, TreeDiagramData, TreeNode } from './types';

const VALID_LAYOUTS = new Set<BranchLayout>(['horizontal', 'vertical', 'inline']);

let idCounter = 0;

export function createNodeId(prefix = 'n'): string {
  idCounter += 1;
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${Date.now().toString(36)}_${idCounter}_${rand}`;
}

export function cloneTree(node: TreeNode): TreeNode {
  return {
    id: node.id,
    label: node.label,
    ...(node.layout ? { layout: node.layout } : {}),
    ...(node.children && node.children.length > 0
      ? { children: node.children.map(cloneTree) }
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
      if (nextChildren.length === 0) {
        return {
          id: node.id,
          label: node.label,
          ...(node.layout ? { layout: node.layout } : {}),
        };
      }
      return { ...node, children: nextChildren };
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
