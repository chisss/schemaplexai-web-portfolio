export type SandboxProfile = 'STANDARD' | 'STRICT';
export type ProcessMode = 'DISABLED' | 'MANUAL';
export type NetworkMode = 'DENY_ALL' | 'PROXY_ONLY';

export interface SandboxSecretGrant {
  secretRef: string;
  host: string;
  scheme: 'HTTP' | 'HTTPS';
  port: 80 | 443;
}

export interface SandboxNetworkRule {
  ruleId: string;
  ruleName: string;
  enabled: boolean;
  effect: 'ALLOW' | 'DENY';
  toolIds: string[];
  toolGroupId?: string;
  hostMatch: 'EXACT' | 'WILDCARD';
  host: string;
  schemes: Array<'HTTP' | 'HTTPS'>;
  ports: Array<80 | 443>;
  executionKinds: Array<'STRUCTURED_TOOL' | 'OS_PROCESS' | 'WASM'>;
  surfaces: Array<'CLOUD' | 'MACOS' | 'WINDOWS'>;
  methods?: string[];
  pathPrefixes?: string[];
  secretRefGrants?: SandboxSecretGrant[];
  expiresAt?: string;
  changeReason?: string;
}

export interface SandboxResourceLimits {
  maxExecutionMinutes: number;
  maxWorkspaceGb: number;
  maxSingleFileMiB: number;
  maxWorkspaceFiles: number;
  processTimeoutMs: number;
  maxPids: number;
  maxToolOutputBytes: number;
  wasmDefaultTimeoutMs: number;
  wasmMaxTimeoutMs: number;
  wasmDefaultMemoryMb: number;
  wasmMaxMemoryMb: number;
  wasmFuelLimit: number;
  wasmConcurrencyPerTenant: number;
  wasmExecutionsPerMinute: number;
  maxHttpRequestBytes: number;
  maxHttpResponseBytes: number;
  httpCallTimeoutMs: number;
}

export interface SandboxPolicyDocument {
  sandboxProfile: SandboxProfile;
  cloudProcessMode: ProcessMode;
  macosProcessMode: ProcessMode;
  windowsProcessMode: ProcessMode;
  allowedCommandIds: string[];
  allowHighRiskDesktopNative: false;
  codeExecEnabled: boolean;
  allowedLanguages: string[];
  wasmNetworkCapability: 'DISABLED' | 'PROXY_HTTP';
  workspaceAccess: 'READ_ONLY' | 'READ_WRITE';
  sensitiveFilePolicy: string[];
  gitMetadataAccess: 'READ_ONLY' | 'APPROVED_GIT_TOOL';
  networkMode: NetworkMode;
  defaultAction: 'DENY';
  dnsMode: 'PROXY_RESOLVE';
  ipPolicy: 'PUBLIC_ONLY';
  redirectPolicy: 'DENY';
  auditRequired: true;
  ruleSet: SandboxNetworkRule[];
  allowUnsandboxedFallback: false;
  migrationReviewRequired?: boolean;
  resources: SandboxResourceLimits;
}

export interface SandboxPolicyRevision {
  id: string;
  scopeType: 'GLOBAL' | 'TENANT';
  tenantId?: string;
  revisionNumber: number;
  documentDigest: string;
  signature: string;
  keyId: string;
  changeReason: string;
  reviewedBy: string;
  publishedBy: string;
  publishedAt: string;
}

export interface SandboxPolicyScope {
  scopeType: 'GLOBAL' | 'TENANT';
  scopeKey: string;
  tenantId?: string;
  draftVersion: number;
  draftStatus: string;
  activeRevisionId?: string;
  activeRevisionNumber?: number;
  draft?: SandboxPolicyDocument;
  active?: SandboxPolicyDocument;
  inherited: boolean;
  overrideCount: number;
  updatedBy?: string;
  updatedAt?: string;
  revisions?: SandboxPolicyRevision[];
}

export interface SandboxPolicyDraftRequest {
  baseVersion: number;
  document: SandboxPolicyDocument;
  changeReason?: string;
}

export interface SandboxPolicyPublishRequest {
  baseVersion: number;
  changeReason: string;
  reviewId: string;
}

export interface SandboxPolicyReview {
  id: string;
  scopeType: 'GLOBAL' | 'TENANT';
  scopeKey: string;
  tenantId?: string;
  draftVersion: number;
  documentDigest: string;
  reviewerId: string;
  reviewerName?: string;
  reviewComment?: string;
  status: 'APPROVED' | 'USED' | 'EXPIRED';
  expiresAt: string;
  usedAt?: string;
  revisionId?: string;
  createdAt: string;
}

export interface SandboxPolicySimulationRequest {
  tenantId?: string;
  agentId?: string;
  toolId: string;
  surface: 'CLOUD' | 'MACOS' | 'WINDOWS';
  executionKind: 'STRUCTURED_TOOL' | 'OS_PROCESS' | 'WASM';
  method?: string;
  url: string;
}

export interface SandboxPolicySimulation {
  allowed: boolean;
  origin?: string;
  decision: 'ALLOW' | 'DENY';
  reason: string;
  backendRequirement?: string;
  matchedRules: string[];
  layers: string[];
}

export interface SandboxRuntimeStatus {
  revisionId?: string;
  revisionNumber?: number;
  digest?: string;
  status: string;
  pendingNodes: number;
  acknowledgedNodes: number;
  nodes: Array<{
    nodeId: string;
    nodeType: string;
    status: string;
    backend?: string;
    acknowledgedAt?: string;
    leaseExpiresAt?: string;
    errorMessage?: string;
  }>;
}
