import { RobotOutlined } from '@ant-design/icons';
import type { ComponentType, CSSProperties } from 'react';
import ChatGLMIcon from '@lobehub/icons/es/ChatGLM';
import ClaudeIcon from '@lobehub/icons/es/Claude';
import DeepSeekIcon from '@lobehub/icons/es/DeepSeek';
import DoubaoIcon from '@lobehub/icons/es/Doubao';
import GeminiIcon from '@lobehub/icons/es/Gemini';
import MetaIcon from '@lobehub/icons/es/Meta';
import MistralIcon from '@lobehub/icons/es/Mistral';
import MoonshotIcon from '@lobehub/icons/es/Moonshot';
import OpenAIIcon from '@lobehub/icons/es/OpenAI';
import QwenIcon from '@lobehub/icons/es/Qwen';
import XAIIcon from '@lobehub/icons/es/XAI';

type LobeIconType = 'avatar' | 'mono' | 'color' | 'combine' | 'combine-color';

type CompoundIcon = ComponentType<Record<string, unknown>> & {
  Avatar?: ComponentType<Record<string, unknown>>;
  Combine?: ComponentType<Record<string, unknown>>;
};

export interface AiModelIconProps {
  className?: string;
  modelId?: string;
  modelName?: string;
  provider?: string;
  providerCode?: string;
  shape?: 'circle' | 'square';
  size?: number;
  style?: CSSProperties;
  type?: LobeIconType;
}

const BRAND_ICONS: Record<string, CompoundIcon> = {
  openai: OpenAIIcon as unknown as CompoundIcon,
  claude: ClaudeIcon as unknown as CompoundIcon,
  gemini: GeminiIcon as unknown as CompoundIcon,
  deepseek: DeepSeekIcon as unknown as CompoundIcon,
  qwen: QwenIcon as unknown as CompoundIcon,
  doubao: DoubaoIcon as unknown as CompoundIcon,
  moonshot: MoonshotIcon as unknown as CompoundIcon,
  zhipu: ChatGLMIcon as unknown as CompoundIcon,
  xai: XAIIcon as unknown as CompoundIcon,
  mistral: MistralIcon as unknown as CompoundIcon,
  meta: MetaIcon as unknown as CompoundIcon,
};

const MAINSTREAM_MODEL_MATCHERS = [
  { provider: 'openai', patterns: [/gpt/i, /\bo1\b/i, /\bo3\b/i, /\bo4\b/i, /chatgpt/i, /whisper/i, /dall-e/i, /codex/i] },
  { provider: 'claude', patterns: [/claude/i] },
  { provider: 'gemini', patterns: [/gemini/i, /learnlm/i] },
  { provider: 'deepseek', patterns: [/deepseek/i] },
  { provider: 'qwen', patterns: [/\bqwen/i, /\bqwq\b/i, /\bqvq\b/i, /tongyi/i] },
  { provider: 'doubao', patterns: [/doubao/i, /豆包/i] },
  { provider: 'moonshot', patterns: [/moonshot/i, /kimi/i] },
  { provider: 'zhipu', patterns: [/\bglm\b/i, /chatglm/i, /zhipu/i, /智谱/i] },
  { provider: 'xai', patterns: [/grok/i, /\bxai\b/i] },
  { provider: 'mistral', patterns: [/mistral/i, /mixtral/i, /codestral/i] },
  { provider: 'meta', patterns: [/llama/i, /\bmeta\b/i] },
];

const PROVIDER_ALIASES: Record<string, string> = {
  anthropic: 'claude',
  claude: 'claude',
  deepseek: 'deepseek',
  doubao: 'doubao',
  gemini: 'gemini',
  google: 'gemini',
  grok: 'xai',
  kimi: 'moonshot',
  meta: 'meta',
  mistral: 'mistral',
  moonshot: 'moonshot',
  openai: 'openai',
  qwen: 'qwen',
  tongyi: 'qwen',
  xai: 'xai',
  zhipu: 'zhipu',
};

function normalizeProviderToken(value?: string): string {
  return (value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, '')
    .replace(/[()/-]+/g, '');
}

function resolveMainstreamProvider(modelText?: string): string | undefined {
  if (!modelText) return undefined;
  return MAINSTREAM_MODEL_MATCHERS.find((item) =>
    item.patterns.some((pattern) => pattern.test(modelText)))?.provider;
}

function resolveProviderKey(provider?: string, providerCode?: string): string | undefined {
  return PROVIDER_ALIASES[normalizeProviderToken(providerCode)]
    ?? PROVIDER_ALIASES[normalizeProviderToken(provider)];
}

/** 只打包 11 个主流品牌图标，避免 @lobehub/icons 整包进入产物。 */
export default function AiModelIcon({
  className,
  modelId,
  modelName,
  provider,
  providerCode,
  shape,
  size = 16,
  style,
  type = 'color',
}: AiModelIconProps) {
  const modelText = [modelId, modelName].filter(Boolean).join(' ').trim();
  const brandKey = resolveMainstreamProvider(modelText) ?? resolveProviderKey(provider, providerCode);
  const BrandIcon = brandKey ? BRAND_ICONS[brandKey] : undefined;
  if (!BrandIcon) {
    return <RobotOutlined className={className} style={{ fontSize: size, ...style }} />;
  }

  const commonProps = { className, size, style, shape };
  if (type === 'avatar' && BrandIcon.Avatar) {
    return <BrandIcon.Avatar {...commonProps} />;
  }
  if ((type === 'color' || type === 'combine-color') && BrandIcon.Combine) {
    return <BrandIcon.Combine {...commonProps} type="color" />;
  }
  if (type === 'combine' && BrandIcon.Combine) {
    return <BrandIcon.Combine {...commonProps} type="mono" />;
  }
  return <BrandIcon {...commonProps} />;
}
