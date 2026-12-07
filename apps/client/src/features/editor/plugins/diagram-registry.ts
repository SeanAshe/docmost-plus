import type { DiagramPlugin } from "./diagram-plugin.types";

const registry = new Map<string, DiagramPlugin>();

export function registerDiagramPlugin(plugin: DiagramPlugin): void {
  registry.set(plugin.type, plugin);
}

export function unregisterDiagramPlugin(type: string): boolean {
  return registry.delete(type);
}

export function getDiagramPlugins(): DiagramPlugin[] {
  return Array.from(registry.values());
}

export function getDiagramPlugin(type: string): DiagramPlugin | undefined {
  return registry.get(type);
}

export function getDiagramTypes(): string[] {
  return Array.from(registry.keys());
}

export function isDiagramType(type: string | null | undefined): boolean {
  return typeof type === "string" && registry.has(type);
}
