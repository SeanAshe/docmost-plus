import { VerificationStatus } from "@/ee/page-verification/types/page-verification.types";
import { getDiagramTypes } from "@/features/editor/plugins/diagram-registry";
import { ensureBuiltinDiagramPlugins } from "@/features/editor/plugins/builtin-diagram-plugins";

export const LOCKED_VERIFICATION_STATUSES: VerificationStatus[] = [
  "approved",
  "in_approval",
  "verified",
  "expiring",
];

export const VERIFIED_STATUSES: VerificationStatus[] = [
  "verified",
  "expiring",
  "approved",
];

// node types whose drawing lives in a file both review sides share
ensureBuiltinDiagramPlugins();
export const DIAGRAM_NODE_TYPES = new Set(getDiagramTypes());
