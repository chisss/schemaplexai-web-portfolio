import { Button, Progress, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { EyeOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { formatDateTime } from '@/utils/date';
import type { EvalCapability, EvaluationExperimentSummary } from '@/types/evaluation';
import { useTranslation } from 'react-i18next';
import {
  CapabilityPill,
  StatusTag,
  VerdictTag,
} from './EvaluationPrimitives';

const { Text } = Typography;

interface EvaluationExperimentTableProps {
  experiments: EvaluationExperimentSummary[];
  loading?: boolean;
  capability?: EvalCapability;
}

export default function EvaluationExperimentTable({
  experiments,
  loading,
  capability,
}: EvaluationExperimentTableProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const columns: TableColumnsType<EvaluationExperimentSummary> = [
    {
      title: t('evaluation.console.experimentTable.experiment'),
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record) => (
        <div>
          <Text strong>{name}</Text>
          <div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.datasetName || record.datasetId} · v{record.datasetVersionId?.slice(0, 8)}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: t('evaluation.console.experimentTable.capability'),
      dataIndex: 'capability',
      width: 130,
      render: (value: EvalCapability) => <CapabilityPill capability={value || capability || 'MODEL'} />,
    },
    {
      title: t('evaluation.console.experimentTable.verdict'),
      dataIndex: 'verdict',
      width: 110,
      render: (value: string) => <VerdictTag verdict={value} />,
    },
    {
      title: t('evaluation.console.experimentTable.runStatus'),
      dataIndex: 'status',
      width: 120,
      render: (value: string) => <StatusTag status={value} />,
    },
    {
      title: t('evaluation.console.experimentTable.progress'),
      dataIndex: 'progress',
      width: 170,
      render: (value: number, record) => (
        <div>
          <Progress percent={Math.round(value || 0)} size="small" />
          <Text type="secondary">
            {record.completedItems || 0}/{record.totalItems || 0}
          </Text>
        </div>
      ),
    },
    {
      title: t('evaluation.console.experimentTable.createdAt'),
      dataIndex: 'createdAt',
      width: 170,
      render: (value: string) => (value ? formatDateTime(value) : '—'),
    },
    {
      title: '',
      key: 'action',
      width: 80,
      render: (_, record) => (
        <Button
          type="text"
          icon={<EyeOutlined />}
          onClick={() => navigate(`/evaluation/experiments/${record.id}`)}
        />
      ),
    },
  ];
  return (
    <Table
      rowKey="id"
      loading={loading}
      dataSource={experiments}
      columns={columns}
      pagination={false}
      scroll={{ x: 900 }}
    />
  );
}
