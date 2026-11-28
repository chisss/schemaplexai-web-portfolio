import type { EvalCapability } from '@/types/evaluation';

export const CAPABILITY_META: Record<
  EvalCapability,
  { labelKey: string; short: string; descriptionKey: string; tone: string }
> = {
  MODEL: {
    labelKey: 'evaluation.console.capability.model.label',
    short: 'MODEL',
    descriptionKey: 'evaluation.console.capability.model.description',
    tone: 'blue',
  },
  AGENT: {
    labelKey: 'evaluation.console.capability.agent.label',
    short: 'AGENT',
    descriptionKey: 'evaluation.console.capability.agent.description',
    tone: 'purple',
  },
  SEMANTIC: {
    labelKey: 'evaluation.console.capability.semantic.label',
    short: 'SEMANTIC',
    descriptionKey: 'evaluation.console.capability.semantic.description',
    tone: 'cyan',
  },
  RAG: {
    labelKey: 'evaluation.console.capability.rag.label',
    short: 'RAG',
    descriptionKey: 'evaluation.console.capability.rag.description',
    tone: 'green',
  },
};
