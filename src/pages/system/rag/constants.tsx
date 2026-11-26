import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  CloudOutlined,
  ExperimentOutlined,
  ImportOutlined,
  PartitionOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';

/**
 * RAG 配置台常量。
 *
 * 与后端默认值保持一致的项（chunkSize 600 / rrfK 60 / contextTokenBudget 4000 等）这里只做提示，
 * 真正的默认值以后端 `RagDefaults` 为准 —— 前端不重复定义默认值，避免两处漂移。
 */

export const BUILTIN_EMBEDDING_MODELS = [
  { id: 'all-MiniLM-L6-v2', labelKey: 'system.rag.builtinModelMultilingual', dimension: 384 },
  { id: 'bge-small-en-v1.5', labelKey: 'system.rag.builtinModelEnglish', dimension: 384 },
];

export interface PolicyOption {
  value: string;
  labelKey: string;
  /** i18n 缺失时的中文兜底，保证英文环境也不出现裸 key */
  defaultLabel: string;
  descKey: string;
}

export const RERANK_POLICY_OPTIONS: PolicyOption[] = [
  {
    value: 'auto',
    labelKey: 'system.rag.v2.rerankPolicyAuto',
    defaultLabel: '按需（推荐）',
    descKey: 'system.rag.v2.rerankPolicyAutoDesc',
  },
  {
    value: 'always',
    labelKey: 'system.rag.v2.rerankPolicyAlways',
    defaultLabel: '每次精排',
    descKey: 'system.rag.v2.rerankPolicyAlwaysDesc',
  },
  {
    value: 'never',
    labelKey: 'system.rag.v2.rerankPolicyNever',
    defaultLabel: '从不精排',
    descKey: 'system.rag.v2.rerankPolicyNeverDesc',
  },
];

export const OCR_MODE_OPTIONS: PolicyOption[] = [
  {
    value: 'multimodal',
    labelKey: 'system.rag.v2.ocrModeMultimodal',
    defaultLabel: '平台多模态模型',
    descKey: 'system.rag.v2.ocrModeMultimodalDesc',
  },
  {
    value: 'api',
    labelKey: 'system.rag.v2.ocrModeApi',
    defaultLabel: '外部 OCR API',
    descKey: 'system.rag.v2.ocrModeApiDesc',
  },
  {
    value: 'disabled',
    labelKey: 'system.rag.v2.ocrModeDisabled',
    defaultLabel: '关闭',
    descKey: 'system.rag.v2.ocrModeDisabledDesc',
  },
];

export const PANEL_ICONS = {
  overview: <SafetyCertificateOutlined />,
  ingest: <ImportOutlined />,
  index: <PartitionOutlined />,
  retrieval: <CloudOutlined />,
  generation: <ExperimentOutlined />,
  on: <CheckCircleOutlined />,
  off: <CloseCircleOutlined />,
};
