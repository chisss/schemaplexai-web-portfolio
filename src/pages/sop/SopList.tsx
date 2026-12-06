import { useMemo, useState } from 'react';
import {
  App as AntApp,
  Button,
  Card,
  Col,
  Dropdown,
  Empty,
  Input,
  Popconfirm,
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
  EllipsisOutlined,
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
import EmptyState from '@/components/EmptyState/EmptyState';
import {
  useArchiveSop,
  useDeleteSop,
  useSopCategories,
  useSopList,
} from '@/api/sop';
import { useAuthStore } from '@/store/useAuthStore';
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
  { status: 'executing', color: '#165dff' },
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
  const { hasPermission } = useAuthStore();
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [status, setStatus] = useState<string>();
  const [industry, setIndustry] = useState<string>();
  const [category, setCategory] = useState<string>();

  const { data, isLoading } = useSopList({ keyword, page, size, status, industry, category });
  const { data: categories = [] } = useSopCategories(industry);
  const deleteSop = useDeleteSop();
  const archiveSop = useArchiveSop();
  const records = data?.records || [];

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

  const categoryOptions = useMemo(
    () => categories.map((item) => ({ label: item.name, value: item.code })),
    [categories],
  );

  const canCreate = hasPermission('sop:create');
  const canUpdate = hasPermission('sop:update');
  const canDelete = hasPermission('sop:delete');
  const canArchive = hasPermission('sop:archive');
  const canExecute = hasPermission('sop:execute');

  const handleDelete = async (id: string) => {
    await deleteSop.mutateAsync(id);
    message.success(t('common.deleteSuccess'));
  };

  const handleArchive = async (id: string) => {
    await archiveSop.mutateAsync(id);
    message.success(t('sop.ui.archivedSuccess'));
  };

  const actionMenu = (record: Sop) => ({
    items: [
      {
        key: 'view',
        icon: <EyeOutlined />,
        label: t('sop.view'),
        onClick: () => navigate(`/sop/${record.id}`),
      },
      ...(canUpdate && ['draft', 'review'].includes(record.status)
        ? [{
            key: 'edit',
            icon: <EditOutlined />,
            label: t('sop.edit'),
            onClick: () => navigate(`/sop/${record.id}/edit`),
          }]
        : []),
      ...(canExecute && ['published', 'executing'].includes(record.status)
        ? [{
            key: 'execute',
            icon: <PlayCircleOutlined />,
            label: t('sop.execute'),
            onClick: () => navigate(`/sop/${record.id}/execute`),
          }]
        : []),
      ...(canArchive && ['published', 'executing'].includes(record.status)
        ? [{
            key: 'archive',
            label: t('sop.archive'),
            onClick: () => handleArchive(record.id),
          }]
        : []),
      ...(canDelete && record.status === 'draft'
        ? [{
            key: 'delete',
            danger: true,
            icon: <DeleteOutlined />,
            label: t('sop.delete'),
          }]
        : []),
    ],
  });

  const columns: ColumnsType<Sop> = [
    {
      title: t('sop.code'),
      dataIndex: 'code',
      width: 160,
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
      render: (value: string) => <Tag color="blue">{industryLabel(value)}</Tag>,
    },
    {
      title: t('sop.category'),
      dataIndex: 'category',
      width: 140,
      render: (value: string | undefined, record) => <Tag>{categoryLabel(value, record.industry)}</Tag>,
    },
    { title: t('sop.version'), dataIndex: 'version', width: 100 },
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
      render: (_: string, record) => record.ownerName || record.owner || '-',
    },
    {
      title: t('sop.effectiveDate'),
      dataIndex: 'effectiveDate',
      width: 170,
      render: (value?: string) => (value ? formatDateTime(value) : '-'),
    },
    {
      title: t('sop.updatedAt'),
      dataIndex: 'updatedAt',
      width: 170,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      fixed: 'right',
      width: 110,
      render: (_: unknown, record) => (
        <Space>
          <Button type="link" className="!px-0" onClick={() => navigate(`/sop/${record.id}`)}>
            {t('sop.view')}
          </Button>
          {canDelete && record.status === 'draft' ? (
            <Popconfirm title={t('sop.ui.deleteConfirm')} onConfirm={() => handleDelete(record.id)}>
              <Button type="link" danger className="!px-0">{t('sop.delete')}</Button>
            </Popconfirm>
          ) : (
            <Dropdown menu={actionMenu(record)} trigger={['click']}>
              <Button type="text" icon={<EllipsisOutlined />} />
            </Dropdown>
          )}
        </Space>
      ),
    },
  ];

  const renderCard = (record: Sop) => (
    <Card
      key={record.id}
      hoverable
      className="h-full overflow-hidden rounded-2xl"
      onClick={() => navigate(`/sop/${record.id}`)}
      cover={<div style={{ height: 4, background: record.industry === 'rd' ? '#165dff' : '#10b981' }} />}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <Text type="secondary" className="font-mono text-xs">{record.code}</Text>
          <Typography.Title level={5} className="!mb-1 !mt-1">{record.name}</Typography.Title>
        </div>
        <StatusTag status={record.status} type="sop" />
      </div>
      <Paragraph ellipsis={{ rows: 2 }} className="!mb-4 !text-sm !text-slate-500">
        {record.description || t('sop.ui.noDescription')}
      </Paragraph>
      <Space wrap size={[6, 6]}>
        <Tag color="blue">{industryLabel(record.industry)}</Tag>
        {record.category && <Tag>{categoryLabel(record.category, record.industry)}</Tag>}
        <Tag color={PRIORITY_COLORS[record.priority]}>{record.priority}</Tag>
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
                <Card
                  key={record.id}
                  size="small"
                  hoverable
                  className="cursor-pointer rounded-xl"
                  onClick={() => navigate(`/sop/${record.id}`)}
                >
                  <div className="font-medium">{record.name}</div>
                  <div className="mt-1 font-mono text-xs text-slate-400">{record.code}</div>
                  <Space wrap size={[4, 4]} className="mt-3">
                    <Tag color="blue">{industryLabel(record.industry)}</Tag>
                    <Tag color={PRIORITY_COLORS[record.priority]}>{record.priority}</Tag>
                  </Space>
                </Card>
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
        canCreate ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/sop/create')}>
            {t('sop.create')}
          </Button>
        ) : null
      }
    >
      <Card variant="borderless" className="mb-5 rounded-2xl shadow-sm">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <Space wrap size="middle">
            <Input.Search
              allowClear
              value={keyword}
              placeholder={t('sop.searchPlaceholder')}
              style={{ width: 340 }}
              onChange={(event) => {
                setKeyword(event.target.value);
                setPage(1);
              }}
            />
            <Select
              allowClear
              placeholder={t('sop.status')}
              value={status}
              style={{ width: 140 }}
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
              style={{ width: 150 }}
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
              style={{ width: 160 }}
              onChange={(value) => {
                setCategory(value);
                setPage(1);
              }}
              options={categoryOptions}
            />
          </Space>
          <Radio.Group value={viewMode} onChange={(event) => setViewMode(event.target.value)} optionType="button">
            <Radio.Button value="list"><UnorderedListOutlined /> {t('sop.ui.listView')}</Radio.Button>
            <Radio.Button value="card"><AppstoreOutlined /> {t('sop.ui.cardView')}</Radio.Button>
            <Radio.Button value="kanban"><FileTextOutlined /> {t('sop.ui.kanbanView')}</Radio.Button>
          </Radio.Group>
        </div>
      </Card>

      {records.length === 0 && !isLoading ? (
        <EmptyState title={t('sop.ui.emptyTitle')} description={t('sop.ui.emptyDescription')} />
      ) : viewMode === 'list' ? (
        <Card variant="borderless" className="rounded-2xl shadow-sm">
          <Table<Sop>
            rowKey="id"
            loading={isLoading}
            columns={columns}
            dataSource={records}
            scroll={{ x: 1450 }}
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
    </PageContainer>
  );
}
