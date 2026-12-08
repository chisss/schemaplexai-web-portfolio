import { Card, Empty, Space, Tag, Tooltip, Typography } from 'antd';
import type { EvalCapability, EvaluationMetric } from '@/types/evaluation';
import { CAPABILITY_META } from './capabilityMeta';
import { useTranslation } from 'react-i18next';

const { Text } = Typography;

export function CapabilityPill({ capability }: { capability: EvalCapability }) {
  const { t } = useTranslation();
  const meta = CAPABILITY_META[capability];
  return (
    <Tag color={meta.tone} variant="filled">
      {t(meta.labelKey)}
    </Tag>
  );
}

export function VerdictTag({ verdict }: { verdict?: string }) {
  const { t } = useTranslation();
  const color =
    verdict === 'PASS'
      ? 'success'
      : verdict === 'FAIL'
        ? 'error'
        : verdict === 'WARN'
          ? 'warning'
          : 'default';
  const labelKey = verdict?.toLowerCase() || 'incomplete';
  return <Tag color={color}>{t(`evaluation.console.primitives.verdict.${labelKey}`)}</Tag>;
}

export function StatusTag({ status }: { status?: string }) {
  const { t } = useTranslation();
  const color =
    status === 'DONE'
      ? 'success'
      : status === 'RUNNING' || status === 'PENDING'
        ? 'processing'
        : status === 'PARTIAL' || status === 'WARN'
          ? 'warning'
          : status === 'FAILED' || status === 'FAIL'
            ? 'error'
            : 'default';
  const labelKey = status?.toLowerCase() || 'unknown';
  return <Tag color={color}>{t(`evaluation.console.primitives.status.${labelKey}`)}</Tag>;
}

export function MetricCards({ metrics }: { metrics: EvaluationMetric[] }) {
  const { t } = useTranslation();
  if (!metrics.length) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('evaluation.console.primitives.noMetrics')} />;
  }
  return (
    <div className="evals-metric-grid">
      {metrics.map((metric) => (
        <Card key={`${metric.metricCode}-${metric.definitionVersion}`} className="evals-metric-card">
          <div className="evals-metric-head">
            <Text strong>{metric.metricCode}</Text>
            <StatusTag status={metric.status} />
          </div>
          <div className="evals-metric-value">
            {metric.value == null ? '—' : Number(metric.value).toFixed(4)}
            <small>{metric.unit || ''}</small>
          </div>
          <Tooltip title={metric.definitionVersion}>
            <Text type="secondary">
              {t('evaluation.console.primitives.definitionVersion', { version: metric.definitionVersion })}
            </Text>
          </Tooltip>
          {metric.sliceTags?.length ? (
            <Space size={[4, 4]} wrap>
              {metric.sliceTags.slice(0, 4).map((tag) => (
                <Tag key={tag}>{tag}</Tag>
              ))}
            </Space>
          ) : null}
        </Card>
      ))}
    </div>
  );
}

export function SummaryFacts({
  items,
}: {
  items: Array<{ label: string; value: React.ReactNode }>;
}) {
  return (
    <div className="evals-facts">
      {items.map((item) => (
        <div key={item.label} className="evals-fact">
          <span>{item.label}</span>
          <strong>{item.value}</strong>
        </div>
      ))}
    </div>
  );
}
