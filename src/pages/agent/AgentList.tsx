/**
 * Agent 列表页面
 * 优化版：状态色彩增强、移除Skills列、增加workType/configCompleted展示
 */
import { useState } from 'react';
import {
  Table, Button, Input, Space, Card, Tag, message,
  Radio, Row, Col, Typography, Avatar, Badge, Pagination,
} from 'antd';
import {
  PlusOutlined, SearchOutlined, EditOutlined, DeleteOutlined,
  AppstoreOutlined, UnorderedListOutlined, RobotOutlined,
  TeamOutlined, CheckCircleOutlined, ExclamationCircleOutlined,
} from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAgentList, useDeleteAgent } from '@/api/agent';
import PageContainer from '@/components/PageContainer/PageContainer';
import EmptyState from '@/components/EmptyState/EmptyState';
import { ActionButtons, FilterBar } from '@/components/ui';
import { useAuthStore } from '@/store/useAuthStore';
import type { Agent } from '@/types/agent';
import type { ColumnsType } from 'antd/es/table';
import { formatDateTime } from '@/utils/date';

const { Text, Paragraph } = Typography;

/** 状态配置：Badge 状态与文字颜色，使用 CSS 变量适配深浅色主题 */
const STATUS_CONFIG: Record<string, { color: string; labelKey: string; badge: 'success' | 'processing' | 'default' | 'error' | 'warning' }> = {
  active:   { color: 'var(--color-success)', labelKey: 'agent.statusActive', badge: 'success' },
  running:  { color: 'var(--color-primary)', labelKey: 'agent.statusRunning', badge: 'processing' },
  inactive: { color: 'var(--color-text-tertiary)', labelKey: 'agent.statusInactive', badge: 'default' },
  error:    { color: 'var(--color-error)', labelKey: 'agent.statusError', badge: 'error' },
};

function StatusBadge({ status, t }: { status: string; t: (key: string) => string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.inactive;
  return (
    <Badge
      status={cfg.badge}
      text={<span style={{ color: cfg.color, fontWeight: 500, fontSize: 12 }}>{t(cfg.labelKey)}</span>}
    />
  );
}

export default function AgentList() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { hasPermission } = useAuthStore();
  const canCreate = hasPermission('agent:create');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [viewMode, setViewMode] = useState<'list' | 'card'>('card');

  const { data, isLoading, refetch } = useAgentList({ keyword, page, size });
  const deleteAgent = useDeleteAgent();

  const handleSearch = (value: string) => {
    setKeyword(value);
    setPage(1);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAgent.mutateAsync(id);
      message.success(t('common.deleteSuccess'));
      refetch();
    } catch {
      // 错误已在拦截器处理
    }
  };

  const columns: ColumnsType<Agent> = [
    {
      title: t('agent.name'),
      dataIndex: 'name',
      key: 'name',
      width: 200,
      fixed: 'left',
      render: (text, record) => (
        <Space>
          <Avatar
            size={32}
            icon={record.agentType === 'team' ? <TeamOutlined /> : <RobotOutlined />}
            style={{
              background: record.agentType === 'team' ? '#e0e7ff' : '#f3e8ff',
              color: record.agentType === 'team' ? 'var(--color-primary-dark)' : 'var(--color-purple)',
            }}
          />
          <Link to={`/agent/${record.id}`} className="font-medium">{text}</Link>
        </Space>
      ),
    },
    {
      title: t('agent.type'),
      dataIndex: 'agentType',
      key: 'agentType',
      width: 90,
      render: (type: string) => (
          <Tag color={type === 'team' ? 'blue' : 'purple'} className="rounded-xl">
            {type === 'team' ? t('agent.teamAgent') : t('agent.soloAgent')}
          </Tag>
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (status) => <StatusBadge status={status} t={t} />,
    },
    {
      title: t('agent.create.workType'),
      dataIndex: 'workType',
      key: 'workType',
      width: 120,
      render: (_workType: string, record) => record.workType ? <Tag>{record.templateName ?? record.workType}</Tag> : <Text type="secondary">-</Text>,
    },
    {
      title: t('agent.agentTag'),
      dataIndex: 'agentTag',
      key: 'agentTag',
      width: 180,
      render: (agentTag: string, record: Agent) => (
        <Space size={4} wrap>
          {record.builtin && <Tag color="gold" className="rounded-xl text-xs">{t('agent.builtinTag')}</Tag>}
          {agentTag?.split(',').filter(Boolean).map(tag => (
            <Tag key={tag} className="rounded-xl text-xs">{tag}</Tag>
          ))}
        </Space>
      ),
    },
    {
      title: t('agent.model'),
      dataIndex: 'aiModel',
      key: 'aiModel',
      width: 200,
      render: (model: string) => model ? <Tag color="geekblue">{model}</Tag> : '-',
    },
    {
      title: t('agent.configStatus'),
      dataIndex: 'configCompleted',
      key: 'configCompleted',
      width: 100,
      render: (completed: boolean) => completed
        ? <Tag icon={<CheckCircleOutlined />} color="success">{t('agent.configCompleted')}</Tag>
        : <Tag icon={<ExclamationCircleOutlined />} color="warning">{t('agent.configPending')}</Tag>,
    },
    {
      title: t('common.updateTime'),
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 180,
      render: (time: string) => formatDateTime(time),
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: 140,
      fixed: 'right',
      render: (_, record) => (
        <ActionButtons
          items={[
            {
              key: 'detail',
              label: t('agent.detail'),
              icon: <EditOutlined />,
              type: 'link',
              onClick: () => navigate(`/agent/${record.id}`),
            },
            {
              key: 'delete',
              label: t('common.delete'),
              icon: <DeleteOutlined />,
              type: 'link',
              danger: true,
              permission: 'agent:delete',
              confirmTitle: t('agent.deleteConfirm'),
              onClick: () => void handleDelete(record.id),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <PageContainer
      title={t('agent.center')}
      extra={
        <ActionButtons
          items={[
            {
              key: 'create',
              label: t('agent.createAgent'),
              icon: <PlusOutlined />,
              type: 'primary',
              size: 'middle',
              permission: 'agent:create',
              onClick: () => navigate('/agent/create'),
            },
          ]}
          ariaLabel={t('common.actions')}
        />
      }
    >
      <FilterBar
        className="mb-5"
        actions={(
          <Radio.Group value={viewMode} onChange={event => setViewMode(event.target.value)} optionType="button">
            <Radio.Button value="card" aria-label={t('sop.ui.cardView')}><AppstoreOutlined /></Radio.Button>
            <Radio.Button value="list" aria-label={t('sop.ui.listView')}><UnorderedListOutlined /></Radio.Button>
          </Radio.Group>
        )}
      >
        <Input.Search
          placeholder={t('agent.searchPlaceholder')}
          allowClear
          onSearch={handleSearch}
          prefix={<SearchOutlined />}
        />
      </FilterBar>
      {viewMode === 'list' ? (
        <Card variant="borderless" className="shadow-sm">
          <Table
            className="fixed-columns-table"
            columns={columns}
            dataSource={data?.records || []}
            rowKey="id"
            loading={isLoading}
            scroll={{ x: 1200 }}
            locale={{ emptyText: <EmptyState compact icon={<RobotOutlined />} title={t('agent.noAgents')} /> }}
            pagination={{
              current: page,
              pageSize: size,
              total: data?.total || 0,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => t('common.total', { total }),
              onChange: (p, s) => { setPage(p); setSize(s); },
            }}
          />
        </Card>
      ) : (
        <>
          <Row gutter={[24, 24]}>
            {(data?.records || []).map(agent => {
            const statusCfg = STATUS_CONFIG[agent.status] ?? STATUS_CONFIG.inactive;
            return (
              <Col xs={24} sm={12} lg={8} xl={6} key={agent.id}>
                <Card
                  hoverable
                  className="agent-card h-full rounded-xl shadow-md transition-shadow"
                >
                  {/* 卡片内容区域 */}
                  <div className="flex-1 p-5">
                    {/* 头部：头像 + 名称 + 状态 */}
                    <div className="mb-3 flex items-center gap-3">
                      <Avatar
                        size={44}
                        icon={agent.agentType === 'team' ? <TeamOutlined /> : <RobotOutlined />}
                        style={{
                          background: agent.agentType === 'team'
                            ? 'linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%)'
                            : 'linear-gradient(135deg, #f3e8ff 0%, #e9d5ff 100%)',
                          color: agent.agentType === 'team' ? 'var(--color-primary-dark)' : 'var(--color-purple)',
                          flexShrink: 0,
                        }}
                      />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <Button
                          type="link"
                          className="agent-card__name"
                          onClick={() => navigate(`/agent/${agent.id}`)}
                        >
                          {agent.name}
                        </Button>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Tag
                            color={agent.agentType === 'team' ? 'blue' : 'purple'}
                            className="m-0 rounded-xl text-xs"
                          >
                            {agent.agentType === 'team' ? t('agent.teamAgent') : t('agent.soloAgent')}
                          </Tag>
                          {agent.builtin && (
                            <Tag color="gold" className="m-0 rounded-xl text-xs">{t('agent.isBuiltin')}</Tag>
                          )}
                        </div>
                      </div>
                      {/* 状态点 */}
                      <Badge status={statusCfg.badge} className="shrink-0" />
                    </div>

                    {/* 描述 */}
                    <Paragraph
                      className="mb-3 line-clamp-2 text-xs text-gray-400"
                      ellipsis={{ rows: 2 }}
                    >
                      {agent.description || t('common.noDescription')}
                    </Paragraph>

                    {/* 元信息 */}
                    <div className="flex flex-col gap-1.5 border-t border-slate-200 pt-3">
                      <div className="flex items-center justify-between text-xs">
                        <Text type="secondary">{t('common.status')}</Text>
                        <span style={{ color: statusCfg.color, fontWeight: 500 }}>{t(statusCfg.labelKey)}</span>
                      </div>
                      {agent.workType && (
                        <div className="flex items-center justify-between text-xs">
                          <Text type="secondary">{t('agent.create.workType')}</Text>
                          <Tag className="m-0 text-xs">{agent.templateName ?? agent.workType}</Tag>
                        </div>
                      )}
                      {agent.agentTag && (
                        <div className="flex items-start justify-between text-xs">
                          <Text type="secondary" className="shrink-0">{t('agent.agentTag')}</Text>
                          <Space size={2} wrap className="justify-end">
                            {agent.agentTag.split(',').filter(Boolean).map((tag: string) => (
                              <Tag key={tag} className="m-0 rounded-lg text-[10px]">{tag}</Tag>
                            ))}
                          </Space>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-xs">
                        <Text type="secondary">{t('agent.configStatus')}</Text>
                        {agent.configCompleted
                          ? <span className="text-xs text-emerald-600">✓ {t('agent.configCompleted')}</span>
                          : <span className="text-xs text-amber-600">⚠ {t('agent.configPending')}</span>
                        }
                      </div>
                      {agent.aiModel && (
                        <div className="flex items-center justify-between overflow-hidden text-xs">
                          <Text type="secondary" className="shrink-0">{t('agent.modelLabel')}</Text>
                          <Text className="ml-2 truncate text-xs">
                            {agent.aiModel}
                          </Text>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 底部操作区 — ant-card-actions 保证多卡片横向对齐 */}
                  <ActionButtons
                    className="justify-end"
                    items={[
                      {
                        key: 'detail',
                        label: t('agent.detail'),
                        icon: <EditOutlined />,
                        onClick: () => navigate(`/agent/${agent.id}`),
                      },
                      {
                        key: 'delete',
                        label: t('common.delete'),
                        icon: <DeleteOutlined />,
                        danger: true,
                        permission: 'agent:delete',
                        confirmTitle: t('common.deleteConfirm'),
                        onClick: () => void handleDelete(agent.id),
                      },
                    ]}
                  />
                </Card>
              </Col>
            );
          })}
            {(!data?.records || data.records.length === 0) && !isLoading && (
              <Col span={24}>
                <EmptyState
                  icon={<RobotOutlined />}
                  title={t('agent.noAgents')}
                  description={t('agent.noAgentsDesc')}
                  actions={canCreate ? [
                    {
                      label: t('agent.createAgent'),
                      onClick: () => navigate('/agent/create'),
                      icon: <PlusOutlined />,
                    },
                  ] : []}
                />
              </Col>
            )}
          </Row>
          {(data?.total || 0) > 0 && (
            <div className="mt-6 flex justify-end">
              <Pagination
                current={page}
                pageSize={size}
                total={data?.total || 0}
                showSizeChanger
                showQuickJumper
                showTotal={(total) => t('common.total', { total })}
                onChange={(p, s) => { setPage(p); setSize(s); }}
              />
            </div>
          )}
        </>
      )}
    </PageContainer>
  );
}
