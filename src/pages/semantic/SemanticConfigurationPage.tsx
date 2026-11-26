import { useCallback, useState } from 'react';
import { Link, useBeforeUnload, useBlocker, useParams, useSearchParams } from 'react-router-dom';
import {
  ApartmentOutlined, BranchesOutlined, CheckCircleOutlined, DatabaseOutlined,
  DownloadOutlined, RobotOutlined, RocketOutlined, SaveOutlined,
} from '@ant-design/icons';
import { Alert, Button, Dropdown, Input, Modal, Select, Space, Spin, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import {
  fetchOntologyArtifacts,
  requestOntologySuggestion,
  useCreateSemanticVersion,
  useOntologyConfiguration,
  useOntologySchemaSnapshot,
  usePublishSemanticVersion,
  useSaveOntologyConfiguration,
  useSemanticModel,
  useSemanticVersions,
  useValidateSemanticVersion,
} from '@/api/semantic';
import { useAuthStore } from '@/store/useAuthStore';
import type {
  OntologyConfiguration,
  OntologyConfigurationState,
  OntologyPublishPurpose,
  OntologySuggestion,
  SemanticValidationResult,
  SemanticVersionStatus,
} from '@/types/semantic';
import OntologyConfigurationEditor from './components/OntologyConfigurationEditor';
import OntologyDraftSource from './components/OntologyDraftSource';
import OntologyDatasetAccess from './components/OntologyDatasetAccess';
import OntologySchemaBrowser from './components/OntologySchemaBrowser';
import OntologyQueryProfileEditor from './components/OntologyQueryProfileEditor';
import OntologySuggestionReview from './components/OntologySuggestionReview';
import './ontologyConfiguration.css';

const emptyConfiguration: OntologyConfiguration = { classes: [], properties: [], relationships: [] };

function normalizeConfiguration(value: OntologyConfiguration): OntologyConfiguration {
  return {
    ...value,
    classes: value.classes.map((item) => ({
      ...item, name: item.name.trim(), label: item.label.trim(), description: item.description?.trim() || undefined,
    })),
    properties: value.properties.map((item) => ({ ...item, name: item.name.trim(), label: item.label.trim() })),
    relationships: value.relationships.map((item) => ({ ...item, name: item.name.trim(), label: item.label.trim() })),
  };
}

function downloadTurtle(content: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/turtle;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function errorText(error: unknown): string | undefined {
  const response = (error as { response?: { data?: { message?: string } } })?.response;
  return response?.data?.message ?? (error instanceof Error ? error.message : undefined);
}

export default function SemanticConfigurationPage() {
  const { t } = useTranslation();
  const { modelId } = useParams<{ modelId: string }>();
  const [params, setParams] = useSearchParams();
  const model = useSemanticModel(modelId);
  const versions = useSemanticVersions(modelId);
  const createVersion = useCreateSemanticVersion();
  const canManage = useAuthStore((auth) => auth.hasPermission('semantic:model:manage'));
  const canPublish = useAuthStore((auth) => auth.hasPermission('semantic:model:publish'));
  const [creationError, setCreationError] = useState<string>();
  const allVersions = versions.data ?? [];
  const requestedId = params.get('version');
  const creating = params.get('new') === '1';
  const selected = creating ? undefined : allVersions.find((item) => item.id === requestedId)
    ?? allVersions.find((item) => item.status === 'draft' || item.status === 'invalid')
    ?? allVersions.find((item) => item.id === model.data?.activeVersionId)
    ?? allVersions[0];
  const configuration = useOntologyConfiguration(selected?.id);
  const back = `/data-management/semantic-models/${modelId}${selected ? `?version=${selected.id}` : ''}`;

  async function createDraft(sourceSnapshotId?: string) {
    if (!modelId) return;
    setCreationError(undefined);
    try {
      const { data } = await createVersion.mutateAsync({ modelId, data: { sourceSnapshotId, structured: true } });
      setParams({ version: data.id });
    } catch (error) {
      setCreationError(errorText(error) ?? t('common.requestFailed'));
    }
  }

  return (
    <PageContainer
      title={t('semantic.configuration.title', { model: model.data?.name ?? '' })}
      description={model.data?.description || t('semantic.configuration.description')}
      className="ontology-configuration-page"
      extra={<Link className="ontology-graph-link" to={back}><ApartmentOutlined /> {t('semantic.configuration.openGraph')}</Link>}
    >
      {model.isPending || versions.isPending ? <Spin /> : model.isError || versions.isError ? (
        <Alert showIcon type="error" title={t('semantic.workbench.loadFailed')} action={
          <Button onClick={() => { void model.refetch(); void versions.refetch(); }}>{t('common.retry')}</Button>
        } />
      ) : (
        <>
          <div className="ontology-version-bar">
            <Select
              aria-label={t('semantic.configuration.version')}
              placeholder={t('semantic.configuration.version')}
              className="ontology-version-select"
              value={selected?.id}
              options={allVersions.map((item) => ({
                value: item.id,
                label: `v${item.versionNo} · ${t(`semantic.status.version.${item.status}`)}`,
              }))}
              onChange={(id) => setParams({ version: id })}
            />
            {canManage && <Button icon={<BranchesOutlined />} onClick={() => setParams({ new: '1' })}>
              {t('semantic.configuration.newDraft')}
            </Button>}
          </div>
          {!selected ? (canManage ? (
            <>
              {creationError && <Alert showIcon type="error" title={creationError} />}
              <OntologyDraftSource creating={createVersion.isPending} onCreate={createDraft} />
            </>
          ) : <Alert showIcon type="info" title={t('semantic.configuration.noDraftAccess')} />) : configuration.isPending ? <Spin /> : configuration.isError ? (
            <Alert showIcon type="error" title={t('semantic.workbench.loadFailed')} action={
              <Button onClick={() => void configuration.refetch()}>{t('common.retry')}</Button>
            } />
          ) : (
            <VersionConfiguration
              key={selected.id}
              versionId={selected.id}
              versionStatus={selected.status}
              initial={configuration.data}
              canManage={canManage}
              canPublish={canPublish}
              back={back}
              onReload={async () => (await configuration.refetch()).data}
            />
          )}
        </>
      )}
    </PageContainer>
  );
}

interface VersionProps {
  versionId: string;
  versionStatus: SemanticVersionStatus;
  initial: OntologyConfigurationState;
  canManage: boolean;
  canPublish: boolean;
  back: string;
  onReload: () => Promise<OntologyConfigurationState | undefined>;
}

function VersionConfiguration({ versionId, versionStatus, initial, canManage, canPublish, back, onReload }: VersionProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'semantic.configuration' });
  const [state, setState] = useState(initial);
  const [draft, setDraft] = useState(initial.configuration ?? emptyConfiguration);
  const [dirty, setDirty] = useState(false);
  const [purpose, setPurpose] = useState<OntologyPublishPurpose>('CONTEXT');
  const [validation, setValidation] = useState<SemanticValidationResult>();
  const [notice, setNotice] = useState<{ type: 'error' | 'success'; text: string }>();
  const [goal, setGoal] = useState('');
  const [selectedObjects, setSelectedObjects] = useState<string[]>([]);
  const [suggestion, setSuggestion] = useState<OntologySuggestion>();
  const [suggesting, setSuggesting] = useState(false);
  const [agentError, setAgentError] = useState<string>();
  const [exporting, setExporting] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [confirmation, setConfirmation] = useState<'apply' | 'publish' | 'reload'>();
  const canViewSource = useAuthStore((auth) => auth.hasPermission('database:source:view'));
  const canManageSources = useAuthStore((auth) => auth.hasPermission('database:source:manage'));
  const snapshot = useOntologySchemaSnapshot(canViewSource ? state.sourceId : undefined, state.sourceSnapshotId);
  const save = useSaveOntologyConfiguration(versionId);
  const validate = useValidateSemanticVersion();
  const publish = usePublishSemanticVersion();
  const blocker = useBlocker(dirty);
  useBeforeUnload(useCallback((event) => {
    if (dirty) event.preventDefault();
  }, [dirty]));
  const draftVersion = state.editable && versionStatus !== 'published' && versionStatus !== 'archived';
  const editable = canManage && draftVersion;
  const busy = save.isPending || validate.isPending || publishing || suggesting || reloading;
  const hasClasses = draft.classes.length > 0;
  const canSuggest = !!goal.trim() && !dirty &&
    (!state.sourceSnapshotId || (selectedObjects.length > 0 && selectedObjects.length <= 12));
  const reportFailure = (error: unknown) => setNotice({ type: 'error', text: errorText(error) ?? t('requestFailed') });

  function edit(value: OntologyConfiguration) {
    setDraft(value);
    setDirty(true);
    setValidation(undefined);
    setNotice(undefined);
    setSuggestion(undefined);
  }

  async function saveDraft() {
    setNotice(undefined);
    const configuration = normalizeConfiguration(draft);
    if ([...configuration.classes, ...configuration.properties, ...configuration.relationships]
      .some((item) => !item.name || !item.label)) {
      setNotice({ type: 'error', text: t('incompleteNames') });
      return;
    }
    try {
      const { data } = await save.mutateAsync({ expectedRevision: state.revision, configuration });
      setState(data);
      setDraft(data.configuration ?? emptyConfiguration);
      setDirty(false);
      setSuggestion(undefined);
      setNotice({ type: 'success', text: t('saved') });
    } catch (error) {
      reportFailure(error);
    }
  }

  async function runValidation() {
    setNotice(undefined);
    setValidation(undefined);
    try {
      const { data } = await validate.mutateAsync({ versionId, data: { expectedRevision: state.revision, purpose } });
      setValidation(data);
      setState({ ...state, revision: data.revision });
      setSuggestion(undefined);
    } catch (error) {
      reportFailure(error);
    }
  }

  async function runPublish() {
    setPublishing(true);
    setNotice(undefined);
    try {
      const { data } = await publish.mutateAsync({ versionId, data: { expectedRevision: state.revision, purpose } });
      setState({ ...state, editable: !data.activated, revision: data.version.revision, readiness: data.readiness });
      setValidation(undefined);
      setNotice(data.activated
        ? { type: 'success', text: t('published') }
        : { type: 'error', text: t('publishRejected') });
      setConfirmation(undefined);
    } catch (error) {
      setValidation(undefined);
      reportFailure(error);
      setConfirmation(undefined);
    } finally {
      setPublishing(false);
    }
  }

  async function suggest() {
    setSuggesting(true);
    setSuggestion(undefined);
    setAgentError(undefined);
    try {
      const { data } = await requestOntologySuggestion(versionId, {
        expectedRevision: state.revision, goal: goal.trim(), selectedObjects,
      });
      setSuggestion(data);
    } catch (error) {
      setAgentError(errorText(error) ?? t('requestFailed'));
    } finally {
      setSuggesting(false);
    }
  }

  async function exportArtifact(kind: 'ontology' | 'shapes') {
    setExporting(true);
    try {
      const { data } = await fetchOntologyArtifacts(versionId);
      downloadTurtle(kind === 'ontology' ? data.ontologyTurtle : data.shapesTurtle, `${kind}.ttl`);
    } catch (error) {
      reportFailure(error);
    } finally {
      setExporting(false);
    }
  }

  async function reload() {
    setReloading(true);
    try {
      const latest = await onReload();
      if (!latest) throw new Error(t('requestFailed'));
      setState(latest);
      setDraft(latest.configuration ?? emptyConfiguration);
      setDirty(false);
      setValidation(undefined);
      setSuggestion(undefined);
      setNotice(undefined);
      setConfirmation(undefined);
    } catch (error) {
      reportFailure(error);
      setConfirmation(undefined);
    } finally {
      setReloading(false);
    }
  }

  if (!state.configuration && !state.editable) {
    return <Alert showIcon type="info" title={t('legacyGraph')} action={<Link to={back}>{t('openGraph')}</Link>} />;
  }

  return (
    <>
      <div className="ontology-actions">
        <Space wrap>
          <Tag color={dirty ? 'gold' : 'blue'}>{dirty ? t('unsaved') : t('revision', { revision: state.revision })}</Tag>
          {editable && (
            <Button icon={<SaveOutlined />} type="primary" disabled={!dirty || busy}
              loading={save.isPending} onClick={() => void saveDraft()}>{t('save')}</Button>
          )}
          {draftVersion && (canManage || canPublish) && (
            <Select
              aria-label={t('publishPurpose')}
              value={purpose}
              disabled={busy}
              onChange={(value) => { setPurpose(value); setValidation(undefined); }}
              options={[
                { value: 'CONTEXT', label: t('purposeContext') },
                { value: 'QUERY', label: t('purposeQuery'), disabled: !draft.queryProfile },
              ]}
            />
          )}
          {draftVersion && (canManage || canPublish) && (
            <Button icon={<CheckCircleOutlined />} disabled={!hasClasses || dirty || busy || (purpose === 'QUERY' && !draft.queryProfile)}
              loading={validate.isPending} onClick={() => void runValidation()}>{t('validate')}</Button>
          )}
          <Dropdown menu={{
            items: [{ key: 'ontology', label: t('ontologyTurtle') }, { key: 'shapes', label: t('shapesTurtle') }],
            onClick: ({ key }) => void exportArtifact(key === 'ontology' ? 'ontology' : 'shapes'),
          }} trigger={['click']} disabled={!state.configuration || dirty || busy || exporting}>
            <Button icon={<DownloadOutlined />} disabled={!state.configuration || dirty || busy}
              loading={exporting}>{t('export')}</Button>
          </Dropdown>
          {draftVersion && canPublish && (
            <Button icon={<RocketOutlined />} disabled={!validation?.valid || dirty || busy}
              onClick={() => setConfirmation('publish')}>{t('publish')}</Button>
          )}
        </Space>
        <Button type="link" disabled={busy} onClick={() => dirty ? setConfirmation('reload') : void reload()}>{t('reload')}</Button>
      </div>
      {state.readiness?.contextReady && <Space wrap>
        <Tag color="green">{t('contextReady')}</Tag>
        <Tag>{t(state.readiness.queryReady ? 'queryReady' : 'queryPending')}</Tag>
        {state.readiness.queryReady && canManageSources && state.sourceId && state.configuration?.queryProfile && (
          <OntologyDatasetAccess published={{
            configuration: state.configuration, versionId, sourceId: state.sourceId, snapshotId: state.sourceSnapshotId,
          }} />
        )}
      </Space>}
      {notice && <Alert showIcon type={notice.type} title={notice.text} />}
      <div className={editable ? 'ontology-layout' : 'ontology-layout ontology-layout--readonly'}>
        <section className="ontology-panel">
          <div className="ontology-panel-heading"><h2><DatabaseOutlined /> {t('sourceTitle')}</h2></div>
          {state.sourceSnapshotId && <p className="ontology-muted">{t('fixedSnapshot')}</p>}
          {editable && state.sourceSnapshotId && <p className="ontology-muted">{t('selectForAgent')}</p>}
          <OntologySchemaBrowser snapshot={snapshot.data} loading={canViewSource && !!state.sourceId && snapshot.isPending}
            error={snapshot.isError || (!!state.sourceSnapshotId && (!state.sourceId || !canViewSource))}
            selected={editable && !busy ? selectedObjects : undefined}
            onSelectionChange={(entries) => {
              setSelectedObjects(entries);
              setSuggestion(undefined);
            }} />
        </section>
        <OntologyConfigurationEditor value={draft} objects={snapshot.data?.schema.objects ?? []}
          disabled={!editable || busy} onChange={edit} />
        {editable && (
          <section className="ontology-panel ontology-agent">
            <div className="ontology-panel-heading"><h2><RobotOutlined /> {t('agentTitle')}</h2></div>
            <p className="ontology-muted">{t('agentDescription')}</p>
            <label className="ontology-field">
              <span>{t('goal')}</span>
              <Input.TextArea rows={4} placeholder={t('goalExample')} maxLength={2000} showCount
                disabled={busy} value={goal} onChange={(event) => { setGoal(event.target.value); setSuggestion(undefined); }} />
            </label>
            {dirty && <p className="ontology-muted">{t('saveBeforeSuggestion')}</p>}
            {agentError && <Alert showIcon type="error" title={agentError} />}
            <Button loading={suggesting} disabled={!canSuggest || busy} onClick={() => void suggest()}>
              {t('suggest')}
            </Button>
            {suggestion && <OntologySuggestionReview current={draft} suggestion={suggestion}
              disabled={busy} onApply={() => setConfirmation('apply')} />}
          </section>
        )}
      </div>
      <OntologyQueryProfileEditor configuration={draft} snapshot={snapshot.data}
        disabled={!editable || busy} onChange={(queryProfile) => {
          edit({ ...draft, queryProfile });
          if (!queryProfile) setPurpose('CONTEXT');
        }} />
      {validation && (
        <Alert showIcon type={validation.valid ? 'success' : 'error'}
          title={t(validation.valid ? (purpose === 'QUERY' ? 'queryCheckPassed' : 'valid') : 'invalid')}
          description={validation.issues.length > 0 && (
            <ul>{validation.issues.map((issue, index) => (
              <li key={index}>
                <Tag color={issue.severity === 'error' ? 'error' : 'warning'}>{issue.code}</Tag>
                {issue.message} {issue.path && <code>{issue.path}</code>}
              </li>
            ))}</ul>
          )}
        />
      )}
      <Modal open={blocker.state === 'blocked'} title={t('unsaved')} okText={t('discard')}
        onOk={() => blocker.proceed?.()} onCancel={() => blocker.reset?.()} cancelText={t('keepEditing')}>
        {t('leaveDescription')}
      </Modal>
      <Modal
        open={!!confirmation}
        title={confirmation ? t(`${confirmation}Title`) : ''}
        okText={confirmation ? t(`${confirmation}Confirm`) : ''}
        cancelText={t('keepEditing')}
        confirmLoading={publishing || reloading}
        onCancel={() => setConfirmation(undefined)}
        onOk={() => {
          if (confirmation === 'publish') void runPublish();
          if (confirmation === 'reload') void reload();
          if (confirmation === 'apply' && suggestion) {
            edit({ ...suggestion.configuration, queryProfile: draft.queryProfile });
            setConfirmation(undefined);
          }
        }}
      >
        {confirmation && t(`${confirmation}Description`)}
      </Modal>
    </>
  );
}
