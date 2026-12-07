import {
  BUILTIN_DIAGRAM_TYPES,
  type DiagramType,
  getDiagramTypes,
  isDiagramNodeType,
} from '@docmost/editor-ext';

export enum AttachmentType {
  Avatar = 'avatar',
  WorkspaceIcon = 'workspace-icon',
  SpaceIcon = 'space-icon',
  File = 'file',
  Chat = 'chat',
  PageCover = 'page-cover',
}

export { BUILTIN_DIAGRAM_TYPES, getDiagramTypes, isDiagramNodeType };
export type { DiagramType };

export const DIAGRAM_TYPES = BUILTIN_DIAGRAM_TYPES;

export function isDiagramType(value: unknown): value is DiagramType {
  return typeof value === 'string' && isDiagramNodeType(value);
}

export const validImageExtensions = ['.jpg', '.png', '.jpeg'];
export const MAX_AVATAR_SIZE = '10MB';

export const inlineFileExtensions = [
  '.jpg',
  '.png',
  '.jpeg',
  '.pdf',
  '.mp4',
  '.mov',
  '.mp3',
  '.wav',
  '.ogg',
  '.m4a',
  '.webm',
];
