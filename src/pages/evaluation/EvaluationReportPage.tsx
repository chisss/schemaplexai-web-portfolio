import { Button } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import { useEvaluationExperiment, useEvaluationReport } from '@/api/evaluation';
import EvaluationPageHeader from './components/EvaluationPageHeader';
import EvaluationReportView from './components/EvaluationReportView';
import { Empty, Spin } from 'antd';
import { useTranslation } from 'react-i18next';

export default function EvaluationReportPage() {
  const { experimentId } = useParams();
  const { t } = useTranslation();
  const experiment = useEvaluationExperiment(experimentId);
  const report = useEvaluationReport(experimentId, !!experiment.data);

  if (report.isLoading) return <Spin fullscreen />;
  return (
    <div className="evals-page">
      <EvaluationPageHeader
        kicker="EVALS / REPORT"
        title={t('evaluation.console.report.titleWithExperiment', { name: experiment.data?.name || experimentId })}
        description={t('evaluation.console.report.description')}
        status={report.data?.verdict}
        actions={<Button icon={<ReloadOutlined />} onClick={() => report.refetch()}>{t('evaluation.console.common.refresh')}</Button>}
      />
      {report.data ? (
        <EvaluationReportView report={report.data} />
      ) : (
        <Empty description={t('evaluation.console.report.notAvailable')} />
      )}
    </div>
  );
}
