import { useMemo, useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Descriptions,
  Drawer,
  Empty,
  Input,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  DownloadOutlined,
  EyeOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import {
  ActionButtons,
  DepartmentDisplay,
  FilterBar,
  MetricStrip,
  PersonDisplay,
  QueryState,
  ResponsiveTable,
} from '@/components/ui';
import { useExecutionDetail, useExecutionList } from '@/api/sop';
import { useDepartments, useOrganizationMembers } from '@/api/organization';
import type { SopExecution, SopExecutionChecklistResult } from '@/types/sop';
import { formatDateTime } from '@/utils/date';
import type { Dayjs } from 'dayjs';

const { Text, Title } = Typography;
const { RangePicker } = DatePicker;

export default function SopExecutionList() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [sopId, setSopId] = useState<string>();
  const [executorId, setExecutorId] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const params = useMemo(() => ({
    page,
    size,
    sopId,
    executorId,
    status,
    startedFrom: range?.[0]?.toISOString(),
    startedTo: range?.[1]?.toISOString(),
  }), [executorId, page, range, size, sopId, status]);
  const executionListQuery = useExecutionList(params);
  const { data, isLoading } = executionListQuery;
  const { data: selected } = useExecutionDetail(selectedId || '');
  const { data: members = [] } = useOrganizationMembers();
  const { data: departments = [] } = useDepartments();
  const records = useMemo(() => data?.records ?? [], [data?.records]);
  const memberById = useMemo(() => new Map(members.map((member) => [member.id, member])), [members]);
  const departmentById = useMemo(
    () => new Map(departments.map((department) => [department.id, department])),
    [departments],
  );
  const statusMap: Record<string, { color: string; label: string }> = {
    pending: { color: 'default', label: t('sop.executionPending') },
    in_progress: { color: 'processing', label: t('sop.statusExecuting') },
    completed: { color: 'success', label: t('sop.ui.completed') },
    overdue: { color: 'warning', label: t('sop.executionOverdue') },
    cancelled: { color: 'default', label: t('sop.executionCancelled') },
  };

  const stats = useMemo(() => ({
    total: data?.total || 0,
    completed: records.filter((item) => item.status === 'completed').length,
    open: records.filter((item) => ['pending', 'in_progress', 'overdue'].includes(item.status)).length,
    exceptions: records.reduce((sum, item) => sum + (item.exceptionRecords?.length || 0), 0),
  }), [data?.total, records]);

  const exportCsv = () => {
    const rows = [
      [t('sop.ui.executionId'), t('sop.code'), t('sop.name'), t('sop.version'), t('sop.status'), t('sop.ui.executor'), t('sop.ui.department'), t('sop.ui.startTime'), t('sop.ui.endTime'), t('sop.ui.score'), t('sop.ui.exceptionRecords')],
      ...records.map((item) => [
        item.id,
        item.sopCode || '',
        item.sopName || '',
        item.sopVersion,
        item.status,
        memberById.get(item.executorId || '')?.realName || item.executorId || '',
        departmentById.get(item.departmentId || '')?.name || item.departmentId || '',
        item.actualStartAt || '',
        item.actualEndAt || '',
        item.score ?? '',
        item.exceptionRecords?.length || 0,
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = globalThis.document.createElement('a');
    anchor.href = url;
    anchor.download = `sop-executions-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const columns: ColumnsType<SopExecution> = [
    {
      title: t('sop.ui.sopLabel'),
      key: 'sop',
      width: 260,
      render: (_: unknown, record) => (
        <div>
          <Button type="link" className="!h-auto !px-0 !text-left font-semibold" onClick={() => navigate(`/sop/${record.sopId}`)}>
            {record.sopName || record.sopId}
          </Button>
          <div className="mt-1 font-mono text-xs text-slate-400">{record.sopCode || record.sopId}</div>
        </div>
      ),
    },
    { title: t('sop.ui.versionLabel'), dataIndex: 'sopVersion', width: 110 },
    {
      title: t('sop.status'),
      dataIndex: 'status',
      width: 110,
      render: (value: string) => {
        const config = statusMap[value] || { color: 'default', label: value };
        return <Tag color={config.color}>{config.label}</Tag>;
      },
    },
    {
      title: t('sop.ui.executor'),
      dataIndex: 'executorId',
      width: 180,
      render: (value?: string) => {
        const member = value ? memberById.get(value) : undefined;
        return <PersonDisplay compact person={{ id: value, name: member?.realName, username: member?.username }} />;
      },
    },
    {
      title: t('sop.ui.department'),
      dataIndex: 'departmentId',
      width: 160,
      render: (value?: string) => {
        const department = value ? departmentById.get(value) : undefined;
        return <DepartmentDisplay department={{ id: value, name: department?.name, unavailable: !!value && !department }} />;
      },
    },
    {
      title: t('sop.ui.startTime'),
      dataIndex: 'actualStartAt',
      width: 170,
      render: (value?: string) => value ? formatDateTime(value) : '-',
    },
    {
      title: t('sop.ui.endTime'),
      dataIndex: 'actualEndAt',
      width: 170,
      render: (value?: string) => value ? formatDateTime(value) : '-',
    },
    {
      title: t('sop.ui.exceptionRecords'),
      dataIndex: 'exceptionRecords',
      width: 90,
      render: (value: Array<unknown>) => value?.length ? <Tag color="red">{value.length}</Tag> : <Tag>0</Tag>,
    },
    {
      title: t('sop.ui.actions'),
      key: 'actions',
      fixed: 'right',
      width: 250,
      render: (_: unknown, record) => (
        <ActionButtons
          items={[
            {
              key: 'detail',
              label: t('sop.ui.detail'),
              icon: <EyeOutlined />,
              type: 'link',
              onClick: () => setSelectedId(record.id),
            },
            {
              key: 'continue',
              label: t('sop.ui.continueExecution'),
              icon: <PlayCircleOutlined />,
              type: 'link',
              disabled: !['pending', 'in_progress', 'overdue'].includes(record.status),
              onClick: () => navigate(`/sop/${record.sopId}/execute?executionId=${record.id}`),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <PageContainer
      title={t('sop.executions')}
      description={t('sop.ui.executionDescription')}
      extra={(
        <ActionButtons
          items={[
            {
              key: 'export',
              label: t('sop.ui.exportCsv'),
              icon: <DownloadOutlined />,
              size: 'middle',
              disabled: !records.length,
              onClick: exportCsv,
            },
          ]}
        />
      )}
    >
      <MetricStrip
        className="mb-5"
        items={[
          { key: 'total', label: t('sop.ui.executionTotal'), value: stats.total, tone: 'primary' },
          { key: 'completed', label: t('sop.ui.completedExecutions'), value: stats.completed, tone: 'success' },
          { key: 'open', label: t('sop.ui.openExecutions'), value: stats.open, tone: 'warning' },
          { key: 'exceptions', label: t('sop.ui.exceptionRecords'), value: stats.exceptions, tone: 'danger' },
        ]}
      />

      <FilterBar className="mb-5">
        <Input.Search
          allowClear
          placeholder={t('sop.code')}
          value={sopId}
          onChange={(event) => { setSopId(event.target.value || undefined); setPage(1); }}
        />
        <Select
          allowClear
          showSearch={{ optionFilterProp: 'label' }}
          placeholder={t('sop.ui.executor')}
          value={executorId}
          onChange={(value) => { setExecutorId(value); setPage(1); }}
          options={members.map((member) => ({
            value: member.id,
            label: member.realName || member.username,
          }))}
        />
        <Select
          allowClear
          placeholder={t('sop.status')}
          value={status}
          onChange={(value) => { setStatus(value); setPage(1); }}
          options={Object.entries(statusMap).map(([value, config]) => ({ value, label: config.label }))}
        />
        <RangePicker showTime onChange={(value) => { setRange(value); setPage(1); }} />
      </FilterBar>

      <Card variant="borderless" className="rounded-2xl shadow-sm">
        <QueryState
          status={isLoading ? 'loading' : executionListQuery.isError ? 'error' : records.length ? 'ready' : 'empty'}
          title={t('sop.ui.noExecutions')}
          description={executionListQuery.isError ? t('sop.ui.executionLoadFailed') : t('sop.ui.emptyDescription')}
          error={executionListQuery.error}
          onRetry={() => void executionListQuery.refetch()}
        >
        <ResponsiveTable<SopExecution>
          rowKey="id"
          loading={isLoading}
          columns={columns}
          dataSource={records}
          pagination={{
            current: page,
            pageSize: size,
            total: data?.total || 0,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => t('common.total', { total }),
            onChange: (nextPage, nextSize) => {
              setPage(nextPage);
              setSize(nextSize);
            },
          }}
        />
        </QueryState>
      </Card>

      <Drawer title={t('sop.ui.executionDetail')} open={Boolean(selectedId)} size={760} onClose={() => setSelectedId(undefined)}>
        {!selected ? <Empty /> : (
          <Space orientation="vertical" size="large" className="w-full">
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label={t('sop.ui.sopLabel')}>{selected.sopName || selected.sopId}</Descriptions.Item>
              <Descriptions.Item label={t('sop.version')}>{selected.sopVersion}</Descriptions.Item>
              <Descriptions.Item label={t('sop.status')}>{statusMap[selected.status]?.label || selected.status}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.executor')}>
                <PersonDisplay
                  compact
                  person={{
                    id: selected.executorId,
                    name: selected.executorId ? memberById.get(selected.executorId)?.realName : undefined,
                    username: selected.executorId ? memberById.get(selected.executorId)?.username : undefined,
                  }}
                />
              </Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.department')}>
                <DepartmentDisplay department={{
                  id: selected.departmentId,
                  name: selected.departmentId ? departmentById.get(selected.departmentId)?.name : undefined,
                  unavailable: !!selected.departmentId && !departmentById.get(selected.departmentId),
                }} />
              </Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.startTime')}>{selected.actualStartAt ? formatDateTime(selected.actualStartAt) : '-'}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.endTime')}>{selected.actualEndAt ? formatDateTime(selected.actualEndAt) : '-'}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.score')}>{selected.score ?? '-'}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.remark')}>{selected.remark || '-'}</Descriptions.Item>
            </Descriptions>

            <div>
              <Title level={5}>{t('sop.ui.checklistResult')}</Title>
              <Space orientation="vertical" className="w-full">
                {(selected.checklistResult || []).map((item, index) => (
                  <ChecklistResultCard key={String(item.itemId || index)} item={item} />
                ))}
              </Space>
            </div>

            <div>
              <Title level={5}>{t('sop.ui.exceptionRecords')}</Title>
              {selected.exceptionRecords?.length ? (
                <Space orientation="vertical" className="w-full">
                  {selected.exceptionRecords.map((item, index) => (
                    <Card key={index} size="small" className="border-red-100 bg-red-50/60">
                      <Text strong>{String(item.type || t('sop.ui.exceptionDefault'))}</Text>
                      <div className="mt-1 text-sm">{String(item.description || '-')}</div>
                    </Card>
                  ))}
                </Space>
              ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('sop.ui.noExceptions')} />}
            </div>

            <div>
              <Title level={5}>{t('sop.ui.signatures')}</Title>
              {selected.signatures?.length ? (
                <Space orientation="vertical" className="w-full">
                  {selected.signatures.map((item, index) => (
                    <Card key={index} size="small">
                      <Space wrap>
                        <Tag color="blue">{String(item.role || t('sop.ui.signerDefault'))}</Tag>
                        <Text strong>{String(item.name || '-')}</Text>
                        <Text type="secondary">{item.signedAt ? formatDateTime(String(item.signedAt)) : ''}</Text>
                      </Space>
                    </Card>
                  ))}
                </Space>
              ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('sop.ui.noSignatures')} />}
            </div>
          </Space>
        )}
      </Drawer>
    </PageContainer>
  );
}

function ChecklistResultCard({ item }: { item: SopExecutionChecklistResult }) {
  const { t } = useTranslation();
  return (
    <Card size="small" className={item.completed ? 'border-emerald-100 bg-emerald-50/40' : 'border-slate-200'}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Text strong>{item.itemContent}</Text>
          <div className="mt-1 text-xs text-slate-500">{item.checkType}{item.required ? ` · ${t('sop.ui.required')}` : ''}</div>
        </div>
        <Tag color={item.completed ? 'success' : 'default'}>{item.completed ? t('sop.ui.completed') : t('sop.ui.notCompleted')}</Tag>
      </div>
      {item.value !== undefined && item.value !== null && (
        <div className="mt-2 rounded-lg bg-white p-2 text-sm">{t('sop.ui.result')}: {String(item.value)}</div>
      )}
      {item.remark && <div className="mt-2 text-xs text-slate-500">{t('sop.ui.remark')}: {String(item.remark)}</div>}
    </Card>
  );
}
