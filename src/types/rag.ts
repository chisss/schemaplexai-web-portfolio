/**
 * RAG v2 前端契约类型。
 *
 * 与后端 `RagConfigVO` / `RagDiagnosticsVO` / `RagRetrievalEvalVO` 一一对应。
 * 所有 v2 字段都标了用途注释，配置台的分区顺序即按这里的语义分组排列。
 */

// ============ 枚举取值 ============

export const EMBEDDING_SOURCES = ['builtin', 'api'] as const;
export type EmbeddingSource = (typeof EMBEDDING_SOURCES)[number];

export const RERANK_POLICIES = ['always', 'auto', 'never'] as const;
export type RerankPolicy = (typeof RERANK_POLICIES)[number];

export const OCR_MODES = ['multimodal', 'api', 'disabled'] as const;
export type OcrMode = (typeof OCR_MODES)[number];

// ============ 运行时配置 ============

export interface RagConfig {
  tenantId?: string;
  enabled: boolean;

  // 向量模型
  embeddingSource: string;
  builtinEmbeddingModelId?: string;
  builtinEmbeddingModelName?: string;
  builtinEmbeddingDimension?: number;
  vectorModelId?: string;
  vectorModelName?: string;
  provider?: string;
  modelId?: string;

  // 通用
  collectionName: string;
  chunkSize: number;
  chunkOverlap: number;
  retrievalTopK: number;
  retrievalMinScore: number;
  embeddingDimension?: number;
  maxQuotaTokens?: number;
  textCleaningEnabled: boolean;

  // Reranker
  rerankerEnabled: boolean;
  rerankerSource: string;
  builtinScoringModelId?: string;
  builtinScoringModelName?: string;
  rerankerTopN: number;
  rerankerMinScore: number;

  // v2 摄入与解析
  maxFileSizeMb?: number;
  ingestCodeEnabled?: boolean;
  ingestExcelEnabled?: boolean;
  ocrMode?: string;
  ocrModelId?: string;
  ocrModelName?: string;
  ocrMaxConcurrency?: number;
  ocrMinTextChars?: number;

  // v2 切分策略
  sectionSplitEnabled?: boolean;
  codeAstSplitEnabled?: boolean;
  tableBlockSplitEnabled?: boolean;
  chunkAnchorEnabled?: boolean;

  // v2 索引与召回
  bm25Enabled?: boolean;
  bm25TopK?: number;
  vectorTopK?: number;
  prefilterRequired?: boolean;

  // v2 融合与重排
  rrfK?: number;
  fusionTopN?: number;
  rerankPolicy?: string;
  rerankTimeoutMs?: number;
  maxFilesPerContext?: number;
  entityOverlapFilterEnabled?: boolean;
  contextTokenBudget?: number;
  keywordFastPathEnabled?: boolean;

  // v2 检索缓存
  retrievalCacheEnabled?: boolean;
  retrievalCacheTtlSeconds?: number;

  // v2 生成与合规
  citationRequired?: boolean;
  hitlOnLowFaithfulness?: boolean;
  faithfulnessThreshold?: number;

  // v2 评测
  evalRecallK?: number;

  updatedAt?: string;
}

/** 更新请求：后端按"字段为 null 表示不改"处理，因此全部可选 */
export type RagConfigUpdateDTO = Partial<Omit<RagConfig, 'tenantId' | 'updatedAt'>>;

// ============ 运行诊断 ============

export interface RagDiagnostics {
  tenantId?: string;
  enabled?: boolean;
  updatedAt?: string;

  embeddingSource?: string;
  vectorModelName?: string;
  collectionName?: string;
  embeddingDimension?: number;
  vectorTopK?: number;

  bm25Enabled?: boolean;
  bm25Available?: boolean;
  bm25ChunkCount?: number;
  bm25TopK?: number;

  chunkSize?: number;
  chunkOverlap?: number;
  sectionSplitEnabled?: boolean;
  codeAstSplitEnabled?: boolean;
  tableBlockSplitEnabled?: boolean;
  chunkAnchorEnabled?: boolean;

  fusionTopN?: number;
  rrfK?: number;
  retrievalTopK?: number;
  rerankEnabled?: boolean;
  rerankPolicy?: string;
  rerankActive?: boolean;
  rerankerTopN?: number;
  rerankTimeoutMs?: number;

  maxFilesPerContext?: number;
  entityOverlapFilterEnabled?: boolean;
  contextTokenBudget?: number;

  retrievalCacheEnabled?: boolean;
  retrievalCacheTtlSeconds?: number;
  retrievalCacheEntries?: number;

  ocrMode?: string;
  ocrModelName?: string;
  ocrMaxConcurrency?: number;
  maxFileSizeMb?: number;

  citationRequired?: boolean;
  hitlOnLowFaithfulness?: boolean;
  faithfulnessThreshold?: number;
  evalRecallK?: number;

  retrievalVersion?: string;
}

// ============ 操作日志 ============

export interface RagOperationLog {
  id: string;
  operationType: string;
  sourceType?: string;
  sourceId?: string;
  contextId?: string;
  modelConfigId?: string;
  modelName?: string;
  provider?: string;
  collectionName?: string;
  status: string;
  chunkCount?: number;
  retrievedCount?: number;
  vectorDimension?: number;
  requestChars?: number;
  durationMs?: number;
  errorMessage?: string;
  metadata?: Record<string, unknown>;
  createdAt?: string;
}

// ============ 检索评测 ============

export interface RagEvalCase {
  query: string;
  expectedDocIds: string[];
}

export interface RagRetrievalEvalRequest {
  projectIds?: string[];
  k?: number;
  cases: RagEvalCase[];
}

export interface RagEvalCaseResult {
  query: string;
  recallAtK: number;
  mrr: number;
  retrieved: number;
  contextTokens: number;
  keptRatio: number;
  latencyMs: number;
  /** 该 case 是否真正执行了精排（模型不可用/超时会为 false） */
  rerankApplied?: boolean;
}

export interface RagRetrievalEvalReport {
  k: number;
  caseCount: number;
  meanRecallAtK: number;
  meanMrr: number;
  avgContextTokens: number;
  avgKeptRatio: number;
  avgLatencyMs?: number;
  cases: RagEvalCaseResult[];
}

/** 精排 A/B：实验组 - 基线，正数表示实验组更高/更贵 */
export interface RagRerankAbDelta {
  recallAtK?: number;
  mrr?: number;
  avgContextTokens?: number;
  avgLatencyMs?: number;
}

export interface RagRerankAbReport {
  k: number;
  caseCount: number;
  rrfOnly: RagRetrievalEvalReport;
  withRerank: RagRetrievalEvalReport;
  /** 精排真正执行过的 case 数；为 0 说明模型不可用，delta 不可信 */
  rerankEffectiveCases: number;
  delta: RagRerankAbDelta;
}

// ============ 索引维护 ============

export interface RagReindexReport {
  scanned: number;
  queued: number;
  rejected: number;
  skipped: number;
  dryRun: boolean;
  notes?: string[];
}
