import { Drawio } from "./drawio";
import { Excalidraw } from "./excalidraw";
import { Mindmap, getRegisteredDiagramExtensions } from "./diagram-registry";

export const DIAGRAM_EXTENSIONS = [Drawio, Excalidraw, Mindmap] as const;

export function getDiagramExtensions() {
  const registered = getRegisteredDiagramExtensions();
  return registered.length > 0 ? registered : [...DIAGRAM_EXTENSIONS];
}
