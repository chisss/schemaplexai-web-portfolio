import { Button, Card, Col, Empty, Progress, Row, Statistic, Tag, Typography } from 'antd';
import { ArrowRightOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BRAND_PRIMARY } from '@/theme/tokens';
import { useEvaluationOverview } from '@/api/evaluation';
import EvaluationPageHeader from './components/EvaluationPageHeader';
import EvaluationExperimentTable from './components/EvaluationExperimentTable';
import { CAPABILITY_META } from './components/capabilityMeta';
import { QueryState } from '@/components/ui';
import type { EvalCapability } from '@/types/evaluation';

const { Text, Paragraph } = Typography;

export default function EvaluationOverviewPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const overview = useEvaluationOverview();
  const data = overview.data;

  return (
    <div className="evals-page">
      <EvaluationPageHeader
        title={t('evaluation.console.overview.title')}
        description={t('evaluation.console.overview.description')}
        status={t('evaluation.console.overview.roleOnly')}
        actions={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => overview.refetch()}>
              {t('evaluation.console.common.refresh')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/evaluation/datasets')}>
              {t('evaluation.console.datasetList.create')}
            </Button>
          </>
        }
      />

      <QueryState
        status={overview.isLoading ? 'loading' : overview.isError ? 'error' : 'ready'}
        title={t('evaluation.console.overview.loadFailed')}
        description={t('evaluation.console.overview.loadFailedDescription')}
        error={overview.error}
        onRetry={() => void overview.refetch()}
      >
      <div className="evals-hero">
        <div>
          <span className="evals-hero-label">{t('evaluation.console.overview.heroLabel')}</span>
          <h3>{t('evaluation.console.overview.heroTitle')}</h3>
          <Paragraph>
            {t('evaluation.console.overview.heroDescription')}
          </Paragraph>
        </div>
        <div className="evals-hero-stats">
          <Statistic title={t('evaluation.console.overview.datasetCount')} value={data?.datasetCount || 0} />
          <Statistic title={t('evaluation.console.overview.experimentCount')} value={data?.experimentCount || 0} />
          <Statistic title={t('evaluation.console.overview.budgetSpent')} value={data?.budgetSpent || 0} prefix="$" precision={4} />
        </div>
      </div>

      <Row gutter={[16, 16]}>
        {(Object.keys(CAPABILITY_META) as EvalCapability[]).map((capability) => {
          const meta = CAPABILITY_META[capability];
          const health = data?.capabilityHealth?.[capability] || 0;
          return (
            <Col xs={24} md={12} xl={6} key={capability}>
              <Card
                className="evals-capability-card"
                hoverable
                onClick={() => navigate(`/evaluation/${capability.toLowerCase()}`)}
                role="link"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    navigate(`/evaluation/${capability.toLowerCase()}`);
                  }
                }}
              >
                <div className="evals-capability-top">
                  <Tag color={meta.tone} variant="filled">
                    {meta.short}
                  </Tag>
                  <ArrowRightOutlined />
                </div>
                <h4>{t(meta.labelKey)}</h4>
                <Paragraph>{t(meta.descriptionKey)}</Paragraph>
                <div className="evals-health-row">
                  <Text type="secondary">{t('evaluation.console.overview.healthLabel')}</Text>
                  <Text strong>{health}%</Text>
                </div>
                <Progress percent={health} showInfo={false} strokeColor={BRAND_PRIMARY} />
              </Card>
            </Col>
          );
        })}
      </Row>

      <Row gutter={[20, 20]}>
        <Col xs={24} xl={17}>
          <Card
            title={t('evaluation.console.overview.recentExperiments')}
            className="evals-panel"
            extra={
              <Button type="link" onClick={() => navigate('/evaluation/experiments')}>
                {t('evaluation.console.overview.allExperiments')}
              </Button>
            }
          >
            <EvaluationExperimentTable
              experiments={data?.recentExperiments || []}
              loading={overview.isLoading}
            />
          </Card>
        </Col>
        <Col xs={24} xl={7}>
          <Card title={t('evaluation.console.overview.degradation')} className="evals-panel">
            {data?.degradationAlerts?.length ? (
              <div className="evals-alert-list">
                {data.degradationAlerts.map((alert) => (
                  <div key={alert} className="evals-alert-row">
                    <span className="evals-alert-dot" />
                    <Text>{alert}</Text>
                  </div>
                ))}
              </div>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('evaluation.console.overview.noAlerts')} />
            )}
          </Card>
          <Card title={t('evaluation.console.overview.discipline')} className="evals-panel evals-discipline-card">
            <Paragraph>{t('evaluation.console.overview.disciplineDataset')}</Paragraph>
            <Paragraph>{t('evaluation.console.overview.disciplineBudget')}</Paragraph>
            <Paragraph>{t('evaluation.console.overview.disciplineAgent')}</Paragraph>
          </Card>
        </Col>
      </Row>
      </QueryState>
    </div>
  );
}
