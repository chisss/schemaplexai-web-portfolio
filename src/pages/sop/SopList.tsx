import { useMemo, useState } from 'react';
import {
  App as AntApp,
  Button,
  Card,
  Col,
  Empty,
  Grid,
  Input,
  Radio,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  AppstoreOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  FileTextOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import StatusTag from '@/components/StatusTag/StatusTag';
import { ActionButtons, FilterBar, PersonDisplay, QueryState, ResponsiveTable } from '@/components/ui';
import {
  useArchiveSop,
  useDeleteSop,
  useSopCategories,
  useSopList,
} from '@/api/sop';
import { useOrganizationMembers } from '@/api/organization';
import type { Sop, SopIndustry, SopPriority, SopStatus } from '@/types/sop';
import { formatDateTime } from '@/utils/date';

const { Paragraph, Text } = Typography;

type ViewMode = 'list' | 'card' | 'kanban';

const INDUSTRIES: SopIndustry[] = [
  'general',
  'rd',
  'manufacturing',
  'medical',
  'catering',
  'retail',
  'logistics',
  'customer_service',
  'finance',
  'hr',
];

const STATUS_COLUMNS: Array<{ status: SopStatus; color: string }> = [
  { status: 'draft', color: '#86909c' },
  { status: 'review', color: '#ff7d00' },
  { status: 'published', color: '#10b981' },
  { status: 'archived', color: '#64748b' },
];

const PRIORITY_COLORS: Record<SopPriority, string> = {
  low: 'default',
  medium: 'blue',
  high: 'orange',
  critical: 'red',
};

export default function SopList() {
  const { t } = useTranslation();
  const { message } = AntApp.useApp();
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [status, setStatus] = useState<string>();
  const [industry, setIndustry] = useState<string>();
  const [category, setCategory] = useState<string>();
  const screens = Grid.useBreakpoint();

  const listQuery = useSopList({ keyword, page, size, status, industry, category });
  const { data, isLoading } = listQuery;
  const { data: categories = [] } = useSopCategories(industry);
  const { data: members = [] } = useOrganizationMembers();
  const deleteSop = useDeleteSop();
  const archiveSop = useArchiveSop();
  const records = data?.records || [];
  const memberById = useMemo(
    () => new Map(members.map((member) => [member.id, member])),
    [members],
  );

  const industryLabel = (value: string) => {
    const key = `sop.industry${value
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('')}`;
    return t(key, { defaultValue: value });
  };

  const statusLabel = (value: string) => {
    const key = `sop.status${value.charAt(0).toUpperCase()}${value.slice(1)}`;
    return t(key, { defaultValue: value });
  };

  const categoryLabel = (value?: string, targetIndustry?: string) => {
    if (!value) return '-';
    return categories.find((item) =>
      item.code === value && (!targetIndustry || item.industry === targetIndustry))?.name || value;
  };

  const priorityLabel = (value: SopPriority) => t(
    `sop.ui.priority${value.charAt(0).toUpperCase()}${value.slice(1)}`,
  );

  const categoryOptions = useMemo(
    () => categories.map((item) => ({ label: item.name, value: item.code })),
    [categories],
  );

  const handleDelete = async (id: string) => {
    await deleteSop.mutateAsync(id);
    message.success(t('common.deleteSuccess'));
  };

  const handleArchive = async (id: string) => {
    await archiveSop.mutateAsync(id);
    message.success(t('sop.ui.archivedSuccess'));
  };

  const columns: ColumnsType<Sop> = [
    {
      title: t('sop.code'),
      dataIndex: 'code',
      width: 160,
      responsive: ['md'],
      render: (value: string, record) => (
        <Button type="link" className="!px-0 font-mono" onClick={() => navigate(`/sop/${record.id}`)}>
          {value}
        </Button>
      ),
    },
    {
      title: t('sop.name'),
      dataIndex: 'name',
      width: 260,
      render: (value: string, record) => (
        <div>
          <Button type="link" className="!h-auto !px-0 !text-left font-semibold" onClick={() => navigate(`/sop/${record.id}`)}>
            {value}
          </Button>
          <div className="mt-1 text-xs text-slate-500">{record.description || '-'}</div>
        </div>
      ),
    },
    {
      title: t('sop.industry'),
      dataIndex: 'industry',
      width: 120,
      responsive: ['md'],
      render: (value: string) => <Tag color="blue">{industryLabel(value)}</Tag>,
    },
    {
      title: t('sop.category'),
      dataIndex: 'category',
      width: 140,
      responsive: ['lg'],
      render: (value: string | undefined, record) => <Tag>{categoryLabel(value, record.industry)}</Tag>,
    },
    { title: t('sop.version'), dataIndex: 'version', width: 100, responsive: ['md'] },
    {
      title: t('sop.status'),
      dataIndex: 'status',
      width: 120,
      render: (value: SopStatus) => <StatusTag status={value} type="sop" />,
    },
    {
      title: t('sop.owner'),
      dataIndex: 'ownerName',
      width: 130,
      responsive: ['lg'],
      render: (_: string, record) => {
        const member = record.owner ? memberById.get(record.owner) : undefined;
        return (
          <PersonDisplay
            compact
            person={{
              id: record.owner,
              name: record.ownerName || member?.realName,
              username: member?.username,
            }}
          />
        );
      },
    },
    {
      title: t('sop.effectiveDate'),
      dataIndex: 'effectiveDate',
      width: 170,
      responsive: ['lg'],
      render: (value?: string) => (value ? formatDateTime(value) : '-'),
    },
    {
      title: t('sop.updatedAt'),
      dataIndex: 'updatedAt',
      width: 170,
      responsive: ['xl'],
      render: (value: string) => formatDateTime(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      fixed: screens.md ? 'right' : undefined,
      width: 260,
      render: (_: unknown, record) => (
        <ActionButtons
          items={[
            {
              key: 'view',
              label: t('sop.view'),
              icon: <EyeOutlined />,
              type: 'link',
              onClick: () => navigate(`/sop/${record.id}`),
            },
            {
              key: 'edit',
              label: t('sop.edit'),
              icon: <EditOutlined />,
              type: 'link',
              permission: 'sop:update',
              disabled: !['draft', 'review'].includes(record.status),
              onClick: () => navigate(`/sop/${record.id}/edit`),
            },
            {
              key: 'execute',
              label: t('sop.execute'),
              icon: <PlayCircleOutlined />,
              type: 'link',
              permission: 'sop:execute',
              disabled: !['published', 'executing'].includes(record.status),
              onClick: () => navigate(`/sop/${record.id}/execute`),
            },
            {
              key: 'archive',
              label: t('sop.archive'),
              type: 'link',
              permission: 'sop:archive',
              disabled: !['published', 'executing'].includes(record.status),
              confirmTitle: t('sop.ui.archiveConfirm'),
              onClick: () => void handleArchive(record.id),
            },
            {
              key: 'delete',
              label: t('sop.delete'),
              icon: <DeleteOutlined />,
              type: 'link',
              danger: true,
              permission: 'sop:delete',
              disabled: record.status !== 'draft',
              confirmTitle: t('sop.ui.deleteConfirm'),
              onClick: () => void handleDelete(record.id),
            },
          ]}
        />
      ),
    },
  ];

  const renderCard = (record: Sop) => (
    <Card
      key={record.id}
      className="h-full overflow-hidden rounded-2xl"
      cover={<div style={{ height: 4, background: record.industry === 'rd' ? 'var(--color-primary)' : '#10b981' }} />}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <Text type="secondary" className="font-mono text-xs">{record.code}</Text>
          <Typography.Title level={5} className="!mb-1 !mt-1">
            <Button type="link" className="!h-auto !p-0 !text-left" onClick={() => navigate(`/sop/${record.id}`)}>
              {record.name}
            </Button>
          </Typography.Title>
        </div>
        <StatusTag status={record.status} type="sop" />
      </div>
      <Paragraph ellipsis={{ rows: 2 }} className="!mb-4 !text-sm !text-slate-500">
        {record.description || t('sop.ui.noDescription')}
      </Paragraph>
      <Space wrap size={[6, 6]}>
        <Tag color="blue">{industryLabel(record.industry)}</Tag>
        {record.category && <Tag>{categoryLabel(record.category, record.industry)}</Tag>}
        <Tag color={PRIORITY_COLORS[record.priority]}>{priorityLabel(record.priority)}</Tag>
      </Space>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>v{record.version}</span>
        <span>{formatDateTime(record.updatedAt)}</span>
      </div>
    </Card>
  );

  const renderKanban = () => (
    <div className="grid gap-4 lg:grid-cols-5">
      {STATUS_COLUMNS.map((column) => {
        const items = records.filter((record) => record.status === column.status);
        return (
          <Card
            key={column.status}
            size="small"
            className="min-h-[280px] rounded-2xl bg-slate-50/70"
            title={
              <div className="flex items-center justify-between">
                <span>{statusLabel(column.status)}</span>
                <Tag color={column.color}>{items.length}</Tag>
              </div>
            }
          >
            <Space direction="vertical" size="middle" className="w-full">
              {items.map((record) => (
                <div key={record.id} className="rounded-xl border border-slate-200 bg-white p-3">
                  <Button
                    type="link"
                    className="!h-auto !p-0 !text-left font-medium"
                    onClick={() => navigate(`/sop/${record.id}`)}
                  >
                    {record.name}
                  </Button>
                  <div className="mt-1 font-mono text-xs text-slate-400">{record.code}</div>
                  <Space wrap size={[4, 4]} className="mt-3">
                    <Tag color="blue">{industryLabel(record.industry)}</Tag>
                    <Tag color={PRIORITY_COLORS[record.priority]}>{priorityLabel(record.priority)}</Tag>
                  </Space>
                </div>
              ))}
              {items.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('sop.ui.noData')} />}
            </Space>
          </Card>
        );
      })}
    </div>
  );

  return (
    <PageContainer
      title={t('sop.center')}
      description={t('sop.ui.pageDescription')}
      extra={
        <ActionButtons
          items={[
            {
              key: 'create',
              label: t('sop.create'),
              icon: <PlusOutlined />,
              type: 'primary',
              size: 'middle',
              permission: 'sop:create',
              onClick: () => navigate('/sop/create'),
            },
          ]}
        />
      }
    >
      <FilterBar
        className="mb-5"
        actions={(
          <Radio.Group value={viewMode} onChange={(event) => setViewMode(event.target.value)} optionType="button">
            <Radio.Button value="list"><UnorderedListOutlined /> {t('sop.ui.listView')}</Radio.Button>
            <Radio.Button value="card"><AppstoreOutlined /> {t('sop.ui.cardView')}</Radio.Button>
            <Radio.Button value="kanban"><FileTextOutlined /> {t('sop.ui.kanbanView')}</Radio.Button>
          </Radio.Group>
        )}
      >
        <Input.Search
          allowClear
          value={keyword}
          placeholder={t('sop.searchPlaceholder')}
          onChange={(event) => {
            setKeyword(event.target.value);
            setPage(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('sop.status')}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          options={STATUS_COLUMNS.map((item) => ({
            label: statusLabel(item.status),
            value: item.status,
          }))}
        />
        <Select
          allowClear
          showSearch
          placeholder={t('sop.industry')}
          value={industry}
          onChange={(value) => {
            setIndustry(value);
            setCategory(undefined);
            setPage(1);
          }}
          options={INDUSTRIES.map((item) => ({ label: industryLabel(item), value: item }))}
        />
        <Select
          allowClear
          placeholder={t('sop.category')}
          value={category}
          onChange={(value) => {
            setCategory(value);
            setPage(1);
          }}
          options={categoryOptions}
        />
      </FilterBar>

      <QueryState
        status={isLoading ? 'loading' : listQuery.isError ? 'error' : records.length ? 'ready' : 'empty'}
        title={t('sop.ui.emptyTitle')}
        description={listQuery.isError ? t('sop.ui.loadFail') : t('sop.ui.emptyDescription')}
        error={listQuery.error}
        onRetry={() => void listQuery.refetch()}
      >
      {viewMode === 'list' ? (
        <Card variant="borderless" className="rounded-2xl shadow-sm">
          <ResponsiveTable<Sop>
            rowKey="id"
            loading={isLoading}
            columns={columns}
            dataSource={records}
            pagination={{
              current: page,
              pageSize: size,
              total: data?.total || 0,
              showSizeChanger: true,
              onChange: (nextPage, nextSize) => {
                setPage(nextPage);
                setSize(nextSize);
              },
            }}
          />
        </Card>
      ) : viewMode === 'card' ? (
        <>
          <Row gutter={[16, 16]}>{records.map((record) => <Col key={record.id} xs={24} md={12} xl={8}>{renderCard(record)}</Col>)}</Row>
          <div className="mt-5 flex justify-end">
            <Table<Sop>
              rowKey="id"
              showHeader={false}
              columns={[]}
              dataSource={[]}
              pagination={{
                current: page,
                pageSize: size,
                total: data?.total || 0,
                showSizeChanger: true,
                onChange: (nextPage, nextSize) => {
                  setPage(nextPage);
                  setSize(nextSize);
                },
              }}
            />
          </div>
        </>
      ) : (
        renderKanban()
      )}
      </QueryState>
    </PageContainer>
  );
}
