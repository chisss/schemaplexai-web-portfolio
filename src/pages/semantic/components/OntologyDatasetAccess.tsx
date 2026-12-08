import { useState } from 'react';
import { TeamOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, App, Button, Drawer, Form, Input, Pagination, Popconfirm, Select, Space, Switch } from 'antd';
import { useTranslation } from 'react-i18next';
import { FieldHelp } from '@/components/ui';
import request from '@/api/request';
import { useOntologySchemaSnapshot, useOntologySchemaSources, useSchemaSnapshots } from '@/api/semantic';
import { fetchUsers } from '@/api/system';
import type { PageResult, R } from '@/types/common';
import type { GrantedSemanticDataset, OntologyConfiguration, OntologySchemaObject } from '@/types/semantic';
import OntologyReconciliationEditor from './OntologyReconciliationEditor';
import '../ontologyConfiguration.css';

interface PublishedBinding {
  configuration: OntologyConfiguration;
  versionId: string;
  sourceId: string;
  snapshotId?: string;
}

interface DatasetForm {
  name: string;
  allowedFields: string[];
  allowNl2sql: boolean;
}

interface ManagedDataset extends GrantedSemanticDataset {
  allowedFields?: string[];
}

const datasetKey = ['semantic-managed-datasets'] as const;
const basePath = '/desktop/data/datasets';
const pageSize = 100;

const postgresTypes = ['postgresql', 'postgres'];
const mysqlTypes = ['mysql', 'mariadb'];
const explorationTypes = [...postgresTypes, ...mysqlTypes];
const mysqlExplorationFieldTypes = new Set([
  'tinyint', 'smallint', 'mediumint', 'int', 'integer', 'bigint',
  'decimal', 'numeric', 'dec', 'fixed',
  'char', 'varchar', 'tinytext', 'text', 'mediumtext', 'longtext', 'enum',
  'date', 'datetime', 'timestamp',
]);
const postgresExplorationFieldTypes = new Set([
  'smallint', 'int2', 'integer', 'int', 'int4', 'bigint', 'int8', 'numeric', 'decimal', 'boolean', 'bool',
  'character varying', 'character', 'varchar', 'text', 'bpchar', 'date',
  'timestamp without time zone', 'timestamp with time zone', 'timestamp', 'timestamptz',
]);
const exploratoryFieldName = /^[A-Za-z_][A-Za-z0-9_$]{0,62}$/;

function normalizeDatabaseType(type?: string) {
  return type?.trim().toLowerCase() ?? '';
}

function supportsExploratoryField(field: OntologySchemaObject['fields'][number], databaseType: string) {
  if (!exploratoryFieldName.test(field.name)) return false;
  const type = normalizeDatabaseType(field.dataType);
  return mysqlTypes.includes(databaseType)
    ? mysqlExplorationFieldTypes.has(type.match(/^[a-z]+/)?.[0] ?? '')
    : postgresExplorationFieldTypes.has(type);
}

export default function OntologyDatasetAccess({ published }: { published?: PublishedBinding }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'semantic.queryProfile' });
  const { t: configurationText } = useTranslation(undefined, { keyPrefix: 'semantic.configuration' });
  const { message } = App.useApp();
  const [form] = Form.useForm<DatasetForm>();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string>();
  const [userId, setUserId] = useState<string>();
  const [userSearch, setUserSearch] = useState('');
  const [canExport, setCanExport] = useState(false);
  const [chosenSource, setChosenSource] = useState<string>();
  const [chosenSnapshot, setChosenSnapshot] = useState<string>();
  const [chosenObject, setChosenObject] = useState<string>();
  const [sourceSearch, setSourceSearch] = useState('');
  const sourceId = published?.sourceId ?? chosenSource;
  const snapshotId = published?.snapshotId ?? chosenSnapshot;
  const versionId = published?.versionId;
  const explorationEnabled = Form.useWatch('allowNl2sql', form);
  const sources = useOntologySchemaSources(sourceSearch, open && !published);
  const snapshots = useSchemaSnapshots(open && !published ? sourceId : undefined);
  const snapshot = useOntologySchemaSnapshot(open ? sourceId : undefined, snapshotId);
  const databaseType = normalizeDatabaseType(snapshot.data?.databaseType);
  const supportsReconciliation = !!published && postgresTypes.includes(databaseType);
  const supportsExploration = snapshot.data?.status === 'completed' && explorationTypes.includes(databaseType);
  const allowNl2sql = !published || (supportsExploration && explorationEnabled === true);
  const objects = (snapshot.data?.schema.objects ?? []).filter((item) =>
    ['TABLE', 'VIEW'].includes(item.type.toUpperCase()));
  const profile = published?.configuration.queryProfile;
  const sourceObject = published?.configuration.classes.find((item) => item.id === profile?.classId)?.sourceObject
    ?? chosenObject;
  const properties = published?.configuration.properties ?? [];
  const queryPropertyIds = new Set([
    ...(profile ? [...profile.measures, ...profile.dimensions, ...profile.filters].map((item) => item.propertyId) : []),
    ...(profile?.time ? [profile.time.propertyId] : []),
  ]);
  const releaseFields = [...new Map(properties
    .filter((item) => queryPropertyIds.has(item.id) && item.sourceField)
    .map((item) => [item.sourceField!, { value: item.sourceField!, label: `${item.label} · ${item.sourceField}` }])).values()];
  const snapshotFields = objects.find((item) => item.key === sourceObject)?.fields;
  const eligibleFields = (snapshotFields ?? []).filter((item) => supportsExploratoryField(item, databaseType));
  const mappedClassIds = new Set(published?.configuration.classes
    .filter((item) => item.sourceObject === sourceObject).map((item) => item.id));
  const mappedFields = new Set(properties.filter((item) => mappedClassIds.has(item.classId) || queryPropertyIds.has(item.id))
    .flatMap((item) => item.sourceField ? [item.sourceField] : []));
  const independentFields = new Set(eligibleFields.filter((item) => !mappedFields.has(item.name))
    .map((item) => item.name));
  const eligibleFieldNames = new Set(eligibleFields.map((item) => item.name));
  const queryFieldNames = new Set(releaseFields.map((item) => item.value));
  const fields = allowNl2sql
    ? (snapshotFields ?? []).filter((item) => eligibleFieldNames.has(item.name) || queryFieldNames.has(item.name))
      .map((item) => ({ value: item.name, label: `${item.name} · ${item.dataType}` }))
    : releaseFields;
  const client = useQueryClient();
  const datasets = useQuery({
    queryKey: [...datasetKey, page],
    enabled: open,
    queryFn: () => request.get<unknown, R<PageResult<ManagedDataset>>>(basePath, { params: { page, size: pageSize } }),
    select: ({ data }) => ({
      records: data.records.filter((item) => published
        ? item.publishedVersionId === versionId && item.sourceId === sourceId : !item.publishedVersionId),
      total: data.total,
    }),
  });
  const users = useQuery({
    queryKey: ['ontology-dataset-employee', userSearch.trim()],
    enabled: open && !!selectedId && !!userSearch.trim(),
    queryFn: () => fetchUsers({ page: 1, size: 20, keyword: userSearch.trim(), status: 'active' }),
    select: (result) => result.data.records,
  });
  const create = useMutation({
    mutationFn: (values: DatasetForm) => request.post<unknown, R<ManagedDataset>>(basePath, {
      name: values.name.trim(), allowedFields: values.allowedFields, sourceId,
      publishedVersionId: versionId, physicalObject: sourceObject, enabled: true, revision: 0,
      allowNl2sql,
      ...(allowNl2sql ? { schemaSnapshotId: snapshotId } : {}),
    }),
    onSuccess: ({ data }) => {
      setSelectedId(data.id);
      form.resetFields();
      void client.invalidateQueries({ queryKey: datasetKey });
      message.success(t('datasetCreated'));
    },
  });
  const createdDataset = create.data?.data;
  const selectedDataset = datasets.data?.records.find((item) => item.id === selectedId)
    ?? (createdDataset?.id === selectedId ? createdDataset : undefined);
  const grant = useMutation({
    mutationFn: ({ id, employeeId, revoke }: { id: string; employeeId: string; revoke: boolean }) => revoke
      ? request.delete(`${basePath}/${id}/grants/${employeeId}`)
      : request.put(`${basePath}/${id}/grants`, { userId: employeeId, canExport }),
    onSuccess: (_response, command) => {
      void client.invalidateQueries({ queryKey: ['granted-semantic-datasets'] });
      message.success(t(command.revoke ? 'datasetRevoked' : 'datasetGranted'));
    },
  });

  function changeGrant(revoke: boolean) {
    if (selectedId && userId) grant.mutate({ id: selectedId, employeeId: userId, revoke });
  }

  function clearFields() {
    form.setFieldValue('allowedFields', []);
  }

  function changeExploration(enabled: boolean) {
    if (enabled) return;
    const current = form.getFieldValue('allowedFields') as string[] | undefined;
    form.setFieldValue('allowedFields', current?.filter((field) => queryFieldNames.has(field)) ?? []);
  }

  const drawerTitle = t(published ? 'manageDataset' : 'manageExplorationDataset');

  return (
    <>
      <Button icon={<TeamOutlined />} onClick={() => setOpen(true)}>{drawerTitle}</Button>
      <Drawer
        title={(
          <Space size={4}>
            {drawerTitle}
            <FieldHelp title={drawerTitle} content={t('datasetSourcePolicy')} />
          </Space>
        )}
        open={open}
        size={460}
        onClose={() => setOpen(false)}
      >
        <Space vertical size="large" style={{ width: '100%' }}>
          <Form form={form} layout="vertical" initialValues={{ allowedFields: releaseFields.map((item) => item.value) }}
            onFinish={(values) => create.mutate(values)}>
            {!published && (
              <>
                <label className="ontology-field">
                  <span>{configurationText('connection')}</span>
                  <Select aria-label={configurationText('connection')} placeholder={configurationText('chooseConnection')}
                    value={chosenSource} loading={sources.isFetching}
                    showSearch={{ filterOption: false, onSearch: setSourceSearch }}
                    options={sources.data?.records.filter((item) => explorationTypes.includes(normalizeDatabaseType(item.databaseType)))
                      .map((item) => ({ value: item.id, label: item.name }))}
                    onChange={(id) => {
                      setChosenSource(id);
                      setChosenSnapshot(undefined);
                      setChosenObject(undefined);
                      clearFields();
                    }} />
                </label>
                <label className="ontology-field">
                  <span>{configurationText('snapshot')}</span>
                  <Select aria-label={configurationText('snapshot')} value={chosenSnapshot} disabled={!chosenSource}
                    loading={snapshots.isFetching} options={snapshots.data?.filter((item) => item.status === 'completed')
                      .map((item) => ({ value: item.id, label: item.scannedAt ? `${item.scannedAt} · ${item.id}` : item.id }))}
                    onChange={(id) => {
                      setChosenSnapshot(id);
                      setChosenObject(undefined);
                      clearFields();
                    }} />
                </label>
                <label className="ontology-field">
                  <span>{configurationText('tableMapping')}</span>
                  <Select aria-label={configurationText('tableMapping')} value={chosenObject} disabled={!chosenSnapshot}
                    loading={snapshot.isFetching} options={objects.map((item) => ({ value: item.key, label: item.key }))}
                    onChange={(id) => { setChosenObject(id); clearFields(); }} />
                </label>
              </>
            )}
            <Form.Item name="name" label={t('datasetName')} rules={[{ required: true, whitespace: true, max: 160 }]}>
              <Input />
            </Form.Item>
            <Form.Item name="allowedFields" label={t('datasetFields')} dependencies={['allowNl2sql']}
              extra={published && allowNl2sql ? t('explorationIndependentField') : undefined}
              rules={[
                { required: true, type: 'array', min: 1 },
                {
                  validator: (_rule, selected?: string[]) => !published || !allowNl2sql || !selected?.length
                    || selected.some((field) => independentFields.has(field))
                    ? Promise.resolve() : Promise.reject(new Error(t('explorationIndependentField'))),
                },
              ]}>
              <Select aria-label={t('datasetFields')} mode="multiple" maxCount={100} options={fields}
                disabled={fields.length === 0} />
            </Form.Item>
            {published && supportsExploration && <Form.Item name="allowNl2sql" label={t('allowExploration')} valuePropName="checked">
              <Switch aria-label={t('allowExploration')} onChange={changeExploration} />
            </Form.Item>}
            {allowNl2sql && <p>{t('explorationPermissionHint')}</p>}
            <Button type="primary" htmlType="submit" disabled={!sourceObject || !fields.length || (allowNl2sql && !supportsExploration)}
              loading={create.isPending}>{t('createDataset')}</Button>
          </Form>
          <div className="ontology-query-profile-section">
            <h3>{t('datasetGrantTitle')}</h3>
            <Select aria-label={t('authorizedDataset')} placeholder={t('authorizedDataset')} value={selectedId}
              loading={datasets.isFetching}
              options={datasets.data?.records.map((item) => ({ value: item.id, label: item.name }))}
              onChange={(id) => { setSelectedId(id); setUserId(undefined); }} />
            {!!datasets.data?.total && datasets.data.total > pageSize && (
              <Pagination size="small" showSizeChanger={false} current={page} pageSize={pageSize}
                total={datasets.data.total} onChange={setPage} />
            )}
            <Select aria-label={t('searchEmployee')} placeholder={t('searchEmployee')} disabled={!selectedId}
              showSearch={{ filterOption: false, onSearch: setUserSearch }} loading={users.isFetching}
              options={users.data?.map((user) => ({ value: user.id, label: user.realName || user.username }))}
              value={userId} onChange={setUserId} />
            <Space>
              <Switch aria-label={t('canExport')} checked={canExport} onChange={setCanExport} />
              <span>{t('canExport')}</span>
            </Space>
            <Space wrap>
              <Button type="primary" disabled={!selectedId || !userId} loading={grant.isPending}
                onClick={() => changeGrant(false)}>{t('giveDatasetAccess')}</Button>
              <Popconfirm title={t('revokeDatasetAccess')} onConfirm={() => changeGrant(true)} disabled={!selectedId || !userId}>
                <Button danger disabled={!selectedId || !userId || grant.isPending}>{t('revokeDatasetAccess')}</Button>
              </Popconfirm>
            </Space>
            {(datasets.isError || users.isError || grant.isError || create.isError
              || sources.isError || snapshots.isError || snapshot.isError) && (
              <Alert showIcon type="warning" title={t('datasetManagementFailed')} />
            )}
          </div>
          {supportsReconciliation && published && selectedDataset && (
            <OntologyReconciliationEditor key={selectedDataset.id} datasetId={selectedDataset.id}
              allowedFields={selectedDataset.allowedFields}
              configuration={published.configuration} snapshot={snapshot.data} />
          )}
        </Space>
      </Drawer>
    </>
  );
}
