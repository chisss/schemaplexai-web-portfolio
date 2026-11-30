import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import {
  CheckCircleOutlined,
  CloudServerOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import { useTenants } from '@/api/system';
import {
  simulateSandboxPolicy,
  validateSandboxPolicy,
  useCreateSandboxReview,
  usePublishSandboxPolicy,
  useSandboxReviews,
  useSandboxPolicy,
  useSandboxRevisions,
  useSandboxRuntimeStatus,
  useSaveSandboxDraft,
} from '@/api/sandboxPolicy';
import { useAuthStore } from '@/store/useAuthStore';
import type { Tenant } from '@/types/system';
import type {
  SandboxPolicyDocument,
  SandboxPolicyRevision,
  SandboxPolicyScope,
  SandboxPolicySimulation,
  SandboxPolicySimulationRequest,
} from '@/types/sandboxPolicy';
import { formatDateTime } from '@/utils/date';

const { Paragraph, Text, Title } = Typography;
const { TextArea } = Input;

const commandOptions = [
  'ls', 'cat', 'head', 'tail', 'grep', 'wc', 'sort', 'uniq', 'diff',
  'echo', 'pwd', 'date', 'whoami', 'git', 'npm', 'pnpm', 'node',
].map((value) => ({ value, label: value }));

const surfaceOptions = [
  { value: 'CLOUD', label: 'CLOUD' },
  { value: 'MACOS', label: 'macOS' },
  { value: 'WINDOWS', label: 'Windows' },
];

export default function SandboxPolicy() {
  const { message } = App.useApp();
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const scopeTenantId = searchParams.get('tenantId') || undefined;
  const [publishOpen, setPublishOpen] = useState(false);
  const [simulation, setSimulation] = useState<SandboxPolicySimulation | null>(null);
  const [form] = Form.useForm<SandboxPolicyDocument>();
  const [publishForm] = Form.useForm<{
    reviewId: string;
    reviewComment?: string;
    changeReason: string;
  }>();
  const [simulationForm] = Form.useForm<SandboxPolicySimulationRequest>();
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const tenantsQuery = useTenants({ page: 1, size: 200 });
  const policyQuery = useSandboxPolicy(scopeTenantId);
  const revisionsQuery = useSandboxRevisions(scopeTenantId);
  const runtimeQuery = useSandboxRuntimeStatus(scopeTenantId);
  const reviewsQuery = useSandboxReviews(scopeTenantId);
  const saveDraftMutation = useSaveSandboxDraft(scopeTenantId);
  const publishMutation = usePublishSandboxPolicy(scopeTenantId);
  const reviewMutation = useCreateSandboxReview(scopeTenantId);
  const executionKindOptions = useMemo(
    () => [
      {
        value: 'STRUCTURED_TOOL',
        label: t('system.sandboxPolicy.executionKinds.structuredTool'),
      },
      {
        value: 'OS_PROCESS',
        label: t('system.sandboxPolicy.executionKinds.osProcess'),
      },
      { value: 'WASM', label: 'WASM' },
    ],
    [t],
  );

  const isGlobal = !scopeTenantId;
  const canEdit = hasPermission(
    isGlobal ? 'system:sandbox:global:manage' : 'system:sandbox:edit',
  );
  const canPublish = hasPermission(
    isGlobal ? 'system:sandbox:global:manage' : 'system:sandbox:publish',
  );

  useEffect(() => {
    if (policyQuery.data?.draft) {
      form.setFieldsValue(policyQuery.data.draft);
    }
  }, [form, policyQuery.data?.draft]);

  const tenantOptions = useMemo(
    () => (tenantsQuery.data?.records || []).map((tenant: Tenant) => ({
      value: tenant.id,
      label: `${tenant.name || tenant.id} (${tenant.id})`,
    })),
    [tenantsQuery.data?.records],
  );
  const reviewOptions = useMemo(
    () => (reviewsQuery.data || [])
      .filter((review) => review.status === 'APPROVED'
        && review.draftVersion === policyQuery.data?.draftVersion
        && new Date(review.expiresAt).getTime() > Date.now())
      .map((review) => ({
        value: review.id,
        label: `${review.reviewerName || review.reviewerId} · v${review.draftVersion} · ${review.documentDigest.slice(0, 18)}…`,
      })),
    [policyQuery.data?.draftVersion, reviewsQuery.data],
  );

  const switchScope = (tenantId?: string) => {
    if (tenantId) {
      setSearchParams({ tenantId });
    } else {
      setSearchParams({});
    }
  };

  const saveDraft = async () => {
    try {
      const document = await form.validateFields();
      await saveDraftMutation.mutateAsync({
        baseVersion: policyQuery.data?.draftVersion || 0,
        document,
        changeReason: t('system.sandboxPolicy.changeReason'),
      });
      await policyQuery.refetch();
      message.success(t('system.sandboxPolicy.messages.draftSaved'));
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    }
  };

  const validateDraft = async () => {
    try {
      const document = await form.validateFields();
      await validateSandboxPolicy(document);
      message.success(t('system.sandboxPolicy.messages.validationPassed'));
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    }
  };

  const publish = async () => {
    const values = await publishForm.validateFields();
    try {
      await publishMutation.mutateAsync({
        baseVersion: policyQuery.data?.draftVersion || 0,
        reviewId: values.reviewId,
        changeReason: values.changeReason,
      });
      await Promise.all([
        policyQuery.refetch(),
        revisionsQuery.refetch(),
        runtimeQuery.refetch(),
        reviewsQuery.refetch(),
      ]);
      setPublishOpen(false);
      publishForm.resetFields();
      message.success(t('system.sandboxPolicy.messages.published'));
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    }
  };

  const reviewCurrentDraft = async () => {
    try {
      const comment = publishForm.getFieldValue('reviewComment');
      await reviewMutation.mutateAsync({
        baseVersion: policyQuery.data?.draftVersion || 0,
        comment,
      });
      await reviewsQuery.refetch();
      message.success(t('system.sandboxPolicy.messages.reviewRegistered'));
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    }
  };

  const runSimulation = async () => {
    const values = await simulationForm.validateFields();
    const result = await simulateSandboxPolicy({
      ...values,
      tenantId: scopeTenantId,
    });
    setSimulation(result.data);
  };

  const revisionColumns: TableColumnsType<SandboxPolicyScope> = [
    {
      title: t('system.sandboxPolicy.columns.revision'),
      width: 90,
      render: (_, scope) => scope.revisions?.[0]?.revisionNumber || '-',
    },
    {
      title: t('system.sandboxPolicy.columns.digest'),
      dataIndex: ['revisions', 0, 'documentDigest'],
      ellipsis: true,
      render: (value: string) => <Text code>{value || '-'}</Text>,
    },
    {
      title: t('system.sandboxPolicy.columns.changeReason'),
      dataIndex: ['revisions', 0, 'changeReason'],
      ellipsis: true,
    },
    {
      title: t('system.sandboxPolicy.columns.reviewerPublisher'),
      width: 220,
      render: (_, scope) => {
        const item = scope.revisions?.[0] as SandboxPolicyRevision | undefined;
        return item ? `${item.reviewedBy} / ${item.publishedBy}` : '-';
      },
    },
    {
      title: t('system.sandboxPolicy.columns.publishedAt'),
      width: 180,
      render: (_, scope) => {
        const item = scope.revisions?.[0] as SandboxPolicyRevision | undefined;
        return item?.publishedAt ? formatDateTime(item.publishedAt) : '-';
      },
    },
  ];

  const renderEditor = () => (
    <Form form={form} layout="vertical" disabled={!canEdit}>
      <Tabs
        items={[
          {
            key: 'execution',
            label: t('system.sandboxPolicy.tabs.execution'),
            children: (
              <Row gutter={[16, 16]}>
                <Col xs={24} lg={12}>
                  <Card size="small" title={t('system.sandboxPolicy.cards.executionCapabilities')}>
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item label={t('system.sandboxPolicy.fields.sandboxProfile')} name="sandboxProfile">
                          <Select options={[
                            { value: 'STANDARD', label: 'STANDARD' },
                            { value: 'STRICT', label: 'STRICT' },
                          ]} />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item label={t('system.sandboxPolicy.fields.cloudProcessMode')} name="cloudProcessMode">
                          <Select options={[
                            { value: 'DISABLED', label: 'DISABLED' },
                            { value: 'MANUAL', label: t('system.sandboxPolicy.options.manualStepApproval') },
                          ]} />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item label={t('system.sandboxPolicy.fields.macosProcessMode')} name="macosProcessMode">
                          <Select options={[
                            { value: 'DISABLED', label: 'DISABLED' },
                            {
                              value: 'MANUAL',
                              label: t('system.sandboxPolicy.options.manualMacPending'),
                              disabled: true,
                            },
                          ]} />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item label={t('system.sandboxPolicy.fields.windowsProcessMode')} name="windowsProcessMode">
                          <Select options={[
                            { value: 'DISABLED', label: 'DISABLED' },
                            {
                              value: 'MANUAL',
                              label: t('system.sandboxPolicy.options.manualWindowsProbe'),
                              disabled: true,
                            },
                          ]} />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Form.Item
                      label={t('system.sandboxPolicy.fields.allowedCommandIds')}
                      name="allowedCommandIds"
                    >
                      <Select mode="tags" options={commandOptions} />
                    </Form.Item>
                    <Space wrap>
                      <Form.Item
                        label={t('system.sandboxPolicy.fields.codeExecEnabled')}
                        name="codeExecEnabled"
                        valuePropName="checked"
                      >
                        <Switch />
                      </Form.Item>
                      <Form.Item label={t('system.sandboxPolicy.fields.allowedLanguages')} name="allowedLanguages">
                        <Select mode="multiple" style={{ width: 180 }}
                          options={[{ value: 'javascript', label: 'javascript' }]} />
                      </Form.Item>
                      <Form.Item
                        label={t('system.sandboxPolicy.fields.wasmNetworkCapability')}
                        name="wasmNetworkCapability"
                      >
                        <Select style={{ width: 180 }} options={[
                          { value: 'DISABLED', label: 'DISABLED' },
                            {
                              value: 'PROXY_HTTP',
                              label: t('system.sandboxPolicy.options.proxyHttpNotConnected'),
                              disabled: true,
                            },
                        ]} />
                      </Form.Item>
                    </Space>
                  </Card>
                </Col>
                <Col xs={24} lg={12}>
                  <Card size="small" title={t('system.sandboxPolicy.cards.fileBoundary')}>
                    <Form.Item label={t('system.sandboxPolicy.fields.workspaceAccess')} name="workspaceAccess">
                      <Select options={[
                        { value: 'READ_ONLY', label: 'READ_ONLY' },
                        {
                          value: 'READ_WRITE',
                          label: t('system.sandboxPolicy.options.readWriteApproval'),
                        },
                      ]} />
                    </Form.Item>
                    <Form.Item label={t('system.sandboxPolicy.fields.gitMetadataAccess')} name="gitMetadataAccess">
                      <Select options={[
                        { value: 'READ_ONLY', label: 'READ_ONLY' },
                        {
                          value: 'APPROVED_GIT_TOOL',
                          label: t('system.sandboxPolicy.options.approvedGitToolNotConnected'),
                          disabled: true,
                        },
                      ]} />
                    </Form.Item>
                    <p>{t('system.sandboxPolicy.fileBoundary.sensitiveTemplatesProtected')}</p>
                    <Form.Item
                      label={t('system.sandboxPolicy.fields.sensitiveFilePolicy')}
                      name="sensitiveFilePolicy"
                    >
                      <Select mode="tags" disabled />
                    </Form.Item>
                  </Card>
                </Col>
              </Row>
            ),
          },
          {
            key: 'network',
            label: t('system.sandboxPolicy.tabs.network'),
            children: (
              <Space orientation="vertical" size="large" style={{ width: '100%' }}>
                <Alert
                  type="info"
                  showIcon
                  title={t('system.sandboxPolicy.network.emptyRuleWarning')}
                />
                <Row gutter={16}>
                  <Col span={8}>
                    <Form.Item label={t('system.sandboxPolicy.fields.networkMode')} name="networkMode">
                      <Select options={[
                        { value: 'DENY_ALL', label: 'DENY_ALL' },
                        { value: 'PROXY_ONLY', label: 'PROXY_ONLY' },
                      ]} />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Descriptions size="small" column={1}>
                      <Descriptions.Item label={t('system.sandboxPolicy.network.defaultAction')}>DENY</Descriptions.Item>
                      <Descriptions.Item label={t('system.sandboxPolicy.network.dns')}>
                        PROXY_RESOLVE
                      </Descriptions.Item>
                    </Descriptions>
                  </Col>
                  <Col span={8}>
                    <Descriptions size="small" column={1}>
                      <Descriptions.Item label={t('system.sandboxPolicy.network.ipPolicy')}>PUBLIC_ONLY</Descriptions.Item>
                      <Descriptions.Item label={t('system.sandboxPolicy.network.redirect')}>DENY</Descriptions.Item>
                    </Descriptions>
                  </Col>
                </Row>
                <Form.List name="ruleSet">
                  {(fields, { add, remove }) => (
                    <Space orientation="vertical" style={{ width: '100%' }}>
                      {fields.map((field) => (
                        <Card
                          key={field.key}
                          size="small"
                          title={t('system.sandboxPolicy.network.ruleTitle', { index: field.name + 1 })}
                          extra={
                            <Button danger size="small" onClick={() => remove(field.name)}>
                              {t('common.delete')}
                            </Button>
                          }
                        >
                          <Row gutter={12}>
                            <Col span={6}>
                              <Form.Item
                                label={t('system.sandboxPolicy.fields.ruleId')}
                                name={[field.name, 'ruleId']}
                                rules={[{ required: true }]}
                              >
                                <Input />
                              </Form.Item>
                            </Col>
                            <Col span={6}>
                              <Form.Item
                                label={t('system.sandboxPolicy.fields.ruleName')}
                                name={[field.name, 'ruleName']}
                                rules={[{ required: true }]}
                              >
                                <Input />
                              </Form.Item>
                            </Col>
                            <Col span={4}>
                              <Form.Item label={t('system.sandboxPolicy.fields.effect')} name={[field.name, 'effect']}>
                                <Select options={[{ value: 'ALLOW' }, { value: 'DENY' }]} />
                              </Form.Item>
                            </Col>
                            <Col span={4}>
                              <Form.Item label={t('system.sandboxPolicy.fields.hostMatch')} name={[field.name, 'hostMatch']}>
                                <Select options={[{ value: 'EXACT' }, { value: 'WILDCARD' }]} />
                              </Form.Item>
                            </Col>
                            <Col span={4}>
                              <Form.Item
                                label={t('system.sandboxPolicy.fields.enabled')}
                                name={[field.name, 'enabled']}
                                valuePropName="checked"
                              >
                                <Switch />
                              </Form.Item>
                            </Col>
                            <Col span={8}>
                              <Form.Item label={t('system.sandboxPolicy.fields.host')} name={[field.name, 'host']} rules={[{ required: true }]}>
                                <Input placeholder={t('system.sandboxPolicy.network.hostPlaceholder')} />
                              </Form.Item>
                            </Col>
                            <Col span={8}>
                              <Form.Item
                                label={t('system.sandboxPolicy.fields.toolIds')}
                                name={[field.name, 'toolIds']}
                                rules={[{ required: true }]}
                              >
                                <Select mode="tags" />
                              </Form.Item>
                            </Col>
                            <Col span={4}>
                              <Form.Item label={t('system.sandboxPolicy.fields.schemes')} name={[field.name, 'schemes']}>
                                <Select mode="multiple" options={[{ value: 'HTTPS' }, { value: 'HTTP' }]} />
                              </Form.Item>
                            </Col>
                            <Col span={4}>
                              <Form.Item label={t('system.sandboxPolicy.fields.ports')} name={[field.name, 'ports']}>
                                <Select mode="multiple" options={[{ value: 443 }, { value: 80 }]} />
                              </Form.Item>
                            </Col>
                            <Col span={10}>
                              <Form.Item
                                label={t('system.sandboxPolicy.fields.executionKinds')}
                                name={[field.name, 'executionKinds']}
                                rules={[{ required: true }]}
                              >
                                <Select mode="multiple" options={executionKindOptions} />
                              </Form.Item>
                            </Col>
                            <Col span={10}>
                              <Form.Item
                                label={t('system.sandboxPolicy.fields.surfaces')}
                                name={[field.name, 'surfaces']}
                                rules={[{ required: true }]}
                              >
                                <Select mode="multiple" options={surfaceOptions} />
                              </Form.Item>
                            </Col>
                            <Col span={12}>
                              <Form.Item
                                label={t('system.sandboxPolicy.fields.methods')}
                                name={[field.name, 'methods']}
                              >
                                <Select mode="tags" options={['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
                                  .map((value) => ({ value, label: value }))} />
                              </Form.Item>
                            </Col>
                            <Col span={12}>
                              <Form.Item
                                label={t('system.sandboxPolicy.fields.pathPrefixes')}
                                name={[field.name, 'pathPrefixes']}
                              >
                                <Select
                                  mode="tags"
                                  placeholder={t('system.sandboxPolicy.network.pathPrefixPlaceholder')}
                                />
                              </Form.Item>
                            </Col>
                          </Row>
                        </Card>
                      ))}
                      <Button onClick={() => add({
                        enabled: true,
                        effect: 'ALLOW',
                        hostMatch: 'EXACT',
                        schemes: ['HTTPS'],
                        ports: [443],
                        executionKinds: ['STRUCTURED_TOOL'],
                        surfaces: ['CLOUD'],
                        toolIds: [],
                      })}>
                        {t('system.sandboxPolicy.network.addRule')}
                      </Button>
                    </Space>
                  )}
                </Form.List>
                <Divider />
                <Title level={5}>{t('system.sandboxPolicy.simulator.title')}</Title>
                <Form form={simulationForm} layout="inline" onFinish={() => void runSimulation()}>
                  <Form.Item name="toolId" rules={[{ required: true }]}>
                    <Input placeholder="toolId" />
                  </Form.Item>
                  <Form.Item name="executionKind" initialValue="STRUCTURED_TOOL">
                    <Select style={{ width: 180 }} options={executionKindOptions} />
                  </Form.Item>
                  <Form.Item name="surface" initialValue="CLOUD">
                    <Select style={{ width: 130 }} options={surfaceOptions} />
                  </Form.Item>
                  <Form.Item name="url" rules={[{ required: true }]}>
                    <Input placeholder="https://api.example.com/path" style={{ width: 340 }} />
                  </Form.Item>
                  <Button htmlType="submit">{t('system.sandboxPolicy.simulator.simulate')}</Button>
                </Form>
                {simulation && (
                  <Alert
                    type={simulation.allowed ? 'success' : 'error'}
                    showIcon
                    title={`${simulation.decision}: ${simulation.reason}`}
                    description={t('system.sandboxPolicy.simulator.result', {
                      layers: simulation.layers.join(' → '),
                      matches: simulation.matchedRules.join(', ')
                        || t('system.sandboxPolicy.simulator.noMatch'),
                    })}
                  />
                )}
              </Space>
            ),
          },
          {
            key: 'resources',
            label: t('system.sandboxPolicy.tabs.resources'),
            children: (
              <Row gutter={[16, 16]}>
                {[
                  ['maxExecutionMinutes', t('system.sandboxPolicy.resources.maxExecutionMinutes')],
                  ['maxWorkspaceGb', t('system.sandboxPolicy.resources.maxWorkspaceGb')],
                  ['maxSingleFileMiB', t('system.sandboxPolicy.resources.maxSingleFileMiB')],
                  ['maxWorkspaceFiles', t('system.sandboxPolicy.resources.maxWorkspaceFiles')],
                  ['processTimeoutMs', t('system.sandboxPolicy.resources.processTimeoutMs')],
                  ['maxPids', t('system.sandboxPolicy.resources.maxPids')],
                  ['maxToolOutputBytes', t('system.sandboxPolicy.resources.maxToolOutputBytes')],
                  ['wasmDefaultTimeoutMs', t('system.sandboxPolicy.resources.wasmDefaultTimeoutMs')],
                  ['wasmMaxTimeoutMs', t('system.sandboxPolicy.resources.wasmMaxTimeoutMs')],
                  ['wasmDefaultMemoryMb', t('system.sandboxPolicy.resources.wasmDefaultMemoryMb')],
                  ['wasmMaxMemoryMb', t('system.sandboxPolicy.resources.wasmMaxMemoryMb')],
                  ['wasmFuelLimit', t('system.sandboxPolicy.resources.wasmFuelLimit')],
                  ['wasmConcurrencyPerTenant', t('system.sandboxPolicy.resources.wasmConcurrencyPerTenant')],
                  ['wasmExecutionsPerMinute', t('system.sandboxPolicy.resources.wasmExecutionsPerMinute')],
                  ['maxHttpRequestBytes', t('system.sandboxPolicy.resources.maxHttpRequestBytes')],
                  ['maxHttpResponseBytes', t('system.sandboxPolicy.resources.maxHttpResponseBytes')],
                  ['httpCallTimeoutMs', t('system.sandboxPolicy.resources.httpCallTimeoutMs')],
                ].map(([name, label]) => (
                  <Col xs={12} md={8} lg={6} key={name}>
                    <Form.Item label={label} name={['resources', name]}>
                      <InputNumber min={1} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                ))}
              </Row>
            ),
          },
          {
            key: 'release',
            label: t('system.sandboxPolicy.tabs.release'),
            children: (
              <Space orientation="vertical" size="large" style={{ width: '100%' }}>
                <Descriptions bordered size="small" column={2}>
                  <Descriptions.Item label={t('system.sandboxPolicy.release.scopeLabel')}>
                    {isGlobal
                      ? t('system.sandboxPolicy.scope.global')
                      : t('system.sandboxPolicy.scope.tenant', { id: scopeTenantId })}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('system.sandboxPolicy.release.draftVersion')}>
                    {policyQuery.data?.draftVersion || '-'}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('system.sandboxPolicy.release.activeVersion')}>
                    {policyQuery.data?.activeRevisionNumber
                      || t('system.sandboxPolicy.release.unpublished')}
                  </Descriptions.Item>
                  <Descriptions.Item label={t('system.sandboxPolicy.release.status')}>
                    <Tag color={policyQuery.data?.draftStatus === 'ACTIVE' ? 'green' : 'gold'}>
                      {policyQuery.data?.draftStatus || 'EMPTY'}
                    </Tag>
                  </Descriptions.Item>
                </Descriptions>
                <Table
                  size="small"
                  rowKey={(row) => row.revisions?.[0]?.id || row.scopeKey}
                  pagination={false}
                  columns={revisionColumns}
                  dataSource={revisionsQuery.data || []}
                />
                <Card size="small" title={t('system.sandboxPolicy.cards.runtimeNodes')}>
                  <Alert
                    type={runtimeQuery.data?.status === 'ACTIVE' ? 'success' : 'warning'}
                    showIcon
                    title={t('system.sandboxPolicy.release.runtimeSummary', {
                      status: runtimeQuery.data?.status || 'UNKNOWN',
                      acknowledged: runtimeQuery.data?.acknowledgedNodes || 0,
                      pending: runtimeQuery.data?.pendingNodes || 0,
                    })}
                  />
                  <Table
                    style={{ marginTop: 12 }}
                    size="small"
                    rowKey="nodeId"
                    pagination={false}
                    dataSource={runtimeQuery.data?.nodes || []}
                    columns={[
                      { title: t('system.sandboxPolicy.release.node'), dataIndex: 'nodeId' },
                      { title: t('system.sandboxPolicy.release.nodeType'), dataIndex: 'nodeType' },
                      { title: t('system.sandboxPolicy.release.backend'), dataIndex: 'backend' },
                      {
                        title: t('system.sandboxPolicy.release.nodeStatus'),
                        dataIndex: 'status',
                        render: (value: string) => (
                          <Tag color={value === 'ACKNOWLEDGED' ? 'green' : 'gold'}>{value}</Tag>
                        ),
                      },
                    ]}
                  />
                </Card>
              </Space>
            ),
          },
        ]}
      />
    </Form>
  );

  return (
    <PageContainer>
      <Space orientation="vertical" size="large" style={{ width: '100%' }}>
        <Row justify="space-between" align="middle" gutter={[16, 16]}>
          <Col>
            <Title level={2} style={{ margin: 0 }}>
              <SafetyCertificateOutlined /> {t('system.sandboxPolicy.title')}
            </Title>
            <Paragraph type="secondary" style={{ marginBottom: 0 }}>
              {t('system.sandboxPolicy.description')}
            </Paragraph>
          </Col>
          <Col>
            <Space>
              <Select
                style={{ width: 320 }}
                value={scopeTenantId || '__global__'}
                onChange={(value) => switchScope(value === '__global__' ? undefined : value)}
                options={[
                  { value: '__global__', label: t('system.sandboxPolicy.scope.global') },
                  ...tenantOptions,
                ]}
              />
              <Button onClick={() => void validateDraft()} disabled={!canEdit}>
                {t('system.sandboxPolicy.actions.validateDraft')}
              </Button>
              <Button type="primary" onClick={() => void saveDraft()} disabled={!canEdit}>
                {t('system.sandboxPolicy.actions.saveDraft')}
              </Button>
              <Button
                icon={<CheckCircleOutlined />}
                onClick={() => setPublishOpen(true)}
                disabled={!canPublish || !policyQuery.data?.draftVersion}
              >
                {t('system.sandboxPolicy.actions.submitReviewPublish')}
              </Button>
            </Space>
          </Col>
        </Row>

        <Alert
          type="info"
          showIcon
          icon={<CloudServerOutlined />}
          title={isGlobal
            ? t('system.sandboxPolicy.page.globalRisk')
            : t('system.sandboxPolicy.page.tenantConstraint', {
              inheritance: policyQuery.data?.inherited
                ? t('system.sandboxPolicy.scope.inheritedGlobal')
                : t('system.sandboxPolicy.scope.overrideExists'),
            })}
        />

        <Card loading={policyQuery.isLoading || tenantsQuery.isLoading}>
          {policyQuery.data?.draft ? renderEditor() : (
            <Alert type="warning" showIcon title={t('system.sandboxPolicy.page.noDraft')} />
          )}
        </Card>
      </Space>

      <Modal
        title={t('system.sandboxPolicy.publish.title')}
        open={publishOpen}
        onCancel={() => setPublishOpen(false)}
        onOk={() => void publish()}
        okText={t('system.sandboxPolicy.publish.confirm')}
      >
        <Alert
          type="warning"
          showIcon
          title={t('system.sandboxPolicy.publish.warning')}
          style={{ marginBottom: 16 }}
        />
        <Form form={publishForm} layout="vertical">
          <Form.Item label={t('system.sandboxPolicy.publish.reviewComment')} name="reviewComment">
            <TextArea rows={2} placeholder={t('system.sandboxPolicy.publish.reviewCommentPlaceholder')} />
          </Form.Item>
          <Button
            onClick={() => void reviewCurrentDraft()}
            loading={reviewMutation.isPending}
            style={{ marginBottom: 16 }}
          >
            {t('system.sandboxPolicy.publish.registerReview')}
          </Button>
          <Form.Item
            label={t('system.sandboxPolicy.publish.reviewRecord')}
            name="reviewId"
            rules={[{ required: true }]}
          >
            <Select
              placeholder={t('system.sandboxPolicy.publish.reviewRecordPlaceholder')}
              options={reviewOptions}
              notFoundContent={t('system.sandboxPolicy.publish.noReview')}
            />
          </Form.Item>
          <Form.Item
            label={t('system.sandboxPolicy.publish.changeReason')}
            name="changeReason"
            rules={[{ required: true }]}
          >
            <TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
}
