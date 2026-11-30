import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useState } from 'react';
import {
  useAgentFacts,
  useAgentMemories,
  useDeleteAgentFact,
  useDeleteAgentMemory,
  useSaveAgentFact,
} from '@/api/agentMemory';
import type { AgentFact, AgentMemory } from '@/api/agentMemory';
import { useContextBindings } from '@/api/agent';
import { useContextItems } from '@/api/context';
import { useAuthStore } from '@/store/useAuthStore';

const { Paragraph, Text } = Typography;
const { TextArea } = Input;

interface AgentMemoryTabProps {
  agentId: string;
}

const MEMORY_TYPE_COLORS: Record<string, string> = {
  FACT: 'blue',
  CONSTRAINT: 'orange',
  PATTERN: 'purple',
};

const MEMORY_TYPE_LABELS: Record<string, string> = {
  FACT: '事实',
  CONSTRAINT: '约束',
  PATTERN: '模式',
};

function ExperiencePanel({ agentId, canManage }: AgentMemoryTabProps & { canManage: boolean }) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const { data: memoryPage, isLoading } = useAgentMemories({ agentId, page, size });
  const memories = memoryPage?.records ?? [];
  const deleteMutation = useDeleteAgentMemory();

  const columns = [
    {
      title: '类型',
      dataIndex: 'memoryType',
      key: 'memoryType',
      width: 84,
      render: (type: string) => (
        <Tag color={MEMORY_TYPE_COLORS[type] || 'default'}>
          {MEMORY_TYPE_LABELS[type] || type}
        </Tag>
      ),
    },
    {
      title: '阶段',
      dataIndex: 'phase',
      key: 'phase',
      width: 90,
      render: (phase: string) => (
        <Tag color={phase === 'CONSOLIDATED' ? 'cyan' : 'default'}>
          {phase === 'CONSOLIDATED' ? '已合并' : '原始'}
        </Tag>
      ),
    },
    {
      title: '内容',
      dataIndex: 'content',
      key: 'content',
      render: (content: string) => (
        <Paragraph ellipsis={{ rows: 2, expandable: true }} style={{ marginBottom: 0 }}>
          {content}
        </Paragraph>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (status?: string, record?: AgentMemory) => (
        <Space size={4}>
          <Tag color={status === 'SUPERSEDED' ? 'default' : 'green'}>{status || '-'}</Tag>
          {record?.supersededBy && <Tag color="orange">已被替代</Tag>}
        </Space>
      ),
    },
    {
      title: '信任',
      dataIndex: 'trustLevel',
      key: 'trustLevel',
      width: 100,
      render: (value?: string) => <Tag>{value || 'UNKNOWN'}</Tag>,
    },
    {
      title: '相关性',
      dataIndex: 'relevanceScore',
      key: 'relevanceScore',
      width: 88,
      render: (score: number) => score?.toFixed(2) || '-',
    },
    {
      title: '有效期',
      key: 'validity',
      width: 190,
      render: (_: unknown, record: AgentMemory) => (
        <Text type="secondary">
          {record.validFrom ? new Date(record.validFrom).toLocaleString() : '-'}
          {' → '}
          {record.validTo ? new Date(record.validTo).toLocaleString() : '长期'}
        </Text>
      ),
    },
    ...(canManage ? [{
      title: '操作',
      key: 'actions',
      width: 72,
      render: (_: unknown, record: AgentMemory) => (
        <Popconfirm title="确认删除此记忆？" onConfirm={() => deleteMutation.mutate(record.id)}>
          <Button type="link" danger icon={<DeleteOutlined />} size="small" />
        </Popconfirm>
      ),
    }] : []),
  ];

  return (
    <Table
      dataSource={memories}
      columns={columns}
      rowKey="id"
      loading={isLoading}
      pagination={{
        current: memoryPage?.current ?? page,
        pageSize: memoryPage?.size ?? size,
        total: memoryPage?.total ?? 0,
        showSizeChanger: true,
        pageSizeOptions: [10, 20, 50, 100],
        onChange: (nextPage, nextSize) => {
          setPage(nextPage);
          setSize(nextSize);
        },
      }}
      size="small"
      locale={{ emptyText: '暂无共享经验，Agent 执行后会自动提取项目事实' }}
    />
  );
}

function FactsPanel({ agentId, canManage }: AgentMemoryTabProps & { canManage: boolean }) {
  const { message } = App.useApp();
  const [form] = Form.useForm<{ key: string; jsonValue: string }>();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AgentFact | null>(null);
  const { data: facts = [], isLoading } = useAgentFacts(agentId);
  const saveMutation = useSaveAgentFact();
  const deleteMutation = useDeleteAgentFact();

  const openEditor = (fact?: AgentFact) => {
    setEditing(fact ?? null);
    form.setFieldsValue(fact
      ? { key: fact.key, jsonValue: fact.jsonValue }
      : { key: '', jsonValue: '""' });
    setOpen(true);
  };

  const save = async () => {
    const values = await form.validateFields();
    const parsed = JSON.parse(values.jsonValue);
    await saveMutation.mutateAsync({ agentId, key: values.key.trim(), value: parsed });
    message.success('结构化事实已保存');
    setOpen(false);
  };

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        {canManage && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openEditor()}>
            新增事实
          </Button>
        )}
        <Text type="secondary">事实按 Agent + key 幂等更新，执行时仅召回与任务相关的条目。</Text>
      </Space>
      <Table<AgentFact>
        rowKey="key"
        loading={isLoading}
        dataSource={facts}
        pagination={false}
        columns={[
          { title: 'Key', dataIndex: 'key', width: 220 },
          {
            title: 'JSON 值',
            dataIndex: 'jsonValue',
            render: (value: string) => <Paragraph code ellipsis={{ rows: 2, expandable: true }}>{value}</Paragraph>,
          },
          ...(canManage ? [{
            title: '操作',
            key: 'actions',
            width: 110,
            render: (_: unknown, record: AgentFact) => (
              <Space size={2}>
                <Button type="text" icon={<EditOutlined />} onClick={() => openEditor(record)} />
                <Popconfirm title="删除此事实？" onConfirm={() => deleteMutation.mutate({ agentId, key: record.key })}>
                  <Button type="text" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </Space>
            ),
          }] : []),
        ]}
      />
      <Modal
        title={editing ? '编辑结构化事实' : '新增结构化事实'}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={save}
        okText="保存"
        cancelText="取消"
        confirmLoading={saveMutation.isPending}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="key" label="Key" rules={[
            { required: true },
            { pattern: /^[a-zA-Z0-9._-]{1,80}$/, message: '仅允许字母、数字、点、下划线和短横线' },
          ]}>
            <Input disabled={!!editing} />
          </Form.Item>
          <Form.Item name="jsonValue" label="JSON 值" rules={[{ required: true }]}>
            <TextArea rows={8} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

function InstructionsPanel({ agentId }: AgentMemoryTabProps) {
  const { data: bindings = [] } = useContextBindings(agentId);
  const contextId = bindings[0]?.contextId ?? '';
  const { data: items = [], isLoading } = useContextItems(contextId);
  const instructions = items.filter((item) => item.isAgentInstructions);
  return (
    <Table
      rowKey="id"
      loading={isLoading}
      dataSource={instructions}
      pagination={false}
      locale={{ emptyText: '暂无派生指令' }}
      columns={[
        { title: '标题', dataIndex: 'title', width: 220 },
        {
          title: '内容',
          dataIndex: 'content',
          render: (content: string) => (
            <Paragraph ellipsis={{ rows: 4, expandable: true }}>{content}</Paragraph>
          ),
        },
        {
          title: '来源/状态',
          dataIndex: 'metadata',
          width: 220,
          render: (metadata?: Record<string, unknown>) => (
            <Space direction="vertical" size={2}>
              <Tag color={metadata?.derivedFromAgentMemory ? 'orange' : 'default'}>
                {metadata?.derivedFromAgentMemory ? '记忆派生' : '人工维护'}
              </Tag>
              {Boolean(metadata?.invalidatedAt) && <Text type="secondary">已因遗忘失效</Text>}
            </Space>
          ),
        },
      ]}
    />
  );
}

export default function AgentMemoryTab({ agentId }: AgentMemoryTabProps) {
  const canManage = useAuthStore((state) => state.hasPermission('agent:memory:manage'));
  return (
    <Tabs
      items={[
        {
          key: 'experience',
          label: '共享经验',
          children: <ExperiencePanel agentId={agentId} canManage={canManage} />,
        },
        {
          key: 'facts',
          label: '结构化事实',
          children: <FactsPanel agentId={agentId} canManage={canManage} />,
        },
        {
          key: 'instructions',
          label: '派生指令',
          children: <InstructionsPanel agentId={agentId} />,
        },
      ]}
    />
  );
}
