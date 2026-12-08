import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import request from './request';
import type { R } from '@/types/common';

export interface MemoryJob {
  id: string;
  tenantId: string;
  jobType: string;
  status: string;
  idempotencyKey: string;
  attempts: number;
  maxAttempts: number;
  leaseOwner?: string;
  leaseExpiresAt?: string;
  payload?: string;
}

export function fetchMemoryJobs(status?: string) {
  return request.get<unknown, R<MemoryJob[]>>('/memory-jobs', { params: { status, limit: 100 } });
}

export function replayMemoryJob(id: string) {
  return request.post<unknown, R<boolean>>(`/memory-jobs/${id}/replay`);
}

export function useMemoryJobs(status?: string) {
  return useQuery({
    queryKey: ['memory-jobs', status],
    queryFn: () => fetchMemoryJobs(status).then((response) => response.data ?? []),
    refetchInterval: 30000,
  });
}

export function useReplayMemoryJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: replayMemoryJob,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['memory-jobs'] }),
  });
}
