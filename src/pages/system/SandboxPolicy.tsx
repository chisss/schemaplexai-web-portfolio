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

const executionKindOptions = [
  { value: 'STRUCTURED_TOOL', label: '结构化工具' },
  { value: 'OS_PROCESS', label: 'OS 进程' },
  { value: 'WASM', label: 'WASM' },
];

export default function SandboxPolicy() {
  const { message } = App.useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [scopeTenantId, setScopeTenantId] = useState<string | undefined>(
    searchParams.get('tenantId') || undefined,
  );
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

  useEffect(() => {
    const requested = searchParams.get('tenantId') || undefined;
    if (requested !== scopeTenantId) {
      setScopeTenantId(requested);
    }
  }, [scopeTenantId, searchParams]);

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
    setScopeTenantId(tenantId);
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
        changeReason: '页面保存沙箱策略草稿',
      });
      await policyQuery.refetch();
      message.success('草稿已保存；尚未影响运行中的新调用');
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
      message.success('Schema、安全固定项与运行时能力校验通过');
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
      message.success('不可变版本已发布；等待 Worker、Proxy 与 Wasmtime 节点确认');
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
      message.success('已以当前登录身份登记复核；发布账号仍需是另一真实账号');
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
      title: '版本',
      width: 90,
      render: (_, scope) => scope.revisions?.[0]?.revisionNumber || '-',
    },
    {
      title: 'Digest',
      dataIndex: ['revisions', 0, 'documentDigest'],
      ellipsis: true,
      render: (value: string) => <Text code>{value || '-'}</Text>,
    },
    {
      title: '变更说明',
      dataIndex: ['revisions', 0, 'changeReason'],
      ellipsis: true,
    },
    {
      title: '复核/发布',
      width: 220,
      render: (_, scope) => {
        const item = scope.revisions?.[0] as SandboxPolicyRevision | undefined;
        return item ? `${item.reviewedBy} / ${item.publishedBy}` : '-';
      },
    },
    {
      title: '发布时间',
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
            label: '执行与文件',
            children: (
              <Row gutter={[16, 16]}>
                <Col xs={24} lg={12}>
                  <Card size="small" title="执行能力">
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item label="Profile" name="sandboxProfile">
                          <Select options={[
                            { value: 'STANDARD', label: 'STANDARD' },
                            { value: 'STRICT', label: 'STRICT' },
                          ]} />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item label="云端 OS 进程" name="cloudProcessMode">
                          <Select options={[
                            { value: 'DISABLED', label: 'DISABLED' },
                            { value: 'MANUAL', label: 'MANUAL（逐次批准）' },
                          ]} />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item label="macOS 进程" name="macosProcessMode">
                          <Select options={[
                            { value: 'DISABLED', label: 'DISABLED' },
                            { value: 'MANUAL', label: 'MANUAL（待原机验收）', disabled: true },
                          ]} />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item label="Windows 进程" name="windowsProcessMode">
                          <Select options={[
                            { value: 'DISABLED', label: 'DISABLED' },
                            { value: 'MANUAL', label: 'MANUAL（需 MXC probe）', disabled: true },
                          ]} />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Form.Item label="命令/工具 Manifest ID" name="allowedCommandIds">
                      <Select mode="tags" options={commandOptions} />
                    </Form.Item>
                    <Space wrap>
                      <Form.Item label="WASM 代码执行" name="codeExecEnabled" valuePropName="checked">
                        <Switch />
                      </Form.Item>
                      <Form.Item label="WASM 语言" name="allowedLanguages">
                        <Select mode="multiple" style={{ width: 180 }}
                          options={[{ value: 'javascript', label: 'javascript' }]} />
                      </Form.Item>
                      <Form.Item label="WASM 网络" name="wasmNetworkCapability">
                        <Select style={{ width: 180 }} options={[
                          { value: 'DISABLED', label: 'DISABLED' },
                            { value: 'PROXY_HTTP', label: 'PROXY_HTTP（未接入）', disabled: true },
                        ]} />
                      </Form.Item>
                    </Space>
                  </Card>
                </Col>
                <Col xs={24} lg={12}>
                  <Card size="small" title="文件边界">
                    <Form.Item label="工作区访问" name="workspaceAccess">
                      <Select options={[
                        { value: 'READ_ONLY', label: 'READ_ONLY' },
                        { value: 'READ_WRITE', label: 'READ_WRITE（写操作审批）' },
                      ]} />
                    </Form.Item>
                    <Form.Item label="Git 元数据" name="gitMetadataAccess">
                      <Select options={[
                        { value: 'READ_ONLY', label: 'READ_ONLY' },
                        { value: 'APPROVED_GIT_TOOL', label: '仅批准 Git 工具（未接入）', disabled: true },
                      ]} />
                    </Form.Item>
                    <p>系统敏感模板不可删除</p>
                    <Form.Item label="敏感文件策略" name="sensitiveFilePolicy">
                      <Select mode="tags" disabled />
                    </Form.Item>
                  </Card>
                </Col>
              </Row>
            ),
          },
          {
            key: 'network',
            label: '网络权限',
            children: (
              <Space orientation="vertical" size="large" style={{ width: '100%' }}>
                <Alert
                  type="info"
                  showIcon
                  title="PROXY_ONLY + 空规则仍等于无外网。域名授权必须先绑定稳定 toolId。"
                />
                <Row gutter={16}>
                  <Col span={8}>
                    <Form.Item label="网络模式" name="networkMode">
                      <Select options={[
                        { value: 'DENY_ALL', label: 'DENY_ALL' },
                        { value: 'PROXY_ONLY', label: 'PROXY_ONLY' },
                      ]} />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Descriptions size="small" column={1}>
                      <Descriptions.Item label="默认动作">DENY</Descriptions.Item>
                      <Descriptions.Item label="DNS">PROXY_RESOLVE</Descriptions.Item>
                    </Descriptions>
                  </Col>
                  <Col span={8}>
                    <Descriptions size="small" column={1}>
                      <Descriptions.Item label="IP 策略">PUBLIC_ONLY</Descriptions.Item>
                      <Descriptions.Item label="重定向">DENY</Descriptions.Item>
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
                          title={`网络规则 #${field.name + 1}`}
                          extra={<Button danger size="small" onClick={() => remove(field.name)}>删除</Button>}
                        >
                          <Row gutter={12}>
                            <Col span={6}>
                              <Form.Item label="Rule ID" name={[field.name, 'ruleId']} rules={[{ required: true }]}>
                                <Input />
                              </Form.Item>
                            </Col>
                            <Col span={6}>
                              <Form.Item label="名称" name={[field.name, 'ruleName']} rules={[{ required: true }]}>
                                <Input />
                              </Form.Item>
                            </Col>
                            <Col span={4}>
                              <Form.Item label="Effect" name={[field.name, 'effect']}>
                                <Select options={[{ value: 'ALLOW' }, { value: 'DENY' }]} />
                              </Form.Item>
                            </Col>
                            <Col span={4}>
                              <Form.Item label="HostMatch" name={[field.name, 'hostMatch']}>
                                <Select options={[{ value: 'EXACT' }, { value: 'WILDCARD' }]} />
                              </Form.Item>
                            </Col>
                            <Col span={4}>
                              <Form.Item label="启用" name={[field.name, 'enabled']} valuePropName="checked">
                                <Switch />
                              </Form.Item>
                            </Col>
                            <Col span={8}>
                              <Form.Item label="Host" name={[field.name, 'host']} rules={[{ required: true }]}>
                                <Input placeholder="api.example.com 或 *.example.com" />
                              </Form.Item>
                            </Col>
                            <Col span={8}>
                              <Form.Item label="绑定 Tool IDs" name={[field.name, 'toolIds']} rules={[{ required: true }]}>
                                <Select mode="tags" />
                              </Form.Item>
                            </Col>
                            <Col span={4}>
                              <Form.Item label="协议" name={[field.name, 'schemes']}>
                                <Select mode="multiple" options={[{ value: 'HTTPS' }, { value: 'HTTP' }]} />
                              </Form.Item>
                            </Col>
                            <Col span={4}>
                              <Form.Item label="端口" name={[field.name, 'ports']}>
                                <Select mode="multiple" options={[{ value: 443 }, { value: 80 }]} />
                              </Form.Item>
                            </Col>
                            <Col span={10}>
                              <Form.Item label="执行类型" name={[field.name, 'executionKinds']} rules={[{ required: true }]}>
                                <Select mode="multiple" options={executionKindOptions} />
                              </Form.Item>
                            </Col>
                            <Col span={10}>
                              <Form.Item label="执行端" name={[field.name, 'surfaces']} rules={[{ required: true }]}>
                                <Select mode="multiple" options={surfaceOptions} />
                              </Form.Item>
                            </Col>
                            <Col span={12}>
                              <Form.Item label="HTTP 方法（空=全部）" name={[field.name, 'methods']}>
                                <Select mode="tags" options={['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
                                  .map((value) => ({ value, label: value }))} />
                              </Form.Item>
                            </Col>
                            <Col span={12}>
                              <Form.Item label="路径前缀（空=全部）" name={[field.name, 'pathPrefixes']}>
                                <Select mode="tags" placeholder="/v1/" />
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
                        新增网络规则
                      </Button>
                    </Space>
                  )}
                </Form.List>
                <Divider />
                <Title level={5}>策略模拟器</Title>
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
                  <Button htmlType="submit">模拟</Button>
                </Form>
                {simulation && (
                  <Alert
                    type={simulation.allowed ? 'success' : 'error'}
                    showIcon
                    title={`${simulation.decision}: ${simulation.reason}`}
                    description={`层级 ${simulation.layers.join(' → ')}；命中 ${simulation.matchedRules.join(', ') || '无'}`}
                  />
                )}
              </Space>
            ),
          },
          {
            key: 'resources',
            label: '资源配额',
            children: (
              <Row gutter={[16, 16]}>
                {[
                  ['maxExecutionMinutes', '最大执行分钟'],
                  ['maxWorkspaceGb', '工作区 GB'],
                  ['maxSingleFileMiB', '单文件 MiB'],
                  ['maxWorkspaceFiles', '文件数'],
                  ['processTimeoutMs', '进程超时 ms'],
                  ['maxPids', '最大 PID'],
                  ['maxToolOutputBytes', '工具输出字节'],
                  ['wasmDefaultTimeoutMs', 'WASM 默认超时'],
                  ['wasmMaxTimeoutMs', 'WASM 最大超时'],
                  ['wasmDefaultMemoryMb', 'WASM 默认内存'],
                  ['wasmMaxMemoryMb', 'WASM 最大内存'],
                  ['wasmFuelLimit', 'WASM Fuel'],
                  ['wasmConcurrencyPerTenant', '租户并发'],
                  ['wasmExecutionsPerMinute', '租户/分钟'],
                  ['maxHttpRequestBytes', 'HTTP 请求字节'],
                  ['maxHttpResponseBytes', 'HTTP 响应字节'],
                  ['httpCallTimeoutMs', 'HTTP 超时 ms'],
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
            label: '生效与发布',
            children: (
              <Space orientation="vertical" size="large" style={{ width: '100%' }}>
                <Descriptions bordered size="small" column={2}>
                  <Descriptions.Item label="作用域">
                    {isGlobal ? '全局默认' : `租户 ${scopeTenantId}`}
                  </Descriptions.Item>
                  <Descriptions.Item label="草稿版本">
                    {policyQuery.data?.draftVersion || '-'}
                  </Descriptions.Item>
                  <Descriptions.Item label="线上版本">
                    {policyQuery.data?.activeRevisionNumber || '未发布'}
                  </Descriptions.Item>
                  <Descriptions.Item label="状态">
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
                <Card size="small" title="运行时节点确认">
                  <Alert
                    type={runtimeQuery.data?.status === 'ACTIVE' ? 'success' : 'warning'}
                    showIcon
                    title={`${runtimeQuery.data?.status || 'UNKNOWN'} · 已确认 ${runtimeQuery.data?.acknowledgedNodes || 0} / 待确认 ${runtimeQuery.data?.pendingNodes || 0}`}
                  />
                  <Table
                    style={{ marginTop: 12 }}
                    size="small"
                    rowKey="nodeId"
                    pagination={false}
                    dataSource={runtimeQuery.data?.nodes || []}
                    columns={[
                      { title: '节点', dataIndex: 'nodeId' },
                      { title: '类型', dataIndex: 'nodeType' },
                      { title: 'Backend', dataIndex: 'backend' },
                      {
                        title: '状态',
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
              <SafetyCertificateOutlined /> 沙箱与网络策略
            </Title>
            <Paragraph type="secondary" style={{ marginBottom: 0 }}>
              唯一策略编辑入口。保存草稿不改变运行时；复核发布后才生成不可变版本。
            </Paragraph>
          </Col>
          <Col>
            <Space>
              <Select
                style={{ width: 320 }}
                value={scopeTenantId || '__global__'}
                onChange={(value) => switchScope(value === '__global__' ? undefined : value)}
                options={[{ value: '__global__', label: '全局默认' }, ...tenantOptions]}
              />
              <Button onClick={() => void validateDraft()} disabled={!canEdit}>校验草稿</Button>
              <Button type="primary" onClick={() => void saveDraft()} disabled={!canEdit}>保存草稿</Button>
              <Button
                icon={<CheckCircleOutlined />}
                onClick={() => setPublishOpen(true)}
                disabled={!canPublish || !policyQuery.data?.draftVersion}
              >
                提交复核并发布
              </Button>
            </Space>
          </Col>
        </Row>

        <Alert
          type="info"
          showIcon
          icon={<CloudServerOutlined />}
          title={isGlobal
            ? '全局默认约束所有租户；新增网络 ALLOW、桌面 Shell 和 SecretRef 绑定属于高风险变更。'
            : `租户覆盖只能在上层允许范围内收窄；当前继承状态：${policyQuery.data?.inherited ? '继承全局' : '已有租户覆盖'}`}
        />

        <Card loading={policyQuery.isLoading || tenantsQuery.isLoading}>
          {policyQuery.data?.draft ? renderEditor() : (
            <Alert type="warning" showIcon title="尚未建立该作用域草稿" />
          )}
        </Card>
      </Space>

      <Modal
        title="发布不可变策略版本"
        open={publishOpen}
        onCancel={() => setPublishOpen(false)}
        onOk={() => void publish()}
        okText="确认发布"
      >
        <Alert
          type="warning"
          showIcon
          title="复核记录绑定当前登录身份、草稿版本和文档 digest；发布账号不能同时是该记录的复核人。发布后旧版本不会删除，回滚将创建新版本。"
          style={{ marginBottom: 16 }}
        />
        <Form form={publishForm} layout="vertical">
          <Form.Item label="复核意见" name="reviewComment">
            <TextArea rows={2} placeholder="第二复核人填写后登记本人复核记录" />
          </Form.Item>
          <Button
            onClick={() => void reviewCurrentDraft()}
            loading={reviewMutation.isPending}
            style={{ marginBottom: 16 }}
          >
            以当前账号登记复核
          </Button>
          <Form.Item label="真实复核记录" name="reviewId" rules={[{ required: true }]}>
            <Select
              placeholder="选择当前草稿版本的另一账号复核记录"
              options={reviewOptions}
              notFoundContent="暂无当前版本的有效复核记录"
            />
          </Form.Item>
          <Form.Item label="变更原因与影响范围" name="changeReason" rules={[{ required: true }]}>
            <TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
}
