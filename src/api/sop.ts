/**
 * SOP API
 */
import request from './request';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { R, PageResult } from '@/types/common';
import type {
  Sop,
  SopCategory,
  SopCreateDTO,
  SopDiff,
  SopDocument,
  SopExecution,
  SopQueryDTO,
  SopTemplate,
  SopUpdateDTO,
  SopVersion,
} from '@/types/sop';

export const fetchSopList = (params: SopQueryDTO) =>
  request.get<any, R<PageResult<Sop>>>('/sops', { params });

export const fetchSopDetail = (id: string) =>
  request.get<any, R<Sop>>(`/sops/${id}`);

export const createSop = (data: SopCreateDTO) =>
  request.post<any, R<Sop>>('/sops', data);

export const updateSop = (id: string, data: SopUpdateDTO) =>
  request.put<any, R<Sop>>(`/sops/${id}`, data);

export const deleteSop = (id: string) =>
  request.delete<any, R<void>>(`/sops/${id}`);

export const saveSopSection = (
  sopId: string,
  sectionKey: string,
  data: { sectionTitle?: string; content: string; sortOrder?: number; changeSummary?: string },
) => request.put<any, R<SopDocument>>(`/sops/${sopId}/sections/${sectionKey}`, data);

export const saveSopChecklist = (sopId: string, items: Array<Record<string, unknown>>) =>
  request.put<any, R<Record<string, unknown>[]>>(`/sops/${sopId}/checklist`, items);

export const assistSop = (data: Record<string, unknown>) =>
  request.post<any, R<Record<string, any>>>('/sops/ai-assist', data);

export const inspectSop = (sopId: string) =>
  request.get<any, R<Record<string, any>>>(`/sops/${sopId}/ai-inspect`);

export const fetchSopVersions = (sopId: string, sectionKey?: string) =>
  request.get<any, R<SopVersion[]>>(`/sops/${sopId}/versions`, { params: { sectionKey } });

export const fetchSopVersion = (sopId: string, versionId: string) =>
  request.get<any, R<SopVersion>>(`/sops/${sopId}/versions/${versionId}`);

export const diffSopVersions = (sopId: string, sourceVersionId: string, targetVersionId: string) =>
  request.post<any, R<SopDiff>>(`/sops/${sopId}/versions/diff`, { sourceVersionId, targetVersionId });

export const rollbackSopVersion = (sopId: string, versionId: string) =>
  request.post<any, R<SopVersion>>(`/sops/${sopId}/versions/${versionId}/rollback`);

export const submitSop = (id: string) => request.post<any, R<void>>(`/sops/${id}/submit`);
export const approveSop = (id: string) => request.post<any, R<void>>(`/sops/${id}/approve`);
export const rejectSop = (id: string) => request.post<any, R<void>>(`/sops/${id}/reject`);
export const publishSop = (id: string) => request.post<any, R<void>>(`/sops/${id}/publish`);
export const archiveSop = (id: string) => request.post<any, R<void>>(`/sops/${id}/archive`);

export const fetchSopTemplates = (params?: Record<string, unknown>) =>
  request.get<any, R<PageResult<SopTemplate>>>('/sop-templates', { params });

export const createSopTemplate = (data: Record<string, unknown>) =>
  request.post<any, R<SopTemplate>>('/sop-templates', data);

export const updateSopTemplate = (id: string, data: Record<string, unknown>) =>
  request.put<any, R<SopTemplate>>(`/sop-templates/${id}`, data);

export const copySopTemplate = (id: string) =>
  request.post<any, R<SopTemplate>>(`/sop-templates/${id}/copy`);

export const deleteSopTemplate = (id: string) =>
  request.delete<any, R<void>>(`/sop-templates/${id}`);

export const fetchSopCategories = (params?: { industry?: string; enabled?: boolean }) =>
  request.get<any, R<SopCategory[]>>('/sop-categories', { params });

export const createSopCategory = (data: Record<string, unknown>) =>
  request.post<any, R<SopCategory>>('/sop-categories', data);

export const updateSopCategory = (id: string, data: Record<string, unknown>) =>
  request.put<any, R<SopCategory>>(`/sop-categories/${id}`, data);

export const deleteSopCategory = (id: string) =>
  request.delete<any, R<void>>(`/sop-categories/${id}`);

export const fetchExecutionList = (params?: Record<string, unknown>) =>
  request.get<any, R<PageResult<SopExecution>>>('/sop-executions', { params });

export const fetchExecutionDetail = (id: string) =>
  request.get<any, R<SopExecution>>(`/sop-executions/${id}`);

export const createSopExecution = (sopId: string, data?: Record<string, unknown>) =>
  request.post<any, R<SopExecution>>(`/sops/${sopId}/executions`, data || {});

export const updateSopExecution = (id: string, data: Record<string, unknown>) =>
  request.put<any, R<SopExecution>>(`/sop-executions/${id}`, data);

export const submitSopExecution = (id: string, data: Record<string, unknown>) =>
  request.post<any, R<SopExecution>>(`/sop-executions/${id}/submit`, data);

export const cancelSopExecution = (id: string) =>
  request.post<any, R<SopExecution>>(`/sop-executions/${id}/cancel`);

export function useSopList(params: SopQueryDTO) {
  return useQuery({
    queryKey: ['sops', params],
    queryFn: () => fetchSopList(params),
    select: (response) => response.data,
  });
}

export function useSopDetail(id: string) {
  return useQuery({
    queryKey: ['sop', id],
    queryFn: () => fetchSopDetail(id),
    select: (response) => response.data,
    enabled: Boolean(id),
  });
}

export function useSopVersions(sopId: string, sectionKey?: string) {
  return useQuery({
    queryKey: ['sop-versions', sopId, sectionKey],
    queryFn: () => fetchSopVersions(sopId, sectionKey),
    select: (response) => response.data,
    enabled: Boolean(sopId),
  });
}

export function useSopTemplates(params?: Record<string, unknown>) {
  return useQuery({
    queryKey: ['sop-templates', params],
    queryFn: () => fetchSopTemplates(params),
    select: (response) => response.data,
  });
}

export function useSopCategories(industry?: string, enabled?: boolean) {
  return useQuery({
    queryKey: ['sop-categories', industry, enabled],
    queryFn: () => fetchSopCategories({ industry, enabled }),
    select: (response) => response.data,
  });
}

export function useExecutionList(params?: Record<string, unknown>) {
  return useQuery({
    queryKey: ['sop-executions', params],
    queryFn: () => fetchExecutionList(params),
    select: (response) => response.data,
  });
}

export function useExecutionDetail(id: string) {
  return useQuery({
    queryKey: ['sop-execution', id],
    queryFn: () => fetchExecutionDetail(id),
    select: (response) => response.data,
    enabled: Boolean(id),
  });
}

function useSopMutation<TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  invalidate: string[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      invalidate.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
    },
  });
}

export const useCreateSop = () =>
  useSopMutation((data: SopCreateDTO) => createSop(data), ['sops']);

export const useUpdateSop = () =>
  useSopMutation(({ id, data }: { id: string; data: SopUpdateDTO }) => updateSop(id, data), ['sops', 'sop']);

export const useDeleteSop = () =>
  useSopMutation((id: string) => deleteSop(id), ['sops']);

export const useSaveSopSection = () =>
  useSopMutation(
    ({ sopId, sectionKey, data }: { sopId: string; sectionKey: string; data: any }) =>
      saveSopSection(sopId, sectionKey, data),
    ['sop', 'sop-versions'],
  );

export const useSaveSopChecklist = () =>
  useSopMutation(
    ({ sopId, items }: { sopId: string; items: Array<Record<string, unknown>> }) =>
      saveSopChecklist(sopId, items),
    ['sop'],
  );

export const useAssistSop = () =>
  useMutation({ mutationFn: (data: Record<string, unknown>) => assistSop(data) });

export const useInspectSop = () =>
  useMutation({ mutationFn: (sopId: string) => inspectSop(sopId) });

export const useSubmitSop = () => useSopMutation((id: string) => submitSop(id), ['sop', 'sops']);
export const useRollbackSopVersion = () =>
  useSopMutation(
    ({ sopId, versionId }: { sopId: string; versionId: string }) =>
      rollbackSopVersion(sopId, versionId),
    ['sop', 'sop-versions'],
  );
export const useApproveSop = () => useSopMutation((id: string) => approveSop(id), ['sop', 'sops']);
export const useRejectSop = () => useSopMutation((id: string) => rejectSop(id), ['sop', 'sops']);
export const usePublishSop = () => useSopMutation((id: string) => publishSop(id), ['sop', 'sops']);
export const useArchiveSop = () => useSopMutation((id: string) => archiveSop(id), ['sop', 'sops']);

export const useCreateSopCategory = () =>
  useSopMutation((data: Record<string, unknown>) => createSopCategory(data), ['sop-categories']);

export const useUpdateSopTemplate = () =>
  useSopMutation(({ id, data }: { id: string; data: Record<string, unknown> }) =>
    updateSopTemplate(id, data), ['sop-templates']);

export const useCreateSopTemplate = () =>
  useSopMutation((data: Record<string, unknown>) => createSopTemplate(data), ['sop-templates']);

export const useCopySopTemplate = () =>
  useSopMutation((id: string) => copySopTemplate(id), ['sop-templates']);

export const useDeleteSopTemplate = () =>
  useSopMutation((id: string) => deleteSopTemplate(id), ['sop-templates']);

export const useUpdateSopCategory = () =>
  useSopMutation(({ id, data }: { id: string; data: Record<string, unknown> }) =>
    updateSopCategory(id, data), ['sop-categories']);

export const useDeleteSopCategory = () =>
  useSopMutation((id: string) => deleteSopCategory(id), ['sop-categories']);

export const useCreateSopExecution = () =>
  useSopMutation((sopId: string) => createSopExecution(sopId), ['sop-executions', 'sop', 'sops']);

export const useUpdateSopExecution = () =>
  useSopMutation(({ id, data }: { id: string; data: Record<string, unknown> }) =>
    updateSopExecution(id, data), ['sop-execution', 'sop-executions']);

export const useSubmitSopExecution = () =>
  useSopMutation(({ id, data }: { id: string; data: Record<string, unknown> }) =>
    submitSopExecution(id, data), ['sop-execution', 'sop-executions', 'sop', 'sops']);

export const useCancelSopExecution = () =>
  useSopMutation((id: string) => cancelSopExecution(id), ['sop-execution', 'sop-executions', 'sop', 'sops']);
