import type { OrganizationMember, OrganizationUnit } from '@/api/organization';

export const mockDepartments: OrganizationUnit[] = [
  { id: 'dept-quality', code: 'quality', name: '质量部', sortOrder: 10, status: 'active', systemDefault: true },
  { id: 'dept-production', code: 'production', name: '生产部', sortOrder: 20, status: 'active', systemDefault: true },
  { id: 'dept-service', code: 'customer-service', name: '客服中心', sortOrder: 30, status: 'active', systemDefault: true },
  { id: 'dept-finance', code: 'finance', name: '财务部', sortOrder: 40, status: 'active', systemDefault: true },
  { id: 'dept-hr', code: 'hr', name: '人力资源部', sortOrder: 50, status: 'active', systemDefault: true },
];

export const mockPositions: OrganizationUnit[] = [
  { id: 'pos-operator', code: 'operator', name: '执行人员', sortOrder: 10, status: 'active', systemDefault: true },
  { id: 'pos-inspector', code: 'inspector', name: '检查人员', sortOrder: 20, status: 'active', systemDefault: true },
  { id: 'pos-reviewer', code: 'reviewer', name: '审核人', sortOrder: 30, status: 'active', systemDefault: true },
  { id: 'pos-finance', code: 'finance-specialist', name: '财务专员', sortOrder: 40, status: 'active', systemDefault: true },
  { id: 'pos-hr', code: 'hr-specialist', name: '人事专员', sortOrder: 50, status: 'active', systemDefault: true },
];

export const mockMembers: OrganizationMember[] = [
  {
    id: 'user-001',
    username: 'zhanggong',
    realName: '张工',
    email: 'zhang@example.com',
    departmentIds: ['dept-production'],
    departmentNames: ['生产部'],
    positionIds: ['pos-operator'],
    positionNames: ['执行人员'],
  },
  {
    id: 'user-002',
    username: 'lileader',
    realName: '李主管',
    email: 'li@example.com',
    departmentIds: ['dept-quality'],
    departmentNames: ['质量部'],
    positionIds: ['pos-reviewer'],
    positionNames: ['审核人'],
  },
  {
    id: 'user-003',
    username: 'finance',
    realName: '财务专员',
    email: 'finance@example.com',
    departmentIds: ['dept-finance'],
    departmentNames: ['财务部'],
    positionIds: ['pos-finance'],
    positionNames: ['财务专员'],
  },
];
