import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAuthReturnPath,
  buildLoginRedirectPath,
  resolveLoginReturnPath,
  resolvePostLoginPath,
} from '../src/utils/authNavigation.ts';

const ORIGIN = 'https://app.example.com';

test('未登录回跳保留 pathname、query 和 hash', () => {
  assert.equal(buildAuthReturnPath({
    pathname: '/approval-center',
    search: '?type=security_incident&id=incident-11',
    hash: '#timeline',
  }), '/approval-center?type=security_incident&id=incident-11#timeline');
});

test('书签和分享链接重新认证后仍恢复到安全事件详情', () => {
  assert.equal(resolvePostLoginPath(
    '/approval-center?type=security_incident&id=incident-11#timeline',
    ORIGIN,
  ), '/approval-center?type=security_incident&id=incident-11#timeline');
});

test('登录回跳拒绝外部 URL', () => {
  assert.equal(resolvePostLoginPath('https://example.com/steal', ORIGIN), '/');
  assert.equal(resolvePostLoginPath('//evil.example.com', ORIGIN), '/');
});

test('401 硬跳转显式编码完整安全事件深链', () => {
  assert.equal(buildLoginRedirectPath({
    pathname: '/approval-center',
    search: '?type=security_incident&id=incident-11',
    hash: '#timeline',
  }), '/login?from=%2Fapproval-center%3Ftype%3Dsecurity_incident%26id%3Dincident-11%23timeline');
});

test('登录页优先从 401 query 恢复完整深链', () => {
  assert.equal(resolveLoginReturnPath(
    '?from=%2Fapproval-center%3Ftype%3Dsecurity_incident%26id%3Dincident-11%23timeline',
    '/',
    ORIGIN,
  ), '/approval-center?type=security_incident&id=incident-11#timeline');
});

test('反斜杠回跳在 query 与 state 两条入口都回退首页', () => {
  assert.equal(resolveLoginReturnPath(
    `?from=${encodeURIComponent('/\\evil.example.com')}`,
    null,
    ORIGIN,
  ), '/');
  assert.equal(resolveLoginReturnPath('', '/\\evil.example.com', ORIGIN), '/');
});

test('编码反斜杠保持同源路径，不产生外部跳转', () => {
  assert.equal(resolvePostLoginPath('/%5Cevil.example.com', ORIGIN), '/%5Cevil.example.com');
});

test('同源绝对 URL 的双斜杠 pathname 在二次解析前规范化为单斜杠', () => {
  const resolved = resolvePostLoginPath('https://app.example.com//evil.example/path', ORIGIN);
  assert.equal(resolved, '/evil.example/path');
  assert.equal(new URL(resolved, ORIGIN).origin, ORIGIN);
});

test('同源协议相对输入不能经二次解析跳转到外域', () => {
  const resolved = resolvePostLoginPath('//app.example.com//evil.example/path', ORIGIN);
  assert.equal(resolved, '/evil.example/path');
  assert.equal(new URL(resolved, ORIGIN).origin, ORIGIN);
});
