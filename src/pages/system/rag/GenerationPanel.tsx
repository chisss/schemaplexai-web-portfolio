import { Alert, Col, Form, InputNumber, Row, Switch, type FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { RagConfigUpdateDTO } from '@/types/rag';
import { PANEL_ICONS } from './constants';
import SectionTitle from './SectionTitle';

interface GenerationPanelProps {
  form: FormInstance<RagConfigUpdateDTO>;
}

/**
 * 生成与评测：引用约束、忠实度兜底阈值、评测口径。
 *
 * 诚实说明本页能力边界：
 * 引用块装配（[n] + 来源锚点）已在检索层落地；忠实度裁判与 HITL 路由由质量中心/审批中心承载，
 * 这里配置的是它们读取的阈值与开关，不是本模块自己执行裁判。
 */
export default function GenerationPanel({ form }: GenerationPanelProps) {
  const { t } = useTranslation();
  const hitlEnabled = Form.useWatch('hitlOnLowFaithfulness', form) ?? true;
  const evalK = Form.useWatch('evalRecallK', form);

  return (
    <div style={{ maxWidth: 960 }}>
      <SectionTitle
        icon={PANEL_ICONS.generation}
        title={t('system.rag.v2.generationTitle', { defaultValue: '引用与忠实度兜底' })}
        hint={t('system.rag.v2.generationHint', {
          defaultValue:
            '金融场景的红线是「宁可拒答，不可编答」：证据不足或实体歧义时转人工，而不是让模型给一个像样的结论。',
        })}
      />

      <Row gutter={24}>
        <Col xs={24} md={12}>
          <Form.Item
            name="citationRequired"
            label={t('system.rag.v2.citationRequired', { defaultValue: '强制标注引用编号' })}
            valuePropName="checked"
            extra={t('system.rag.v2.citationRequiredExtra', {
              defaultValue: '上下文按 [1][2] 编号并附来源锚点，要求回答标注出处',
            })}
          >
            <Switch />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item
            name="hitlOnLowFaithfulness"
            label={t('system.rag.v2.hitlEnabled', { defaultValue: '低忠实度转人工复核' })}
            valuePropName="checked"
            extra={t('system.rag.v2.hitlEnabledExtra', {
              defaultValue: '忠实度低于阈值或命中实体歧义时，禁止直接输出结论',
            })}
          >
            <Switch />
          </Form.Item>
        </Col>
      </Row>

      {hitlEnabled && (
        <Row gutter={24}>
          <Col xs={24} md={8}>
            <Form.Item
              name="faithfulnessThreshold"
              label={t('system.rag.v2.faithfulnessThreshold', { defaultValue: '忠实度阈值' })}
              extra={t('system.rag.v2.faithfulnessThresholdExtra', { defaultValue: '高风险业务建议 0.7 以上' })}
            >
              <InputNumber min={0} max={1} step={0.01} className="w-full" />
            </Form.Item>
          </Col>
        </Row>
      )}

      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 24, borderRadius: 8 }}
        message={t('system.rag.v2.generationScope', { defaultValue: '能力边界说明' })}
        description={t('system.rag.v2.generationScopeDesc', {
          defaultValue:
            '检索侧已完成：引用块编号与来源锚点、Token 硬上限、最多文件数限制。忠实度裁判与人工复核队列由质量中心与审批中心执行，本页配置其阈值与开关。',
        })}
      />

      <SectionTitle
        icon={PANEL_ICONS.generation}
        title={t('system.rag.v2.evalSectionTitle', { defaultValue: '评测口径' })}
        hint={t('system.rag.v2.evalSectionHint', {
          defaultValue: 'Recall@K 是粗召回底线；K 建议与融合候选池对齐（默认 20）。',
        })}
      />

      <Row gutter={24}>
        <Col xs={24} md={8}>
          <Form.Item
            name="evalRecallK"
            label={t('system.rag.v2.evalRecallK', { defaultValue: '默认 Recall@K 的 K' })}
            extra={t('system.rag.v2.evalRecallKExtra', { defaultValue: '评测接口未显式传 K 时使用' })}
          >
            <InputNumber min={1} max={200} className="w-full" />
          </Form.Item>
        </Col>
      </Row>

      <Alert
        type="success"
        showIcon
        style={{ borderRadius: 12 }}
        message={t('system.rag.v2.evalMovedTitle', { defaultValue: '检索评测已迁移到独立 Evals 模块' })}
        description={
          <Link to="/evaluation/rag">
            {t('system.rag.v2.evalMovedAction', {
              defaultValue: `前往 RAG 测评中心${evalK ? `（默认 K=${evalK}）` : ''}`,
            })}
          </Link>
        }
      />
    </div>
  );
}
