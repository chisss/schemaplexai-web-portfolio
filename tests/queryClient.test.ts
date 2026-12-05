import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearSessionCache,
  createAppQueryClient,
} from '../src/lib/queryClient.ts';

test('账号切换清理审批与安全查询暖缓存', () => {
  const client = createAppQueryClient();
  client.setQueryData(['approval-center-items'], {
    records: [{ id: 'previous-account-item' }],
    total: 1,
  });
  client.setQueryData(['approval-center-security-incident', 'incident-1'], {
    id: 'incident-1',
  });

  clearSessionCache(client);

  assert.equal(client.getQueryData(['approval-center-items']), undefined);
  assert.equal(
    client.getQueryData(['approval-center-security-incident', 'incident-1']),
    undefined,
  );
});
