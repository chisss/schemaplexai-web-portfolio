import { Alert, Col, Form, InputNumber, Radio, Row, Select, Switch, Typography, type FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';
import type { AiModel } from '@/types/system';
import type { RagConfigUpdateDTO } from '@/types/rag';
import { OCR_MODE_OPTIONS, PANEL_ICONS } from './constants';
import SectionTitle from './SectionTitle';

const { Text } = Typography;

interface IngestPanelProps {
  form: FormInstance<RagConfigUpdateDTO>;
  models: AiModel[];
}

/**
 * 摄入与解析：文件能不能进、进来了按哪条路解析。
 *
 * 这里的开关都是"租户级闸门"，不是装饰：
 * 关掉代码摄入后源码类附件会在网关阶段被拒，不会走到切分与向量化。
 */
export default function IngestPanel({ form, models }: IngestPanelProps) {
  const { t } = useTranslation();
  const ocrMode = Form.useWatch('ocrMode', form) ?? 'multimodal';

  const visionModels = models.filter((model) => {
    const useCase = (model.useCase ?? '').toLowerCase();
    return (
      model.status?.toLowerCase() === 'active' &&
      (useCase.includes('vision') || useCase.includes('multimodal') || useCase.includes('视觉') || useCase.includes('多模态'))
    );
  });
  const candidateModels = visionModels.length > 0 ? visionModels : models.filter((m) => m.status?.toLowerCase() === 'active');

  return (
    <div style={{ maxWidth: 960 }}>
      <SectionTitle
        icon={PANEL_ICONS.ingest}
        title={t('system.rag.v2.ingestTitle', { defaultValue: '文件网关与解析路由' })}
        hint={t('system.rag.v2.ingestHint', {
          defaultValue:
            '类型由 Tika 按内容嗅探，不信后缀；可执行/压缩包/加密 PDF 在前置阶段直接拒绝，不进入解析与向量化。',
        })}
      />

      <Row gutter={24}>
        <Col xs={24} md={12}>
          <Form.Item
            name="maxFileSizeMb"
            label={t('system.rag.v2.maxFileSize', { defaultValue: '单文件体积上限（MB）' })}
            extra={t('system.rag.v2.maxFileSizeExtra', { defaultValue: '超过上限的文件在网关阶段拒绝，建议 20~100' })}
          >
            <InputNumber min={1} max={1024} className="w-full" />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item
            name="textCleaningEnabled"
            label={t('system.rag.v2.textCleaning', { defaultValue: '文本清洗' })}
            valuePropName="checked"
            extra={t('system.rag.v2.textCleaningExtra', {
              defaultValue: '去除分页符、页眉页脚残留、零宽字符与连续空行',
            })}
          >
            <Switch />
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={24}>
        <Col xs={24} md={12}>
          <Form.Item
            name="ingestCodeEnabled"
            label={t('system.rag.v2.ingestCode', { defaultValue: '允许代码文件摄入' })}
            valuePropName="checked"
            extra={t('system.rag.v2.ingestCodeExtra', {
              defaultValue: '开启后源码走 AST 切分，并以类/方法为最小检索单元',
            })}
          >
            <Switch />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item
            name="ingestExcelEnabled"
            label={t('system.rag.v2.ingestExcel', { defaultValue: '允许 Excel 摄入' })}
            valuePropName="checked"
            extra={t('system.rag.v2.ingestExcelExtra', {
              defaultValue: 'POI 转 Markdown 表格（不引入 Python 富文档服务），按 sheet 与表格块切分',
            })}
          >
            <Switch />
          </Form.Item>
        </Col>
      </Row>

      <SectionTitle
        icon={PANEL_ICONS.ingest}
        title={t('system.rag.v2.ocrTitle', { defaultValue: '扫描件 / 图片 OCR' })}
        hint={t('system.rag.v2.ocrHint', {
          defaultValue:
            '原生 PDF/Word 走 Tika 文本层；文本层过薄才转 OCR。OCR 使用独立并发池，不会抢占问答推理资源。',
        })}
      />

      <Form.Item name="ocrMode" label={t('system.rag.v2.ocrMode', { defaultValue: 'OCR 模式' })}>
        <Radio.Group>
          {OCR_MODE_OPTIONS.map((option) => (
            <Radio.Button key={option.value} value={option.value}>
              {t(option.labelKey, { defaultValue: option.defaultLabel })}
            </Radio.Button>
          ))}
        </Radio.Group>
      </Form.Item>

      <Alert
        type={ocrMode === 'api' ? 'warning' : ocrMode === 'disabled' ? 'info' : 'success'}
        showIcon
        style={{ marginBottom: 20, borderRadius: 8 }}
        message={t(
          OCR_MODE_OPTIONS.find((option) => option.value === ocrMode)?.descKey ?? 'system.rag.v2.ocrModeMultimodalDesc',
        )}
      />

      {ocrMode !== 'disabled' && (
        <>
          {ocrMode === 'multimodal' && (
            <Row gutter={24}>
              <Col xs={24} md={12}>
                <Form.Item
                  name="ocrModelId"
                  label={t('system.rag.v2.ocrModel', { defaultValue: 'OCR 多模态模型' })}
                  extra={t('system.rag.v2.ocrModelExtra', {
                    defaultValue: '仅列出疑似多模态模型；实际调用走 OpenAI 兼容接口，内网闭环',
                  })}
                >
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('system.rag.v2.ocrModelPlaceholder', { defaultValue: '请选择多模态模型' })}
                    options={candidateModels.map((model) => ({
                      value: model.id,
                      label: `${model.name} (${model.modelId})`,
                    }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item
                  name="ocrMaxConcurrency"
                  label={t('system.rag.v2.ocrConcurrency', { defaultValue: 'OCR 并发上限' })}
                  extra={t('system.rag.v2.ocrConcurrencyExtra', { defaultValue: '与问答推理隔离，建议 2~4' })}
                >
                  <InputNumber min={1} max={32} className="w-full" />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item
                  name="ocrMinTextChars"
                  label={t('system.rag.v2.ocrMinChars', { defaultValue: '最小识别字数' })}
                  extra={t('system.rag.v2.ocrMinCharsExtra', { defaultValue: '低于该值判解析失败，转人工' })}
                >
                  <InputNumber min={1} max={2000} className="w-full" />
                </Form.Item>
              </Col>
            </Row>
          )}

          {ocrMode === 'api' && (
            <Row gutter={24}>
              <Col xs={24} md={12}>
                <Form.Item
                  name="ocrMaxConcurrency"
                  label={t('system.rag.v2.ocrConcurrency', { defaultValue: 'OCR 并发上限' })}
                >
                  <InputNumber min={1} max={32} className="w-full" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item
                  name="ocrMinTextChars"
                  label={t('system.rag.v2.ocrMinChars', { defaultValue: '最小识别字数' })}
                >
                  <InputNumber min={1} max={2000} className="w-full" />
                </Form.Item>
              </Col>
            </Row>
          )}
        </>
      )}

      <Text type="secondary" style={{ fontSize: 12, lineHeight: 1.7 }}>
        {t('system.rag.v2.ingestFootnote', {
          defaultValue:
            '合规前置：批量身份证/银行卡/手机号与密级关键词会在网关阶段拦截；解析后的每个 chunk 还会再扫一次，命中即丢弃。',
        })}
      </Text>
    </div>
  );
}
