/**
 * SOP 管理类型定义
 * 对应后端 /sops、/sop-templates、/sop-categories、/sop-executions
 */

export type SopStatus = 'draft' | 'review' | 'published' | 'executing' | 'archived';
export type SopExecutionStatus = 'pending' | 'in_progress' | 'completed' | 'overdue' | 'cancelled';
export type SopPriority = 'low' | 'medium' | 'high' | 'critical';
export type SopCheckType = 'yes_no' | 'number' | 'text' | 'photo' | 'scan' | 'signature';
export type SopIndustry =
  | 'general'
  | 'rd'
  | 'manufacturing'
  | 'medical'
  | 'catering'
  | 'retail'
  | 'logistics'
  | 'customer_service'
  | 'finance'
  | 'hr';

export const SOP_SECTION_OPTIONS = [
  { key: 'purpose', title: '目的', required: true },
  { key: 'scope', title: '适用范围', required: true },
  { key: 'definitions', title: '术语定义', required: false },
  { key: 'responsibilities', title: '职责分工', required: true },
  { key: 'procedure', title: '作业流程', required: true },
  { key: 'quality_standards', title: '质量标准', required: true },
  { key: 'checklist', title: '检查清单', required: true },
  { key: 'exception_handling', title: '异常处理', required: false },
  { key: 'references', title: '相关文件', required: false },
] as const;

export interface SopDocument {
  id: string;
  sopId?: string;
  sectionKey: string;
  sectionTitle: string;
  content: string;
  sortOrder: number;
  version: number;
  workflowNodeId?: string;
  wordCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SopChecklistItem {
  id?: string;
  sopId?: string;
  sectionKey?: string;
  itemContent: string;
  checkType: SopCheckType;
  required: boolean;
  qualifiedStandard?: string;
  exceptionGuide?: string;
  responsibleRole?: string;
  sortOrder?: number;
}

export interface SopVersion {
  id: string;
  sopId?: string;
  sectionKey: string;
  sectionTitle: string;
  content: string;
  versionNumber: number;
  changeSummary?: string;
  createdBy?: string;
  createdAt: string;
}

export interface SopDiff {
  sourceContent: string;
  targetContent: string;
  lines: Array<{ type: 'unchanged' | 'added' | 'removed' | string; content: string }>;
}

export interface Sop {
  id: string;
  code: string;
  name: string;
  industry: SopIndustry;
  category?: string;
  departmentIds: string[];
  positionIds: string[];
  version: string;
  status: SopStatus;
  priority: SopPriority;
  owner?: string;
  ownerName?: string;
  reviewerIds: string[];
  effectiveDate?: string;
  expiryDate?: string;
  tags: string[];
  description?: string;
  workflowId?: string;
  workflowInstanceId?: string;
  profileData?: Record<string, unknown>;
  sourceSpecId?: string;
  lifecycleMode?: string;
  currentNodeId?: string;
  currentNodeType?: string;
  currentNodeLabel?: string;
  workflowStatusSnapshot?: string;
  primaryArtifactId?: string;
  documents?: SopDocument[];
  checklistItems?: SopChecklistItem[];
  totalExecutions?: number;
  completedExecutions?: number;
  openExecutions?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SopQueryDTO {
  page?: number;
  size?: number;
  keyword?: string;
  status?: string;
  industry?: string;
  category?: string;
  owner?: string;
  tag?: string;
  departmentId?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
}

export interface SopCreateDTO {
  code?: string;
  name: string;
  industry: SopIndustry;
  category?: string;
  departmentIds?: string[];
  positionIds?: string[];
  version?: string;
  priority?: SopPriority;
  owner?: string;
  reviewerIds?: string[];
  effectiveDate?: string;
  expiryDate?: string;
  tags?: string[];
  description?: string;
  workflowId?: string;
  profileData?: Record<string, unknown>;
  templateId?: string;
  checklistItems?: SopChecklistItem[];
}

export type SopUpdateDTO = Omit<SopCreateDTO, 'code' | 'templateId' | 'checklistItems'>;

export interface SopTemplate {
  id: string;
  name: string;
  industry: SopIndustry;
  category?: string;
  sectionSchema: Array<Record<string, unknown>>;
  defaultWorkflowId?: string;
  checklistTemplate: Array<Record<string, unknown>>;
  isBuiltin: boolean;
  usageCount: number;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SopCategory {
  id: string;
  industry: SopIndustry;
  code: string;
  name: string;
  parentId?: string;
  sortOrder: number;
  enabled: boolean;
}

export interface SopExecutionChecklistResult extends Record<string, unknown> {
  itemId: string;
  itemContent: string;
  checkType: SopCheckType;
  required: boolean;
  qualifiedStandard?: string;
  completed: boolean;
  value?: unknown;
  evidence?: string[];
  remark?: string;
}

export interface SopExecution {
  id: string;
  sopId: string;
  sopCode?: string;
  sopName?: string;
  sopVersion: string;
  executorId?: string;
  departmentId?: string;
  status: SopExecutionStatus;
  plannedStartAt?: string;
  actualStartAt?: string;
  actualEndAt?: string;
  checklistResult: SopExecutionChecklistResult[];
  exceptionRecords: Array<Record<string, unknown>>;
  signatures: Array<Record<string, unknown>>;
  stepProgress: Record<string, boolean>;
  score?: number;
  remark?: string;
  completedBy?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}
