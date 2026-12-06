import test from 'node:test';
import assert from 'node:assert/strict';
import { toSopPath } from '../src/utils/sopRoutes.ts';

test('legacy spec routes preserve IDs and nested paths', () => {
  assert.equal(toSopPath('/spec'), '/sop');
  assert.equal(toSopPath('/spec/abc-123'), '/sop/abc-123');
  assert.equal(toSopPath('/spec/abc-123/edit'), '/sop/abc-123/edit');
  assert.equal(toSopPath('/sop/abc-123'), '/sop/abc-123');
});

test('non-spec route remains unchanged', () => {
  assert.equal(toSopPath('/agent/1'), '/agent/1');
});
