import { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { EyeOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  useCreateEvaluationDataset,
  useEvaluationDatasets,
} from '@/api/evaluation';
import { formatDateTime } from '@/utils/date';
import { FilterBar, QueryState, ResponsiveTable } from '@/components/ui';
import type { EvalCapability, EvalDataset, EvalDatasetCreateDTO } from '@/types/evaluation';
import EvaluationPageHeader from './components/EvaluationPageHeader';
import { CapabilityPill } from './components/EvaluationPrimitives';

const { Text } = Typography;

export default function EvaluationDatasetListPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [keyword, setKeyword] = useState('');
  const [capability, setCapability] = useState<EvalCapability>();
  const [createOpen, setCreateOpen] = useState(false);
  const [form] = Form.useForm<EvalDatasetCreateDTO>();
  const query = useEvaluationDatasets({ page: 1, size: 100, keyword: keyword || undefined });
  const createMutation = useCreateEvaluationDataset();

  const records = useMemo(
    () =>
      (query.data?.records || []).filter(
        (item) => !capability || (item.capability || 'MODEL') === capability,
      ),
    [capability, query.data?.records],
  );

  const columns: TableColumnsType<EvalDataset> = [
    {
      title: t('evaluation.console.datasetList.columns.dataset'),
      dataIndex: 'name',
      key: 'name',
      render: (value: string, record) => (
        <div>
          <Text strong>{value}</Text>
          <div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.description || t('evaluation.console.datasetList.noDescription')}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: t('evaluation.console.datasetList.columns.capability'),
      dataIndex: 'capability',
      width: 130,
      render: (value: EvalCapability) => <CapabilityPill capability={value || 'MODEL'} />,
    },
    {
      title: t('evaluation.console.datasetList.columns.status'),
      dataIndex: 'status',
      width: 120,
      render: (value: string) => <Tag color={value === 'PUBLISHED' ? 'success' : 'default'}>{value || 'DRAFT'}</Tag>,
    },
    {
      title: t('evaluation.console.datasetList.columns.items'),
      dataIndex: 'itemCount',
      width: 90,
      render: (value: number) => t('evaluation.console.datasetList.cases', { count: value || 0 }),
    },
    {
      title: t('evaluation.console.datasetList.columns.currentVersion'),
      dataIndex: 'currentVersionId',
      width: 130,
      render: (value: string) => (value ? <Text code>{value.slice(0, 8)}</Text> : t('evaluation.console.datasetList.unpublished')),
    },
    {
      title: t('evaluation.console.datasetList.columns.lastUsed'),
      dataIndex: 'lastUsedAt',
      width: 170,
      render: (value: string) => (value ? formatDateTime(value) : '—'),
    },
    {
      title: '',
      width: 80,
      render: (_, record) => (
        <Button
          type="text"
          icon={<EyeOutlined />}
          aria-label={t('evaluation.console.datasetList.viewDetails')}
          title={t('evaluation.console.datasetList.viewDetails')}
          onClick={() => navigate(`/evaluation/datasets/${record.id}`)}
        />
      ),
    },
  ];

  const handleCreate = async () => {
    const values = await form.validateFields();
    const result = await createMutation.mutateAsync(values);
    message.success(t('evaluation.console.datasetList.created'));
    setCreateOpen(false);
    form.resetFields();
    navigate(`/evaluation/datasets/${result.data.id}`);
  };

  return (
    <div className="evals-page">
      <EvaluationPageHeader
        kicker="EVALS / DATASETS"
        title={t('evaluation.console.datasetList.title')}
        description={t('evaluation.console.datasetList.description')}
        actions={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
            {t('evaluation.console.datasetList.create')}
          </Button>
        }
      />

      <Card className="evals-panel">
        <FilterBar
          className="mb-4"
          actions={<Tag>{t('evaluation.console.datasetList.count', { count: records.length })}</Tag>}
        >
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder={t('evaluation.console.datasetList.searchPlaceholder')}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
          <Select
            allowClear
            placeholder={t('evaluation.console.datasetList.capabilityFilter')}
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
          status={query.isLoading ? 'loading' : query.isError ? 'error' : records.length ? 'ready' : 'empty'}
          title={t('evaluation.console.datasetList.emptyTitle')}
          description={query.isError
            ? t('evaluation.console.datasetList.loadFailed')
            : t('evaluation.console.datasetList.emptyDescription')}
          error={query.error}
          onRetry={() => void query.refetch()}
        >
        <ResponsiveTable
          rowKey="id"
          dataSource={records}
          columns={columns}
          loading={query.isLoading}
          pagination={{ pageSize: 20 }}
          onRow={(record) => ({
            onDoubleClick: () => navigate(`/evaluation/datasets/${record.id}`),
          })}
        />
        </QueryState>
      </Card>

      <Modal
        title={t('evaluation.console.datasetList.createTitle')}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={handleCreate}
        confirmLoading={createMutation.isPending}
        okText={t('evaluation.console.datasetList.createAction')}
      >
        <Form form={form} layout="vertical" initialValues={{ capability: 'MODEL', passScoreThreshold: 80 }}>
          <Form.Item name="name" label={t('evaluation.console.datasetList.name')} rules={[{ required: true }]}>
            <Input placeholder={t('evaluation.console.datasetList.namePlaceholder')} />
          </Form.Item>
          <Form.Item name="capability" label={t('evaluation.console.datasetList.capability')} rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'MODEL', label: t('evaluation.console.capability.model.label') },
                { value: 'AGENT', label: t('evaluation.console.capability.agent.label') },
                { value: 'SEMANTIC', label: t('evaluation.console.capability.semantic.label') },
                { value: 'RAG', label: t('evaluation.console.capability.rag.label') },
              ]}
            />
          </Form.Item>
          <Form.Item name="description" label={t('evaluation.console.datasetList.descriptionLabel')}>
            <Input.TextArea rows={3} placeholder={t('evaluation.console.datasetList.descriptionPlaceholder')} />
          </Form.Item>
          <Form.Item name="passScoreThreshold" label={t('evaluation.console.datasetList.threshold')}>
            <InputNumber min={0} max={100} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
