import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Form,
  Input,
  Modal,
  Popconfirm,
  Progress,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableColumnsType } from 'antd';
import {
  CaretRightOutlined,
  PauseCircleOutlined,
  RedoOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  cancelEvaluationExperiment,
  retryFailedEvaluationExperiment,
  runEvaluationExperiment,
  useCreateEvaluationAnnotation,
  useEvaluationExperiment,
  useEvaluationReport,
  useEvaluationWorkItems,
} from '@/api/evaluation';
import type { EvaluationMetric, EvaluationWorkItem } from '@/types/evaluation';
import EvaluationPageHeader from './components/EvaluationPageHeader';
import EvaluationReportView from './components/EvaluationReportView';
import {
  CapabilityPill,
  MetricCards,
  StatusTag,
  SummaryFacts,
  VerdictTag,
} from './components/EvaluationPrimitives';

const { Text, Paragraph } = Typography;

export default function ExperimentDetailPage() {
  const { experimentId } = useParams();
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<string>();
  const [selectedItem, setSelectedItem] = useState<EvaluationWorkItem>();
  const [annotationOpen, setAnnotationOpen] = useState(false);
  const [annotationForm] = Form.useForm();
  const experiment = useEvaluationExperiment(experimentId);
  const results = useEvaluationWorkItems(experimentId, statusFilter);
  const terminal = ['DONE', 'PARTIAL', 'FAILED', 'CANCELLED'].includes(experiment.data?.status || '');
  const report = useEvaluationReport(experimentId, terminal);
  const annotation = useCreateEvaluationAnnotation();

  const metrics: EvaluationMetric[] = experiment.data?.metrics?.length
    ? experiment.data.metrics
    : report.data?.metrics || [];

  const run = async () => {
    await runEvaluationExperiment(String(experimentId));
    message.success(t('evaluation.console.experimentDetail.runQueued'));
    experiment.refetch();
  };
  const cancel = async () => {
    await cancelEvaluationExperiment(String(experimentId));
    message.success(t('evaluation.console.experimentDetail.cancelled'));
    experiment.refetch();
  };
  const retry = async () => {
    const response = await retryFailedEvaluationExperiment(String(experimentId));
    message.success(t('evaluation.console.experimentDetail.retryCreated'));
    window.location.assign(`/evaluation/experiments/${response.data.id}`);
  };
  const submitAnnotation = async () => {
    const values = await annotationForm.validateFields();
    await annotation.mutateAsync({
      taskId: String(experimentId),
      resultId: selectedItem?.id,
      caseId: selectedItem?.caseId,
      label: values.label,
      note: values.note,
      calibrationIncluded: values.calibrationIncluded,
    });
    message.success(t('evaluation.console.experimentDetail.annotationSaved'));
    setAnnotationOpen(false);
  };

  const columns: TableColumnsType<EvaluationWorkItem> = [
    { title: t('evaluation.console.experimentDetail.columns.case'), dataIndex: 'caseId', width: 150, ellipsis: true },
    { title: t('evaluation.console.experimentDetail.columns.target'), dataIndex: 'targetId', width: 170, ellipsis: true },
    { title: t('evaluation.console.experimentDetail.columns.repeat'), dataIndex: 'repeatNo', width: 80 },
    {
      title: t('evaluation.console.experimentDetail.columns.execution'),
      dataIndex: 'executionStatus',
      width: 120,
      render: (value: string) => <StatusTag status={value} />,
    },
    {
      title: t('evaluation.console.experimentDetail.columns.pipeline'),
      dataIndex: 'pipelineStatus',
      width: 120,
      render: (value: string) => <StatusTag status={value} />,
    },
    {
      title: t('evaluation.console.experimentDetail.columns.metrics'),
      dataIndex: 'metrics',
      width: 220,
      render: (values: EvaluationMetric[]) => (
        <Space size={[4, 4]} wrap>
          {(values || []).slice(0, 3).map((metric) => (
            <Tag key={metric.metricCode} color={metric.status === 'FAIL' ? 'error' : undefined}>
              {metric.metricCode}: {metric.value == null ? '—' : Number(metric.value).toFixed(3)}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: t('evaluation.console.experimentDetail.columns.latencyCost'),
      width: 150,
      render: (_, record) => (
        <Text type="secondary">
          {record.latencyMs || 0}ms · ${Number(record.cost || 0).toFixed(4)}
        </Text>
      ),
    },
    {
      title: '',
      width: 110,
      render: (_, record) => (
        <Button type="link" onClick={() => setSelectedItem(record)}>
          {t('evaluation.console.experimentDetail.columns.evidence')}
        </Button>
      ),
    },
  ];

  return (
    <div className="evals-page">
      <EvaluationPageHeader
        kicker="EVALS / EXPERIMENT"
        title={experiment.data?.name || t('evaluation.console.experimentDetail.titleFallback')}
        description={t('evaluation.console.experimentDetail.description')}
        status={experiment.data?.status}
        actions={
          <Space wrap>
            {experiment.data?.status === 'RUNNING' || experiment.data?.status === 'PENDING' ? (
              <Popconfirm title={t('evaluation.console.experimentDetail.cancelConfirm')} onConfirm={cancel}>
                <Button danger icon={<PauseCircleOutlined />}>{t('evaluation.console.experimentDetail.cancel')}</Button>
              </Popconfirm>
            ) : (
              <Button icon={<CaretRightOutlined />} onClick={run}>{t('evaluation.console.experimentDetail.run')}</Button>
            )}
            <Button icon={<RedoOutlined />} onClick={retry}>{t('evaluation.console.experimentDetail.retryFailed')}</Button>
            <Button icon={<ReloadOutlined />} onClick={() => {
              experiment.refetch();
              results.refetch();
              if (terminal) report.refetch();
            }}>
              {t('evaluation.console.common.refresh')}
            </Button>
          </Space>
        }
      />

      {experiment.data?.errorMessage && (
        <Alert type="error" showIcon message={t('evaluation.console.experimentDetail.errorTitle')} description={experiment.data.errorMessage} />
      )}

      <Card className="evals-panel">
        <Space style={{ marginBottom: 18 }}>
          {experiment.data?.capability && <CapabilityPill capability={experiment.data.capability} />}
          <VerdictTag verdict={experiment.data?.verdict} />
          <StatusTag status={experiment.data?.status} />
        </Space>
        <SummaryFacts
          items={[
            { label: t('evaluation.console.experimentDetail.datasetVersion'), value: experiment.data?.datasetVersionId?.slice(0, 8) || t('evaluation.console.common.notAvailable') },
            { label: t('evaluation.console.experimentDetail.mode'), value: experiment.data?.mode || t('evaluation.console.common.notAvailable') },
            { label: t('evaluation.console.experimentDetail.progress'), value: `${experiment.data?.completedItems || 0}/${experiment.data?.totalItems || 0}` },
            { label: t('evaluation.console.experimentDetail.reportHash'), value: experiment.data?.reportHash?.slice(0, 12) || t('evaluation.console.experimentDetail.notGenerated') },
            { label: t('evaluation.console.experimentDetail.baseline'), value: experiment.data?.baselineTaskId?.slice(0, 8) || t('evaluation.console.experimentDetail.notConfigured') },
            { label: t('evaluation.console.experimentDetail.retrySource'), value: experiment.data?.retryOfTaskId?.slice(0, 8) || t('evaluation.console.common.notAvailable') },
          ]}
        />
        <Progress
          style={{ marginTop: 18 }}
          percent={Math.round(
            ((experiment.data?.completedItems || 0) / (experiment.data?.totalItems || 1)) * 100,
          )}
          status={experiment.data?.status === 'FAILED' ? 'exception' : 'active'}
        />
      </Card>

      {metrics.length > 0 && (
        <Card title={t('evaluation.console.experimentDetail.metricsTitle')} className="evals-panel">
          <MetricCards metrics={metrics} />
        </Card>
      )}

      <Card
        title={t('evaluation.console.experimentDetail.evidenceTitle')}
        className="evals-panel"
        extra={
          <Select
            allowClear
            placeholder={t('evaluation.console.experimentDetail.statusFilter')}
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 170 }}
            options={['PENDING', 'SUCCESS', 'FAILED', 'SKIPPED', 'UNKNOWN'].map((value) => ({
              value,
              label: t(`evaluation.console.primitives.status.${value.toLowerCase()}`),
            }))}
          />
        }
      >
        <Table
          rowKey="id"
          size="small"
          dataSource={results.data?.records || []}
          columns={columns}
          loading={results.isLoading}
          pagination={{ pageSize: 20 }}
          scroll={{ x: 1000 }}
        />
      </Card>

      {terminal && report.data && <EvaluationReportView report={report.data} />}

      <Drawer
        width={760}
        title={t('evaluation.console.experimentDetail.caseEvidence')}
        open={!!selectedItem}
        onClose={() => setSelectedItem(undefined)}
        extra={
          <Button onClick={() => {
            setAnnotationOpen(true);
            annotationForm.setFieldsValue({ label: 'PASS', calibrationIncluded: false });
          }}>
            {t('evaluation.console.experimentDetail.manualReview')}
          </Button>
        }
      >
        <Descriptions column={2} size="small">
          <Descriptions.Item label={t('evaluation.console.experimentDetail.columns.case')}>{selectedItem?.caseId}</Descriptions.Item>
          <Descriptions.Item label={t('evaluation.console.experimentDetail.columns.target')}>{selectedItem?.targetId}</Descriptions.Item>
          <Descriptions.Item label="Trace">{selectedItem?.traceId || t('evaluation.console.common.notAvailable')}</Descriptions.Item>
          <Descriptions.Item label={t('evaluation.console.common.status')}>{selectedItem?.pipelineStatus}</Descriptions.Item>
        </Descriptions>
        {selectedItem?.errorMessage && (
          <Alert type="error" message={selectedItem.errorType} description={selectedItem.errorMessage} />
        )}
        <Paragraph style={{ marginTop: 18 }}>
          <Text strong>{t('evaluation.console.experimentDetail.output')}</Text>
        </Paragraph>
        <pre className="evals-json">{selectedItem?.outputText || '—'}</pre>
        <Paragraph>
          <Text strong>Observation / Metrics</Text>
        </Paragraph>
        <pre className="evals-json">
          {JSON.stringify({ observation: selectedItem?.observation, metrics: selectedItem?.metrics }, null, 2)}
        </pre>
      </Drawer>

      <Modal
        title={t('evaluation.console.experimentDetail.annotationTitle')}
        open={annotationOpen}
        onCancel={() => setAnnotationOpen(false)}
        onOk={submitAnnotation}
        confirmLoading={annotation.isPending}
      >
        <Form form={annotationForm} layout="vertical">
          <Form.Item name="label" label={t('evaluation.console.experimentDetail.label')} rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'PASS', label: 'PASS' },
                { value: 'FAIL', label: 'FAIL' },
                { value: 'WARN', label: 'WARN' },
                { value: 'UNKNOWN', label: 'UNKNOWN' },
              ]}
            />
          </Form.Item>
          <Form.Item name="note" label={t('evaluation.console.experimentDetail.note')}>
            <Input.TextArea rows={4} placeholder={t('evaluation.console.experimentDetail.notePlaceholder')} />
          </Form.Item>
          <Form.Item name="calibrationIncluded" label={t('evaluation.console.experimentDetail.calibrationIncluded')} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
