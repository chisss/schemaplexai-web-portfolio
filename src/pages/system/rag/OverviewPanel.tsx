import { Alert, Card, Col, Descriptions, Empty, Row, Space, Tag, Tooltip, Typography } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { RagConfig, RagDiagnostics } from '@/types/rag';
import { PANEL_ICONS } from './constants';
import ReindexCard from './ReindexCard';

const { Text } = Typography;

interface OverviewPanelProps {
  ragConfig?: RagConfig;
  diagnostics?: RagDiagnostics;
  loading?: boolean;
}

/**
 * 总览：把"配置值"与"实测值"并排展示。
 *
 * 这一屏解决的是最常见的一类困惑：改完配置后不确定是否生效。
 * 因此 BM25 可用性、chunk 数、精排是否真的激活、缓存条目数都来自诊断接口而不是表单。
 */
export default function OverviewPanel({ ragConfig, diagnostics, loading }: OverviewPanelProps) {
  const { t } = useTranslation();

  if (!ragConfig && !loading) {
    return <Empty description={t('system.rag.v2.noConfig', { defaultValue: '暂无 RAG 配置' })} />;
  }

  const bm25Available = diagnostics?.bm25Available;
  const rerankActive = diagnostics?.rerankActive;
  const rerankEnabled = diagnostics?.rerankEnabled;
  const policy = diagnostics?.rerankPolicy ?? ragConfig?.rerankPolicy ?? 'auto';

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {rerankEnabled && !rerankActive && (
        <Alert
          type="warning"
          showIcon
          message={t('system.rag.v2.rerankNotActive', {
            defaultValue: 'Reranker 已开启但当前不生效',
          })}
          description={t('system.rag.v2.rerankNotActiveDesc', {
            defaultValue:
              '精排策略为「从不精排」或精排模型不可用。若希望参与排序，请把策略改为「按需」或「每次精排」。',
          })}
        />
      )}
      {!bm25Available && diagnostics?.bm25Enabled && (
        <Alert
          type="warning"
          showIcon
          message={t('system.rag.v2.bm25Unavailable', { defaultValue: 'BM25 索引当前不可用' })}
          description={t('system.rag.v2.bm25UnavailableDesc', {
            defaultValue: '检索会退化为向量单路，召回率通常会下降。请检查索引目录权限与磁盘空间。',
          })}
        />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card
            size="small"
            loading={loading}
            title={
              <Space size={6}>
                {PANEL_ICONS.index}
                <span>{t('system.rag.v2.cardDualIndex', { defaultValue: '双索引状态' })}</span>
              </Space>
            }
            style={{ borderRadius: 12, height: '100%' }}
          >
            <Descriptions column={1} size="small" colon={false}>
              <Descriptions.Item label={t('system.rag.v2.bm25Status', { defaultValue: 'BM25（Lucene）' })}>
                <Space size={8}>
                  <Tag color={bm25Available ? 'success' : 'default'} icon={bm25Available ? PANEL_ICONS.on : PANEL_ICONS.off}>
                    {bm25Available
                      ? t('system.rag.v2.available', { defaultValue: '可用' })
                      : t('system.rag.v2.unavailable', { defaultValue: '不可用' })}
                  </Tag>
                  <Text type="secondary">
                    {t('system.rag.v2.chunkCountLabel', { defaultValue: '已索引 chunk' })}:{' '}
                    {diagnostics?.bm25ChunkCount ?? '-'}
                  </Text>
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label={t('system.rag.v2.vectorStatus', { defaultValue: '向量索引' })}>
                <Text strong>{diagnostics?.collectionName ?? ragConfig?.collectionName ?? '-'}</Text>
                <Text type="secondary" style={{ marginLeft: 8 }}>
                  {diagnostics?.embeddingDimension ?? ragConfig?.embeddingDimension ?? '-'}d
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label={t('system.rag.v2.recallPool', { defaultValue: '召回与融合' })}>
                BM25 {diagnostics?.bm25TopK ?? ragConfig?.bm25TopK ?? '-'} · 向量{' '}
                {diagnostics?.vectorTopK ?? ragConfig?.vectorTopK ?? '-'} · 融合池{' '}
                {diagnostics?.fusionTopN ?? ragConfig?.fusionTopN ?? '-'} · RRF k=
                {diagnostics?.rrfK ?? ragConfig?.rrfK ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('system.rag.v2.retrievalVersion', { defaultValue: '检索版本指纹' })}>
                <Text code style={{ fontSize: 12 }}>
                  {diagnostics?.retrievalVersion ?? '-'}
                </Text>
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card
            size="small"
            loading={loading}
            title={
              <Space size={6}>
                {PANEL_ICONS.retrieval}
                <span>{t('system.rag.v2.cardRanking', { defaultValue: '排序与上下文' })}</span>
              </Space>
            }
            style={{ borderRadius: 12, height: '100%' }}
          >
            <Descriptions column={1} size="small" colon={false}>
              <Descriptions.Item label={t('system.rag.v2.rerankPolicyLabel', { defaultValue: '精排策略' })}>
                <Tag color={rerankActive ? 'processing' : 'default'}>
                  {policy} · {rerankActive
                    ? t('system.rag.v2.active', { defaultValue: '生效中' })
                    : t('system.rag.v2.inactive', { defaultValue: '未生效' })}
                </Tag>
                <Text type="secondary" style={{ marginLeft: 8 }}>
                  Top{diagnostics?.rerankerTopN ?? ragConfig?.rerankerTopN ?? '-'} · 超时{' '}
                  {diagnostics?.rerankTimeoutMs ?? ragConfig?.rerankTimeoutMs ?? '-'}ms
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label={t('system.rag.v2.contextBudget', { defaultValue: '上下文预算' })}>
                {diagnostics?.contextTokenBudget ?? ragConfig?.contextTokenBudget ?? '-'} tokens ·
                {' '}
                {t('system.rag.v2.maxFilesShort', { defaultValue: '最多' })}{' '}
                {diagnostics?.maxFilesPerContext ?? ragConfig?.maxFilesPerContext ?? '-'}{' '}
                {t('system.rag.v2.filesUnit', { defaultValue: '个文件' })}
              </Descriptions.Item>
              <Descriptions.Item label={t('system.rag.v2.finalTopK', { defaultValue: '最终进入上下文' })}>
                {diagnostics?.retrievalTopK ?? ragConfig?.retrievalTopK ?? '-'}{' '}
                {t('system.rag.v2.chunksUnit', { defaultValue: '条片段' })}
              </Descriptions.Item>
              <Descriptions.Item label={t('system.rag.v2.cache', { defaultValue: '检索缓存' })}>
                {(diagnostics?.retrievalCacheEnabled ?? ragConfig?.retrievalCacheEnabled) ? (
                  <Text>
                    TTL {diagnostics?.retrievalCacheTtlSeconds ?? ragConfig?.retrievalCacheTtlSeconds ?? '-'}s ·
                    当前 {diagnostics?.retrievalCacheEntries ?? 0} 条
                  </Text>
                ) : (
                  <Text type="secondary">{t('system.rag.v2.cacheOff', { defaultValue: '未启用' })}</Text>
                )}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
      </Row>

      <Card
        size="small"
        loading={loading}
        title={
          <Space size={6}>
            {PANEL_ICONS.ingest}
            <span>{t('system.rag.v2.cardIngest', { defaultValue: '摄入与合规' })}</span>
          </Space>
        }
        style={{ borderRadius: 12 }}
      >
        <Descriptions column={{ xs: 1, md: 2 }} size="small" colon={false}>
          <Descriptions.Item label={t('system.rag.v2.maxFileSize', { defaultValue: '单文件上限' })}>
            {diagnostics?.maxFileSizeMb ?? ragConfig?.maxFileSizeMb ?? '-'} MB
          </Descriptions.Item>
          <Descriptions.Item label={t('system.rag.v2.ocrMode', { defaultValue: 'OCR 模式' })}>
            {diagnostics?.ocrMode ?? ragConfig?.ocrMode ?? '-'}
            {diagnostics?.ocrModelName ? ` · ${diagnostics.ocrModelName}` : ''}
            {` · 并发 ${diagnostics?.ocrMaxConcurrency ?? ragConfig?.ocrMaxConcurrency ?? '-'}`}
          </Descriptions.Item>
          <Descriptions.Item label={t('system.rag.v2.chunkStrategy', { defaultValue: '切分策略' })}>
            <Space size={4} wrap>
              {ragConfig?.sectionSplitEnabled && <Tag color="blue">章节语义</Tag>}
              {ragConfig?.codeAstSplitEnabled && <Tag color="purple">代码 AST</Tag>}
              {ragConfig?.tableBlockSplitEnabled && <Tag color="cyan">表格块</Tag>}
              {ragConfig?.chunkAnchorEnabled && <Tag color="gold">来源锚点</Tag>}
            </Space>
          </Descriptions.Item>
          <Descriptions.Item label={t('system.rag.v2.compliance', { defaultValue: '生成侧合规' })}>
            <Space size={4} wrap>
              {(ragConfig?.citationRequired ?? true) && <Tag>强制引用</Tag>}
              {(ragConfig?.hitlOnLowFaithfulness ?? true) && (
                <Tag>
                  <Tooltip title={t('system.rag.v2.hitlTip', { defaultValue: '忠实度低于阈值时转人工复核，禁止模型直接输出结论' })}>
                    HITL 兜底 <QuestionCircleOutlined />
                  </Tooltip>
                </Tag>
              )}
              <Tag>阈值 {ragConfig?.faithfulnessThreshold ?? 0.7}</Tag>
            </Space>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <ReindexCard />
    </Space>
  );
}
