import { useState } from 'react';
import { ApartmentOutlined, DeleteOutlined, PlusOutlined, SwapRightOutlined } from '@ant-design/icons';
import { Button, Checkbox, Empty, Input, Popconfirm, Select, Tabs } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import type {
  OntologyClass,
  OntologyConfiguration,
  OntologyDataType,
  OntologyProperty,
  OntologyRelationship,
  OntologySchemaObject,
} from '@/types/semantic';

const dataTypes: OntologyDataType[] = ['string', 'integer', 'decimal', 'boolean', 'date', 'dateTime'];

interface Props {
  value: OntologyConfiguration;
  objects: OntologySchemaObject[];
  onChange: (value: OntologyConfiguration) => void;
  disabled: boolean;
}

type Section = 'classes' | 'properties' | 'relationships';
type Item = OntologyConfiguration[Section][number];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="ontology-field"><span>{label}</span>{children}</label>;
}

export default function OntologyConfigurationEditor({ value, objects, onChange, disabled }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'semantic.configuration' });
  const [section, setSection] = useState<Section>('classes');
  const [selected, setSelected] = useState<string>();
  const [search, setSearch] = useState('');
  const items = value[section];
  const query = search.trim().toLowerCase();
  const visible = items.filter((item) => [
    item.label, item.name,
    ...('classId' in item ? value.classes.filter((entry) => entry.id === item.classId).map((entry) => entry.label) : []),
    ...('fromClassId' in item ? value.classes.filter((entry) =>
      entry.id === item.fromClassId || entry.id === item.toClassId).map((entry) => entry.label) : []),
  ].some((label) => label?.toLowerCase().includes(query)) || !query);
  const active = visible.find((item) => item.id === selected) ?? visible[0];
  const classOptions = value.classes.map((entry) => ({ value: entry.id, label: entry.label || entry.name || t('untitled') }));
  const classLabel = (id: string) => classOptions.find((entry) => entry.value === id)?.label ?? '—';
  const emptyName = { name: '', label: '' };

  function update<K extends Section>(key: K, item: OntologyConfiguration[K][number]) {
    onChange({ ...value, [key]: value[key].map((entry) => entry.id === item.id ? item : entry) });
  }

  function addItem() {
    const id = crypto.randomUUID();
    const base = { id, ...emptyName };
    const classIds = value.classes.map((entry) => entry.id);
    const additions = {
      classes: base,
      properties: { ...base, classId: classIds[0], dataType: 'string', required: false } satisfies OntologyProperty,
      relationships: {
        ...base, fromClassId: classIds[0], toClassId: classIds[1], kind: 'RELATION',
      } satisfies OntologyRelationship,
    };
    onChange({ ...value, [section]: [...items, additions[section]] });
    setSearch('');
    setSelected(id);
  }

  function removeItem(item: Item) {
    if (section === 'classes') {
      onChange({
        ...value,
        classes: value.classes.filter((entry) => entry.id !== item.id),
        properties: value.properties.filter((entry) => entry.classId !== item.id),
        relationships: value.relationships.filter((entry) =>
          entry.fromClassId !== item.id && entry.toClassId !== item.id),
      });
      return;
    }
    onChange({ ...value, [section]: items.filter((entry) => entry.id !== item.id) });
  }

  function namedFields(item: Item, change: (patch: Partial<Pick<Item, 'name' | 'label'>>) => void) {
    return (
      <div className="ontology-fields">
        <Field label={t('businessLabel')}>
          <Input disabled={disabled} maxLength={160} value={item.label} onChange={(event) => change({ label: event.target.value })} />
        </Field>
        <Field label={t('technicalName')}>
          <Input disabled={disabled} maxLength={120} value={item.name} onChange={(event) => change({ name: event.target.value })} />
        </Field>
      </div>
    );
  }

  function classFields(item: OntologyClass) {
    return (
      <>
        {namedFields(item, (patch) => update('classes', { ...item, ...patch }))}
        <Field label={t('descriptionField')}>
          <Input.TextArea disabled={disabled} maxLength={1000} rows={2} value={item.description} onChange={(event) =>
            update('classes', { ...item, description: event.target.value })} />
        </Field>
        <Field label={t('tableMapping')}>
          <Select
            aria-label={t('tableMapping')}
            allowClear
            showSearch={{ optionFilterProp: 'label' }}
            disabled={disabled || objects.length === 0}
            placeholder={t('optionalMapping')}
            options={objects.map((object) => ({ value: object.key, label: object.key }))}
            value={item.sourceObject}
            onChange={(sourceObject?: string) => onChange({
              ...value,
              classes: value.classes.map((entry) => entry.id === item.id ? { ...entry, sourceObject } : entry),
              properties: value.properties.map((entry) => entry.classId === item.id
                ? { ...entry, sourceField: undefined } : entry),
            })}
          />
        </Field>
      </>
    );
  }

  function propertyFields(item: OntologyProperty) {
    const sourceObject = value.classes.find((entry) => entry.id === item.classId)?.sourceObject;
    const fields = objects.find((object) => object.key === sourceObject)?.fields ?? [];
    return (
      <>
        {namedFields(item, (patch) => update('properties', { ...item, ...patch }))}
        <div className="ontology-fields">
          <Field label={t('ownerClass')}>
            <Select
              aria-label={t('ownerClass')}
              disabled={disabled}
              value={item.classId}
              options={classOptions}
              onChange={(classId) => update('properties', { ...item, classId, sourceField: undefined })}
            />
          </Field>
          <Field label={t('type')}>
            <Select
              aria-label={t('type')}
              disabled={disabled}
              value={item.dataType}
              options={dataTypes.map((type) => ({ value: type, label: t(`dataTypes.${type}`) }))}
              onChange={(dataType) => update('properties', { ...item, dataType })}
            />
          </Field>
        </div>
        <Field label={t('columnMapping')}>
          <Select
            aria-label={t('columnMapping')}
            allowClear
            showSearch={{ optionFilterProp: 'label' }}
            disabled={disabled || fields.length === 0}
            placeholder={t('optionalMapping')}
            value={item.sourceField}
            options={fields.map((field) => ({ value: field.name, label: `${field.name} · ${field.dataType}` }))}
            onChange={(sourceField?: string) => update('properties', { ...item, sourceField })}
          />
        </Field>
        <Checkbox disabled={disabled} checked={item.required} onChange={(event) =>
          update('properties', { ...item, required: event.target.checked })}>
          {t('required')}
        </Checkbox>
      </>
    );
  }

  function relationshipFields(item: OntologyRelationship) {
    return (
      <>
        {namedFields(item, (patch) => update('relationships', { ...item, ...patch }))}
        <div className="ontology-fields">
          <Field label={t('fromClass')}>
            <Select aria-label={t('fromClass')} disabled={disabled} value={item.fromClassId} options={classOptions}
              onChange={(fromClassId) => update('relationships', { ...item, fromClassId })} />
          </Field>
          <Field label={t('toClass')}>
            <Select aria-label={t('toClass')} disabled={disabled} value={item.toClassId} options={classOptions}
              onChange={(toClassId) => update('relationships', { ...item, toClassId })} />
          </Field>
        </div>
        <Field label={t('relationshipKind')}>
          <Select aria-label={t('relationshipKind')} disabled={disabled} value={item.kind}
            options={[
              { value: 'RELATION', label: t('businessRelationship') },
              { value: 'SUBCLASS', label: t('inheritance') },
            ]}
            onChange={(kind) => update('relationships', { ...item, kind })} />
        </Field>
        <div className="ontology-relationship-path">
          <span>{classLabel(item.fromClassId)}</span>
          <SwapRightOutlined aria-hidden />
          <span>{classLabel(item.toClassId)}</span>
        </div>
      </>
    );
  }

  const editors = {
    classes: () => classFields(active as OntologyClass),
    properties: () => propertyFields(active as OntologyProperty),
    relationships: () => relationshipFields(active as OntologyRelationship),
  };
  const canAdd = section === 'classes' || value.classes.length >= (section === 'relationships' ? 2 : 1);

  return (
    <section className="ontology-panel">
      <div className="ontology-panel-heading">
        <h2><ApartmentOutlined /> {t('editorTitle')}</h2>
        <Button size="small" icon={<PlusOutlined />} onClick={addItem} disabled={!canAdd || disabled}>{t('add')}</Button>
      </div>
      <Tabs
        activeKey={section}
        onChange={(key) => { setSection(key as Section); setSelected(undefined); setSearch(''); }}
        items={(['classes', 'properties', 'relationships'] as const).map((key) => ({
          key, label: `${t(key)} ${value[key].length}`,
        }))}
      />
      {items.length > 0 && <Input.Search aria-label={t('searchItems')} placeholder={t('searchItems')}
        allowClear value={search} onChange={(event) => setSearch(event.target.value)} />}
      {active ? (
        <div className="ontology-editor-body">
          <div className="ontology-item-list" aria-label={t(section)}>
            {visible.map((item) => (
              <button key={item.id} type="button" aria-pressed={active.id === item.id} onClick={() => setSelected(item.id)}>
                <strong>{item.label || item.name || t('untitled')}</strong>
                {item.name && <code>{item.name}</code>}
              </button>
            ))}
          </div>
          <div className="ontology-item-fields">
            {editors[section]()}
            {!disabled && (
              <Popconfirm title={t(section === 'classes' ? 'deleteClassConfirm' : 'deleteItemConfirm')}
                okText={t('remove')} onConfirm={() => removeItem(active)}>
                <Button danger type="text" icon={<DeleteOutlined />}>{t('remove')}</Button>
              </Popconfirm>
            )}
          </div>
        </div>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t(query ? 'noMatchingItems' : canAdd ? 'emptySection' : 'addClassesFirst')} />
      )}
    </section>
  );
}
