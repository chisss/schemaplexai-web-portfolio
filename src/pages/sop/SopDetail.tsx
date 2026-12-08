import { useState } from 'react';
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Modal,
  Row,
  Space,
  Steps,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DiffOutlined,
  EditOutlined,
  FileMarkdownOutlined,
  PlayCircleOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import MarkdownPreview from '@/components/MarkdownPreview/MarkdownPreview';
import StatusTag from '@/components/StatusTag/StatusTag';
import { ActionButtons, MetricStrip, PersonDisplay } from '@/components/ui';
import {
  diffSopVersions,
  useArchiveSop,
  useApproveSop,
  useExecutionList,
  useRejectSop,
  useRollbackSopVersion,
  useSopCategories,
  useSopDetail,
  useSopVersions,
  useSubmitSop,
} from '@/api/sop';
import { useDepartments, useOrganizationMembers, usePositions } from '@/api/organization';
import { useAuthStore } from '@/store/useAuthStore';
import type { SopDiff, SopExecution, SopVersion } from '@/types/sop';
import { formatDateTime } from '@/utils/date';

const { Text, Title } = Typography;

const LIFECYCLE = [
  { key: 'draft', titleKey: 'sop.statusDraft' },
  { key: 'review', titleKey: 'sop.statusReview' },
  { key: 'published', titleKey: 'sop.statusPublished' },
  { key: 'archived', titleKey: 'sop.statusArchived' },
];

export default function SopDetail() {
  const { t } = useTranslation();
  const { message } = AntApp.useApp();
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const { hasPermission } = useAuthStore();
  const { data: sop, isLoading, isError } = useSopDetail(id);
  const { data: categories = [] } = useSopCategories(sop?.industry);
  const { data: departments = [], isError: departmentsError } = useDepartments();
  const { data: positions = [] } = usePositions();
  const { data: members = [] } = useOrganizationMembers();
  const { data: versionData = [] } = useSopVersions(id);
  const { data: executionPage } = useExecutionList({ sopId: id, size: 100 });
  const submitSop = useSubmitSop();
  const approveSopMutation = useApproveSop();
  const rejectSopMutation = useRejectSop();
  const rollbackVersion = useRollbackSopVersion();
  const archiveSopMutation = useArchiveSop();
  const [selectedVersions, setSelectedVersions] = useState<[string?, string?]>([]);
  const [diffOpen, setDiffOpen] = useState(false);
  const [diff, setDiff] = useState<SopDiff>();
  const diffMutation = useMutation({
    mutationFn: ({ source, target }: { source: string; target: string }) =>
      diffSopVersions(id, source, target),
    onSuccess: (response) => {
      setDiff(response.data);
      setDiffOpen(true);
    },
  });

  const canUpdate = hasPermission('sop:update');
  const executions = executionPage?.records || [];
  const versions = (versionData as SopVersion[]) || [];

  const categoryLabel = sop?.category
    ? categories.find((item) => item.code === sop.category)?.name || sop.category
    : '-';
  const departmentNames = (sop?.departmentIds || [])
    .map((id) => departments.find((item) => item.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  const departmentDisplay = !sop?.departmentIds?.length
    ? t('common.notSet')
    : departmentsError || departmentNames.length === 0
      ? t('common.departmentUnavailable')
      : departmentNames.length < sop.departmentIds.length
        ? `${departmentNames.join('、')} · ${t('common.departmentUnavailable')}`
        : departmentNames.join('、');
  const positionNames = (sop?.positionIds || [])
    .map((id) => positions.find((item) => item.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  const ownerMember = members.find((item) => item.id === sop?.owner);

  const lifecycleIndex = Math.max(0, LIFECYCLE.findIndex((item) => item.key === sop?.status));
  const completionPercent = sop?.totalExecutions
    ? Math.round(((sop.completedExecutions || 0) / sop.totalExecutions) * 100)
    : 0;
  const rdExtension = sop?.profileData?.rd_extension as {
    jiraTicket?: string;
    targetBranch?: string;
    workspaceIds?: string[];
  } | undefined;
  const industryLabel = sop?.industry
    ? t(`sop.industry${sop.industry.split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('')}`)
    : '-';
  const priorityLabel = sop?.priority
    ? t(`sop.ui.priority${sop.priority.charAt(0).toUpperCase()}${sop.priority.slice(1)}`)
    : '-';

  const handleSubmit = async () => {
    await submitSop.mutateAsync(id);
    message.success(t('sop.ui.submitted'));
  };

  const handleApprove = async () => {
    await approveSopMutation.mutateAsync(id);
    message.success(t('sop.ui.approvedSuccess'));
  };

  const handleReject = async () => {
    await rejectSopMutation.mutateAsync(id);
    message.success(t('sop.ui.rejected'));
  };

  const handleArchive = async () => {
    await archiveSopMutation.mutateAsync(id);
    message.success(t('sop.ui.archivedSuccess'));
  };

  const selectVersion = (versionId: string) => {
    setSelectedVersions((previous) => {
      if (!previous[0]) return [versionId, undefined];
      if (!previous[1]) return [previous[0], versionId];
      return [versionId, undefined];
    });
  };

  const handleDiff = () => {
    if (!selectedVersions[0] || !selectedVersions[1]) {
      message.warning(t('sop.ui.selectTwoVersions'));
      return;
    }
    diffMutation.mutate({ source: selectedVersions[0], target: selectedVersions[1] });
  };

  if (isLoading) {
    return <PageContainer title={t('sop.detail')}><Card loading /></PageContainer>;
  }

  if (isError || !sop) {
    return (
      <PageContainer
        title={t('sop.detail')}
        extra={(
          <ActionButtons
            items={[{ key: 'back', label: t('sop.ui.back'), icon: <ArrowLeftOutlined />, onClick: () => navigate(-1) }]}
          />
        )}
      >
        <Alert type="error" showIcon message={t('sop.ui.loadFail')} />
      </PageContainer>
    );
  }

  const executionColumns: ColumnsType<SopExecution> = [
    {
      title: t('sop.ui.executionInstance'),
      dataIndex: 'id',
      width: 170,
      render: (value: string) => <Text className="font-mono text-xs">{value}</Text>,
    },
    { title: t('sop.ui.versionLabel'), dataIndex: 'sopVersion', width: 110 },
    {
      title: t('sop.status'),
      dataIndex: 'status',
      width: 110,
      render: (value: string) => {
        const map: Record<string, { color: string; label: string }> = {
          pending: { color: 'default', label: t('sop.executionPending') },
          in_progress: { color: 'processing', label: t('sop.statusExecuting') },
          completed: { color: 'success', label: t('sop.ui.completed') },
          overdue: { color: 'warning', label: t('sop.executionOverdue') },
          cancelled: { color: 'default', label: t('sop.executionCancelled') },
        };
        const config = map[value] || { color: 'default', label: value };
        return <Tag color={config.color}>{config.label}</Tag>;
      },
    },
    {
      title: t('sop.ui.executor'),
      dataIndex: 'executorId',
      width: 180,
      render: (value?: string) => {
        const member = members.find((item) => item.id === value);
        return <PersonDisplay compact person={{ id: value, name: member?.realName, username: member?.username }} />;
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
    { title: t('sop.ui.score'), dataIndex: 'score', width: 90, render: (value?: number) => value ?? '-' },
    {
      title: t('sop.ui.actions'),
      key: 'actions',
      width: 110,
      render: (_: unknown, record) => (
        <ActionButtons
          items={[{
            key: 'continue',
            label: t('sop.ui.continueExecution'),
            type: 'link',
            onClick: () => navigate(`/sop/${sop.id}/execute?executionId=${record.id}`),
          }]}
        />
      ),
    },
  ];

  const versionColumns: ColumnsType<SopVersion> = [
    {
      title: t('sop.sectionChecklist'),
      dataIndex: 'sectionTitle',
      width: 180,
      render: (value: string, record) => <span>{value || record.sectionKey}</span>,
    },
    { title: t('sop.ui.versionLabel'), dataIndex: 'versionNumber', width: 100, render: (value: number) => <Tag>v{value}</Tag> },
    { title: t('sop.ui.changeSummary'), dataIndex: 'changeSummary', ellipsis: true },
    {
      title: t('common.createTime'),
      dataIndex: 'createdAt',
      width: 180,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: t('sop.ui.select'),
      key: 'select',
      width: 110,
      render: (_: unknown, record) => (
        <Button
          type={selectedVersions.includes(record.id) ? 'primary' : 'link'}
          size="small"
          onClick={() => selectVersion(record.id)}
        >
          {selectedVersions.includes(record.id) ? t('sop.ui.selected') : t('sop.ui.select')}
        </Button>
      ),
    },
    {
      title: t('sop.ui.actions'),
      key: 'rollback',
      width: 110,
      render: (_: unknown, record) => canUpdate && ['draft', 'review'].includes(sop.status) ? (
        <ActionButtons
          items={[{
            key: 'rollback',
            label: t('sop.ui.rollback'),
            type: 'link',
            confirmTitle: t('sop.ui.rollbackConfirm', { section: record.sectionTitle, version: record.versionNumber }),
            confirmDescription: t('sop.ui.rollbackHint'),
            onClick: async () => {
              await rollbackVersion.mutateAsync({ sopId: id, versionId: record.id });
              message.success(t('sop.ui.rollbackSuccess'));
            },
          }]}
        />
      ) : '-',
    },
  ];

  const tabItems = [
    {
      key: 'overview',
      label: t('sop.ui.overview'),
      children: (
        <Space orientation="vertical" size="large" className="w-full">
          {(sop.totalExecutions || 0) > 0 ? (
            <MetricStrip
              items={[
                { key: 'total', label: t('sop.ui.totalExecutions'), value: sop.totalExecutions || 0, tone: 'primary' },
                { key: 'completed', label: t('sop.ui.completedExecutions'), value: sop.completedExecutions || 0, tone: 'success' },
                { key: 'open', label: t('sop.ui.inProgressExecutions'), value: sop.openExecutions || 0, tone: 'warning' },
                { key: 'rate', label: t('sop.ui.completionRate'), value: completionPercent, unit: '%' },
              ]}
            />
          ) : (
            <Alert
              type="info"
              showIcon
              title={t('sop.ui.noExecutionsYet')}
              description={t('sop.ui.noExecutionsYetDescription')}
            />
          )}
          <Card title={t('sop.ui.basicInfo')} className="rounded-2xl">
            <Descriptions column={{ xs: 1, md: 2 }} bordered>
              <Descriptions.Item label={t('sop.code')}>{sop.code}</Descriptions.Item>
              <Descriptions.Item label={t('sop.industry')}><Tag color="blue">{industryLabel}</Tag></Descriptions.Item>
              <Descriptions.Item label={t('sop.category')}><Tag>{categoryLabel}</Tag></Descriptions.Item>
              <Descriptions.Item label={t('sop.version')}>{sop.version}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.priorityLabel')}><Tag color={sop.priority === 'critical' ? 'red' : 'blue'}>{priorityLabel}</Tag></Descriptions.Item>
              <Descriptions.Item label={t('sop.owner')}>
                <PersonDisplay
                  compact
                  person={{ id: sop.owner, name: sop.ownerName || ownerMember?.realName, username: ownerMember?.username }}
                />
              </Descriptions.Item>
              <Descriptions.Item label={t('sop.effectiveDate')}>{sop.effectiveDate ? formatDateTime(sop.effectiveDate) : '-'}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.applicableDepartment')}>
                {departmentDisplay}
              </Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.applicablePosition')}>
                {positionNames.length ? positionNames.join('、') : '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.workflowInstance')}>
                {sop.workflowInstanceId ? (
                  <Button type="link" className="!h-auto !px-0 font-mono" onClick={() => navigate(`/workflow/${sop.workflowInstanceId}`)}>
                    {sop.workflowInstanceId}
                  </Button>
                ) : '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.currentNode')}>{sop.currentNodeLabel || sop.currentNodeId || '-'}</Descriptions.Item>
              <Descriptions.Item label={t('sop.tags')}>
                <Space wrap>{(sop.tags || []).map((tag) => <Tag key={tag}>{tag}</Tag>)}</Space>
              </Descriptions.Item>
            </Descriptions>
            {sop.description && (
              <div className="mt-5 rounded-2xl bg-slate-50 p-5">
                <Title level={5}><FileMarkdownOutlined /> {t('sop.ui.businessBackground')}</Title>
                <MarkdownPreview content={sop.description} />
              </div>
            )}
            {rdExtension && (
              <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-5">
                <Title level={5}>{t('sop.ui.rdFields')}</Title>
                <Descriptions column={3} size="small">
                  <Descriptions.Item label="Jira">{rdExtension.jiraTicket || '-'}</Descriptions.Item>
                  <Descriptions.Item label={t('sop.ui.branch')}>{rdExtension.targetBranch || '-'}</Descriptions.Item>
                  <Descriptions.Item label={t('sop.ui.workspace')}>{rdExtension.workspaceIds?.join(', ') || '-'}</Descriptions.Item>
                </Descriptions>
              </div>
            )}
          </Card>
          <Card title={t('sop.ui.lifecycle')} className="rounded-2xl">
            <Steps
              current={lifecycleIndex}
              responsive
              items={LIFECYCLE.map((item) => ({ title: t(item.titleKey) }))}
            />
            <Alert
              className="mt-4"
              type={sop.status === 'review' ? 'warning' : 'info'}
              showIcon
              title={t('sop.ui.documentLifecycleOnly')}
              description={sop.status === 'review'
                ? t('sop.ui.reviewRejectBranch')
                : t('sop.ui.executionLifecycleSeparate')}
            />
          </Card>
        </Space>
      ),
    },
    {
      key: 'document',
      label: t('sop.ui.sopDocument'),
      children: (
        <div className="grid gap-5 xl:grid-cols-[220px_minmax(0,1fr)]">
          <Card title={t('sop.ui.sectionDirectory')} size="small" className="h-fit rounded-2xl xl:sticky xl:top-4">
            <Space orientation="vertical" className="w-full">
              {(sop.documents || []).map((section, index) => (
                <Button
                  key={section.sectionKey}
                  type="text"
                  className="w-full !justify-start"
                  onClick={() => globalThis.document.getElementById(`sop-section-${section.sectionKey}`)?.scrollIntoView({ behavior: 'smooth' })}
                >
                  {index + 1}. {section.sectionTitle}
                </Button>
              ))}
            </Space>
          </Card>
          <Card className="rounded-2xl">
            {(sop.documents || []).length === 0 ? (
              <Empty description={t('sop.ui.noSections')} />
            ) : (
              <Space orientation="vertical" size={28} className="w-full">
                {(sop.documents || []).map((document) => (
                  <section key={document.sectionKey} id={`sop-section-${document.sectionKey}`}>
                    <Title level={3}>{document.sectionTitle}</Title>
                    <div className="mb-3 flex items-center gap-2 text-xs text-slate-400">
                      <Tag>{document.sectionKey}</Tag>
                      <span>{t('sop.ui.versionPrefix', { version: document.version })}</span>
                      <span>{t('sop.ui.characters', { count: document.wordCount || 0 })}</span>
                    </div>
                    <MarkdownPreview content={document.content || t('sop.ui.noContent')} />
                  </section>
                ))}
              </Space>
            )}
          </Card>
        </div>
      ),
    },
    {
      key: 'versions',
      label: t('sop.ui.versionHistory'),
      children: (
        <Card className="rounded-2xl">
          <div className="mb-4 flex items-center justify-between">
            <Text type="secondary">{t('sop.ui.chooseVersions')}</Text>
            <Button icon={<DiffOutlined />} onClick={handleDiff} loading={diffMutation.isPending}>{t('sop.ui.compareVersions')}</Button>
          </div>
          <Table<SopVersion>
            rowKey="id"
            columns={versionColumns}
            dataSource={versions}
            pagination={{ pageSize: 20 }}
          />
        </Card>
      ),
    },
    {
      key: 'executions',
      label: t('sop.ui.executionRecords'),
      children: (
        <Card className="rounded-2xl">
          <Table<SopExecution>
            rowKey="id"
            columns={executionColumns}
            dataSource={executions}
            pagination={{ pageSize: 20 }}
          />
        </Card>
      ),
    },
    {
      key: 'improvement',
      label: t('sop.ui.improvement'),
      children: (sop.totalExecutions || 0) === 0 ? (
        <Alert
          type="info"
          showIcon
          title={t('sop.ui.noExecutionsYet')}
          description={t('sop.ui.improvementPendingExecution')}
        />
      ) : (
        <Row gutter={[16, 16]}>
          <Col xs={24} md={8}><Card><Statistic title={t('sop.ui.completionRate')} value={completionPercent} suffix="%" /></Card></Col>
          <Col xs={24} md={8}><Card><Statistic title={t('sop.ui.checklistCount')} value={sop.checklistItems?.length || 0} /></Card></Col>
          <Col xs={24} md={8}><Card><Statistic title={t('sop.ui.openExecutions')} value={sop.openExecutions || 0} /></Card></Col>
          <Col span={24}>
            <Alert
              type="info"
              showIcon
              message={t('sop.ui.improvementSuggestion')}
              description={
                completionPercent < 80
                  ? t('sop.ui.lowCompletionSuggestion')
                  : t('sop.ui.goodCompletionSuggestion')
              }
            />
          </Col>
        </Row>
      ),
    },
  ];

  return (
    <PageContainer
      title={sop.name}
      description={`${sop.code} · ${industryLabel} · v${sop.version}`}
      extra={
        <ActionButtons
          items={[
            {
              key: 'back',
              label: t('sop.ui.back'),
              icon: <ArrowLeftOutlined />,
              size: 'middle',
              onClick: () => navigate(-1),
            },
            {
              key: 'edit',
              label: t('sop.edit'),
              icon: <EditOutlined />,
              type: 'primary',
              size: 'middle',
              permission: 'sop:update',
              disabled: !['draft', 'review'].includes(sop.status),
              onClick: () => navigate(`/sop/${sop.id}/edit`),
            },
            {
              key: 'execute',
              label: t('sop.ui.executeSop'),
              icon: <PlayCircleOutlined />,
              size: 'middle',
              permission: 'sop:execute',
              disabled: !['published', 'executing'].includes(sop.status),
              onClick: () => navigate(`/sop/${sop.id}/execute`),
            },
            {
              key: 'submit',
              label: t('sop.submit'),
              icon: <SendOutlined />,
              size: 'middle',
              permission: 'sop:submit',
              disabled: sop.status !== 'draft',
              loading: submitSop.isPending,
              confirmTitle: t('sop.ui.submitConfirm'),
              onClick: handleSubmit,
            },
            {
              key: 'approve',
              label: sop.workflowInstanceId ? t('sop.ui.approveWorkflow') : t('sop.ui.approveDirect'),
              icon: <CheckCircleOutlined />,
              type: 'primary',
              size: 'middle',
              permission: 'sop:approve',
              disabled: sop.status !== 'review',
              loading: approveSopMutation.isPending,
              confirmTitle: t('sop.ui.approveConfirm'),
              onClick: handleApprove,
            },
            {
              key: 'reject',
              label: t('sop.reject'),
              icon: <CloseCircleOutlined />,
              danger: true,
              size: 'middle',
              permission: 'sop:approve',
              disabled: sop.status !== 'review',
              loading: rejectSopMutation.isPending,
              confirmTitle: t('sop.ui.rejectConfirm'),
              onClick: handleReject,
            },
            {
              key: 'archive',
              label: t('sop.archive'),
              size: 'middle',
              permission: 'sop:archive',
              disabled: !['published', 'executing'].includes(sop.status),
              loading: archiveSopMutation.isPending,
              confirmTitle: t('sop.ui.archiveConfirm'),
              onClick: handleArchive,
            },
          ]}
        />
      }
    >
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <StatusTag status={sop.status} type="sop" />
        <Tag color="blue">{industryLabel}</Tag>
        <Tag>{categoryLabel}</Tag>
        <Text type="secondary">{t('sop.ui.lastUpdated', { time: formatDateTime(sop.updatedAt) })}</Text>
        {sop.sourceSpecId && <Tag color="purple">{t('sop.ui.migratedSpec')}</Tag>}
      </div>
      <Tabs className="sop-detail-tabs" items={tabItems} />

      <Modal
        title={t('sop.ui.versionDiff')}
        open={diffOpen}
        width={900}
        footer={null}
        onCancel={() => setDiffOpen(false)}
      >
        <div className="max-h-[65vh] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs text-slate-200">
          {diff?.lines?.map((line, index) => (
            <div
              key={`${index}-${line.type}`}
              className={
                line.type === 'added'
                  ? 'bg-emerald-500/15 text-emerald-200'
                  : line.type === 'removed'
                    ? 'bg-red-500/15 text-red-200'
                    : ''
              }
            >
              <span className="mr-3 inline-block w-5 text-slate-500">
                {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
              </span>
              {line.content || ' '}
            </div>
          ))}
        </div>
      </Modal>
    </PageContainer>
  );
}
