import { QueryClient } from '@tanstack/react-query';

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        refetchOnWindowFocus: false,
        staleTime: 5 * 60 * 1000,
      },
    },
  });
}

export const queryClient = createAppQueryClient();

/** 会话边界变化时清除全部内存与持久化查询缓存，防止跨账号复用。 */
export function clearSessionCache(client: QueryClient = queryClient): void {
  client.clear();
}
