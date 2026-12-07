import {
  createDiagramExtension,
  type DiagramAttributes,
  type DiagramOptions,
  type DiagramResizeOptions,
} from "./diagram-registry";

export type DrawioResizeOptions = DiagramResizeOptions;

export interface DrawioOptions extends DiagramOptions {}

export interface DrawioAttributes extends DiagramAttributes {}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    drawio: {
      setDrawio: (attributes?: DrawioAttributes) => ReturnType;
      setDrawioAlign: (align: "left" | "center" | "right") => ReturnType;
      setDrawioSize: (width: number, height: number) => ReturnType;
    };
  }
}

export const Drawio = createDiagramExtension<DrawioOptions>({
  name: "drawio",
  defaultAlign: "center",
  emptyDiagramSize: 1,
  commandNames: {
    insert: "setDrawio",
    align: "setDrawioAlign",
    size: "setDrawioSize",
  },
});
