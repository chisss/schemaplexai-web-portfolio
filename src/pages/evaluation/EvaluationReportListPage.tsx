import { useState } from 'react';
import { Button, Select, Tag, Typography } from 'antd';
import { FileSearchOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useEvaluationExperiments } from '@/api/evaluation';
import { ActionButtons, FilterBar, QueryState, ResponsiveTable } from '@/components/ui';
import { formatDateTime } from '@/utils/date';
import EvaluationPageHeader from './components/EvaluationPageHeader';
import { CapabilityPill, VerdictTag } from './components/EvaluationPrimitives';
import type { EvaluationExperimentSummary } from '@/types/evaluation';

const TERMINAL_STATUSES = new Set(['DONE', 'PARTIAL', 'FAILED', 'CANCELLED']);

/** 报告列表只展示已生成的测评报告，与实验运行记录保持不同任务语义。 */
export default function EvaluationReportListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [capability, setCapability] = useState<string>();
  const query = useEvaluationExperiments({ page: 1, size: 100, capability });
  const reports = (query.data?.records ?? []).filter((item) => TERMINAL_STATUSES.has(item.status));

  return (
    <div className="evals-page">
      <EvaluationPageHeader
        kicker={t('evaluation.console.report.controlPlaneKicker')}
        title={t('evaluation.console.report.listTitle')}
        description={t('evaluation.console.report.listDescription')}
        actions={(
          <Button icon={<ReloadOutlined />} onClick={() => void query.refetch()}>
            {t('evaluation.console.common.refresh')}
          </Button>
        )}
      />
      <FilterBar actions={<Tag>{t('evaluation.console.report.count', { count: reports.length })}</Tag>}>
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
      </FilterBar>
      <QueryState
        status={query.isLoading ? 'loading' : query.isError ? 'error' : reports.length ? 'ready' : 'empty'}
        title={t('evaluation.console.report.emptyTitle')}
        description={query.isError ? t('evaluation.console.report.loadFailed') : t('evaluation.console.report.emptyDescription')}
        error={query.error}
        onRetry={() => void query.refetch()}
        lastUpdated={query.dataUpdatedAt ? formatDateTime(new Date(query.dataUpdatedAt).toISOString()) : undefined}
      >
        <ResponsiveTable<EvaluationExperimentSummary>
          rowKey="id"
          loading={query.isLoading}
          dataSource={reports}
          pagination={false}
          columns={[
            {
              title: t('evaluation.console.report.reportName'),
              dataIndex: 'name',
              render: (value: string, record) => (
                <div>
                  <Typography.Text strong>{value}</Typography.Text>
                  <div>
                    <Typography.Text type="secondary">
                      {record.datasetName || record.datasetId}
                    </Typography.Text>
                  </div>
                </div>
              ),
            },
            {
              title: t('evaluation.console.report.capability'),
              dataIndex: 'capability',
              width: 140,
              render: (value: EvaluationExperimentSummary['capability']) => <CapabilityPill capability={value} />,
            },
            {
              title: t('evaluation.console.report.verdict'),
              dataIndex: 'verdict',
              width: 120,
              render: (value: string) => <VerdictTag verdict={value} />,
            },
            {
              title: t('evaluation.console.report.sampleSize'),
              dataIndex: 'totalItems',
              width: 120,
              render: (value: number) => value ?? '—',
            },
            {
              title: t('evaluation.console.report.generatedAt'),
              dataIndex: 'completedAt',
              width: 180,
              render: (value: string) => value ? formatDateTime(value) : '—',
            },
            {
              title: t('evaluation.console.report.actions'),
              width: 120,
              fixed: 'right',
              render: (_, record) => (
                <ActionButtons
                  items={[{
                    key: 'view-report',
                    label: t('evaluation.console.report.viewReport'),
                    icon: <FileSearchOutlined />,
                    onClick: () => navigate(`/evaluation/reports/${record.id}`),
                  }]}
                />
              ),
            },
          ]}
        />
      </QueryState>
    </div>
  );
}
