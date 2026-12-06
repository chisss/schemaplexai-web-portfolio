import { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Drawer,
  Empty,
  Input,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import { useExecutionDetail, useExecutionList } from '@/api/sop';
import type { SopExecution, SopExecutionChecklistResult } from '@/types/sop';
import { formatDateTime } from '@/utils/date';

const { Text, Title } = Typography;
const { RangePicker } = DatePicker;

export default function SopExecutionList() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [sopId, setSopId] = useState<string>();
  const [executorId, setExecutorId] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [range, setRange] = useState<[any, any] | null>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const params = useMemo(() => ({
    page: 1,
    size: 200,
    sopId,
    executorId,
    status,
    startedFrom: range?.[0]?.toISOString(),
    startedTo: range?.[1]?.toISOString(),
  }), [executorId, range, sopId, status]);
  const { data, isLoading } = useExecutionList(params);
  const { data: selected } = useExecutionDetail(selectedId || '');
  const records = data?.records || [];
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
      [t('sop.ui.executionId'), t('sop.code'), t('sop.name'), t('sop.version'), t('sop.status'), t('sop.ui.executor'), t('sop.ui.startTime'), t('sop.ui.endTime'), t('sop.ui.score'), t('sop.ui.exceptionRecords')],
      ...records.map((item) => [
        item.id,
        item.sopCode || '',
        item.sopName || '',
        item.sopVersion,
        item.status,
        item.executorId || '',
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
    { title: t('sop.ui.executor'), dataIndex: 'executorId', width: 150 },
    { title: t('sop.ui.department'), dataIndex: 'departmentId', width: 150 },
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
      width: 150,
      render: (_: unknown, record) => (
        <Space>
          <Button type="link" className="!px-0" icon={<EyeOutlined />} onClick={() => setSelectedId(record.id)}>{t('sop.ui.detail')}</Button>
          {['pending', 'in_progress', 'overdue'].includes(record.status) && (
            <Button type="link" className="!px-0" icon={<PlayCircleOutlined />} onClick={() => navigate(`/sop/${record.sopId}/execute?executionId=${record.id}`)}>
              {t('sop.ui.continueExecution')}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      title={t('sop.executions')}
      description={t('sop.ui.executionDescription')}
      extra={<Button icon={<DownloadOutlined />} onClick={exportCsv} disabled={!records.length}>{t('sop.ui.exportCsv')}</Button>}
    >
      <Row gutter={[16, 16]} className="mb-5">
        <Col xs={12} lg={6}><Card><Statistic title={t('sop.ui.executionTotal')} value={stats.total} prefix={<PlayCircleOutlined />} /></Card></Col>
        <Col xs={12} lg={6}><Card><Statistic title={t('sop.ui.completedExecutions')} value={stats.completed} prefix={<CheckCircleOutlined />} /></Card></Col>
        <Col xs={12} lg={6}><Card><Statistic title={t('sop.ui.openExecutions')} value={stats.open} prefix={<ClockCircleOutlined />} /></Card></Col>
        <Col xs={12} lg={6}><Card><Statistic title={t('sop.ui.exceptionRecords')} value={stats.exceptions} prefix={<ExclamationCircleOutlined />} /></Card></Col>
      </Row>

      <Card variant="borderless" className="mb-5 rounded-2xl shadow-sm">
        <Space wrap>
          <Input.Search allowClear placeholder="SOP ID" value={sopId} onChange={(event) => setSopId(event.target.value || undefined)} style={{ width: 260 }} />
          <Input.Search allowClear placeholder={t('sop.ui.executor')} value={executorId} onChange={(event) => setExecutorId(event.target.value || undefined)} style={{ width: 200 }} />
          <Select
            allowClear
            placeholder={t('sop.status')}
            value={status}
            onChange={setStatus}
            style={{ width: 150 }}
            options={Object.entries(statusMap).map(([value, config]) => ({ value, label: config.label }))}
          />
          <RangePicker showTime onChange={(value) => setRange(value as [any, any] | null)} />
        </Space>
      </Card>

      <Card variant="borderless" className="rounded-2xl shadow-sm">
        <Table<SopExecution>
          rowKey="id"
          loading={isLoading}
          columns={columns}
          dataSource={records}
          scroll={{ x: 1450 }}
          pagination={{ pageSize: 20 }}
        />
      </Card>

      <Drawer title={t('sop.ui.executionDetail')} open={Boolean(selectedId)} width={760} onClose={() => setSelectedId(undefined)}>
        {!selected ? <Empty /> : (
          <Space direction="vertical" size="large" className="w-full">
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label={t('sop.ui.sopLabel')}>{selected.sopName || selected.sopId}</Descriptions.Item>
              <Descriptions.Item label={t('sop.version')}>{selected.sopVersion}</Descriptions.Item>
              <Descriptions.Item label={t('sop.status')}>{statusMap[selected.status]?.label || selected.status}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.executor')}>{selected.executorId || '-'}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.startTime')}>{selected.actualStartAt ? formatDateTime(selected.actualStartAt) : '-'}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.endTime')}>{selected.actualEndAt ? formatDateTime(selected.actualEndAt) : '-'}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.score')}>{selected.score ?? '-'}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.remark')}>{selected.remark || '-'}</Descriptions.Item>
            </Descriptions>

            <div>
              <Title level={5}>{t('sop.ui.checklistResult')}</Title>
              <Space direction="vertical" className="w-full">
                {(selected.checklistResult || []).map((item, index) => (
                  <ChecklistResultCard key={String(item.itemId || index)} item={item} />
                ))}
              </Space>
            </div>

            <div>
              <Title level={5}>{t('sop.ui.exceptionRecords')}</Title>
              {selected.exceptionRecords?.length ? (
                <Space direction="vertical" className="w-full">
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
                <Space direction="vertical" className="w-full">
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
