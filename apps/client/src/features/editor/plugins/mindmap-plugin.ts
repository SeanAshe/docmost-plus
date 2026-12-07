import { Mindmap } from "@docmost/editor-ext";
import { IconMindmap } from "@docmost/mindmap-plugin";
import { lazyWithPrefetch } from "@/lib/lazy-prefetch";
import type { DiagramPlugin } from "./diagram-plugin.types";

const MindmapEditorModalLazy = lazyWithPrefetch(
  () => import("./mindmap-editor-modal"),
);

export const mindmapPlugin: DiagramPlugin = {
  type: "mindmap",
  label: "MindTree",
  slashTitle: "MindTree",
  description: "Create hierarchical tree diagrams with MindTree",
  defaultDiagramName: "MindTree",
  placeholderText: "Double-click to edit MindTree",
  searchTerms: [
    "mindtree",
    "tree",
    "org",
    "hierarchy",
    "diagrams",
    "chart",
    "树状图",
    "思维导图",
  ],
  icon: IconMindmap,
  extension: Mindmap,
  Editor: MindmapEditorModalLazy,
  insertCommand: (editor, range) => {
    const chain = editor.chain().focus();
    if (range) chain.deleteRange(range);
    return chain.setMindmap().run();
  },
  setAlignCommand: (editor, align) =>
    editor
      .chain()
      .focus(undefined, { scrollIntoView: false })
      .setMindmapAlign(align)
      .run(),
  resizeClassPrefix: "node-mindmap",
  autoNameOnCreate: true,
};
