import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

test('legacy Spec frontend implementation is removed', () => {
  const removed = [
    'src/pages/spec',
    'src/api/spec.ts',
    'src/types/spec.ts',
    'src/mocks/data/spec.ts',
    'src/mocks/handlers/spec.ts',
  ];
  for (const relative of removed) {
    assert.equal(fs.existsSync(path.join(root, relative)), false, `${relative} should be removed`);
  }
});

test('SOP pages contain no hard-coded user-visible Chinese text', () => {
  const directory = path.join(root, 'src/pages/sop');
  const files = fs.readdirSync(directory).filter((name) => name.endsWith('.tsx'));
  for (const file of files) {
    const source = fs.readFileSync(path.join(directory, file), 'utf8');
    assert.equal(/[\u4e00-\u9fff]/.test(source), false, `${file} still contains Chinese literals`);
  }
});

test('locale catalogs include finance and HR industries', () => {
  for (const locale of ['zh-CN.ts', 'en-US.ts']) {
    const source = fs.readFileSync(path.join(root, 'src/i18n/locales', locale), 'utf8');
    assert.match(source, /industryFinance:/);
    assert.match(source, /industryHr:/);
    assert.match(source, /rollbackConfirm:/);
    assert.match(source, /checklistSignature:/);
    assert.match(source, /overview: (?:'概览'|'Overview')/);
  }
});
