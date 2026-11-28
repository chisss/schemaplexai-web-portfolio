export type EvalCapability = 'MODEL' | 'AGENT' | 'SEMANTIC' | 'RAG';
export type EvalVerdict = 'PASS' | 'FAIL' | 'WARN' | 'INCOMPLETE';
export type EvalExperimentStatus =
  | 'DRAFT'
  | 'PREFLIGHT'
  | 'QUEUED'
  | 'PENDING'
  | 'RUNNING'
  | 'DONE'
  | 'PARTIAL'
  | 'FAILED'
  | 'CANCELLED';
export type EvalDatasetStatus = 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'ARCHIVED';
export type EvaluationMetricStatus = 'PASS' | 'FAIL' | 'WARN' | 'UNKNOWN' | 'NOT_APPLICABLE';

export interface EvalDatasetItem {
  id?: string;
  datasetVersionId?: string;
  caseKey?: string;
  capability?: EvalCapability;
  inputText: string;
  expectedOutput?: string;
  metadata?: Record<string, unknown>;
  sortOrder?: number;
  inputPayload?: Record<string, unknown>;
  referencePayload?: Record<string, unknown>;
  contextPayload?: Record<string, unknown>;
  expectedTools?: Array<Record<string, unknown>>;
  assertions?: Array<Record<string, unknown>>;
  sliceTags?: string[];
  reviewStatus?: string;
  source?: string;
  sourceExecutionId?: string;
  schemaVersion?: string;
}

export interface EvalDataset {
  id: string;
  name: string;
  description?: string;
  /** 通过分数线（0-100），null=不启用 PASS/FAIL 判定 */
  passScoreThreshold?: number;
  itemCount: number;
  lastUsedAt?: string;
  createdAt?: string;
  items: EvalDatasetItem[];
  capability?: EvalCapability;
  ownerId?: string;
  status?: EvalDatasetStatus;
  currentVersionId?: string;
  tags?: string[];
}

export interface EvalDatasetCreateDTO {
  name: string;
  description?: string;
  passScoreThreshold?: number;
  capability?: EvalCapability;
  tags?: string[];
  items?: EvalDatasetItem[];
}

export interface EvalDatasetUpdateDTO {
  name?: string;
  description?: string;
  passScoreThreshold?: number;
}

export interface EvalDatasetItemSaveDTO {
  items: EvalDatasetItem[];
}

export interface EvalDatasetQueryDTO {
  page?: number;
  size?: number;
  keyword?: string;
}

export interface EvalTaskModelSummary {
  modelId: string;
  modelName: string;
  avgLatencyMs: number;
  avgCost: number;
  avgScore: number;
  successRate: number;
  avgOutputLength: number;
  /** 调用失败条数（区分"答错了"与"调用挂了"） */
  invokeFailCount?: number;
}

export interface EvalTaskItemModelResult {
  modelId: string;
  modelName: string;
  outputText?: string;
  latencyMs?: number;
  cost?: number;
  score?: number;
  status: string;
  errorMessage?: string;
  outputLength?: number;
  /** TRAJECTORY 模式关联的 Agent 执行 ID（轨迹回放入口） */
  executionId?: string;
  /** LLM-as-Judge 共识分 */
  judgeScore?: number;
  /** Judge findings 明细 */
  judgeDetail?: {
    executionId?: string;
    conversationId?: string;
    executionStatus?: string;
    timedOut?: boolean;
    rounds?: number;
    hasIssue?: boolean;
    summary?: string;
    consensusFindingCount?: number;
    uniqueFindingCount?: number;
    findings?: JudgeFinding[];
    spanSummary?: {
      total: number;
      failed: number;
      recoverable: number;
      failureCategories: string[];
    };
    metricScore?: number;
    judgeError?: string;
  };
}

export interface JudgeFinding {
  type: string;
  severity: string;
  confidence: number;
  title: string;
  description: string;
  location: string;
  suggestion: string;
  consensusCount?: number;
  modelIds?: string[];
}

export interface EvalTaskResultItem {
  itemId: string;
  inputText: string;
  expectedOutput?: string;
  modelResults: EvalTaskItemModelResult[];
}

/** 评估任务概要（分页列表专用，后端 SummaryVO 对应） */
export interface EvalTaskSummary {
  id: string;
  name: string;
  datasetId: string;
  datasetName?: string;
  taskType?: string;
  /** 被测对象名称（QA=模型名，TRAJECTORY=Agent 名） */
  targetNames?: string[];
  judgeModelNames?: string[];
  status: string;
  totalItems?: number;
  completedItems?: number;
  progress: number;
  errorMessage?: string;
  startedAt?: string;
  finishedAt?: string;
  createdAt?: string;
}

export interface EvalTask {
  id: string;
  name: string;
  datasetId: string;
  datasetName?: string;
  modelIds?: string[];
  modelNames: string[];
  /** 评估类型：QA=单轮问答，TRAJECTORY=Agent 执行轨迹 */
  taskType?: string;
  agentIds?: string[];
  agentNames?: string[];
  judgeModelIds?: string[];
  judgeModelNames?: string[];
  /** 通过分数线（任务创建时快照） */
  passScoreThreshold?: number;
  /** 通过率（0-100） */
  passRate?: number;
  status: string;
  totalItems?: number;
  completedItems?: number;
  progress: number;
  errorMessage?: string;
  startedAt?: string;
  finishedAt?: string;
  createdAt?: string;
  modelSummaries: EvalTaskModelSummary[];
  resultItems: EvalTaskResultItem[];
}

export interface EvalTaskCreateDTO {
  name?: string;
  datasetId: string;
  /** 评估类型：QA（默认）| TRAJECTORY */
  taskType?: string;
  /** QA 模式：模型列表 */
  modelIds?: string[];
  /** TRAJECTORY 模式：被测 Agent 列表 */
  agentIds?: string[];
  /** LLM-as-Judge 模型列表 */
  judgeModelIds?: string[];
}

export interface EvalTaskQueryDTO {
  page?: number;
  size?: number;
  status?: string;
  datasetId?: string;
}

/** 数据集内置模板 */
export interface EvalDatasetTemplateItem {
  inputText: string;
  expectedOutput?: string;
  metadata?: Record<string, unknown>;
}

export interface EvalDatasetTemplate {
  id: string;
  name: string;
  description?: string;
  category?: string;
  suggestedPassScoreThreshold?: number;
  items: EvalDatasetTemplateItem[];
}

/** 门禁配置（后台管理页） */
export interface EvalGateConfig {
  enabled: boolean;
  taskId?: string;
  taskName?: string;
  taskStatus?: string;
  passRateThreshold: number;
  updatedAt?: string;
}

export interface EvalGateConfigSaveDTO {
  enabled: boolean;
  taskId: string;
  passRateThreshold: number;
}

/** 评估任务门禁判定结果 */
export interface EvalTaskVerdict {
  enabled: boolean;
  threshold?: number;
  pass: boolean;
  reason?: string;
  taskStatus: string;
  totalCount: number;
  passedCount: number;
  belowThresholdCount: number;
  invokeFailCount: number;
  passRate: number;
}

export interface EvaluationCase {
  id?: string;
  datasetVersionId?: string;
  caseKey: string;
  capability?: EvalCapability;
  inputPayload: Record<string, unknown>;
  referencePayload?: Record<string, unknown>;
  contextPayload?: Record<string, unknown>;
  expectedTools?: Array<Record<string, unknown>>;
  assertions?: Array<Record<string, unknown>>;
  sliceTags?: string[];
  reviewStatus?: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED';
  source?: string;
  sourceExecutionId?: string;
  schemaVersion?: string;
  inputText?: string;
  expectedOutput?: string;
  metadata?: Record<string, unknown>;
  sortOrder?: number;
}

export interface EvaluationDatasetVersion {
  id: string;
  datasetId: string;
  versionNo: number;
  capability: EvalCapability;
  schemaVersion: string;
  golden: boolean;
  status: EvalDatasetStatus;
  source: string;
  checksum?: string;
  itemCount: number;
  coverage?: Record<string, unknown>;
  corpusSnapshot?: Record<string, unknown>;
  publishedBy?: string;
  publishedAt?: string;
  createdAt?: string;
  tags?: string[];
}

export interface EvaluationDatasetVersionCreateDTO {
  source?: string;
  golden?: boolean;
  corpusSnapshot?: Record<string, unknown>;
  tags?: string[];
  cases?: Array<{
    caseKey: string;
    inputPayload: Record<string, unknown>;
    referencePayload?: Record<string, unknown>;
    contextPayload?: Record<string, unknown>;
    expectedTools?: Array<Record<string, unknown>>;
    assertions?: Array<Record<string, unknown>>;
    sliceTags?: string[];
    reviewStatus?: string;
    source?: string;
    sourceExecutionId?: string;
    sortOrder?: number;
  }>;
}

export interface EvaluationImportPreview {
  id: string;
  status: string;
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  sensitiveRows: number;
  cases: Array<Record<string, unknown>>;
  errors: string[];
}

export interface EvaluationMetric {
  metricCode: string;
  definitionVersion: string;
  value?: number;
  status: EvaluationMetricStatus;
  unit?: string;
  evidence?: Record<string, unknown>;
  sliceTags?: string[];
}

export interface EvaluationPreflight {
  capability: EvalCapability;
  datasetVersionId: string;
  caseCount: number;
  targetCount: number;
  repeat: number;
  workItemCount: number;
  estimatedTokens: number;
  estimatedCost: number;
  budgetLimit: number;
  budgetExceeded: boolean;
  productionSideEffect: boolean;
  warnings: string[];
  configHash: string;
}

export interface EvaluationExperimentRequest {
  name?: string;
  capability: EvalCapability;
  datasetVersionId: string;
  targetIds: string[];
  mode?: 'REPLAY' | 'RERUN';
  baselineTaskId?: string;
  retryOfTaskId?: string;
  repeat?: number;
  concurrency?: number;
  judgeModelIds?: string[];
  runnerConfig?: Record<string, unknown>;
  targetConfig?: Record<string, unknown>;
  budgetLimit?: number;
  tenantId?: string;
}

export interface EvaluationExperimentSummary {
  id: string;
  name: string;
  capability: EvalCapability;
  mode: string;
  datasetId: string;
  datasetName?: string;
  datasetVersionId: string;
  targetNames: string[];
  status: EvalExperimentStatus;
  verdict: EvalVerdict;
  totalItems?: number;
  completedItems?: number;
  progress: number;
  actualCost?: number;
  baselineTaskId?: string;
  retryOfTaskId?: string;
  startedAt?: string;
  finishedAt?: string;
  createdAt?: string;
}

export interface EvaluationExperiment {
  id: string;
  name: string;
  capability: EvalCapability;
  mode: string;
  datasetId: string;
  datasetVersionId: string;
  status: EvalExperimentStatus;
  verdict: EvalVerdict;
  totalItems?: number;
  completedItems?: number;
  cancelRequested?: boolean;
  targetSnapshot?: Record<string, unknown>;
  configSnapshot?: Record<string, unknown>;
  budgetSnapshot?: Record<string, unknown>;
  baselineTaskId?: string;
  retryOfTaskId?: string;
  reportHash?: string;
  errorMessage?: string;
  startedAt?: string;
  finishedAt?: string;
  createdAt?: string;
  metrics: EvaluationMetric[];
}

export interface EvaluationWorkItem {
  id: string;
  caseId: string;
  targetType: string;
  targetId: string;
  repeatNo?: number;
  executionStatus?: string;
  pipelineStatus?: string;
  status: string;
  outputText?: string;
  errorType?: string;
  errorMessage?: string;
  traceId?: string;
  latencyMs?: number;
  cost?: number;
  observation?: Record<string, unknown>;
  metrics: EvaluationMetric[];
}

export interface EvaluationReport {
  id: string;
  taskId: string;
  verdict: EvalVerdict;
  summary: Record<string, unknown>;
  metrics: EvaluationMetric[];
  reportHash: string;
  sourceHash?: string;
  reportVersion?: number;
  artifactRef?: string;
  publishedBy?: string;
  publishedAt?: string;
  generatedAt?: string;
}

export interface EvaluationReportExport {
  fileName: string;
  format: string;
  content: string;
  reportHash: string;
}

export interface EvaluationAnnotation {
  id?: string;
  taskId: string;
  resultId?: string;
  caseId?: string;
  label: string;
  note?: string;
  calibrationIncluded?: boolean;
  annotatorId?: string;
  annotatedAt?: string;
}

export interface EvaluationDashboard {
  capabilityHealth: Record<EvalCapability, number>;
  statusCounts: Record<string, number>;
  datasetCount: number;
  experimentCount: number;
  budgetSpent: number;
  recentExperiments: EvaluationExperimentSummary[];
  degradationAlerts: string[];
}
