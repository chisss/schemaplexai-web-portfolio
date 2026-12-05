export type LegacyWorkflowPauseState =
  | 'not_applicable'
  | 'resolving'
  | 'failed'
  | 'input'
  | 'output';

export interface LegacyWorkflowEvidenceLookup {
  isLoading: boolean;
  isError: boolean;
  isSuccess: boolean;
  hasEvidence: boolean;
}

export interface ApprovalCenterAccess {
  canViewApprovalCenter: boolean;
  canViewSecurity: boolean;
  canDecideSecurity: boolean;
  selectedType?: string | null;
  selectedId?: string | null;
}

export function isExplicitApprovalDetailSelection(
  selectedType?: string | null,
  selectedId?: string | null,
): boolean {
  return Boolean(selectedType && selectedId);
}

export function canAccessApprovalCenter(access: ApprovalCenterAccess): boolean {
  if (access.canViewApprovalCenter) {
    return true;
  }
  return access.selectedType === 'security_incident'
    && Boolean(access.selectedId)
    && access.canViewSecurity
    && access.canDecideSecurity;
}

export function isSecurityIncidentRecoverableStatus(status?: string): boolean {
  return ['new', 'assigned', 'investigating', 'escalated'].includes(status || '');
}

/**
 * 旧 Workflow 暂停只有证据查询成功且确认无证据时，才允许推断为输入暂停。
 */
export function classifyLegacyWorkflowPause(
  isLegacyWorkflowPause: boolean,
  lookup: LegacyWorkflowEvidenceLookup,
): LegacyWorkflowPauseState {
  if (!isLegacyWorkflowPause) {
    return 'not_applicable';
  }
  if (lookup.isLoading || (!lookup.isSuccess && !lookup.isError)) {
    return 'resolving';
  }
  if (lookup.isError) {
    return 'failed';
  }
  return lookup.hasEvidence ? 'output' : 'input';
}

export function isWorkflowSecurityPause(sourceType: string, decision?: string): boolean {
  return decision === 'pause' && ['workflow_instance', 'workflow_node'].includes(sourceType);
}
