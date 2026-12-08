/**
 * 权限注册表
 * 导航、路由守卫、菜单管理和业务按钮共用稳定权限码。
 */
export const PERMISSIONS = {
  agentView: 'agent:list',
  sopView: 'sop:list',
  sopCreate: 'sop:create',
  sopExecutionView: 'sop:execution:view',
  contextView: 'context:list',
  workflowView: 'workflow:list',
  workflowDesigner: 'workflow:designer',
  qualityView: 'quality:list',
  monitorView: 'monitor:list',
  costView: 'monitor:cost',
  evaluationManage: 'evaluation:manage',
  approvalView: 'approval:center:view',
  securityView: 'security:compliance:view',
  projectView: 'project:list',
  projectCreate: 'project:create',
  projectUpdate: 'project:update',
  projectDelete: 'project:delete',
  projectSync: 'project:sync',
  integrationView: 'integration:list',
  integrationToolGovernanceView: 'integration:tool-governance:view',
  notificationInboxView: 'notification:inbox:view',
  notificationInboxManage: 'notification:inbox:manage',
  notificationChannelView: 'notification:channel:view',
  notificationChannelManage: 'notification:channel:manage',
  notificationTemplateView: 'notification:template:view',
  notificationTemplateManage: 'notification:template:manage',
  notificationRecordView: 'notification:record:view',
  notificationRecordExport: 'notification:record:export',
  systemConfigView: 'system:config:page',
  systemUserView: 'system:user:page',
  systemUserManage: 'system:user:update',
  systemRoleView: 'system:role:page',
  systemRoleManage: 'system:role:update',
  systemMenuView: 'system:menu:page',
  systemMenuCreate: 'system:menu:create',
  systemMenuUpdate: 'system:menu:update',
  systemMenuDelete: 'system:menu:delete',
  systemTenantView: 'system:tenant:page',
  systemDictView: 'system:dict:page',
  systemSandboxView: 'system:sandbox:page:view',
} as const;

export type PermissionCode = typeof PERMISSIONS[keyof typeof PERMISSIONS];

export interface PermissionDefinition {
  code: PermissionCode;
  module: string;
  action: 'view' | 'create' | 'update' | 'delete' | 'manage' | 'execute' | 'export';
  nameKey: string;
}

export const CORE_PERMISSION_REGISTRY: PermissionDefinition[] = [
  { code: PERMISSIONS.agentView, module: 'agent', action: 'view', nameKey: 'permissions.agentView' },
  { code: PERMISSIONS.sopView, module: 'sop', action: 'view', nameKey: 'permissions.sopView' },
  { code: PERMISSIONS.sopCreate, module: 'sop', action: 'create', nameKey: 'permissions.sopCreate' },
  { code: PERMISSIONS.sopExecutionView, module: 'sop', action: 'view', nameKey: 'permissions.sopExecutionView' },
  { code: PERMISSIONS.contextView, module: 'context', action: 'view', nameKey: 'permissions.contextView' },
  { code: PERMISSIONS.workflowView, module: 'workflow', action: 'view', nameKey: 'permissions.workflowView' },
  { code: PERMISSIONS.workflowDesigner, module: 'workflow', action: 'manage', nameKey: 'permissions.workflowDesigner' },
  { code: PERMISSIONS.qualityView, module: 'quality', action: 'view', nameKey: 'permissions.qualityView' },
  { code: PERMISSIONS.monitorView, module: 'monitor', action: 'view', nameKey: 'permissions.monitorView' },
  { code: PERMISSIONS.costView, module: 'cost', action: 'view', nameKey: 'permissions.costView' },
  { code: PERMISSIONS.evaluationManage, module: 'evaluation', action: 'manage', nameKey: 'permissions.evaluationManage' },
  { code: PERMISSIONS.approvalView, module: 'approval', action: 'view', nameKey: 'permissions.approvalView' },
  { code: PERMISSIONS.securityView, module: 'security', action: 'view', nameKey: 'permissions.securityView' },
  { code: PERMISSIONS.projectView, module: 'project', action: 'view', nameKey: 'permissions.projectView' },
  { code: PERMISSIONS.projectCreate, module: 'project', action: 'create', nameKey: 'permissions.projectCreate' },
  { code: PERMISSIONS.projectUpdate, module: 'project', action: 'update', nameKey: 'permissions.projectUpdate' },
  { code: PERMISSIONS.projectDelete, module: 'project', action: 'delete', nameKey: 'permissions.projectDelete' },
  { code: PERMISSIONS.projectSync, module: 'project', action: 'execute', nameKey: 'permissions.projectSync' },
  { code: PERMISSIONS.integrationView, module: 'integration', action: 'view', nameKey: 'permissions.integrationView' },
  {
    code: PERMISSIONS.integrationToolGovernanceView,
    module: 'integration',
    action: 'view',
    nameKey: 'permissions.toolGovernanceView',
  },
  { code: PERMISSIONS.notificationInboxView, module: 'notification', action: 'view', nameKey: 'permissions.notificationInboxView' },
  { code: PERMISSIONS.notificationInboxManage, module: 'notification', action: 'manage', nameKey: 'permissions.notificationInboxManage' },
  { code: PERMISSIONS.notificationChannelView, module: 'notification', action: 'view', nameKey: 'permissions.notificationChannelView' },
  { code: PERMISSIONS.notificationChannelManage, module: 'notification', action: 'manage', nameKey: 'permissions.notificationChannelManage' },
  { code: PERMISSIONS.notificationTemplateView, module: 'notification', action: 'view', nameKey: 'permissions.notificationTemplateView' },
  { code: PERMISSIONS.notificationTemplateManage, module: 'notification', action: 'manage', nameKey: 'permissions.notificationTemplateManage' },
  { code: PERMISSIONS.notificationRecordView, module: 'notification', action: 'view', nameKey: 'permissions.notificationRecordView' },
  { code: PERMISSIONS.notificationRecordExport, module: 'notification', action: 'export', nameKey: 'permissions.notificationRecordExport' },
  { code: PERMISSIONS.systemConfigView, module: 'system', action: 'view', nameKey: 'permissions.systemConfigView' },
  { code: PERMISSIONS.systemUserView, module: 'system', action: 'view', nameKey: 'permissions.systemUserView' },
  { code: PERMISSIONS.systemUserManage, module: 'system', action: 'update', nameKey: 'permissions.systemUserManage' },
  { code: PERMISSIONS.systemRoleView, module: 'system', action: 'view', nameKey: 'permissions.systemRoleView' },
  { code: PERMISSIONS.systemRoleManage, module: 'system', action: 'manage', nameKey: 'permissions.systemRoleManage' },
  { code: PERMISSIONS.systemMenuView, module: 'system', action: 'view', nameKey: 'permissions.systemMenuView' },
  { code: PERMISSIONS.systemMenuCreate, module: 'system', action: 'create', nameKey: 'permissions.systemMenuCreate' },
  { code: PERMISSIONS.systemMenuUpdate, module: 'system', action: 'update', nameKey: 'permissions.systemMenuUpdate' },
  { code: PERMISSIONS.systemMenuDelete, module: 'system', action: 'delete', nameKey: 'permissions.systemMenuDelete' },
  { code: PERMISSIONS.systemTenantView, module: 'system', action: 'view', nameKey: 'permissions.systemTenantView' },
  { code: PERMISSIONS.systemDictView, module: 'system', action: 'view', nameKey: 'permissions.systemDictView' },
  { code: PERMISSIONS.systemSandboxView, module: 'system', action: 'view', nameKey: 'permissions.systemSandboxView' },
];

const permissionMap = new Map(CORE_PERMISSION_REGISTRY.map((item) => [item.code, item]));

export function getPermissionDefinition(code: string): PermissionDefinition | undefined {
  return permissionMap.get(code as PermissionCode);
}

export function isRegisteredPermission(code: string): boolean {
  return permissionMap.has(code as PermissionCode);
}
