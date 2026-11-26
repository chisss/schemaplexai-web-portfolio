import { Alert, Col, Form, InputNumber, Radio, Row, Switch, Typography, type FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';
import type { RagConfigUpdateDTO } from '@/types/rag';
import { PANEL_ICONS, RERANK_POLICY_OPTIONS } from './constants';
import SectionTitle from './SectionTitle';

const { Text } = Typography;

interface RetrievalPanelProps {
  form: FormInstance<RagConfigUpdateDTO>;
}

/**
 * 检索编排：融合、精排门禁、上下文裁剪、缓存。
 *
 * 这一屏的核心是让"精度 vs 延迟/成本"的权衡显式化：
 * 精排策略、精排超时、上下文预算三个参数共同决定单次查询的成本上限。
 */
export default function RetrievalPanel({ form }: RetrievalPanelProps) {
  const { t } = useTranslation();
  const rerankerEnabled = Form.useWatch('rerankerEnabled', form) ?? false;
  const rerankPolicy = Form.useWatch('rerankPolicy', form) ?? 'auto';
  const cacheEnabled = Form.useWatch('retrievalCacheEnabled', form) ?? true;
  const fusionTopN = Form.useWatch('fusionTopN', form);
  const retrievalTopK = Form.useWatch('retrievalTopK', form);

  const topKInvalid = typeof fusionTopN === 'number' && typeof retrievalTopK === 'number' && retrievalTopK > fusionTopN;

  return (
    <div style={{ maxWidth: 960 }}>
      <SectionTitle
        icon={PANEL_ICONS.retrieval}
        title={t('system.rag.v2.fusionTitle', { defaultValue: '粗召回与 RRF 融合' })}
        hint={t('system.rag.v2.fusionHint', {
          defaultValue:
            '两路并行召回后按 1/(k+排名) 融合。RRF 只用排名、不用分数，避免 BM25 与余弦分数量纲不可比的问题。',
        })}
      />

      <Row gutter={24}>
        <Col xs={24} md={8}>
          <Form.Item
            name="rrfK"
            label={t('system.rag.v2.rrfK', { defaultValue: 'RRF 平滑常数 k' })}
            extra={t('system.rag.v2.rrfKExtra', { defaultValue: '默认 60；越小越放大头部排名差异' })}
          >
            <InputNumber min={1} max={1000} className="w-full" />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item
            name="fusionTopN"
            label={t('system.rag.v2.fusionTopN', { defaultValue: '融合候选池' })}
            extra={t('system.rag.v2.fusionTopNExtra', { defaultValue: '精排与过滤的输入上限，常用 20' })}
          >
            <InputNumber min={1} max={200} className="w-full" />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item
            name="retrievalTopK"
            label={t('system.rag.v2.retrievalTopK', { defaultValue: '最终进入上下文条数' })}
            validateStatus={topKInvalid ? 'error' : undefined}
            help={topKInvalid ? t('system.rag.v2.topKHelp', { defaultValue: '不能大于融合候选池' }) : undefined}
          >
            <InputNumber min={1} max={50} className="w-full" />
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={24}>
        <Col xs={24} md={8}>
          <Form.Item
            name="retrievalMinScore"
            label={t('system.rag.v2.minScore', { defaultValue: '向量最小相似度' })}
            extra={t('system.rag.v2.minScoreExtra', { defaultValue: '仅作用于向量路，常用 0.4~0.7' })}
          >
            <InputNumber min={0} max={1} step={0.01} className="w-full" />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item
            name="keywordFastPathEnabled"
            label={t('system.rag.v2.keywordFastPath', { defaultValue: '关键词快通道' })}
            valuePropName="checked"
            extra={t('system.rag.v2.keywordFastPathExtra', {
              defaultValue: '短查询跳过 Embedding，仅走 BM25，省算力',
            })}
          >
            <Switch />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item
            name="entityOverlapFilterEnabled"
            label={t('system.rag.v2.entityFilter', { defaultValue: '实体交集过滤' })}
            valuePropName="checked"
            extra={t('system.rag.v2.entityFilterExtra', {
              defaultValue: 'query 与片段无实体交集时剔除，缓解答非所问',
            })}
          >
            <Switch />
          </Form.Item>
        </Col>
      </Row>

      <SectionTitle
        icon={PANEL_ICONS.retrieval}
        title={t('system.rag.v2.rerankTitle', { defaultValue: 'Cross-Encoder 精排' })}
        hint={t('system.rag.v2.rerankHint', {
          defaultValue:
            '精排是整套方案里最贵的一环，因此默认「按需」：高风险业务、复杂查询、两路无共识时才开，且有硬超时兜底。',
        })}
      />

      <Row gutter={24}>
        <Col xs={24} md={8}>
          <Form.Item name="rerankerEnabled" label={t('system.rag.rerankerEnabled', { defaultValue: '启用 Reranker' })} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item name="rerankerSource" label={t('system.rag.rerankerSourceLabel', { defaultValue: '评分模型来源' })}>
            <Radio.Group>
              <Radio.Button value="builtin">{t('system.rag.sourceBuiltin', { defaultValue: '系统内置' })}</Radio.Button>
              <Radio.Button value="api">{t('system.rag.sourceApi', { defaultValue: '外部 API' })}</Radio.Button>
            </Radio.Group>
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item
            name="rerankTimeoutMs"
            label={t('system.rag.v2.rerankTimeout', { defaultValue: '精排硬超时（ms）' })}
            extra={t('system.rag.v2.rerankTimeoutExtra', { defaultValue: '超时自动回落 RRF 原序，不阻塞回答' })}
          >
            <InputNumber min={100} max={30000} step={100} className="w-full" />
          </Form.Item>
        </Col>
      </Row>

      {rerankerEnabled && (
        <>
          <Form.Item name="rerankPolicy" label={t('system.rag.v2.rerankPolicyLabel', { defaultValue: '精排策略' })}>
            <Radio.Group>
              {RERANK_POLICY_OPTIONS.map((option) => (
                <Radio.Button key={option.value} value={option.value}>
                  {t(option.labelKey, { defaultValue: option.defaultLabel })}
                </Radio.Button>
              ))}
            </Radio.Group>
          </Form.Item>

          <Alert
            type={rerankPolicy === 'always' ? 'warning' : 'info'}
            showIcon
            style={{ marginBottom: 20, borderRadius: 8 }}
            message={t(
              RERANK_POLICY_OPTIONS.find((option) => option.value === rerankPolicy)?.descKey ??
                'system.rag.v2.rerankPolicyAutoDesc',
            )}
          />

          <Row gutter={24}>
            <Col xs={24} md={12}>
              <Form.Item
                name="rerankerTopN"
                label={t('system.rag.rerankerTopN', { defaultValue: '精排后保留条数' })}
                extra={t('system.rag.v2.rerankerTopNExtra', { defaultValue: '通常 5~8 条；不能大于融合候选池' })}
              >
                <InputNumber min={1} max={50} className="w-full" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="rerankerMinScore" label={t('system.rag.rerankerMinScore', { defaultValue: '精排最小评分' })}>
                <InputNumber min={0} max={1} step={0.01} className="w-full" />
              </Form.Item>
            </Col>
          </Row>
        </>
      )}

      <SectionTitle
        icon={PANEL_ICONS.retrieval}
        title={t('system.rag.v2.contextTitle', { defaultValue: '上下文控制与缓存' })}
        hint={t('system.rag.v2.contextHint', {
          defaultValue:
            '跨文档实体混淆是指代跑偏主因，因此限制进入上下文的文件数量；Token 预算是硬上限，超了直接截断而不是压缩。',
        })}
      />

      <Row gutter={24}>
        <Col xs={24} md={8}>
          <Form.Item
            name="maxFilesPerContext"
            label={t('system.rag.v2.maxFiles', { defaultValue: '最多文件数' })}
            extra={t('system.rag.v2.maxFilesExtra', { defaultValue: '默认 2；高风险场景建议保持 2~3' })}
          >
            <InputNumber min={1} max={20} className="w-full" />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item
            name="contextTokenBudget"
            label={t('system.rag.v2.contextBudget', { defaultValue: '上下文 Token 硬上限' })}
            extra={t('system.rag.v2.contextBudgetExtra', { defaultValue: '超限从尾部裁剪，拒绝无上限塞入' })}
          >
            <InputNumber min={256} max={128000} step={256} className="w-full" />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item name="retrievalCacheEnabled" label={t('system.rag.v2.cacheEnabled', { defaultValue: '检索结果缓存' })} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Col>
      </Row>

      {cacheEnabled && (
        <Row gutter={24}>
          <Col xs={24} md={8}>
            <Form.Item
              name="retrievalCacheTtlSeconds"
              label={t('system.rag.v2.cacheTtl', { defaultValue: '缓存 TTL（秒）' })}
              extra={t('system.rag.v2.cacheTtlExtra', { defaultValue: '文档变更会主动失效，TTL 只兜底' })}
            >
              <InputNumber min={0} max={86400} className="w-full" />
            </Form.Item>
          </Col>
          <Col xs={24} md={16}>
            <Text type="secondary" style={{ fontSize: 12, lineHeight: 1.7 }}>
              {t('system.rag.v2.cacheKeyHint', {
                defaultValue:
                  '缓存键包含 租户 + 项目范围 + 查询 + 检索版本；改任何影响召回的配置都会自动换 key，不会命中旧结果。',
              })}
            </Text>
          </Col>
        </Row>
      )}
    </div>
  );
}
