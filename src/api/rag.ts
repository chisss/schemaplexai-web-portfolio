import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import request from './request';
import type { R } from '@/types/common';
import type {
  RagConfig,
  RagConfigUpdateDTO,
  RagDiagnostics,
  RagOperationLog,
  RagReindexReport,
  RagRerankAbReport,
  RagRetrievalEvalReport,
  RagRetrievalEvalRequest,
} from '@/types/rag';

/**
 * RAG v2 接口层。
 *
 * 与 `api/system.ts` 中旧的 RAG 方法相比，多了两个只读/重计算接口：
 * - diagnostics：配置是否真的生效（配置值 vs 实测值）
 * - evaluation：用黄金集跑真实检索链路，产出 Recall@K / MRR
 */

export const fetchRagConfig = () => request.get<RagConfig, R<RagConfig>>('/system/rag/config');

export const updateRagConfig = (data: RagConfigUpdateDTO) =>
  request.put<RagConfig, R<RagConfig>>('/system/rag/config', data);

export const fetchRagDiagnostics = () =>
  request.get<RagDiagnostics, R<RagDiagnostics>>('/system/rag/diagnostics');

export const fetchRagOperations = (params?: {
  contextId?: string;
  sourceType?: string;
  limit?: number;
}) => request.get<RagOperationLog[], R<RagOperationLog[]>>('/system/rag/operations', { params });

export const runRagRetrievalEval = async (data: RagRetrievalEvalRequest): Promise<RagRetrievalEvalReport> => {
  const response = await request.post<RagRetrievalEvalReport, R<RagRetrievalEvalReport>>(
    '/system/rag/evaluation/retrieval',
    data,
  );
  return response.data;
};

const RAG_CONFIG_KEY = ['rag-config'] as const;
const RAG_DIAGNOSTICS_KEY = ['rag-diagnostics'] as const;

/** 重建存量文档索引：dryRun=true 只统计数量 */
export const reindexRag = async (params: {
  contextId?: string;
  dryRun?: boolean;
  limit?: number;
}): Promise<RagReindexReport> => {
  const response = await request.post<RagReindexReport, R<RagReindexReport>>(
    '/system/rag/reindex',
    null,
    { params },
  );
  return response.data;
};

/** 精排 A/B：仅 RRF vs RRF + Cross-Encoder */
export const runRagRerankAb = async (data: RagRetrievalEvalRequest): Promise<RagRerankAbReport> => {
  const response = await request.post<RagRerankAbReport, R<RagRerankAbReport>>(
    '/system/rag/evaluation/rerank-ab',
    data,
  );
  return response.data;
};

export function useRagConfig() {
  return useQuery({
    queryKey: [...RAG_CONFIG_KEY],
    queryFn: fetchRagConfig,
    select: (res) => res.data,
  });
}

export function useUpdateRagConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateRagConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...RAG_CONFIG_KEY] });
      queryClient.invalidateQueries({ queryKey: [...RAG_DIAGNOSTICS_KEY] });
      queryClient.invalidateQueries({ queryKey: ['rag-operations'] });
    },
  });
}

export function useRagDiagnostics() {
  return useQuery({
    queryKey: [...RAG_DIAGNOSTICS_KEY],
    queryFn: fetchRagDiagnostics,
    select: (res) => res.data,
    staleTime: 30_000,
  });
}

export function useRagOperations(params?: {
  contextId?: string;
  sourceType?: string;
  limit?: number;
}) {
  return useQuery({
    queryKey: ['rag-operations', params],
    queryFn: () => fetchRagOperations(params),
    select: (res) => res.data ?? [],
    enabled: Boolean(params?.contextId) || Boolean(params?.sourceType),
  });
}

export function useRunRagRetrievalEval() {
  return useMutation({ mutationFn: runRagRetrievalEval });
}

export function useRagReindex() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: reindexRag,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...RAG_DIAGNOSTICS_KEY] });
      queryClient.invalidateQueries({ queryKey: ['rag-operations'] });
    },
  });
}

export function useRunRagRerankAb() {
  return useMutation({ mutationFn: runRagRerankAb });
}
