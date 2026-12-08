import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import request from './request';
import type { R } from '@/types/common';

export interface ToolManifest {
  toolId: string;
  sourceType: string;
  sourceRefId: string;
  toolName: string;
  version: string;
  inputSchema?: Record<string, unknown>;
  risk: string;
  enabled: boolean;
}

export interface ToolPreflightRequest {
  sourceType: string;
  sourceRefId?: string;
  toolName: string;
  alias?: string;
  arguments?: Record<string, unknown>;
}

export interface ToolPreflightResult {
  toolId: string;
  sourceType: string;
  sourceRefId?: string;
  toolName: string;
  normalizedName: string;
  exists: boolean;
  enabled: boolean;
  risk: string;
  schemaValid: boolean;
  argumentsValid: boolean;
  conflict: boolean;
  conflicts: string[];
  emergencyStopped: boolean;
  approvalRequired: boolean;
  warnings: string[];
  error?: string;
}

export interface EmergencyStop {
  scopeType: 'GLOBAL' | 'TENANT' | 'SOURCE' | 'TOOL';
  tenantId?: string;
  scopeValue: string;
}

export interface SecretMigrationSummary {
  mcpServers: number;
  bindings: number;
  configs: number;
  skills: number;
  memberBindings: number;
  skipped: number;
}

export const fetchToolManifests = () =>
  request.get<unknown, R<ToolManifest[]>>('/tool-manifests');

export const preflightTool = (data: ToolPreflightRequest) =>
  request.post<unknown, R<ToolPreflightResult>>('/tool-manifests/preflight', data);

export const dryRunTool = (data: ToolPreflightRequest) =>
  request.post<unknown, R<ToolPreflightResult>>('/tool-manifests/dry-run', data);

export const fetchEmergencyStops = () =>
  request.get<unknown, R<EmergencyStop[]>>('/system/tool-emergency-stops');

export const setEmergencyStop = (data: {
  scopeType: EmergencyStop['scopeType'];
  scopeValue?: string;
  stopped: boolean;
  targetTenantId?: string;
}) =>
  request.post<unknown, R<void>>('/system/tool-emergency-stops', null, { params: data });

export const migrateToolSecrets = () =>
  request.post<unknown, R<SecretMigrationSummary>>('/system/tool-secrets/migrate');

export const dryRunToolSecretMigration = () =>
  request.post<unknown, R<SecretMigrationSummary>>('/system/tool-secrets/dry-run');

export function useToolManifests() {
  return useQuery({
    queryKey: ['tool-manifests'],
    queryFn: fetchToolManifests,
    select: (response) => response.data ?? [],
  });
}

export function usePreflightTool() {
  return useMutation({ mutationFn: preflightTool });
}

export function useDryRunTool() {
  return useMutation({ mutationFn: dryRunTool });
}

export function useEmergencyStops() {
  return useQuery({
    queryKey: ['tool-emergency-stops'],
    queryFn: fetchEmergencyStops,
    select: (response) => response.data ?? [],
  });
}

export function useSetEmergencyStop() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: setEmergencyStop,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tool-emergency-stops'] });
    },
  });
}

export function useMigrateToolSecrets() {
  return useMutation({ mutationFn: migrateToolSecrets });
}

export function useDryRunToolSecretMigration() {
  return useMutation({ mutationFn: dryRunToolSecretMigration });
}
