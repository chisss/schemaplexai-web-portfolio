import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Form,
  Input,
  Modal,
  Row,
  Segmented,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckCircleOutlined,
  ExperimentOutlined,
  SafetyCertificateOutlined,
  StopOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import PageContainer from '@/components/PageContainer/PageContainer';
import {
  useDryRunTool,
  useEmergencyStops,
  useMigrateToolSecrets,
  useDryRunToolSecretMigration,
  usePreflightTool,
  useSetEmergencyStop,
  useToolManifests,
  type EmergencyStop,
  type ToolManifest,
  type ToolPreflightResult,
} from '@/api/toolGovernance';
import './ToolGovernance.css';

const { Text, Paragraph } = Typography;

const sourceLabels: Record<string, string> = {
  builtin: '内置工具',
  mcp: 'MCP',
  skill: 'Skill',
  api_gateway: 'API 网关',
};

const riskColor: Record<string, string> = {
  HIGH: 'red',
  MEDIUM: 'orange',
  LOW: 'green',
};

function parseArguments(value: string): Record<string, unknown> {
  const parsed = value.trim() ? JSON.parse(value) : {};
  if (parsed === null || Array.isArray(parsed) || typeof parsed !== 'object') {
    throw new Error('参数必须是 JSON 对象');
  }
  return parsed as Record<string, unknown>;
}

export default function ToolGovernance() {
  const { data: manifests = [], isLoading: manifestsLoading } = useToolManifests();
  const { data: stops = [], isLoading: stopsLoading } = useEmergencyStops();
  const preflight = usePreflightTool();
  const dryRun = useDryRunTool();
  const setStop = useSetEmergencyStop();
  const migrateSecrets = useMigrateToolSecrets();
  const dryRunSecretMigration = useDryRunToolSecretMigration();
  const [selected, setSelected] = useState<ToolManifest | null>(null);
  const [argumentsText, setArgumentsText] = useState('{}');
  const [alias, setAlias] = useState('');
  const [result, setResult] = useState<ToolPreflightResult | null>(null);
  const [stopForm] = Form.useForm();
  const [scopeType, setScopeType] = useState<EmergencyStop['scopeType']>('TOOL');

  const highRiskCount = useMemo(
    () => manifests.filter((manifest) => manifest.risk === 'HIGH').length,
    [manifests],
  );

  const selectManifest = (manifest: ToolManifest) => {
    setSelected(manifest);
    setAlias(manifest.toolName);
    setResult(null);
  };

  const runCheck = async (mode: 'preflight' | 'dry-run') => {
    if (!selected) {
      message.warning('请先选择一个工具');
      return;
    }
    try {
      const payload = {
        sourceType: selected.sourceType,
        sourceRefId: selected.sourceRefId,
        toolName: selected.toolName,
        alias,
        arguments: parseArguments(argumentsText),
      };
      const response = mode === 'preflight'
        ? await preflight.mutateAsync(payload)
        : await dryRun.mutateAsync(payload);
      setResult(response.data);
    } catch (error) {
      if (error instanceof SyntaxError) {
        message.error('参数不是合法 JSON');
      }
    }
  };

  const submitStop = async (values: {
    scopeType: EmergencyStop['scopeType'];
    scopeValue?: string;
    targetTenantId?: string;
    stopped: boolean;
  }) => {
    await setStop.mutateAsync({
      ...values,
      scopeValue: values.scopeType === 'TENANT' ? '*' : values.scopeValue,
    });
    message.success(values.stopped ? '停用已生效' : '作用域已恢复');
    stopForm.resetFields(['scopeValue']);
  };

  const resume = async (stop: EmergencyStop) => {
    await setStop.mutateAsync({
      scopeType: stop.scopeType,
      scopeValue: stop.scopeValue,
      targetTenantId: stop.tenantId,
      stopped: false,
    });
    message.success('作用域已恢复');
  };

  const columns: ColumnsType<ToolManifest> = [
    {
      title: '工具',
      dataIndex: 'toolName',
      render: (_, record) => (
        <div>
          <button
            type="button"
            className="tool-governance__tool-link"
            onClick={() => selectManifest(record)}
          >
            {record.toolName}
          </button>
          <div className="tool-governance__tool-meta">
            {sourceLabels[record.sourceType] ?? record.sourceType} · v{record.version}
          </div>
        </div>
      ),
    },
    {
      title: '风险',
      dataIndex: 'risk',
      width: 96,
      render: (risk: string) => <Tag color={riskColor[risk] ?? 'default'}>{risk}</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      width: 90,
      render: (enabled: boolean) => (
        <Tag color={enabled ? 'success' : 'default'}>{enabled ? '可执行' : '不可用'}</Tag>
      ),
    },
    {
      title: '',
      width: 90,
      render: (_, record) => (
        <Button size="small" type="link" onClick={() => selectManifest(record)}>
          预检
        </Button>
      ),
    },
  ];

  const manifestPanel = (
    <div className="tool-governance__workspace">
      <Card
        className="tool-governance__catalog"
        title="工具目录"
        extra={<Text type="secondary">{manifests.length} 个 Manifest</Text>}
      >
        <Table
          rowKey="toolId"
          size="small"
          loading={manifestsLoading}
          columns={columns}
          dataSource={manifests}
          pagination={{ pageSize: 12, hideOnSinglePage: true }}
          rowClassName={(record) => record.toolId === selected?.toolId ? 'is-selected' : ''}
          onRow={(record) => ({ onClick: () => selectManifest(record) })}
        />
      </Card>

      <Card className="tool-governance__workbench" title="契约预检">
        {!selected ? (
          <Empty description="从左侧选择一个工具，验证参数、别名冲突与停用状态" />
        ) : (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <div className="tool-governance__selected">
              <div>
                <Text strong>{selected.toolName}</Text>
                <div className="tool-governance__tool-meta">{selected.toolId}</div>
              </div>
              <Tag color={riskColor[selected.risk] ?? 'default'}>{selected.risk}</Tag>
            </div>

            <Form layout="vertical">
              <Form.Item label="模型可见别名">
                <Input value={alias} onChange={(event) => setAlias(event.target.value)} />
              </Form.Item>
              <Form.Item label="样例参数（JSON）">
                <Input.TextArea
                  className="tool-governance__arguments"
                  value={argumentsText}
                  onChange={(event) => setArgumentsText(event.target.value)}
                  autoSize={{ minRows: 6, maxRows: 12 }}
                  spellCheck={false}
                />
              </Form.Item>
            </Form>

            <Space wrap>
              <Button
                icon={<SafetyCertificateOutlined />}
                loading={preflight.isPending}
                onClick={() => void runCheck('preflight')}
              >
                运行预检
              </Button>
              <Button
                type="primary"
                icon={<ExperimentOutlined />}
                loading={dryRun.isPending}
                onClick={() => void runCheck('dry-run')}
              >
                无副作用 dry-run
              </Button>
            </Space>

            {result && (
              <div aria-live="polite">
                <Descriptions
                  size="small"
                  column={1}
                  bordered
                  items={[
                    { key: 'exists', label: '来源', children: result.exists ? '存在' : '不存在' },
                    { key: 'enabled', label: '启用', children: result.enabled ? '是' : '否' },
                    { key: 'schema', label: 'Schema', children: result.schemaValid ? '有效' : '无效' },
                    { key: 'args', label: '参数', children: result.argumentsValid ? '通过' : '未通过' },
                    { key: 'alias', label: '规范化名称', children: result.normalizedName },
                    {
                      key: 'approval',
                      label: '审批建议',
                      children: result.approvalRequired ? '需要管理员确认' : '可按低风险策略执行',
                    },
                  ]}
                />
                {result.error && <Alert className="mt-3" type="error" showIcon message={result.error} />}
                {result.conflict && (
                  <Alert
                    className="mt-3"
                    type="warning"
                    showIcon
                    message="检测到工具别名冲突"
                    description={result.conflicts.join('、')}
                  />
                )}
                {result.emergencyStopped && (
                  <Alert
                    className="mt-3"
                    type="error"
                    showIcon
                    message="该工具已被紧急停用"
                  />
                )}
                {!result.exists && (
                  <Alert className="mt-3" type="error" showIcon message="工具来源不存在" />
                )}
                {result.exists && !result.enabled && (
                  <Alert className="mt-3" type="warning" showIcon message="工具当前未启用" />
                )}
                {result.exists && result.enabled && !result.schemaValid && (
                  <Alert className="mt-3" type="error" showIcon message="工具 Schema 无效，不能放行" />
                )}
                {result.exists && result.enabled && result.schemaValid
                  && !result.argumentsValid && !result.error && (
                  <Alert className="mt-3" type="error" showIcon message="参数契约未通过" />
                )}
                {result.exists && result.enabled && result.schemaValid && result.argumentsValid
                  && !result.error && !result.conflict && !result.emergencyStopped && (
                  <Alert className="mt-3" type="success" showIcon message="契约检查通过" />
                )}
              </div>
            )}
          </Space>
        )}
      </Card>
    </div>
  );

  const safetyPanel = (
    <Row gutter={[24, 24]}>
      <Col xs={24} xl={10}>
        <Card title="紧急停用" extra={<StopOutlined />}>
          <Paragraph type="secondary">
            停用立即作用于主执行链与管理操作。恢复时只移除所选作用域，不影响其他停用项。
          </Paragraph>
          <Form
            form={stopForm}
            layout="vertical"
            initialValues={{ scopeType: 'TOOL', stopped: true }}
            onFinish={(values) => void submitStop(values)}
          >
            <Form.Item name="scopeType" label="作用域">
              <Segmented
                block
                options={[
                  { label: '全局', value: 'GLOBAL' },
                  { label: '租户', value: 'TENANT' },
                  { label: '来源', value: 'SOURCE' },
                  { label: '单工具', value: 'TOOL' },
                ]}
                onChange={(value) => setScopeType(value as EmergencyStop['scopeType'])}
              />
            </Form.Item>
            {scopeType !== 'GLOBAL' && (
              <Form.Item name="targetTenantId" label="租户 ID">
                <Input placeholder="留空时使用当前租户" />
              </Form.Item>
            )}
            {scopeType !== 'TENANT' && scopeType !== 'GLOBAL' && (
              <Form.Item
                name="scopeValue"
                label={scopeType === 'SOURCE' ? '来源类型' : '工具编码'}
                rules={[{ required: true, message: '请输入作用域值' }]}
              >
                <Select
                  showSearch
                  placeholder={scopeType === 'SOURCE' ? '选择来源' : '选择工具'}
                  options={scopeType === 'SOURCE'
                    ? Object.entries(sourceLabels).map(([value, label]) => ({ value, label }))
                    : manifests.map((manifest) => ({
                      value: manifest.toolName,
                      label: `${manifest.toolName} (${sourceLabels[manifest.sourceType] ?? manifest.sourceType})`,
                    }))}
                />
              </Form.Item>
            )}
            <Form.Item name="stopped" hidden><Input /></Form.Item>
            <Space>
              <Button type="primary" danger htmlType="submit" loading={setStop.isPending}>
                立即停用
              </Button>
            </Space>
          </Form>

          <div className="tool-governance__secret-action">
            <div>
              <Text strong>存量凭据迁移</Text>
              <Paragraph type="secondary" className="mb-2">
                扫描 MCP、工具绑定、工具配置和 Skill，将敏感值转为版本化 SecretRef。
              </Paragraph>
            </div>
            <Button
              icon={<SyncOutlined />}
              loading={dryRunSecretMigration.isPending || migrateSecrets.isPending}
              onClick={async () => {
                const preview = await dryRunSecretMigration.mutateAsync();
                const counts = preview.data;
                Modal.confirm({
                  title: '确认迁移当前租户的存量凭据',
                  content: `将迁移 MCP ${counts.mcpServers} 个、绑定 ${counts.bindings} 个、配置 ${counts.configs} 个、Skill ${counts.skills} 个、成员绑定 ${counts.memberBindings} 个。该操作不会处理其他租户。`,
                  okText: '执行迁移',
                  cancelText: '取消',
                  onOk: async () => {
                    const summary = await migrateSecrets.mutateAsync();
                    message.success(
                      `迁移完成：MCP ${summary.data.mcpServers}，绑定 ${summary.data.bindings}，配置 ${summary.data.configs}，Skill ${summary.data.skills}，成员绑定 ${summary.data.memberBindings}`,
                    );
                  },
                });
              }}
            >
              预检并迁移
            </Button>
          </div>
        </Card>
      </Col>

      <Col xs={24} xl={14}>
        <Card title="当前生效的停用项" extra={<CheckCircleOutlined />}>
          <Table
            rowKey={(record) => `${record.scopeType}:${record.tenantId ?? '*'}:${record.scopeValue}`}
            size="small"
            loading={stopsLoading}
            dataSource={stops}
            pagination={false}
            locale={{ emptyText: <Empty description="当前没有紧急停用项" /> }}
            columns={[
              {
                title: '作用域',
                dataIndex: 'scopeType',
                render: (value: string) => <Tag color={value === 'GLOBAL' ? 'red' : 'orange'}>{value}</Tag>,
              },
              {
                title: '租户',
                dataIndex: 'tenantId',
                render: (value?: string) => value || '全部租户',
              },
              { title: '目标', dataIndex: 'scopeValue' },
              {
                title: '',
                width: 80,
                render: (_, record) => (
                  <Button size="small" type="link" onClick={() => void resume(record)}>
                    恢复
                  </Button>
                ),
              },
            ]}
          />
        </Card>
      </Col>
    </Row>
  );

  return (
    <PageContainer
      title="工具治理"
      description="在同一处核对工具契约、别名冲突、执行边界与紧急停用状态"
      extra={<Tag color="geekblue">控制面</Tag>}
    >
      <div className="tool-governance__summary">
        <Statistic title="Manifest" value={manifests.length} />
        <Statistic title="高风险工具" value={highRiskCount} valueStyle={{ color: '#cf1322' }} />
        <Statistic title="生效停用项" value={stops.length} valueStyle={{ color: '#d46b08' }} />
      </div>

      <Tabs
        items={[
          { key: 'manifest', label: 'Manifest 与 dry-run', children: manifestPanel },
          { key: 'safety', label: '安全控制', children: safetyPanel },
        ]}
      />
    </PageContainer>
  );
}
