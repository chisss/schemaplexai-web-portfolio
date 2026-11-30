import { Button, Popconfirm, Select, Space, Table, Tag, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { useMemoryJobs, useReplayMemoryJob } from '@/api/memoryJob';
import type { MemoryJob } from '@/api/memoryJob';

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'blue',
  RUNNING: 'processing',
  SUCCEEDED: 'green',
  RETRYABLE: 'orange',
  DEAD_LETTER: 'red',
  CANCELLED: 'default',
};

export default function MemoryJobTab() {
  const [status, setStatus] = useState<string>();
  const { data: jobs = [], isLoading, refetch } = useMemoryJobs(status);
  const replay = useReplayMemoryJob();

  return (
    <Space direction="vertical" style={{ width: '100%' }}>
      <Space wrap>
        <Select
          allowClear
          style={{ width: 180 }}
          placeholder="任务状态"
          value={status}
          onChange={setStatus}
          options={Object.keys(STATUS_COLORS).map((value) => ({ value, label: value }))}
        />
        <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isLoading}>
          刷新
        </Button>
        <Typography.Text type="secondary">
          每 30 秒刷新。积压、失败和死信任务可在此重放。
        </Typography.Text>
      </Space>
      <Table<MemoryJob>
        rowKey="id"
        dataSource={jobs}
        loading={isLoading}
        size="small"
        pagination={{ pageSize: 20 }}
        columns={[
          { title: '类型', dataIndex: 'jobType', width: 140 },
          {
            title: '状态',
            dataIndex: 'status',
            width: 130,
            render: (value: string) => <Tag color={STATUS_COLORS[value]}>{value}</Tag>,
          },
          {
            title: '尝试',
            key: 'attempts',
            width: 100,
            render: (_: unknown, record) => `${record.attempts}/${record.maxAttempts}`,
          },
          {
            title: '租约',
            dataIndex: 'leaseExpiresAt',
            width: 190,
            render: (value?: string) => value ? new Date(value).toLocaleString() : '-',
          },
          { title: '幂等键', dataIndex: 'idempotencyKey', ellipsis: true },
          {
            title: '操作',
            key: 'actions',
            width: 100,
            render: (_: unknown, record) => ['DEAD_LETTER', 'RETRYABLE'].includes(record.status) ? (
              <Popconfirm title="立即重放此任务？" onConfirm={() => replay.mutate(record.id)}>
                <Button size="small" icon={<ReloadOutlined />}>重放</Button>
              </Popconfirm>
            ) : null,
          },
        ]}
      />
    </Space>
  );
}
