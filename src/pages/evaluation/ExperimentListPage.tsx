import { useState } from 'react';
import { Button, Card, Select, Tag } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useEvaluationExperiments } from '@/api/evaluation';
import EvaluationPageHeader from './components/EvaluationPageHeader';
import EvaluationExperimentTable from './components/EvaluationExperimentTable';
import { FilterBar, QueryState } from '@/components/ui';

export default function ExperimentListPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [capability, setCapability] = useState<string>();
  const [status, setStatus] = useState<string>();
  const query = useEvaluationExperiments({ page: 1, size: 100, capability, status });

  return (
    <div className="evals-page">
      <EvaluationPageHeader
        kicker="EVALS / EXPERIMENTS"
        title={t('evaluation.console.experimentList.title')}
        description={t('evaluation.console.experimentList.description')}
        actions={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => query.refetch()}>
              {t('evaluation.console.common.refresh')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/evaluation/model')}>
              {t('evaluation.console.experimentList.create')}
            </Button>
          </>
        }
      />
      <Card className="evals-panel">
        <FilterBar
          className="mb-4"
          actions={<Tag>{t('evaluation.console.experimentList.count', { count: query.data?.total || 0 })}</Tag>}
        >
          <Select
            allowClear
            placeholder={t('evaluation.console.experimentList.capabilityPlaceholder')}
            value={capability}
            onChange={setCapability}
            options={[
              { value: 'MODEL', label: t('evaluation.console.capability.model.label') },
              { value: 'AGENT', label: t('evaluation.console.capability.agent.label') },
              { value: 'SEMANTIC', label: t('evaluation.console.capability.semantic.label') },
              { value: 'RAG', label: t('evaluation.console.capability.rag.label') },
            ]}
          />
          <Select
            allowClear
            placeholder={t('evaluation.console.experimentList.statusPlaceholder')}
            value={status}
            onChange={setStatus}
            options={['PENDING', 'RUNNING', 'DONE', 'PARTIAL', 'FAILED', 'CANCELLED'].map((value) => ({
              value,
              label: t(`evaluation.console.primitives.status.${value.toLowerCase()}`),
            }))}
          />
        </FilterBar>
        <QueryState
          status={query.isLoading ? 'loading' : query.isError ? 'error' : (query.data?.records?.length ?? 0) ? 'ready' : 'empty'}
          title={t('evaluation.console.experimentList.emptyTitle')}
          description={query.isError
            ? t('evaluation.console.experimentList.loadFailed')
            : t('evaluation.console.experimentList.emptyDescription')}
          error={query.error}
          onRetry={() => void query.refetch()}
        >
        <EvaluationExperimentTable
          experiments={query.data?.records || []}
          loading={query.isLoading}
        />
        </QueryState>
      </Card>
    </div>
  );
}
