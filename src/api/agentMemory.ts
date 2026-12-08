import request from './request';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { PageResult, R } from '@/types/common';

export interface AgentMemory {
  id: string;
  tenantId: string;
  agentId: string;
  executionId?: string;
  memoryType: 'FACT' | 'CONSTRAINT' | 'PATTERN' | string;
  phase: 'RAW' | 'CONSOLIDATED';
  status?: string;
  trustLevel?: string;
  content: string;
  relevanceScore: number;
  sourceTurnCount?: number;
  expiresAt?: string;
  consolidatedInto?: string;
  validFrom?: string;
  validTo?: string;
  supersededBy?: string;
  version?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface AgentMemoryQuery {
  agentId: string;
  phase?: string;
  memoryType?: string;
  status?: string;
  keyword?: string;
  page?: number;
  size?: number;
}

export function fetchAgentMemories(params: AgentMemoryQuery) {
  return request.get<unknown, R<PageResult<AgentMemory>>>('/agent-memories', { params });
}

export function deleteAgentMemory(id: string) {
  return request.delete(`/agent-memories/${id}`);
}

export function useAgentMemories(params?: AgentMemoryQuery) {
  return useQuery({
    queryKey: ['agent-memories', params],
    queryFn: () => fetchAgentMemories(params!).then(r => r.data),
    enabled: !!params?.agentId,
  });
}

export function useDeleteAgentMemory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAgentMemory,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['agent-memories'] }),
  });
}

export interface AgentFact {
  key: string;
  jsonValue: string;
}

export function fetchAgentFacts(agentId: string) {
  return request.get<unknown, R<AgentFact[]>>(`/agents/${agentId}/facts`);
}

export function saveAgentFact(agentId: string, key: string, value: unknown) {
  return request.put<unknown, R<void>>(`/agents/${agentId}/facts/${encodeURIComponent(key)}`, value);
}

export function deleteAgentFact(agentId: string, key: string) {
  return request.delete<unknown, R<void>>(`/agents/${agentId}/facts/${encodeURIComponent(key)}`);
}

export function useAgentFacts(agentId?: string) {
  return useQuery({
    queryKey: ['agent-facts', agentId],
    queryFn: () => fetchAgentFacts(agentId!).then((response) => response.data ?? []),
    enabled: !!agentId,
  });
}

export function useSaveAgentFact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ agentId, key, value }: { agentId: string; key: string; value: unknown }) =>
      saveAgentFact(agentId, key, value),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['agent-facts'] }),
  });
}

export function useDeleteAgentFact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ agentId, key }: { agentId: string; key: string }) =>
      deleteAgentFact(agentId, key),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['agent-facts'] }),
  });
}
