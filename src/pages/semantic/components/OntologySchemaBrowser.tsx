import { useState } from 'react';
import { Alert, Checkbox, Empty, Input, Spin, Table, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import type { OntologySchemaSnapshot } from '@/types/semantic';

interface Props {
  snapshot?: OntologySchemaSnapshot;
  loading?: boolean;
  error?: boolean;
  selected?: string[];
  onSelectionChange?: (selected: string[]) => void;
}

export default function OntologySchemaBrowser({ snapshot, loading, error, selected, onSelectionChange }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'semantic.configuration' });
  const [filter, setFilter] = useState('');

  if (loading) return <Spin />;
  if (error) return <Alert showIcon type="error" title={t('snapshotFailed')} />;
  if (!snapshot) return <p className="ontology-muted">{t('noSource')}</p>;

  const objects = snapshot.schema.objects.filter((object) =>
    object.key.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()));

  return (
    <div className="ontology-schema-browser">
      <div className="ontology-schema-scope">
        {snapshot.schema.catalog && <Tag>{snapshot.schema.catalog}</Tag>}
        {snapshot.schema.schema && <Tag>{snapshot.schema.schema}</Tag>}
        <span>{t('objectCount', { count: snapshot.schema.objects.length })}</span>
      </div>
      {snapshot.status.toLowerCase() === 'partial' && <Alert showIcon type="warning" title={t('partialSnapshot')} />}
      <Input.Search
        allowClear
        aria-label={t('filterObjects')}
        placeholder={t('filterObjects')}
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      <div className="ontology-schema-objects">
        {objects.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('noObjects')} />}
        {objects.map((object) => (
          <div key={object.key} className="ontology-schema-object">
            {selected && onSelectionChange && (
              <Checkbox
                aria-label={t('selectObject', { object: object.key })}
                checked={selected.includes(object.key)}
                onChange={(event) => onSelectionChange(event.target.checked
                  ? [...selected, object.key]
                  : selected.filter((key) => key !== object.key))}
              />
            )}
            <details>
              <summary><code>{object.key}</code><span>{object.type}</span></summary>
              <Table
                size="small"
                pagination={false}
                rowKey="name"
                dataSource={object.fields}
                columns={[
                  { title: t('field'), dataIndex: 'name', render: (value: string) => <code>{value}</code> },
                  { title: t('type'), dataIndex: 'dataType' },
                  { title: t('fieldRules'), render: (_, field) => (
                    <>
                      {object.primaryKey.includes(field.name) && <Tag color="blue">PK</Tag>}
                      {!field.nullable && <Tag>{t('required')}</Tag>}
                    </>
                  ) },
                ]}
              />
              {object.foreignKeys.length > 0 && (
                <ul className="ontology-foreign-keys" aria-label={t('foreignKeys')}>
                  {object.foreignKeys.map((key) => (
                    <li key={JSON.stringify(key)}>
                      <code>{key.columns.join(', ')} → {[key.referencedSchema, key.referencedObject].filter(Boolean).join('.')}.{key.referencedColumns.join(', ')}</code>
                    </li>
                  ))}
                </ul>
              )}
            </details>
          </div>
        ))}
      </div>
    </div>
  );
}
