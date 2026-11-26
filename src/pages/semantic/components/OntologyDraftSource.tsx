import { useState } from 'react';
import { DatabaseOutlined, ScanOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Segmented, Select, Space } from 'antd';
import { useTranslation } from 'react-i18next';
import { useOntologySchemaSources, useOntologySchemaSnapshot, useScanDatabaseSchema, useSchemaSnapshots } from '@/api/semantic';
import { useAuthStore } from '@/store/useAuthStore';
import type { SchemaSnapshot } from '@/types/semantic';
import OntologySchemaBrowser from './OntologySchemaBrowser';

interface Props {
  creating: boolean;
  onCreate: (snapshotId?: string) => Promise<void>;
}

export default function OntologyDraftSource({ creating, onCreate }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'semantic.configuration' });
  const [mode, setMode] = useState<'blank' | 'source'>('blank');
  const [sourceId, setSourceId] = useState<string>();
  const [snapshotId, setSnapshotId] = useState<string>();
  const [keyword, setKeyword] = useState('');
  const [catalog, setCatalog] = useState('');
  const [schema, setSchema] = useState('');
  const [scanned, setScanned] = useState<SchemaSnapshot>();
  const canViewSource = useAuthStore((auth) => auth.hasPermission('database:source:view'));
  const canScanSource = useAuthStore((auth) => auth.hasPermission('database:source:manage'));
  const sources = useOntologySchemaSources(keyword, mode === 'source' && canViewSource);
  const snapshots = useSchemaSnapshots(sourceId);
  const detail = useOntologySchemaSnapshot(sourceId, snapshotId);
  const scan = useScanDatabaseSchema();

  const snapshotOptions = [...(snapshots.data ?? [])];
  if (scanned && !snapshotOptions.some((entry) => entry.id === scanned.id)) snapshotOptions.unshift(scanned);
  const canCreate = mode === 'blank' || (
    !!detail.data && ['completed', 'partial'].includes(detail.data.status.toLowerCase())
  );

  async function scanSource() {
    if (!sourceId) return;
    try {
      const { data } = await scan.mutateAsync({
        sourceId,
        data: { catalog: catalog.trim() || undefined, schema: schema.trim() || undefined },
      });
      setScanned(data);
      setSnapshotId(['completed', 'partial'].includes(data.status.toLowerCase()) ? data.id : undefined);
    } catch {
      setScanned(undefined);
    }
  }

  return (
    <section className="ontology-panel ontology-source-setup">
      <div className="ontology-panel-heading"><h2><DatabaseOutlined /> {t('createDraft')}</h2></div>
      <Segmented
        options={[{ value: 'blank', label: t('blankMode') }, { value: 'source', label: t('sourceMode'), disabled: !canViewSource }]}
        value={mode}
        onChange={setMode}
        disabled={creating || scan.isPending}
      />
      {mode === 'blank' ? <p className="ontology-muted">{t('blankDescription')}</p> : (
        <>
          <label className="ontology-field">
            <span>{t('connection')}</span>
            <Select
              aria-label={t('connection')}
              placeholder={t('chooseConnection')}
              showSearch={{ filterOption: false, onSearch: setKeyword }}
              loading={sources.isPending}
              disabled={creating || scan.isPending}
              options={sources.data?.records.map((entry) => ({
                value: entry.id, label: `${entry.name} · ${entry.databaseType}`,
              }))}
              value={sourceId}
              onChange={(id) => {
                const entry = sources.data?.records.find((record) => record.id === id);
                setSourceId(id);
                setCatalog(entry?.database ?? '');
                setSchema(entry?.schema ?? '');
                setSnapshotId(undefined);
                setScanned(undefined);
                scan.reset();
              }}
            />
          </label>
          {sources.isError && <Alert showIcon type="error" title={t('connectionFailed')} />}
          {sourceId && (
            <>
              <div className="ontology-fields">
                <label className="ontology-field">
                  <span>{t('catalog')}</span>
                  <Input value={catalog} disabled={creating || scan.isPending} onChange={(event) => setCatalog(event.target.value)} />
                </label>
                <label className="ontology-field">
                  <span>{t('schema')}</span>
                  <Input value={schema} disabled={creating || scan.isPending} onChange={(event) => setSchema(event.target.value)} />
                </label>
              </div>
              <Space wrap>
                {canScanSource && <Button icon={<ScanOutlined />} loading={scan.isPending} disabled={creating} onClick={() => void scanSource()}>
                  {t('scan')}
                </Button>}
                <Select
                  aria-label={t('snapshot')}
                  className="ontology-snapshot-select"
                  placeholder={t('snapshot')}
                  loading={snapshots.isPending}
                  disabled={creating || scan.isPending}
                  options={snapshotOptions.map((entry) => ({
                    value: entry.id,
                    label: `${entry.scannedAt ? new Date(entry.scannedAt).toLocaleString() : entry.id} · ${t('objectCount', { count: entry.objectCount })}`,
                    disabled: !['completed', 'partial'].includes(entry.status.toLowerCase()),
                  }))}
                  value={snapshotId}
                  onChange={setSnapshotId}
                />
              </Space>
              {(scan.isError || snapshots.isError || scanned?.status.toLowerCase() === 'failed') && (
                <Alert showIcon type="error" title={t('scanFailed')} description={scanned?.errorMessage} />
              )}
              {snapshotId && <OntologySchemaBrowser snapshot={detail.data} loading={detail.isPending} error={detail.isError} />}
            </>
          )}
        </>
      )}
      <div>
        <Button type="primary" loading={creating} disabled={!canCreate || scan.isPending}
          onClick={() => void onCreate(mode === 'blank' ? undefined : snapshotId)}>
          {t('createDraft')}
        </Button>
      </div>
    </section>
  );
}
