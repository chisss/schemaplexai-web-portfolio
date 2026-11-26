import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Card, Form, Space, Switch, Tabs, Tag, Typography, message } from 'antd';
import { ReloadOutlined, SaveOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { AiModel } from '@/types/system';
import type { RagConfigUpdateDTO } from '@/types/rag';
import { useRagConfig, useRagDiagnostics, useUpdateRagConfig } from '@/api/rag';
import { formatDateTime } from '@/utils/date';
import OverviewPanel from './OverviewPanel';
import IngestPanel from './IngestPanel';
import IndexPanel from './IndexPanel';
import RetrievalPanel from './RetrievalPanel';
import GenerationPanel from './GenerationPanel';
import { PANEL_ICONS } from './constants';

const { Text } = Typography;

interface RagConfigWorkbenchProps {
  models: AiModel[];
}

/**
 * RAG 配置工作台。
 *
 * 分区依据是"管线的层"，而不是数据库字段顺序：
 * 总览（现状）→ 摄入解析 → 索引与分块 → 检索编排 → 生成与评测。
 * 这样用户排查问题时能顺着数据流走，而不是在几十个字段里翻。
 */
export default function RagConfigWorkbench({ models }: RagConfigWorkbenchProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm<RagConfigUpdateDTO>();
  const { data: ragConfig, isLoading } = useRagConfig();
  const { data: diagnostics, isLoading: diagnosticsLoading } = useRagDiagnostics();
  const updateMutation = useUpdateRagConfig();
  const [dirty, setDirty] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    if (!ragConfig) {
      return;
    }
    form.setFieldsValue({
      enabled: ragConfig.enabled,
      embeddingSource: ragConfig.embeddingSource || 'builtin',
      builtinEmbeddingModelId: ragConfig.builtinEmbeddingModelId,
      vectorModelId: ragConfig.vectorModelId,
      embeddingDimension: ragConfig.embeddingDimension,
      collectionName: ragConfig.collectionName,
      chunkSize: ragConfig.chunkSize,
      chunkOverlap: ragConfig.chunkOverlap,
      textCleaningEnabled: ragConfig.textCleaningEnabled,
      // 索引与召回
      bm25Enabled: ragConfig.bm25Enabled,
      bm25TopK: ragConfig.bm25TopK,
      vectorTopK: ragConfig.vectorTopK,
      sectionSplitEnabled: ragConfig.sectionSplitEnabled,
      codeAstSplitEnabled: ragConfig.codeAstSplitEnabled,
      tableBlockSplitEnabled: ragConfig.tableBlockSplitEnabled,
      chunkAnchorEnabled: ragConfig.chunkAnchorEnabled,
      // 摄入解析
      maxFileSizeMb: ragConfig.maxFileSizeMb,
      ingestCodeEnabled: ragConfig.ingestCodeEnabled,
      ingestExcelEnabled: ragConfig.ingestExcelEnabled,
      ocrMode: ragConfig.ocrMode || 'multimodal',
      ocrModelId: ragConfig.ocrModelId,
      ocrMaxConcurrency: ragConfig.ocrMaxConcurrency,
      ocrMinTextChars: ragConfig.ocrMinTextChars,
      // 检索编排
      rrfK: ragConfig.rrfK,
      fusionTopN: ragConfig.fusionTopN,
      retrievalTopK: ragConfig.retrievalTopK,
      retrievalMinScore: ragConfig.retrievalMinScore,
      keywordFastPathEnabled: ragConfig.keywordFastPathEnabled,
      entityOverlapFilterEnabled: ragConfig.entityOverlapFilterEnabled,
      rerankerEnabled: ragConfig.rerankerEnabled,
      rerankerSource: ragConfig.rerankerSource || 'builtin',
      rerankPolicy: ragConfig.rerankPolicy || 'auto',
      rerankerTopN: ragConfig.rerankerTopN,
      rerankerMinScore: ragConfig.rerankerMinScore,
      rerankTimeoutMs: ragConfig.rerankTimeoutMs,
      maxFilesPerContext: ragConfig.maxFilesPerContext,
      contextTokenBudget: ragConfig.contextTokenBudget,
      retrievalCacheEnabled: ragConfig.retrievalCacheEnabled,
      retrievalCacheTtlSeconds: ragConfig.retrievalCacheTtlSeconds,
      // 生成与评测
      citationRequired: ragConfig.citationRequired,
      hitlOnLowFaithfulness: ragConfig.hitlOnLowFaithfulness,
      faithfulnessThreshold: ragConfig.faithfulnessThreshold,
      evalRecallK: ragConfig.evalRecallK,
    });
  }, [form, ragConfig]);

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      await updateMutation.mutateAsync(values);
      setDirty(false);
      message.success(t('system.rag.saveSuccess', { defaultValue: 'RAG 配置已保存' }));
    } catch {
      // 校验失败由表单内联提示
    }
  };

  const handleReset = () => {
    form.resetFields();
    if (ragConfig) {
      setDirty(true);
      // 触发一次重新填充
      form.setFieldsValue(ragConfig as RagConfigUpdateDTO);
    }
  };

  const tabs = useMemo(
    () => [
      {
        key: 'overview',
        label: (
          <Space size={6}>
            {PANEL_ICONS.overview}
            {t('system.rag.v2.tabOverview', { defaultValue: '总览' })}
          </Space>
        ),
        children: <OverviewPanel ragConfig={ragConfig} diagnostics={diagnostics} loading={isLoading || diagnosticsLoading} />,
      },
      {
        key: 'ingest',
        label: (
          <Space size={6}>
            {PANEL_ICONS.ingest}
            {t('system.rag.v2.tabIngest', { defaultValue: '摄入与解析' })}
          </Space>
        ),
        children: <IngestPanel form={form} models={models} />,
      },
      {
        key: 'index',
        label: (
          <Space size={6}>
            {PANEL_ICONS.index}
            {t('system.rag.v2.tabIndex', { defaultValue: '索引与分块' })}
          </Space>
        ),
        children: (
          <IndexPanel
            form={form}
            models={models}
            effectiveCollection={diagnostics?.collectionName}
            effectiveDimension={diagnostics?.embeddingDimension}
          />
        ),
      },
      {
        key: 'retrieval',
        label: (
          <Space size={6}>
            {PANEL_ICONS.retrieval}
            {t('system.rag.v2.tabRetrieval', { defaultValue: '检索编排' })}
          </Space>
        ),
        children: <RetrievalPanel form={form} />,
      },
      {
        key: 'generation',
        label: (
          <Space size={6}>
            {PANEL_ICONS.generation}
            {t('system.rag.v2.tabGeneration', { defaultValue: '生成与评测' })}
          </Space>
        ),
        children: <GenerationPanel form={form} />,
      },
    ],
    [diagnostics, diagnosticsLoading, form, isLoading, models, ragConfig, t],
  );

  return (
    <Form
      form={form}
      layout="vertical"
      onValuesChange={() => setDirty(true)}
      scrollToFirstError
    >
      <Card
        variant="borderless"
        className="shadow-sm"
        style={{ borderRadius: 12 }}
        loading={isLoading}
        title={
          <Space size={12} wrap>
            <span style={{ fontWeight: 600, fontSize: 16 }}>
              {t('system.rag.v2.workbenchTitle', { defaultValue: 'RAG 运行时配置' })}
            </span>
            <Form.Item name="enabled" valuePropName="checked" noStyle>
              <Switch
                checkedChildren={t('system.rag.v2.ragOn', { defaultValue: 'RAG 已启用' })}
                unCheckedChildren={t('system.rag.v2.ragOff', { defaultValue: 'RAG 已停用' })}
              />
            </Form.Item>
            {diagnostics?.bm25Available ? (
              <Tag color="green">{t('system.rag.v2.dualPath', { defaultValue: '双路召回' })}</Tag>
            ) : (
              <Tag color="orange">{t('system.rag.v2.singlePath', { defaultValue: '向量单路' })}</Tag>
            )}
            {diagnostics?.rerankActive && (
              <Tag color="blue">{t('system.rag.v2.rerankOn', { defaultValue: '精排生效' })}</Tag>
            )}
          </Space>
        }
        extra={
          <Space size={12} wrap>
            {ragConfig?.updatedAt && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                {t('system.rag.lastUpdated', { defaultValue: '最近更新' })}: {formatDateTime(ragConfig.updatedAt)}
              </Text>
            )}
            {dirty && (
              <Badge status="processing" text={t('system.rag.v2.unsaved', { defaultValue: '有未保存修改' })} />
            )}
            <Button icon={<ReloadOutlined />} onClick={handleReset} disabled={updateMutation.isPending}>
              {t('system.rag.v2.reset', { defaultValue: '重置' })}
            </Button>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSave}
              loading={updateMutation.isPending}
            >
              {t('common.save')}
            </Button>
          </Space>
        }
      >
        <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabs} destroyInactiveTabPane={false} />
      </Card>
    </Form>
  );
}
