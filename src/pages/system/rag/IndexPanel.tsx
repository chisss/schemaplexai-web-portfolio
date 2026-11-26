import { Alert, Col, Form, Input, InputNumber, Radio, Row, Select, Switch, type FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';
import type { AiModel } from '@/types/system';
import type { RagConfigUpdateDTO } from '@/types/rag';
import { isEmbeddingModel } from '@/utils/aiModel';
import { BUILTIN_EMBEDDING_MODELS, PANEL_ICONS } from './constants';
import SectionTitle from './SectionTitle';

interface IndexPanelProps {
  form: FormInstance<RagConfigUpdateDTO>;
  models: AiModel[];
  effectiveCollection?: string;
  effectiveDimension?: number;
}

/**
 * 索引与分块：写入侧的两条索引 + 分块策略参数。
 *
 * 这里刻意把"向量模型"和"BM25"放在同一屏，因为它们共同决定"能召回什么"：
 * 改了向量模型等于换了半个索引，必须让用户在一个视图里看到代价。
 */
export default function IndexPanel({ form, models, effectiveCollection, effectiveDimension }: IndexPanelProps) {
  const { t } = useTranslation();
  const embeddingSource = Form.useWatch('embeddingSource', form) ?? 'builtin';

  const embeddingModels = models.filter(
    (model) => isEmbeddingModel(model) && model.status?.toLowerCase() === 'active',
  );

  return (
    <div style={{ maxWidth: 960 }}>
      <SectionTitle
        icon={PANEL_ICONS.index}
        title={t('system.rag.v2.embeddingTitle', { defaultValue: '向量索引（Bi-Encoder）' })}
        hint={t('system.rag.v2.embeddingHint', {
          defaultValue:
            '向量维度必须与模型输出一致；检测到集合维度不兼容时会自动切换到托管集合，避免写入失败。',
        })}
      />

      <Form.Item name="embeddingSource" label={t('system.rag.embeddingSourceLabel', { defaultValue: '向量模型来源' })}>
        <Radio.Group>
          <Radio.Button value="builtin">{t('system.rag.sourceBuiltin', { defaultValue: '系统内置' })}</Radio.Button>
          <Radio.Button value="api">{t('system.rag.sourceApi', { defaultValue: '外部 API' })}</Radio.Button>
        </Radio.Group>
      </Form.Item>

      {embeddingSource === 'builtin' ? (
        <Form.Item name="builtinEmbeddingModelId" label={t('system.rag.builtinEmbeddingModel', { defaultValue: '内置向量模型' })}>
          <Select
            options={BUILTIN_EMBEDDING_MODELS.map((model) => ({
              value: model.id,
              label: `${model.id} — ${t(model.labelKey)}（${model.dimension} 维）`,
            }))}
          />
        </Form.Item>
      ) : (
        <Row gutter={24}>
          <Col xs={24} md={14}>
            <Form.Item
              name="vectorModelId"
              label={t('system.rag.vectorModel', { defaultValue: '向量模型' })}
              extra={t('system.rag.vectorModelHelper', { defaultValue: '仅展示 use_case 为"向量模型"的激活模型' })}
            >
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder={t('system.rag.vectorModelPlaceholder', { defaultValue: '请选择向量模型' })}
                options={embeddingModels.map((model) => ({
                  value: model.id,
                  label: `${model.name} (${model.modelId})`,
                }))}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={10}>
            <Form.Item
              name="embeddingDimension"
              label={t('system.rag.embeddingDimension', { defaultValue: '向量维度' })}
              extra={t('system.rag.embeddingDimensionTip', {
                defaultValue: '不填写时按模型默认值；与集合不一致会自动切换集合',
              })}
            >
              <InputNumber min={128} max={8192} className="w-full" placeholder="1536" />
            </Form.Item>
          </Col>
        </Row>
      )}

      <Row gutter={24}>
        <Col xs={24} md={12}>
          <Form.Item
            name="collectionName"
            label={t('system.rag.collectionName', { defaultValue: 'Milvus 集合名' })}
            extra={
              effectiveCollection
                ? t('system.rag.v2.effectiveCollection', {
                    defaultValue: '运行时实际生效：{{value}}',
                    value: effectiveCollection,
                  })
                : undefined
            }
          >
            <Input placeholder="sf_context_items" />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item
            name="vectorTopK"
            label={t('system.rag.v2.vectorTopK', { defaultValue: '向量单路召回数' })}
            extra={
              effectiveDimension
                ? t('system.rag.v2.effectiveDimension', {
                    defaultValue: '当前维度 {{value}}',
                    value: effectiveDimension,
                  })
                : undefined
            }
          >
            <InputNumber min={1} max={200} className="w-full" />
          </Form.Item>
        </Col>
      </Row>

      <SectionTitle
        icon={PANEL_ICONS.index}
        title={t('system.rag.v2.bm25Title', { defaultValue: 'BM25 索引（Lucene）' })}
        hint={t('system.rag.v2.bm25Hint', {
          defaultValue:
            '中文使用 SmartChinese 分词，代码走标识符拆分字段；租户与项目作为过滤条件，在打分前裁剪候选集。',
        })}
      />

      <Row gutter={24}>
        <Col xs={24} md={8}>
          <Form.Item name="bm25Enabled" label={t('system.rag.v2.bm25Enabled', { defaultValue: '启用 BM25' })} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item name="bm25TopK" label={t('system.rag.v2.bm25TopK', { defaultValue: 'BM25 单路召回数' })}>
            <InputNumber min={1} max={200} className="w-full" />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item label={t('system.rag.v2.prefilter', { defaultValue: '租户/项目前置过滤' })}>
            <Alert
              type="success"
              showIcon
              message={t('system.rag.v2.prefilterLocked', { defaultValue: '强制开启（安全硬约束）' })}
            />
          </Form.Item>
        </Col>
      </Row>

      <SectionTitle
        icon={PANEL_ICONS.index}
        title={t('system.rag.v2.splitTitle', { defaultValue: '分块策略' })}
        hint={t('system.rag.v2.splitHint', {
          defaultValue:
            '按文档类型路由：业务文档按章节语义切分，代码按类/方法切分，Excel 按 sheet + 表格块切分。关闭某项策略会退回通用窗口切分。',
        })}
      />

      <Row gutter={24}>
        <Col xs={24} md={12}>
          <Form.Item
            name="chunkSize"
            label={t('system.rag.v2.chunkSize', { defaultValue: '分块目标大小（token）' })}
            extra={t('system.rag.v2.chunkSizeExtra', { defaultValue: '文档类常用 500~700；代码单元超长时按行二次切分' })}
          >
            <InputNumber min={100} max={10000} className="w-full" />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item
            name="chunkOverlap"
            label={t('system.rag.v2.chunkOverlap', { defaultValue: '分块重叠（token）' })}
            extra={t('system.rag.v2.chunkOverlapExtra', { defaultValue: '必须小于分块大小，常用 10%~20%' })}
          >
            <InputNumber min={0} max={5000} className="w-full" />
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={24}>
        <Col xs={24} md={6}>
          <Form.Item name="sectionSplitEnabled" label={t('system.rag.v2.splitSection', { defaultValue: '章节语义切分' })} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="codeAstSplitEnabled" label={t('system.rag.v2.splitCode', { defaultValue: '代码 AST 切分' })} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="tableBlockSplitEnabled" label={t('system.rag.v2.splitTable', { defaultValue: '表格块切分' })} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="chunkAnchorEnabled" label={t('system.rag.v2.splitAnchor', { defaultValue: '来源锚点' })} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Col>
      </Row>

      <Alert
        type="info"
        showIcon
        style={{ borderRadius: 8 }}
        message={t('system.rag.v2.anchorHint', {
          defaultValue:
            '来源锚点会在每个 chunk 头部写入「文件 › 章节 › #序号」，这是缓解指代跑偏最便宜的一招；关闭后模型可能分不清片段出自哪份文件。',
        })}
      />
    </div>
  );
}
