import { afterEach, describe, expect, it } from "vitest";
import { Mindmap } from "@docmost/editor-ext";
import { diagramName } from "@/features/editor/components/common/diagram-name";
import {
  getDiagramPlugin,
  getDiagramPlugins,
  getDiagramTypes,
  isDiagramType,
  registerDiagramPlugin,
  unregisterDiagramPlugin,
} from "./diagram-registry";
import { ensureBuiltinDiagramPlugins } from "./builtin-diagram-plugins";
import type { DiagramPlugin } from "./diagram-plugin.types";

const CUSTOM_TYPE = "flowchart_test";

const customPlugin: DiagramPlugin = {
  type: CUSTOM_TYPE,
  label: "Flowchart",
  slashTitle: "Flowchart (Test)",
  description: "Custom test flowchart plugin",
  defaultDiagramName: "Flowchart diagram",
  placeholderText: "Double-click to edit Flowchart diagram",
  searchTerms: ["flowchart", "test"],
  icon: () => null,
  extension: Mindmap,
  Editor: () => null,
  insertCommand: () => true,
};

afterEach(() => {
  unregisterDiagramPlugin(CUSTOM_TYPE);
});

describe("diagram-registry", () => {
  it("registers builtin drawio, excalidraw, and mindmap plugins", () => {
    ensureBuiltinDiagramPlugins();

    expect(getDiagramTypes()).toEqual(["drawio", "excalidraw", "mindmap"]);
    expect(isDiagramType("drawio")).toBe(true);
    expect(isDiagramType("excalidraw")).toBe(true);
    expect(isDiagramType("mindmap")).toBe(true);
    expect(isDiagramType("paragraph")).toBe(false);
    expect(isDiagramType(undefined)).toBe(false);

    const mindmap = getDiagramPlugin("mindmap");
    expect(mindmap).toBeDefined();
    expect(mindmap?.label).toBe("MindTree");
    expect(mindmap?.slashTitle).toBe("MindTree");
    expect(mindmap?.defaultDiagramName).toBe("MindTree");
    expect(mindmap?.placeholderText).toBe("Double-click to edit MindTree");
    expect(mindmap?.autoNameOnCreate).toBe(true);
    expect(mindmap?.View).toBeUndefined();
    expect(mindmap?.Menu).toBeUndefined();

    const drawio = getDiagramPlugin("drawio");
    expect(drawio?.View).toBeDefined();
    expect(drawio?.Menu).toBeDefined();
    expect(drawio?.autoNameOnCreate).toBeFalsy();

    const excalidraw = getDiagramPlugin("excalidraw");
    expect(excalidraw?.View).toBeDefined();
    expect(excalidraw?.Menu).toBeDefined();
    expect(excalidraw?.autoNameOnCreate).toBeFalsy();
  });

  it("supports dynamically registering and unregistering a custom diagram plugin", () => {
    ensureBuiltinDiagramPlugins();
    registerDiagramPlugin(customPlugin);

    expect(isDiagramType(CUSTOM_TYPE)).toBe(true);
    expect(getDiagramPlugin(CUSTOM_TYPE)).toBe(customPlugin);
    expect(getDiagramPlugins().some((p) => p.type === CUSTOM_TYPE)).toBe(true);
    expect(diagramName("Org Chart.flowchart_test.svg")).toBe("Org Chart");

    expect(unregisterDiagramPlugin(CUSTOM_TYPE)).toBe(true);
    expect(isDiagramType(CUSTOM_TYPE)).toBe(false);
    expect(getDiagramPlugin(CUSTOM_TYPE)).toBeUndefined();
  });

  it("strips registered diagram extensions in diagramName", () => {
    ensureBuiltinDiagramPlugins();

    expect(diagramName("Architecture.drawio.svg")).toBe("Architecture");
    expect(diagramName("Sketch.excalidraw.svg")).toBe("Sketch");
    expect(diagramName("组织架构.mindmap.svg")).toBe("组织架构");
    expect(diagramName("Plain.svg")).toBe("Plain");
  });
});
