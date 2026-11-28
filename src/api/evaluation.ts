import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import request from './request';
import type { PageResult, R } from '@/types/common';
import type {
  EvalDataset,
  EvalDatasetCreateDTO,
  EvalDatasetItemSaveDTO,
  EvalDatasetTemplate,
  EvalGateConfig,
  EvalGateConfigSaveDTO,
  EvalDatasetQueryDTO,
  EvalDatasetUpdateDTO,
  EvalTask,
  EvalTaskCreateDTO,
  EvalTaskQueryDTO,
  EvalTaskSummary,
  EvalTaskVerdict,
  EvalDatasetItem,
  EvaluationAnnotation,
  EvaluationDashboard,
  EvaluationDatasetVersion,
  EvaluationDatasetVersionCreateDTO,
  EvaluationExperiment,
  EvaluationExperimentRequest,
  EvaluationExperimentSummary,
  EvaluationImportPreview,
  EvaluationPreflight,
  EvaluationReport,
  EvaluationReportExport,
  EvaluationWorkItem,
} from '@/types/evaluation';

export const fetchEvaluationDatasets = (params: EvalDatasetQueryDTO) =>
  request.get<unknown, R<PageResult<EvalDataset>>>('/evaluation/datasets', { params });

export const fetchEvaluationDatasetTemplates = () =>
  request.get<unknown, R<EvalDatasetTemplate[]>>('/evaluation/dataset-templates');

export const fetchEvaluationDataset = (id: string) =>
  request.get<unknown, R<EvalDataset>>(`/evaluation/datasets/${id}`);

export const createEvaluationDataset = (data: EvalDatasetCreateDTO) =>
  request.post<unknown, R<EvalDataset>>('/evaluation/datasets', data);

export const updateEvaluationDataset = (id: string, data: EvalDatasetUpdateDTO) =>
  request.put<unknown, R<EvalDataset>>(`/evaluation/datasets/${id}`, data);

export const saveEvaluationDatasetItems = (id: string, data: EvalDatasetItemSaveDTO) =>
  request.put<unknown, R<EvalDataset>>(`/evaluation/datasets/${id}/items`, data);

export const deleteEvaluationDataset = (id: string) =>
  request.delete<unknown, R<void>>(`/evaluation/datasets/${id}`);

export const fetchEvaluationTasks = (params: EvalTaskQueryDTO) =>
  request.get<unknown, R<PageResult<EvalTaskSummary>>>('/evaluation/tasks', { params });

export const fetchEvaluationTask = (id: string) =>
  request.get<unknown, R<EvalTask>>(`/evaluation/tasks/${id}`);

export const fetchEvaluationGateConfig = () =>
  request.get<unknown, R<EvalGateConfig>>('/evaluation/gate-config');

export const saveEvaluationGateConfig = (data: EvalGateConfigSaveDTO) =>
  request.put<unknown, R<EvalGateConfig>>('/evaluation/gate-config', data);

export const fetchEvaluationTaskVerdict = (id: string, passRateThreshold?: number) =>
  request.get<unknown, R<EvalTaskVerdict>>(`/evaluation/tasks/${id}/verdict`, {
    params: passRateThreshold != null ? { passRateThreshold } : undefined,
  });

export const createEvaluationTask = (data: EvalTaskCreateDTO) =>
  request.post<unknown, R<EvalTask>>('/evaluation/tasks', data);

export const runEvaluationTask = (id: string) =>
  request.post<unknown, R<EvalTask>>(`/evaluation/tasks/${id}/run`);

export function useEvaluationDatasets(params: EvalDatasetQueryDTO) {
  return useQuery({
    queryKey: ['evaluation-datasets', params],
    queryFn: () => fetchEvaluationDatasets(params),
    select: (res) => res.data,
  });
}

export function useEvaluationDataset(id?: string) {
  return useQuery({
    queryKey: ['evaluation-dataset', id],
    queryFn: () => fetchEvaluationDataset(String(id)),
    select: (res) => res.data,
    enabled: !!id,
  });
}

export function useCreateEvaluationDataset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createEvaluationDataset,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evaluation-datasets'] });
    },
  });
}

export function useUpdateEvaluationDataset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: EvalDatasetUpdateDTO }) =>
      updateEvaluationDataset(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['evaluation-datasets'] });
      queryClient.invalidateQueries({ queryKey: ['evaluation-dataset', variables.id] });
    },
  });
}

export function useSaveEvaluationDatasetItems() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: EvalDatasetItemSaveDTO }) =>
      saveEvaluationDatasetItems(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['evaluation-datasets'] });
      queryClient.invalidateQueries({ queryKey: ['evaluation-dataset', variables.id] });
    },
  });
}

export function useDeleteEvaluationDataset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteEvaluationDataset,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evaluation-datasets'] });
    },
  });
}

export function useEvaluationTasks(params: EvalTaskQueryDTO, enabled = true) {
  return useQuery({
    queryKey: ['evaluation-tasks', params],
    queryFn: () => fetchEvaluationTasks(params),
    select: (res) => res.data,
    enabled,
    refetchInterval: (query) => {
      const page = query.state.data?.data;
      return page?.records?.some((item) => item.status === 'RUNNING') ? 3000 : false;
    },
  });
}

export function useEvaluationTask(id?: string, refetchWhenRunning = true) {
  return useQuery({
    queryKey: ['evaluation-task', id],
    queryFn: () => fetchEvaluationTask(String(id)),
    select: (res) => res.data,
    enabled: !!id,
    refetchInterval: (query) => {
      if (!refetchWhenRunning) {
        return false;
      }
      return query.state.data?.data?.status === 'RUNNING' ? 3000 : false;
    },
  });
}

export function useCreateEvaluationTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createEvaluationTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evaluation-tasks'] });
    },
  });
}

export function useRunEvaluationTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: runEvaluationTask,
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['evaluation-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['evaluation-task', id] });
    },
  });
}

export const fetchEvaluationOverview = () =>
  request.get<unknown, R<EvaluationDashboard>>('/evaluation/overview');

export const fetchEvaluationDatasetVersions = (
  datasetId: string,
  params: { page?: number; size?: number } = {},
) =>
  request.get<unknown, R<PageResult<EvaluationDatasetVersion>>>(
    `/evaluation/datasets/${datasetId}/versions`,
    { params },
  );

export const createEvaluationDatasetVersion = (
  datasetId: string,
  data: EvaluationDatasetVersionCreateDTO,
) =>
  request.post<unknown, R<EvaluationDatasetVersion>>(
    `/evaluation/datasets/${datasetId}/versions`,
    data,
  );

export const approveEvaluationDatasetVersion = (versionId: string) =>
  request.post<unknown, R<EvaluationDatasetVersion>>(
    `/evaluation/dataset-versions/${versionId}/approve`,
  );

export const publishEvaluationDatasetVersion = (versionId: string) =>
  request.post<unknown, R<EvaluationDatasetVersion>>(
    `/evaluation/dataset-versions/${versionId}/publish`,
  );

export const fetchEvaluationDatasetItems = (
  versionId: string,
  params: { page?: number; size?: number; reviewStatus?: string; sliceTag?: string } = {},
) =>
  request.get<unknown, R<PageResult<EvalDatasetItem>>>(
    `/evaluation/dataset-versions/${versionId}/items`,
    { params },
  );

export const previewEvaluationImport = (data: {
  format: 'CSV' | 'JSONL' | 'JSON';
  content: string;
  fieldMapping?: Record<string, string>;
}) => request.post<unknown, R<EvaluationImportPreview>>('/evaluation/datasets/imports', data);

export const preflightEvaluationExperiment = (data: EvaluationExperimentRequest) =>
  request.post<unknown, R<EvaluationPreflight>>('/evaluation/experiments/preflight', data);

export const createEvaluationExperiment = (data: EvaluationExperimentRequest) =>
  request.post<unknown, R<EvaluationExperiment>>('/evaluation/experiments', data);

export const fetchEvaluationExperiments = (params: {
  page?: number;
  size?: number;
  capability?: string;
  status?: string;
}) => request.get<unknown, R<PageResult<EvaluationExperimentSummary>>>('/evaluation/experiments', { params });

export const fetchEvaluationExperiment = (id: string) =>
  request.get<unknown, R<EvaluationExperiment>>(`/evaluation/experiments/${id}`);

export const runEvaluationExperiment = (id: string) =>
  request.post<unknown, R<EvaluationExperiment>>(`/evaluation/experiments/${id}/run`);

export const cancelEvaluationExperiment = (id: string) =>
  request.post<unknown, R<EvaluationExperiment>>(`/evaluation/experiments/${id}/cancel`);

export const retryFailedEvaluationExperiment = (id: string) =>
  request.post<unknown, R<EvaluationExperiment>>(`/evaluation/experiments/${id}/retry-failed`);

export const fetchEvaluationWorkItems = (
  experimentId: string,
  params: { page?: number; size?: number; status?: string } = {},
) =>
  request.get<unknown, R<PageResult<EvaluationWorkItem>>>(
    `/evaluation/experiments/${experimentId}/results`,
    { params },
  );

export const fetchEvaluationReport = (experimentId: string) =>
  request.get<unknown, R<EvaluationReport>>(`/evaluation/experiments/${experimentId}/report`);

export const exportEvaluationReport = (
  reportId: string,
  format: 'JSON' | 'CSV' | 'MARKDOWN',
) =>
  request.post<unknown, R<EvaluationReportExport>>(`/evaluation/reports/${reportId}/export`, {
    format,
  });

export const createEvaluationAnnotation = (data: EvaluationAnnotation) =>
  request.post<unknown, R<EvaluationAnnotation>>('/evaluation/annotations', data);

export const fetchEvaluationSetting = (key: string) =>
  request.get<unknown, R<Record<string, unknown>>>(`/evaluation/settings/${key}`);

export const saveEvaluationSetting = (key: string, value: Record<string, unknown>) =>
  request.put<unknown, R<Record<string, unknown>>>(`/evaluation/settings/${key}`, value);

export function useEvaluationOverview() {
  return useQuery({
    queryKey: ['evaluation-overview'],
    queryFn: fetchEvaluationOverview,
    select: (res) => res.data,
    refetchInterval: 10000,
  });
}

export function useEvaluationDatasetVersions(datasetId?: string) {
  return useQuery({
    queryKey: ['evaluation-dataset-versions', datasetId],
    queryFn: () => fetchEvaluationDatasetVersions(String(datasetId), { page: 1, size: 100 }),
    select: (res) => res.data,
    enabled: !!datasetId,
  });
}

export function useCreateEvaluationDatasetVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ datasetId, data }: { datasetId: string; data: EvaluationDatasetVersionCreateDTO }) =>
      createEvaluationDatasetVersion(datasetId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['evaluation-dataset-versions', variables.datasetId] });
      queryClient.invalidateQueries({ queryKey: ['evaluation-dataset', variables.datasetId] });
    },
  });
}

export function useApproveEvaluationDatasetVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: approveEvaluationDatasetVersion,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['evaluation-dataset-versions'] }),
  });
}

export function usePublishEvaluationDatasetVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: publishEvaluationDatasetVersion,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evaluation-dataset-versions'] });
      queryClient.invalidateQueries({ queryKey: ['evaluation-datasets'] });
    },
  });
}

export function useEvaluationDatasetItems(versionId?: string) {
  return useQuery({
    queryKey: ['evaluation-dataset-items', versionId],
    queryFn: () => fetchEvaluationDatasetItems(String(versionId), { page: 1, size: 100 }),
    select: (res) => res.data,
    enabled: !!versionId,
  });
}

export function usePreviewEvaluationImport() {
  return useMutation({ mutationFn: previewEvaluationImport });
}

export function usePreflightEvaluationExperiment() {
  return useMutation({ mutationFn: preflightEvaluationExperiment });
}

export function useCreateEvaluationExperiment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createEvaluationExperiment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evaluation-experiments'] });
      queryClient.invalidateQueries({ queryKey: ['evaluation-overview'] });
    },
  });
}

export function useEvaluationExperiments(params: {
  page?: number;
  size?: number;
  capability?: string;
  status?: string;
}) {
  return useQuery({
    queryKey: ['evaluation-experiments', params],
    queryFn: () => fetchEvaluationExperiments(params),
    select: (res) => res.data,
    refetchInterval: (query) => {
      const page = query.state.data?.data;
      return page?.records?.some((item) => ['PENDING', 'RUNNING'].includes(item.status))
        ? 3000
        : false;
    },
  });
}

export function useEvaluationExperiment(id?: string) {
  return useQuery({
    queryKey: ['evaluation-experiment', id],
    queryFn: () => fetchEvaluationExperiment(String(id)),
    select: (res) => res.data,
    enabled: !!id,
    refetchInterval: (query) => {
      const status = query.state.data?.data?.status;
      return status && ['PENDING', 'RUNNING'].includes(status) ? 3000 : false;
    },
  });
}

export function useEvaluationWorkItems(experimentId?: string, status?: string) {
  return useQuery({
    queryKey: ['evaluation-work-items', experimentId, status],
    queryFn: () =>
      fetchEvaluationWorkItems(String(experimentId), { page: 1, size: 50, status }),
    select: (res) => res.data,
    enabled: !!experimentId,
  });
}

export function useEvaluationReport(experimentId?: string, enabled = true) {
  return useQuery({
    queryKey: ['evaluation-report', experimentId],
    queryFn: () => fetchEvaluationReport(String(experimentId)),
    select: (res) => res.data,
    enabled: !!experimentId && enabled,
  });
}

export function useEvaluationSetting(key: string) {
  return useQuery({
    queryKey: ['evaluation-setting', key],
    queryFn: () => fetchEvaluationSetting(key),
    select: (res) => res.data,
  });
}

export function useSaveEvaluationSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, value }: { key: string; value: Record<string, unknown> }) =>
      saveEvaluationSetting(key, value),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['evaluation-setting', variables.key] });
    },
  });
}

export function useCreateEvaluationAnnotation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createEvaluationAnnotation,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['evaluation-work-items'] }),
  });
}
