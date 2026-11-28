import { Button, Card, Space, Typography, message } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { exportEvaluationReport } from '@/api/evaluation';
import type { EvaluationReport } from '@/types/evaluation';
import { MetricCards, VerdictTag } from './EvaluationPrimitives';
import { useTranslation } from 'react-i18next';

const { Paragraph, Text } = Typography;

export default function EvaluationReportView({
  report,
  compact = false,
}: {
  report: EvaluationReport;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const summaryLabels: Record<string, string> = {
    executionIntegrity: t('evaluation.console.report.sections.executionIntegrity'),
    safetyGate: t('evaluation.console.report.sections.safetyGate'),
    thresholds: t('evaluation.console.report.sections.thresholds'),
    baselineRegression: t('evaluation.console.report.sections.baselineRegression'),
    sliceDegradation: t('evaluation.console.report.sections.sliceDegradation'),
    latencyCost: t('evaluation.console.report.sections.latencyCost'),
    recommendation: t('evaluation.console.report.sections.recommendation'),
  };
  const download = async (format: 'JSON' | 'CSV' | 'MARKDOWN') => {
    const result = await exportEvaluationReport(report.id, format);
    const blob = new Blob([result.data.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = result.data.fileName;
    anchor.click();
    URL.revokeObjectURL(url);
    message.success(t('evaluation.console.report.exported', { format }));
  };

  return (
    <Card
      className="evals-panel"
      title={
        <Space>
          {t('evaluation.console.report.title')}
          <VerdictTag verdict={report.verdict} />
        </Space>
      }
      extra={
        <Space>
          <Button disabled={!report.id} icon={<DownloadOutlined />} onClick={() => download('JSON')}>JSON</Button>
          <Button disabled={!report.id} icon={<DownloadOutlined />} onClick={() => download('CSV')}>CSV</Button>
          <Button disabled={!report.id} icon={<DownloadOutlined />} onClick={() => download('MARKDOWN')}>Markdown</Button>
        </Space>
      }
    >
      <div className="evals-report-summary">
        {Object.entries(summaryLabels).map(([key, label]) => {
          if (key === 'recommendation') return null;
          return (
            <div key={key} className="evals-report-block">
              <h5>{label}</h5>
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 12 }}>
                {JSON.stringify(report.summary?.[key], null, 2)}
              </pre>
            </div>
          );
        })}
      </div>
      <Paragraph style={{ marginTop: 18 }}>
        <Text strong>{t('evaluation.console.report.systemRecommendation')}</Text>{' '}
        {String(report.summary?.recommendation ?? t('evaluation.console.common.notAvailable'))}
      </Paragraph>
      <Paragraph type="secondary">
        {t('evaluation.console.report.hashGenerated', {
          hash: report.reportHash,
          time: report.generatedAt || t('evaluation.console.common.notAvailable'),
        })}
      </Paragraph>
      {!compact && <MetricCards metrics={report.metrics || []} />}
    </Card>
  );
}
