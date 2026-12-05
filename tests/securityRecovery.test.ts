import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAccessApprovalCenter,
  classifyLegacyWorkflowPause,
  isExplicitApprovalDetailSelection,
  isSecurityIncidentRecoverableStatus,
  isWorkflowSecurityPause,
} from '../src/utils/securityRecovery.ts';

test('无证据的 legacy Workflow 暂停识别为输入暂停', () => {
  assert.equal(classifyLegacyWorkflowPause(true, {
    isLoading: false,
    isError: false,
    isSuccess: true,
    hasEvidence: false,
  }), 'input');
});

test('存在受控证据的 legacy Workflow 暂停识别为输出暂停', () => {
  assert.equal(classifyLegacyWorkflowPause(true, {
    isLoading: false,
    isError: false,
    isSuccess: true,
    hasEvidence: true,
  }), 'output');
});

test('证据查询 500 不得推断为输入暂停', () => {
  assert.equal(classifyLegacyWorkflowPause(true, {
    isLoading: false,
    isError: true,
    isSuccess: false,
    hasEvidence: false,
  }), 'failed');
});

test('证据过期或无权限等永久查询失败同样保持失败态', () => {
  assert.equal(classifyLegacyWorkflowPause(true, {
    isLoading: false,
    isError: true,
    isSuccess: false,
    hasEvidence: false,
  }), 'failed');
});

test('Workflow 安全暂停统一由审批中心承接恢复动作', () => {
  assert.equal(isWorkflowSecurityPause('workflow_instance', 'pause'), true);
  assert.equal(isWorkflowSecurityPause('workflow_node', 'pause'), true);
  assert.equal(isWorkflowSecurityPause('agent_execution', 'pause'), false);
});

test('显式详情深链不依赖审批列表当前页', () => {
  assert.equal(isExplicitApprovalDetailSelection('security_incident', 'incident-11'), true);
  assert.equal(isExplicitApprovalDetailSelection('security_incident', null), false);
});

test('安全查看与处置角色可通过事件深链进入审批中心', () => {
  assert.equal(canAccessApprovalCenter({
    canViewApprovalCenter: false,
    canViewSecurity: true,
    canDecideSecurity: true,
    selectedType: 'security_incident',
    selectedId: 'incident-11',
  }), true);
});

test('缺少审批列表权限时不能浏览非安全事件页面', () => {
  assert.equal(canAccessApprovalCenter({
    canViewApprovalCenter: false,
    canViewSecurity: true,
    canDecideSecurity: true,
    selectedType: 'workflow_review',
    selectedId: 'review-11',
  }), false);
});

test('恢复跳转只对未结安全事件开放', () => {
  assert.equal(isSecurityIncidentRecoverableStatus('investigating'), true);
  assert.equal(isSecurityIncidentRecoverableStatus('resolved'), false);
  assert.equal(isSecurityIncidentRecoverableStatus('ignored'), false);
  assert.equal(isSecurityIncidentRecoverableStatus('superseded'), false);
});
