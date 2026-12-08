import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ApartmentOutlined,
  BranchesOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  App as AntApp,
  Button,
  Drawer,
  Form,
  Input,
  Popconfirm,
  Progress,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useTranslation } from 'react-i18next';
import { BRAND_PRIMARY } from '@/theme/tokens';
import PageContainer from '@/components/PageContainer/PageContainer';
import { QueryState } from '@/components/ui';
import {
  useCreateSemanticModel,
  useUpdateSemanticModel,
  useCreateOntologyScope,
  useOntologyScopes,
  useDeleteSemanticModel,
  useSemanticModels,
} from '@/api/semantic';
import type {
  SemanticModel,
  SemanticModelCreateDTO,
  SemanticModelQueryDTO,
  SemanticModelStatus,
  SemanticVersionStatus,
} from '@/types/semantic';
import { formatDateTime } from '@/utils/date';
import { useAuthStore } from '@/store/useAuthStore';
import './semantic.css';

const { Text, Paragraph } = Typography;

type ModelForm = SemanticModelCreateDTO & { systemName?: string; domainName?: string };
const newScopeKey = 'new-scope';

const versionColor: Record<SemanticVersionStatus, string> = {
  draft: 'blue',
  validating: 'processing',
  invalid: 'error',
  published: 'success',
  archived: 'default',
};

export default function SemanticModelCatalog() {
  const { t } = useTranslation();
  const { message } = AntApp.useApp();
  const navigate = useNavigate();
  const [form] = Form.useForm<ModelForm>();
  const scopeSelection = Form.useWatch('scopeId', form);
  const canManage = useAuthStore((auth) => auth.hasPermission('semantic:model:manage'));
  const scopesQuery = useOntologyScopes();
  const createScope = useCreateOntologyScope();
  const scopeOptions = (scopesQuery.data ?? []).map((scope) => ({ value: scope.id, label: `${scope.systemName} / ${scope.domainName}` }));
  const [query, setQuery] = useState<SemanticModelQueryDTO>({ page: 1, size: 20 });
  const [keyword, setKeyword] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [assignModel, setAssignModel] = useState<SemanticModel>();
  const updateModel = useUpdateSemanticModel();
  const modelsQuery = useSemanticModels(query);
  const createModel = useCreateSemanticModel();
  const deleteModel = useDeleteSemanticModel();
  const records = useMemo(() => modelsQuery.data?.records ?? [], [modelsQuery.data?.records]);

  const statistics = useMemo(() => ({
    total: modelsQuery.data?.total ?? 0,
    published: records.filter((item) => item.validationStatus === 'published').length,
    draft: records.filter((item) => ['draft', 'invalid'].includes(item.validationStatus ?? '')).length,
    averageCoverage: records.length
      ? Math.round(records.reduce((sum, item) => sum + (item.mappingCoverage ?? 0), 0) / records.length)
      : 0,
  }), [modelsQuery.data?.total, records]);

  const statusLabel = (status: SemanticModelStatus) =>
    t(`semantic.status.model.${status}`);

  const versionStatusLabel = (status?: SemanticVersionStatus) =>
    status ? t(`semantic.status.version.${status}`) : t('semantic.catalog.notPublished');

  const submitCreate = async () => {
    try {
      const values = await form.validateFields();
      const scope = values.scopeId === newScopeKey
        ? (await createScope.mutateAsync({
          systemName: values.systemName?.trim() ?? '', domainName: values.domainName?.trim() ?? '',
        })).data
        : scopesQuery.data?.find((item) => item.id === values.scopeId);
      if (!scope) return;
      const payload = {
        name: (assignModel?.name ?? values.name).trim(),
        domain: scope.domainName,
        scopeId: scope.id,
        description: assignModel?.description ?? values.description?.trim(),
      };
      if (assignModel) {
        await updateModel.mutateAsync({ id: assignModel.id, data: { ...payload, expectedRevision: assignModel.revision } });
        message.success(t('semantic.configuration.scopeAssigned'));
      } else {
        const response = await createModel.mutateAsync(payload);
        message.success(t('semantic.catalog.createSuccess'));
        navigate(`/data-management/semantic-models/${response.data.id}/configuration?new=1`);
      }
      setCreateOpen(false);
      setAssignModel(undefined);
      form.resetFields();
    } catch {
      // 表单和请求层已展示具体错误。
    }
  };

  const handleDelete = async (model: SemanticModel) => {
    await deleteModel.mutateAsync(model.id);
    message.success(t('common.deleteSuccess'));
  };

  const columns: ColumnsType<SemanticModel> = [
    {
      title: t('semantic.catalog.columns.model'),
      key: 'model',
      width: 290,
      render: (_, record) => (
        <button
          type="button"
          className="semantic-model-link"
          onClick={() => navigate(`/data-management/semantic-models/${record.id}`)}
        >
          <span className="semantic-model-link__icon"><ApartmentOutlined /></span>
          <span className="semantic-model-link__content">
            <strong>{record.name}</strong>
            <span>{record.description || t('common.noDescription')}</span>
          </span>
        </button>
      ),
    },
    {
      title: t('semantic.catalog.columns.domain'),
      dataIndex: 'domain',
      width: 150,
      render: (domain: string, record) => (
        <Tag variant="filled">{scopeOptions.find((option) => option.value === record.scopeId)?.label ?? domain}</Tag>
      ),
    },
    {
      title: t('semantic.catalog.columns.version'),
      width: 150,
      render: (_, record) => (
        <Space size={6}>
          <Text>{record.activeVersionNo ? `v${record.activeVersionNo}` : '-'}</Text>
          <Tag color={record.validationStatus ? versionColor[record.validationStatus] : 'default'}>
            {versionStatusLabel(record.validationStatus)}
          </Tag>
        </Space>
      ),
    },
    {
      title: t('semantic.catalog.columns.coverage'),
      dataIndex: 'mappingCoverage',
      width: 170,
      render: (coverage?: number) => (
        <Progress
          percent={coverage ?? 0}
          size="small"
          strokeColor={(coverage ?? 0) >= 80 ? '#16a34a' : BRAND_PRIMARY}
        />
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      width: 110,
      render: (status: SemanticModelStatus) => (
        <Tag color={status === 'active' ? 'success' : 'default'}>{statusLabel(status)}</Tag>
      ),
    },
    {
      title: t('common.updateTime'),
      dataIndex: 'updatedAt',
      width: 180,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 220,
      fixed: 'right',
      render: (_, record) => (
        <Space size={2}>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => navigate(`/data-management/semantic-models/${record.id}`)}
          >
            {t('semantic.catalog.openWorkbench')}
          </Button>
          {canManage && <Button
            type="link"
            size="small"
            icon={<BranchesOutlined />}
            onClick={() => navigate(`/data-management/semantic-models/${record.id}/configuration?new=1`)}
          >
            {t('semantic.catalog.newDraft')}
          </Button>}
          {canManage && !record.scopeId && <Button type="link" size="small" onClick={() => {
            form.resetFields();
            setAssignModel(record);
            setCreateOpen(true);
          }}>{t('semantic.configuration.assignScope')}</Button>}
          {canManage && record.status === 'archived' && (
            <Popconfirm
              title={t('semantic.catalog.deleteConfirm')}
              onConfirm={() => void handleDelete(record)}
            >
              <Button type="text" danger size="small" icon={<DeleteOutlined />} aria-label={t('common.delete')} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      title={t('semantic.catalog.title')}
      description={t('semantic.catalog.description')}
      extra={canManage && (
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
          {t('semantic.catalog.create')}
        </Button>
      )}
    >
      <section className="semantic-metrics" aria-label={t('semantic.catalog.overview')}>
        <div><span>{t('semantic.catalog.metrics.total')}</span><strong>{modelsQuery.isError ? '—' : statistics.total}</strong></div>
        <div><span>{t('semantic.catalog.metrics.published')}</span><strong>{modelsQuery.isError ? '—' : statistics.published}</strong></div>
        <div><span>{t('semantic.catalog.metrics.draft')}</span><strong>{modelsQuery.isError ? '—' : statistics.draft}</strong></div>
        <div><span>{t('semantic.catalog.metrics.coverage')}</span><strong>{modelsQuery.isError ? '—' : `${statistics.averageCoverage}%`}</strong></div>
      </section>

      <section className="semantic-surface">
        <div className="semantic-filterbar">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            value={keyword}
            placeholder={t('semantic.catalog.searchPlaceholder')}
            onChange={(event) => setKeyword(event.target.value)}
            onPressEnter={() => setQuery((current) => ({ ...current, page: 1, keyword: keyword.trim() || undefined }))}
          />
          <Select
            allowClear showSearch={{ optionFilterProp: 'label' }}
            options={scopeOptions}
            placeholder={t('semantic.configuration.businessScope')}
            value={query.scopeId}
            onChange={(scopeId) => setQuery((current) => ({ ...current, page: 1, scopeId }))}
          />
          <Select
            allowClear
            placeholder={t('semantic.catalog.statusPlaceholder')}
            value={query.status}
            options={(['active', 'archived'] as SemanticModelStatus[]).map((status) => ({
              value: status,
              label: statusLabel(status),
            }))}
            onChange={(status) => setQuery((current) => ({ ...current, page: 1, status }))}
          />
          <Button
            icon={<SearchOutlined />}
            onClick={() => setQuery((current) => ({ ...current, page: 1, keyword: keyword.trim() || undefined }))}
          >
            {t('common.search')}
          </Button>
        </div>

        <QueryState
          status={modelsQuery.isLoading
            ? 'loading'
            : modelsQuery.isError
              ? 'error'
              : records.length === 0
                ? 'empty'
                : scopesQuery.isError
                  ? 'partial'
                  : 'ready'}
          title={scopesQuery.isError && !modelsQuery.isError
            ? t('semantic.catalog.scopeUnavailable')
            : t('semantic.catalog.emptyTitle')}
          description={modelsQuery.isError
            ? t('semantic.catalog.loadFailedDescription')
            : scopesQuery.isError
              ? t('semantic.catalog.scopeUnavailableDescription')
              : t('semantic.catalog.emptyDescription')}
          error={modelsQuery.error}
          onRetry={() => {
            void modelsQuery.refetch();
            if (scopesQuery.isError) void scopesQuery.refetch();
          }}
          lastUpdated={modelsQuery.dataUpdatedAt
            ? formatDateTime(new Date(modelsQuery.dataUpdatedAt).toISOString())
            : undefined}
          emptyIcon={<ApartmentOutlined />}
          emptyAction={canManage ? (
            <Button icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
              {t('semantic.catalog.create')}
            </Button>
          ) : undefined}
        >
          <Table
            rowKey="id"
            loading={modelsQuery.isLoading}
            columns={columns}
            dataSource={records}
            scroll={{ x: 1280 }}
            pagination={{
              current: query.page,
              pageSize: query.size,
              total: modelsQuery.data?.total ?? 0,
              showSizeChanger: true,
              showTotal: (total) => t('semantic.catalog.totalItems', { total }),
              onChange: (page, size) => setQuery((current) => ({ ...current, page, size })),
            }}
          />
        </QueryState>
      </section>

      <Drawer
        title={t(assignModel ? 'semantic.configuration.assignScope' : 'semantic.catalog.create')}
        open={createOpen}
        size={440}
        onClose={() => { setCreateOpen(false); setAssignModel(undefined); form.resetFields(); }}
        extra={(
          <Space>
            <Button onClick={() => { setCreateOpen(false); setAssignModel(undefined); form.resetFields(); }}>{t('common.cancel')}</Button>
            <Button type="primary" loading={createModel.isPending || createScope.isPending || updateModel.isPending} onClick={() => void submitCreate()}>
              {t(assignModel ? 'common.save' : 'common.create')}
            </Button>
          </Space>
        )}
      >
        <Paragraph type="secondary">{t('semantic.catalog.createHint')}</Paragraph>
        <Form form={form} layout="vertical" requiredMark="optional">
          {!assignModel && <Form.Item name="name" label={t('semantic.catalog.form.name')} rules={[{ required: true }, { max: 80 }]}>
            <Input placeholder={t('semantic.catalog.form.namePlaceholder')} />
          </Form.Item>}
          <Form.Item name="scopeId" label={t('semantic.configuration.businessScope')} rules={[{ required: true }]}>
            <Select showSearch={{ optionFilterProp: 'label' }}
              options={[...scopeOptions, { value: newScopeKey, label: t('semantic.configuration.newScope') }]} />
          </Form.Item>
          {scopeSelection === newScopeKey && (
            <>
              <Form.Item name="systemName" label={t('semantic.configuration.businessSystem')} rules={[{ required: true, whitespace: true, max: 100 }]}>
                <Input />
              </Form.Item>
              <Form.Item name="domainName" label={t('semantic.configuration.businessDomain')} rules={[{ required: true, whitespace: true, max: 100 }]}>
                <Input />
              </Form.Item>
            </>
          )}
          {!assignModel && <Form.Item name="description" label={t('common.description')} rules={[{ max: 500 }]}>
            <Input.TextArea rows={4} showCount maxLength={500} placeholder={t('semantic.catalog.form.descriptionPlaceholder')} />
          </Form.Item>}
        </Form>
      </Drawer>
    </PageContainer>
  );
}
