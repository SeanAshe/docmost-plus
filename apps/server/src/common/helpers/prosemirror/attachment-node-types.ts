import { isDiagramNodeType } from '@docmost/editor-ext';

const ATTACHMENT_NODE_TYPES = [
  'attachment',
  'image',
  'video',
  'audio',
  'pdf',
];

export function isAttachmentNode(nodeType: string): boolean {
  return (
    ATTACHMENT_NODE_TYPES.includes(nodeType) || isDiagramNodeType(nodeType)
  );
}
