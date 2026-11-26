import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Select, Space, Spin, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import request from '@/api/request';
import { useOntologyScopes, useSemanticModels, useSemanticVersions } from '@/api/semantic';
import type { R } from '@/types/common';

interface Binding {
  modelId: string;
  versionId?: string | null;
}

interface Bindings {
  revision: number;
  bindings: Binding[];
}

interface Props {
  agentId: string;
}

export default function AgentOntologyBindings({ agentId }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'semantic.configuration' });
  const client = useQueryClient();
  const [scopeId, setScopeId] = useState<string>();
  const [keyword, setKeyword] = useState('');
  const [modelId, setModelId] = useState<string>();
  const [versionId, setVersionId] = useState<string>();
  const [edit, setEdit] = useState<Bindings>();
  const queryKey = ['agent-ontology-bindings', agentId] as const;
  const url = `/agents/${agentId}/ontology-bindings`;
  const bindings = useQuery({
    queryKey,
    queryFn: () => request.get<unknown, R<Bindings>>(url),
    select: (response) => response.data,
  });
  const models = useSemanticModels({ page: 1, size: 100, status: 'active', scopeId, keyword: keyword.trim() || undefined });
  const scopes = useOntologyScopes();
  const versions = useSemanticVersions(modelId);
  const selected = edit ?? bindings.data;
  const save = useMutation({
    mutationFn: (value: Bindings) => request.put<unknown, R<Bindings>>(url, {
      expectedRevision: value.revision, bindings: value.bindings,
    }),
    onSuccess: (response) => {
      client.setQueryData(queryKey, response);
      setEdit(undefined);
    },
  });

  const published = models.data?.records.filter((model) => model.activeVersionId) ?? [];
  const selectedModel = published.find((model) => model.id === modelId);
  const readyVersions = (versions.data ?? []).filter((version) => version.status === 'published' && version.readiness?.contextReady);
  const versionOptions = [
    ...(readyVersions.some((version) => version.id === selectedModel?.activeVersionId)
      ? [{ value: 'active', label: t('followRelease') }] : []),
    ...readyVersions.map((version) => ({ value: version.id, label: `v${version.versionNo}` })),
  ];

  function addBinding() {
    if (!selected || !modelId || !versionOptions.some((option) => option.value === versionId)) return;
    setEdit({
      ...selected,
      bindings: [
        ...selected.bindings.filter((entry) => entry.modelId !== modelId),
        { modelId, versionId: versionId === 'active' ? undefined : versionId },
      ],
    });
    setModelId(undefined);
    setVersionId(undefined);
  }

  return (
    <Card variant="borderless" title={t('agentBindingTitle')}>
      {bindings.isPending && <Spin />}
      {bindings.isError && <Alert showIcon type="error" title={t('bindingLoadFailed')}
        action={<Button size="small" onClick={() => void bindings.refetch()}>{t('reload')}</Button>} />}
      {selected && (
        <Space vertical style={{ width: '100%' }} size="middle">
          <p className="ontology-muted">{t('agentBindingDescription')}</p>
          {selected.bindings.length === 0 ? <p>{t('noAgentBindings')}</p> : (
            <ul>
              {selected.bindings.map((entry) => (
                <li key={entry.modelId}>
                  <Space wrap>
                    <OntologyBindingLabel binding={entry} />
                    <Tag>{entry.versionId ? t('fixedRelease') : t('followRelease')}</Tag>
                    <Button size="small" type="text" danger disabled={save.isPending} onClick={() =>
                      setEdit({ ...selected, bindings: selected.bindings.filter((binding) => binding.modelId !== entry.modelId) })}>
                      {t('remove')}
                    </Button>
                  </Space>
                </li>
              ))}
            </ul>
          )}
          <Space wrap>
            <Select allowClear style={{ width: 230 }} aria-label={t('businessScope')} placeholder={t('businessScope')}
              options={scopes.data?.map((scope) => ({ value: scope.id, label: `${scope.systemName} / ${scope.domainName}` }))}
              value={scopeId} onChange={(value) => { setScopeId(value); setModelId(undefined); setVersionId(undefined); }} />
            <Select style={{ width: 230 }} aria-label={t('selectPublishedOntology')} placeholder={t('selectPublishedOntology')}
              showSearch={{ filterOption: false, onSearch: setKeyword }} loading={models.isFetching}
              options={published.map((model) => ({ value: model.id, label: model.name }))}
              value={modelId} onChange={(value) => { setModelId(value); setVersionId(undefined); }} />
            <Select style={{ width: 160 }} aria-label={t('version')} placeholder={t('version')} disabled={!modelId}
              value={versionId} options={versionOptions} onChange={setVersionId} />
            <Button disabled={!modelId || !versionOptions.some((option) => option.value === versionId) || save.isPending || (selected.bindings.length >= 4 && !selected.bindings.some((item) => item.modelId === modelId))} onClick={addBinding}>{t('add')}</Button>
          </Space>
          {save.isError && <Alert showIcon type="error" title={t('bindingSaveFailed')} />}
          <Space>
            <Button type="primary" disabled={!edit} loading={save.isPending} onClick={() => edit && save.mutate(edit)}>
              {t('saveBindings')}
            </Button>
            {edit && <Button disabled={save.isPending} onClick={() => { setEdit(undefined); save.reset(); void bindings.refetch(); }}>
              {t('reload')}
            </Button>}
          </Space>
        </Space>
      )}
    </Card>
  );
}

function OntologyBindingLabel({ binding }: { binding: Binding }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'semantic.configuration' });
  const model = useQuery({
    queryKey: ['agent-ontology-bound-model', binding.modelId],
    queryFn: () => request.get<unknown, R<{ name: string }>>(`/semantic/models/${binding.modelId}`),
    select: (response) => response.data,
    retry: false,
  });
  return <strong>{model.data?.name ?? (model.isError ? t('unavailableOntology') : binding.modelId)}</strong>;
}
