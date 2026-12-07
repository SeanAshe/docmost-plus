import { describe, expect, it } from 'vitest';
import {
  addChildNode,
  addSiblingNode,
  cloneDiagramData,
  countNodes,
  deleteNode,
  findNode,
  findParent,
  updateNodeLabel,
  updateNodeLayout,
  validateTreeDiagramData,
} from './tree-ops';
import type { TreeDiagramData, TreeNode } from './types';

function makeBaseRoot(): TreeNode {
  return {
    id: 'root',
    label: '根节点',
    layout: 'horizontal',
    children: [
      { id: 'a', label: '节点 A' },
      { id: 'b', label: '节点 B' },
    ],
  };
}

describe('tree-ops', () => {
  it('adds child and sibling nodes immutably', () => {
    const root = makeBaseRoot();
    const { root: withChild, newNodeId: childId } = addChildNode(
      root,
      'a',
      '子节点 A1',
      'a1',
    );
    expect(childId).toBe('a1');
    expect(findNode(root, 'a1')).toBeNull(); // original untouched
    expect(findNode(withChild, 'a1')?.label).toBe('子节点 A1');
    expect(findParent(withChild, 'a1')?.parent.id).toBe('a');

    // Sibling of root is disallowed
    expect(addSiblingNode(withChild, 'root', '无效')).toBeNull();

    const siblingRes = addSiblingNode(withChild, 'a', '节点 A-同级', 'a-sib');
    expect(siblingRes).not.toBeNull();
    expect(siblingRes!.root.children?.map((c) => c.id)).toEqual([
      'a',
      'a-sib',
      'b',
    ]);
  });

  it('updates node label and branch layout', () => {
    const root = makeBaseRoot();
    const renamed = updateNodeLabel(root, 'b', '节点 B（已更新）');
    expect(findNode(renamed, 'b')?.label).toBe('节点 B（已更新）');
    expect(findNode(root, 'b')?.label).toBe('节点 B');

    const relayout = updateNodeLayout(renamed, 'a', 'inline');
    expect(findNode(relayout, 'a')?.layout).toBe('inline');
  });

  it('deletes non-root nodes and picks sensible next selection', () => {
    const root = makeBaseRoot();
    expect(deleteNode(root, 'root')).toBeNull();

    const afterDeleteB = deleteNode(root, 'b');
    expect(afterDeleteB).not.toBeNull();
    expect(afterDeleteB!.nextSelectedId).toBe('a');
    expect(countNodes(afterDeleteB!.root)).toBe(2);

    const afterDeleteA = deleteNode(afterDeleteB!.root, 'a');
    expect(afterDeleteA).not.toBeNull();
    expect(afterDeleteA!.nextSelectedId).toBe('root');
    expect(afterDeleteA!.root.children).toBeUndefined();
    expect(countNodes(afterDeleteA!.root)).toBe(1);
  });

  it('deep-clones and validates TreeDiagramData', () => {
    const data: TreeDiagramData = { version: 1, root: makeBaseRoot() };
    const cloned = cloneDiagramData(data);
    expect(cloned).toEqual(data);
    expect(cloned.root).not.toBe(data.root);

    expect(validateTreeDiagramData(data)).toEqual(data);
    expect(validateTreeDiagramData({ version: 2, root: data.root })).toBeNull();
    expect(
      validateTreeDiagramData({
        version: 1,
        root: { id: 'r', label: 'ok', layout: 'invalid-mode' },
      }),
    ).toBeNull();
    expect(validateTreeDiagramData(null)).toBeNull();
  });
});
