import { createElement, Suspense } from "react";
import type { NodeViewProps } from "@tiptap/react";
import { Drawio, Excalidraw } from "@docmost/editor-ext";
import IconDrawio from "@/components/icons/icon-drawio";
import IconExcalidraw from "@/components/icons/icon-excalidraw";
import { lazyWithPrefetch } from "@/lib/lazy-prefetch";
import type { EditorMenuProps } from "@/features/editor/components/table/types/types";
import type { DiagramPlugin } from "./diagram-plugin.types";
import { registerDiagramPlugin } from "./diagram-registry";
import { mindmapPlugin } from "./mindmap-plugin";

const DrawioViewComponent = lazyWithPrefetch(
  () => import("@/features/editor/components/drawio/drawio-view"),
);
const DrawioMenuComponent = lazyWithPrefetch(
  () => import("@/features/editor/components/drawio/drawio-menu"),
);
const DrawioEditorComponent = lazyWithPrefetch(async () => ({
  default: (
    await import("@/features/editor/components/drawio/drawio-editor")
  ).DrawioEditor,
}));

const ExcalidrawViewComponent = lazyWithPrefetch(
  () => import("@/features/editor/components/excalidraw/excalidraw-view"),
);
const ExcalidrawMenuComponent = lazyWithPrefetch(
  () => import("@/features/editor/components/excalidraw/excalidraw-menu"),
);
const ExcalidrawEditorComponent = lazyWithPrefetch(async () => ({
  default: (
    await import("@/features/editor/components/excalidraw/excalidraw-editor")
  ).ExcalidrawEditor,
}));

function DrawioViewLazy(props: NodeViewProps) {
  return createElement(
    Suspense,
    { fallback: null },
    createElement(DrawioViewComponent, props),
  );
}

function DrawioMenuLazy(props: EditorMenuProps) {
  return createElement(
    Suspense,
    { fallback: null },
    createElement(DrawioMenuComponent, props),
  );
}

function ExcalidrawViewLazy(props: NodeViewProps) {
  return createElement(
    Suspense,
    { fallback: null },
    createElement(ExcalidrawViewComponent, props),
  );
}

function ExcalidrawMenuLazy(props: EditorMenuProps) {
  return createElement(
    Suspense,
    { fallback: null },
    createElement(ExcalidrawMenuComponent, props),
  );
}

export const drawioPlugin: DiagramPlugin = {
  type: "drawio",
  label: "Draw.io",
  slashTitle: "Draw.io (diagrams.net)",
  description: "Insert and design Drawio diagrams",
  defaultDiagramName: "Drawio diagram",
  placeholderText: "Double-click to edit Draw.io diagram",
  searchTerms: ["drawio", "diagrams", "charts", "uml", "whiteboard"],
  icon: IconDrawio,
  extension: Drawio,
  Editor: DrawioEditorComponent,
  View: DrawioViewLazy,
  Menu: DrawioMenuLazy,
  insertCommand: (editor, range) => {
    const chain = editor.chain().focus();
    if (range) chain.deleteRange(range);
    return chain.setDrawio().run();
  },
  setAlignCommand: (editor, align) =>
    editor
      .chain()
      .focus(undefined, { scrollIntoView: false })
      .setDrawioAlign(align)
      .run(),
  resizeClassPrefix: "node-drawio",
};

export const excalidrawPlugin: DiagramPlugin = {
  type: "excalidraw",
  label: "Excalidraw",
  slashTitle: "Excalidraw (Whiteboard)",
  description: "Draw and sketch excalidraw diagrams",
  defaultDiagramName: "Excalidraw diagram",
  placeholderText: "Double-click to edit Excalidraw diagram",
  searchTerms: ["diagrams", "draw", "sketch", "whiteboard"],
  icon: IconExcalidraw,
  extension: Excalidraw,
  Editor: ExcalidrawEditorComponent,
  View: ExcalidrawViewLazy,
  Menu: ExcalidrawMenuLazy,
  insertCommand: (editor, range) => {
    const chain = editor.chain().focus();
    if (range) chain.deleteRange(range);
    return chain.setExcalidraw().run();
  },
  setAlignCommand: (editor, align) =>
    editor
      .chain()
      .focus(undefined, { scrollIntoView: false })
      .setExcalidrawAlign(align)
      .run(),
  resizeClassPrefix: "node-excalidraw",
};

export const BUILTIN_DIAGRAM_PLUGINS: DiagramPlugin[] = [
  drawioPlugin,
  excalidrawPlugin,
  mindmapPlugin,
];

let initialized = false;

export function ensureBuiltinDiagramPlugins(): void {
  if (initialized) return;
  initialized = true;
  for (const plugin of BUILTIN_DIAGRAM_PLUGINS) {
    registerDiagramPlugin(plugin);
  }
}

ensureBuiltinDiagramPlugins();
