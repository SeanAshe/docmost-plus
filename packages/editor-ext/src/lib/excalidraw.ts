import {
  createDiagramExtension,
  type DiagramAttributes,
  type DiagramOptions,
  type DiagramResizeOptions,
} from "./diagram-registry";

export type ExcalidrawResizeOptions = DiagramResizeOptions;

export interface ExcalidrawOptions extends DiagramOptions {}

export interface ExcalidrawAttributes extends DiagramAttributes {}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    excalidraw: {
      setExcalidraw: (attributes?: ExcalidrawAttributes) => ReturnType;
      setExcalidrawAlign: (align: "left" | "center" | "right") => ReturnType;
      setExcalidrawSize: (width: number, height: number) => ReturnType;
    };
  }
}

export const Excalidraw = createDiagramExtension<ExcalidrawOptions>({
  name: "excalidraw",
  defaultAlign: "center",
  emptyDiagramSize: 20,
  commandNames: {
    insert: "setExcalidraw",
    align: "setExcalidrawAlign",
    size: "setExcalidrawSize",
  },
});
