import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
  message,
} from 'antd';
import { PlayCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAiModels } from '@/api/system';
import { useAllAgents } from '@/api/agent';
import {
  useCreateEvaluationExperiment,
  useEvaluationDatasetVersions,
  useEvaluationDatasets,
  useEvaluationExperiments,
  usePreflightEvaluationExperiment,
} from '@/api/evaluation';
import type {
  EvalCapability,
  EvaluationExperimentRequest,
  EvaluationPreflight,
} from '@/types/evaluation';
import EvaluationPageHeader from './EvaluationPageHeader';
import EvaluationExperimentTable from './EvaluationExperimentTable';
import { CAPABILITY_META } from './capabilityMeta';
import { QueryState } from '@/components/ui';

const { Text, Paragraph } = Typography;

interface CapabilityExperimentPageProps {
  capability: EvalCapability;
}

export default function CapabilityExperimentPage({
  capability,
}: CapabilityExperimentPageProps) {
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [datasetVersionSearch, setDatasetVersionSearch] = useState<string>();
  const [preflight, setPreflight] = useState<EvaluationPreflight>();
  const meta = CAPABILITY_META[capability];
  const datasets = useEvaluationDatasets({ page: 1, size: 100 });
  const versions = useEvaluationDatasetVersions(datasetVersionSearch);
  const experiments = useEvaluationExperiments({ page: 1, size: 20, capability });
  const aiModels = useAiModels();
  const agents = useAllAgents();
  const preflightMutation = usePreflightEvaluationExperiment();
  const createMutation = useCreateEvaluationExperiment();

  const datasetOptions = useMemo(
    () =>
      (datasets.data?.records || [])
        .filter((item) => (item.capability || 'MODEL') === capability)
        .map((item) => ({
          value: item.id,
          label: `${item.name} · ${item.status || 'DRAFT'}`,
        })),
    [capability, datasets.data?.records],
  );
  const versionOptions = useMemo(
    () =>
      (versions.data?.records || [])
        .filter((item) => item.status === 'PUBLISHED' && item.capability === capability)
        .map((item) => ({
          value: item.id,
          label: `v${item.versionNo} · ${item.itemCount} cases${item.golden ? ' · GOLDEN' : ''}`,
        })),
    [capability, versions.data?.records],
  );
  const targetOptions = useMemo(() => {
    if (capability === 'MODEL') {
      return (aiModels.data || []).map((item) => ({
        value: item.id,
        label: `${item.name} · ${item.provider || ''}`,
      }));
    }
    if (capability === 'AGENT') {
      return (agents.data || []).map((item) => ({ value: item.id, label: item.name }));
    }
    return [];
  }, [agents.data, aiModels.data, capability]);

  const buildRequest = (values: Record<string, unknown>): EvaluationExperimentRequest => ({
    name:
      (values.name as string) ||
      `${t(meta.labelKey)} · ${new Date().toLocaleString()}`,
    capability,
    datasetVersionId: values.datasetVersionId as string,
    targetIds: (values.targetIds as string[]) || [],
    mode: (values.mode as 'REPLAY' | 'RERUN') || 'RERUN',
    baselineTaskId: values.baselineTaskId as string | undefined,
    repeat: Number(values.repeat || 1),
    concurrency: Number(values.concurrency || 2),
    judgeModelIds: (values.judgeModelIds as string[]) || [],
    budgetLimit: values.budgetLimit == null ? undefined : Number(values.budgetLimit),
    runnerConfig: {
      sandboxFixtureEnabled: Boolean(values.sandboxFixtureEnabled),
      sourceId: values.sourceId,
      k: values.retrievalK,
      maxRows: values.maxRows,
      timeoutSeconds: values.timeoutSeconds,
      estimatedCostPerItem: values.estimatedCostPerItem,
    },
  });

  const handlePreflight = async () => {
    const values = await form.validateFields();
    const result = await preflightMutation.mutateAsync(buildRequest(values));
    setPreflight(result.data);
    message.success(t('evaluation.console.capabilityExperiment.preflightSuccess'));
  };

  const handleCreate = async () => {
    const values = await form.validateFields();
    const request = buildRequest(values);
    const fresh = (await preflightMutation.mutateAsync(request)).data;
    if (!preflight || preflight.configHash !== fresh.configHash) {
      setPreflight(fresh);
      message.warning(t('evaluation.console.capabilityExperiment.configChanged'));
      return;
    }
    if (fresh.budgetExceeded) {
      message.warning(t('evaluation.console.capabilityExperiment.budgetWarning'));
    }
    const result = await createMutation.mutateAsync(request);
    message.success(t('evaluation.console.capabilityExperiment.created'));
    navigate(`/evaluation/experiments/${result.data.id}`);
  };

  const targetPlaceholder =
    capability === 'SEMANTIC'
      ? t('evaluation.console.capabilityExperiment.semanticTargetPlaceholder')
      : capability === 'RAG'
        ? t('evaluation.console.capabilityExperiment.ragTargetPlaceholder')
        : t('evaluation.console.capabilityExperiment.targetPlaceholder');

  return (
    <div className="evals-page">
      <EvaluationPageHeader
        kicker={`EVALS / ${meta.short}`}
        title={t(meta.labelKey)}
        description={t(meta.descriptionKey)}
        actions={
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              datasets.refetch();
              experiments.refetch();
            }}
          >
            {t('evaluation.console.common.refresh')}
          </Button>
        }
      />

      <Row gutter={[20, 20]}>
        <Col xs={24} xl={10}>
          <Card title={t('evaluation.console.capabilityExperiment.createTitle')} className="evals-panel">
            <Form
              form={form}
              layout="vertical"
              onValuesChange={() => setPreflight(undefined)}
              initialValues={{
                repeat: 1,
                concurrency: 2,
                mode: 'RERUN',
                retrievalK: 5,
                maxRows: 5000,
                timeoutSeconds: 30,
                targetIds: capability === 'RAG' ? ['CURRENT_RAG'] : [],
              }}
            >
              <Form.Item name="name" label={t('evaluation.console.capabilityExperiment.nameLabel')}>
                <Input placeholder={t('evaluation.console.capabilityExperiment.namePlaceholder', { capability: t(meta.labelKey) })} />
              </Form.Item>
              <Form.Item
                name="datasetId"
                label={t('evaluation.console.capabilityExperiment.dataset')}
                rules={[{ required: true, message: t('evaluation.console.capabilityExperiment.datasetRequired') }]}
              >
                <Select
                  placeholder={t('evaluation.console.capabilityExperiment.datasetPlaceholder')}
                  options={datasetOptions}
                  showSearch
                  optionFilterProp="label"
                  onChange={(value) => {
                    setDatasetVersionSearch(value);
                    form.setFieldValue('datasetVersionId', undefined);
                  }}
                />
              </Form.Item>
              <Form.Item
                name="datasetVersionId"
                label={t('evaluation.console.capabilityExperiment.version')}
                rules={[{ required: true, message: t('evaluation.console.capabilityExperiment.versionRequired') }]}
                extra={t('evaluation.console.capabilityExperiment.versionExtra')}
              >
                <Select
                  placeholder={t('evaluation.console.capabilityExperiment.versionPlaceholder')}
                  options={versionOptions}
                  loading={versions.isLoading}
                />
              </Form.Item>
              <Form.Item
                name="targetIds"
                label={capability === 'SEMANTIC'
                  ? t('evaluation.console.capabilityExperiment.semanticVersion')
                  : capability === 'RAG'
                    ? t('evaluation.console.capabilityExperiment.projectScope')
                    : t('evaluation.console.capabilityExperiment.target')}
                rules={[{ required: true, message: t('evaluation.console.capabilityExperiment.targetRequired') }]}
              >
                <Select
                  mode="tags"
                  tokenSeparators={[',', '\n']}
                  placeholder={targetPlaceholder}
                  options={targetOptions}
                  maxTagCount="responsive"
                />
              </Form.Item>
              {capability === 'AGENT' && (
                <>
                  <Form.Item name="mode" label={t('evaluation.console.capabilityExperiment.executionMode')}>
                    <Select
                      options={[
                        { value: 'REPLAY', label: t('evaluation.console.capabilityExperiment.replay') },
                        { value: 'RERUN', label: t('evaluation.console.capabilityExperiment.rerun') },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item
                    name="sandboxFixtureEnabled"
                    label={t('evaluation.console.capabilityExperiment.sandboxFixture')}
                    valuePropName="checked"
                    extra={t('evaluation.console.capabilityExperiment.sandboxHint')}
                  >
                    <Switch />
                  </Form.Item>
                </>
              )}
              {capability === 'SEMANTIC' && (
                <Form.Item
                  name="sourceId"
                  label={t('evaluation.console.capabilityExperiment.sourceId')}
                  rules={[{ required: true, message: t('evaluation.console.capabilityExperiment.sourceRequired') }]}
                >
                  <Input placeholder={t('evaluation.console.capabilityExperiment.sourcePlaceholder')} />
                </Form.Item>
              )}
              {capability === 'RAG' && (
                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item name="retrievalK" label={t('evaluation.console.capabilityExperiment.recallK')}>
                      <InputNumber min={1} max={50} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="estimatedCostPerItem" label={t('evaluation.console.capabilityExperiment.estimatedCostPerItem')}>
                      <InputNumber min={0} precision={4} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>
              )}
              {(capability === 'MODEL' || capability === 'AGENT') && (
                <Form.Item name="judgeModelIds" label={t('evaluation.console.capabilityExperiment.judgeModels')}>
                  <Select
                    mode="multiple"
                    allowClear
                    options={(aiModels.data || []).map((item) => ({
                      value: item.id,
                      label: item.name,
                    }))}
                  />
                </Form.Item>
              )}
              <Row gutter={12}>
                <Col span={8}>
                  <Form.Item name="repeat" label={t('evaluation.console.capabilityExperiment.repeat')}>
                    <InputNumber min={1} max={20} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="concurrency" label={t('evaluation.console.capabilityExperiment.concurrency')}>
                    <InputNumber min={1} max={8} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="budgetLimit" label={t('evaluation.console.capabilityExperiment.budget')}>
                    <InputNumber min={0} precision={4} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="baselineTaskId" label={t('evaluation.console.capabilityExperiment.baseline')}>
                <Input placeholder={t('evaluation.console.capabilityExperiment.baselinePlaceholder')} />
              </Form.Item>
              <Space>
                <Button onClick={handlePreflight} loading={preflightMutation.isPending}>
                  {t('evaluation.console.capabilityExperiment.preflightAction')}
                </Button>
                <Button
                  type="primary"
                  icon={<PlayCircleOutlined />}
                  onClick={handleCreate}
                  loading={createMutation.isPending}
                >
                  {t('evaluation.console.capabilityExperiment.createAction')}
                </Button>
              </Space>
            </Form>
          </Card>
        </Col>
        <Col xs={24} xl={14}>
          <Card title={t('evaluation.console.capabilityExperiment.preflightTitle')} className="evals-panel">
            {!preflight ? (
              <div className="evals-empty-panel">
                <Paragraph>{t('evaluation.console.capabilityExperiment.preflightEmptyTitle')}</Paragraph>
                <Text type="secondary">{t('evaluation.console.capabilityExperiment.preflightEmptyHint')}</Text>
              </div>
            ) : (
              <Space direction="vertical" size={16} style={{ width: '100%' }}>
                {preflight.budgetExceeded && (
                  <Alert
                    type="warning"
                    showIcon
                    message={t('evaluation.console.capabilityExperiment.budgetExceeded')}
                    description={t('evaluation.console.capabilityExperiment.budgetExceededHint')}
                  />
                )}
                {preflight.productionSideEffect && (
                  <Alert
                    type="error"
                    showIcon
                    message={t('evaluation.console.capabilityExperiment.sideEffect')}
                    description={t('evaluation.console.capabilityExperiment.sideEffectHint')}
                  />
                )}
                <Descriptions column={2} bordered size="small">
                  <Descriptions.Item label={t('evaluation.console.capabilityExperiment.cases')}>{preflight.caseCount}</Descriptions.Item>
                  <Descriptions.Item label={t('evaluation.console.capabilityExperiment.targets')}>{preflight.targetCount}</Descriptions.Item>
                  <Descriptions.Item label={t('evaluation.console.capabilityExperiment.repeatShort')}>{preflight.repeat}</Descriptions.Item>
                  <Descriptions.Item label={t('evaluation.console.capabilityExperiment.workItems')}>{preflight.workItemCount}</Descriptions.Item>
                  <Descriptions.Item label={t('evaluation.console.capabilityExperiment.estimatedTokens')}>
                    {preflight.estimatedTokens.toLocaleString()}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('evaluation.console.capabilityExperiment.estimatedCost')}>
                    ${Number(preflight.estimatedCost || 0).toFixed(4)}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('evaluation.console.capabilityExperiment.configHash')} span={2}>
                    <Text code>{preflight.configHash?.slice(0, 20)}…</Text>
                  </Descriptions.Item>
                </Descriptions>
                <Space wrap>
                  {(preflight.warnings || []).map((warning) => (
                    <Tag color="gold" key={warning}>
                      {warning}
                    </Tag>
                  ))}
                </Space>
              </Space>
            )}
          </Card>
        </Col>
      </Row>

      <Card
        title={t('evaluation.console.capabilityExperiment.recentTitle', { capability: t(meta.labelKey) })}
        className="evals-panel"
        extra={
          <Button type="link" onClick={() => navigate('/evaluation/experiments')}>
            {t('evaluation.console.common.viewAll')}
          </Button>
        }
      >
        <QueryState
          status={experiments.isLoading ? 'loading' : experiments.isError ? 'error' : (experiments.data?.records?.length ?? 0) ? 'ready' : 'empty'}
          title={t('evaluation.console.experimentList.emptyTitle')}
          description={experiments.isError
            ? t('evaluation.console.experimentList.loadFailed')
            : t('evaluation.console.experimentList.emptyDescription')}
          error={experiments.error}
          onRetry={() => void experiments.refetch()}
        >
          <EvaluationExperimentTable
            experiments={experiments.data?.records || []}
            loading={experiments.isLoading}
            capability={capability}
          />
        </QueryState>
      </Card>
    </div>
  );
}
