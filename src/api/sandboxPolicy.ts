import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import request from './request';
import type { R } from '@/types/common';
import type {
  SandboxPolicyDocument,
  SandboxPolicyDraftRequest,
  SandboxPolicyPublishRequest,
  SandboxPolicyReview,
  SandboxPolicyScope,
  SandboxPolicySimulation,
  SandboxPolicySimulationRequest,
  SandboxRuntimeStatus,
} from '@/types/sandboxPolicy';

const scopePath = (tenantId?: string | null) =>
  tenantId ? `/system/sandbox-policy/tenants/${tenantId}` : '/system/sandbox-policy/global';

export const fetchSandboxPolicy = (tenantId?: string | null) =>
  request.get<unknown, R<SandboxPolicyScope>>(scopePath(tenantId));

export const saveSandboxDraft = (tenantId: string | null | undefined, data: SandboxPolicyDraftRequest) =>
  request.put<unknown, R<SandboxPolicyScope>>(`${scopePath(tenantId)}/draft`, data);

export const publishSandboxPolicy = (tenantId: string | null | undefined, data: SandboxPolicyPublishRequest) =>
  request.post<unknown, R<SandboxPolicyScope>>(`${scopePath(tenantId)}/publish`, data);

export const createSandboxReview = (
  tenantId: string | null | undefined,
  data: { baseVersion: number; comment?: string },
) => request.post<unknown, R<SandboxPolicyReview>>(`${scopePath(tenantId)}/reviews`, data);

export const validateSandboxPolicy = (data: SandboxPolicyDocument) =>
  request.post<unknown, R<SandboxPolicyDocument>>('/system/sandbox-policy/validate', data);

export const simulateSandboxPolicy = (data: SandboxPolicySimulationRequest) =>
  request.post<unknown, R<SandboxPolicySimulation>>('/system/sandbox-policy/simulate', data);

export const fetchSandboxRuntimeStatus = (tenantId?: string | null) =>
  request.get<unknown, R<SandboxRuntimeStatus>>('/system/sandbox-policy/runtime-status', {
    params: tenantId ? { tenantId } : undefined,
  });

export const fetchSandboxRevisions = (tenantId?: string | null) =>
  request.get<unknown, R<Array<SandboxPolicyScope>>>('/system/sandbox-policy/revisions', {
    params: tenantId ? { tenantId } : undefined,
  });

export const fetchSandboxReviews = (tenantId?: string | null) =>
  request.get<unknown, R<Array<SandboxPolicyReview>>>('/system/sandbox-policy/reviews', {
    params: tenantId ? { tenantId } : undefined,
  });

export function useSandboxPolicy(tenantId?: string | null) {
  return useQuery({
    queryKey: ['sandbox-policy', tenantId || 'global'],
    queryFn: () => fetchSandboxPolicy(tenantId),
    select: (response) => response.data,
  });
}

export function useSaveSandboxDraft(tenantId?: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: SandboxPolicyDraftRequest) => saveSandboxDraft(tenantId, data),
    onSuccess: async (response) => {
      queryClient.setQueryData(['sandbox-policy', tenantId || 'global'], response.data);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['sandbox-policy', tenantId || 'global'] }),
        queryClient.invalidateQueries({ queryKey: ['sandbox-revisions', tenantId || 'global'] }),
      ]);
    },
  });
}

export function usePublishSandboxPolicy(tenantId?: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: SandboxPolicyPublishRequest) => publishSandboxPolicy(tenantId, data),
    onSuccess: async (response) => {
      queryClient.setQueryData(['sandbox-policy', tenantId || 'global'], response.data);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['sandbox-policy', tenantId || 'global'] }),
        queryClient.invalidateQueries({ queryKey: ['sandbox-revisions', tenantId || 'global'] }),
        queryClient.invalidateQueries({ queryKey: ['sandbox-runtime', tenantId || 'global'] }),
        queryClient.invalidateQueries({ queryKey: ['sandbox-reviews', tenantId || 'global'] }),
      ]);
    },
  });
}

export function useSandboxRuntimeStatus(tenantId?: string | null) {
  return useQuery({
    queryKey: ['sandbox-runtime', tenantId || 'global'],
    queryFn: () => fetchSandboxRuntimeStatus(tenantId),
    select: (response) => response.data,
    refetchInterval: 15_000,
  });
}

export function useSandboxRevisions(tenantId?: string | null) {
  return useQuery({
    queryKey: ['sandbox-revisions', tenantId || 'global'],
    queryFn: () => fetchSandboxRevisions(tenantId),
    select: (response) => response.data,
  });
}

export function useSandboxReviews(tenantId?: string | null) {
  return useQuery({
    queryKey: ['sandbox-reviews', tenantId || 'global'],
    queryFn: () => fetchSandboxReviews(tenantId),
    select: (response) => response.data,
  });
}

export function useCreateSandboxReview(tenantId?: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { baseVersion: number; comment?: string }) =>
      createSandboxReview(tenantId, data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['sandbox-reviews', tenantId || 'global'],
      });
    },
  });
}
