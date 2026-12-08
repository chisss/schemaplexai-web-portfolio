import { DatabaseOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Input, Popconfirm, Select, Space, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import { FieldHelp } from '@/components/ui';
import type { OntologyConfiguration, OntologyDataType, OntologyQueryProfile, OntologySchemaSnapshot } from '@/types/semantic';

interface Props {
  configuration: OntologyConfiguration;
  snapshot?: OntologySchemaSnapshot;
  disabled: boolean;
  onChange: (value?: OntologyQueryProfile) => void;
}

const aggregations = ['sum', 'count', 'avg', 'min', 'max'] as const;
const grains = ['minute', 'hour', 'day', 'week', 'month'] as const;
const maxRoles = 10;
const maxFilterValues = 50;

function mysqlQueryType(physicalType: string | undefined): OntologyDataType | undefined {
  const base = physicalType?.toLowerCase().match(/^[a-z]+/)?.[0];
  if (!base) return undefined;
  if (['char', 'varchar', 'tinytext', 'text', 'mediumtext', 'longtext', 'enum'].includes(base)) return 'string';
  if (['tinyint', 'smallint', 'mediumint', 'int', 'integer', 'bigint'].includes(base)) return 'integer';
  if (['decimal', 'numeric', 'dec', 'fixed'].includes(base)) return 'decimal';
  if (base === 'date') return 'date';
  if (base === 'datetime') return 'dateTime';
  return undefined;
}

export default function OntologyQueryProfileEditor({ configuration, snapshot, disabled, onChange }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'semantic.queryProfile' });
  const profile = configuration.queryProfile;
  const measures = new Map<string, NonNullable<OntologyQueryProfile['measures']>>();
  profile?.measures.forEach((measure) => {
    const key = measure.propertyId || '';
    measures.set(key, [...(measures.get(key) ?? []), measure]);
  });
  const classes = configuration.classes.filter((entry) => entry.sourceObject);
  const databaseType = snapshot?.databaseType?.trim().toLowerCase();
  const mysql = databaseType === 'mysql' || databaseType === 'mariadb';
  const eligible = mysql || databaseType === 'postgresql' || databaseType === 'postgres';
  const sourceObject = classes.find((item) => item.id === profile?.classId)?.sourceObject;
  const sourceFields = snapshot?.schema.objects.find((item) => item.key === sourceObject)?.fields;
  const mysqlFieldTypes = new Map(sourceFields?.map((field) => [field.name, mysqlQueryType(field.dataType)]));
  const propertyOptions = configuration.properties
    .filter((item) => item.classId === profile?.classId && item.sourceField)
    .filter((item) => !mysql || mysqlFieldTypes.get(item.sourceField!) === item.dataType)
    .map((item) => ({ value: item.id, label: item.label || item.name, dataType: item.dataType }));
  const propertyLabel = (id: string) => propertyOptions.find((item) => item.value === id)?.label ?? id;
  const isNumeric = (id: string) => ['integer', 'decimal'].includes(
    propertyOptions.find((item) => item.value === id)?.dataType ?? '',
  );

  function change(patch: Partial<OntologyQueryProfile>) {
    if (profile) onChange({ ...profile, ...patch });
  }

  function selectClass(classId: string) {
    onChange({ classId, timeZone: profile?.timeZone ?? 'UTC', measures: [], dimensions: [], filters: [] });
  }

  return (
    <section className="ontology-panel ontology-query-profile">
      <div className="ontology-panel-heading">
        <h2>
          <DatabaseOutlined /> {t('title')}
          <FieldHelp title={t('title')} content={t('sourceRequired')} />
        </h2>
        {profile && !disabled && <Popconfirm title={t('clearConfirm')} onConfirm={() => onChange(undefined)}>
          <Button type="text" danger size="small" icon={<DeleteOutlined />}>{t('clear')}</Button>
        </Popconfirm>}
      </div>
      {!profile && eligible && (
        <div>
          <p className="ontology-muted">{t('intro')}</p>
          <Button icon={<PlusOutlined />} disabled={disabled || classes.length === 0}
            onClick={() => selectClass(classes[0].id)}>{t('configure')}</Button>
        </div>
      )}
      {profile && (
        <>
          <div className="ontology-fields">
            <label className="ontology-field"><span>{t('entity')}</span>
              <Select aria-label={t('entity')} disabled={disabled} value={profile.classId}
                options={classes.map((item) => ({ value: item.id, label: item.label || item.name }))}
                onChange={selectClass} />
            </label>
            {!mysql && <label className="ontology-field"><span>{t('timeZone')}</span>
              <Input disabled={disabled} value={profile.timeZone} placeholder="Asia/Shanghai" maxLength={80}
                onChange={(event) => change({ timeZone: event.target.value })} />
            </label>}
          </div>
          <div className="ontology-query-profile-section">
            <h3>{t('measures')}</h3>
            {[...measures].map(([field, fieldMeasures]) => (
              <Space wrap key={field}>
                <Select aria-label={t('measureField')} className="ontology-profile-select" value={field || undefined}
                  placeholder={t('mappedField')} disabled={disabled}
                  options={propertyOptions.filter((option) => option.value === field || !measures.has(option.value))}
                  onChange={(propertyId) => change({ measures: [
                    ...profile.measures.filter((item) => item.propertyId !== field),
                    ...(isNumeric(propertyId) ? fieldMeasures : [{ aggregation: 'count' as const }])
                      .map(({ aggregation }) => ({ propertyId, aggregation })),
                  ] })} />
                <Select mode="multiple" aria-label={t('aggregation')} className="ontology-profile-select"
                  disabled={disabled || !field} maxCount={maxRoles - profile.measures.length + fieldMeasures.length}
                  value={fieldMeasures.map((measure) => measure.aggregation)} options={aggregations.map((value) => ({
                    value, label: t(`aggregationNames.${value}`), disabled: value !== 'count' && !isNumeric(field),
                  }))}
                  onChange={(selected) => {
                    if (selected.length) change({ measures: [
                      ...profile.measures.filter((item) => item.propertyId !== field),
                      ...selected.map((aggregation) => ({ propertyId: field, aggregation })),
                    ] });
                  }} />
                <Button type="text" danger disabled={disabled} aria-label={t('removeMeasure')} icon={<DeleteOutlined />}
                  onClick={() => change({ measures: profile.measures.filter((item) => item.propertyId !== field) })} />
              </Space>
            ))}
            {!disabled && <Button size="small" disabled={measures.has('') || propertyOptions.length <= measures.size || profile.measures.length >= maxRoles}
              icon={<PlusOutlined />} onClick={() => change({ measures: [...profile.measures, { propertyId: '', aggregation: 'count' }] })}>
              {t('addMeasure')}
            </Button>}
          </div>
          <label className="ontology-field"><span>{t('dimensions')}</span>
            <Select mode="multiple" maxCount={maxRoles} aria-label={t('dimensions')} disabled={disabled}
              value={profile.dimensions.map((item) => item.propertyId)} options={propertyOptions}
              onChange={(values: string[]) => change({ dimensions: values.map((propertyId) => ({ propertyId })) })} />
          </label>
          <div className="ontology-query-profile-section">
            <h3>{t('filters')}</h3>
            <Select mode="multiple" maxCount={maxRoles} aria-label={t('filters')} disabled={disabled}
              options={propertyOptions.filter((item) => item.dataType === 'string')}
              value={profile.filters.map((item) => item.propertyId)}
              onChange={(values: string[]) => change({ filters: values.map((propertyId) =>
                profile.filters.find((entry) => entry.propertyId === propertyId) ?? { propertyId, values: [] }) })} />
            {profile.filters.map((filter) => (
              <div key={filter.propertyId} className="ontology-filter-values">
                <Tag>{propertyLabel(filter.propertyId)}</Tag>
                {filter.values.map((value, index) => (
                  <Space wrap key={index}>
                    <Input placeholder={t('filterLabel')} aria-label={t('filterLabel')} disabled={disabled}
                      value={value.label} maxLength={100} onChange={(event) => change({ filters: profile.filters.map((entry) =>
                        entry !== filter ? entry : { ...entry, values: entry.values.map((item, position) =>
                          position === index ? { ...item, label: event.target.value } : item) }) })} />
                    <Input placeholder={t('filterValue')} aria-label={t('filterValue')} disabled={disabled}
                      value={value.value} maxLength={200} onChange={(event) => change({ filters: profile.filters.map((entry) =>
                        entry !== filter ? entry : { ...entry, values: entry.values.map((item, position) =>
                          position === index ? { ...item, value: event.target.value } : item) }) })} />
                    <Button type="text" danger disabled={disabled} aria-label={t('removeFilterValue')} icon={<DeleteOutlined />}
                      onClick={() => change({ filters: profile.filters.map((entry) => entry !== filter ? entry :
                        { ...entry, values: entry.values.filter((_, position) => position !== index) }) })} />
                  </Space>
                ))}
                {!disabled && <Button size="small" disabled={filter.values.length >= maxFilterValues} icon={<PlusOutlined />} onClick={() => change({ filters:
                  profile.filters.map((entry) => entry !== filter ? entry :
                    { ...entry, values: [...entry.values, { label: '', value: '' }] }) })}>{t('addFilterValue')}</Button>}
              </div>
            ))}
          </div>
          <div className="ontology-fields">
            <label className="ontology-field"><span>{t('timeField')}</span>
              <Select allowClear aria-label={t('timeField')} disabled={disabled} value={profile.time?.propertyId}
                options={propertyOptions.filter((item) => item.dataType === 'date' || item.dataType === 'dateTime')}
                onChange={(propertyId?: string) => change({ time: propertyId ? {
                  propertyId, grains: profile.time?.propertyId === propertyId ? profile.time.grains : ['day'],
                } : undefined })} />
            </label>
            {profile.time && <label className="ontology-field"><span>{t('timeGrains')}</span>
              <Select mode="multiple" aria-label={t('timeGrains')} disabled={disabled} value={profile.time.grains}
                options={grains.map((value) => ({ value, label: t(`grainNames.${value}`),
                  disabled: (value === 'hour' || value === 'minute') &&
                    propertyOptions.find((field) => field.value === profile.time?.propertyId)?.dataType === 'date' }))}
                onChange={(value) => change({ time: { propertyId: profile.time!.propertyId, grains: value } })} />
            </label>}
          </div>
        </>
      )}
    </section>
  );
}
