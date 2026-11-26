import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, App, Button, Form, Input, Popconfirm, Select, Space, Typography } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import request from '@/api/request';
import type { R } from '@/types/common';
import type { OntologyConfiguration, OntologySchemaSnapshot, SemanticQueryReference } from '@/types/semantic';

interface Props {
  datasetId: string;
  configuration: OntologyConfiguration;
  allowedFields?: string[];
  snapshot?: OntologySchemaSnapshot;
}

interface ReferenceForm extends Omit<SemanticQueryReference, 'measurePropertyId' | 'aggregation'> {
  measure: string;
}

const tolerancePattern = /^\d{1,20}(?:\.\d{1,18})?$/;
const integerTypes = new Set(['smallint', 'integer', 'bigint']);
const textTypes = new Set(['character varying', 'character', 'text']);
const dateTimeTypes = new Set(['timestamp without time zone', 'timestamp with time zone']);

function logicalKind(type: string) {
  if (textTypes.has(type)) return 'string';
  if (integerTypes.has(type)) return 'integer';
  if (type === 'numeric') return 'decimal';
  if (type === 'boolean' || type === 'date') return type;
  if (dateTimeTypes.has(type)) return 'dateTime';
  return null;
}

function canonicalType(type: string) {
  const normalized = type.toLowerCase();
  switch (normalized) {
    case 'int2': return 'smallint';
    case 'int': case 'int4': return 'integer';
    case 'int8': return 'bigint';
    case 'varchar': return 'character varying';
    case 'bpchar': return 'character';
    case 'bool': return 'boolean';
    case 'decimal': return 'numeric';
    case 'timestamp': return 'timestamp without time zone';
    case 'timestamptz': return 'timestamp with time zone';
    default: return normalized;
  }
}

function measureKey(propertyId: string, aggregation: string) {
  return JSON.stringify([propertyId, aggregation]);
}

export default function OntologyReconciliationEditor({ datasetId, configuration, allowedFields, snapshot }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'semantic.resultVerification' });
  const { t: profileText } = useTranslation(undefined, { keyPrefix: 'semantic.queryProfile' });
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const queryKey = ['semantic-query-reference', datasetId];
  const endpoint = `/semantic/query/datasets/${encodeURIComponent(datasetId)}/reconciliation`;
  const reference = useQuery({
    queryKey,
    queryFn: () => request.get<unknown, R<SemanticQueryReference | null>>(endpoint),
    select: (response) => response.data ?? null,
  });
  const save = useMutation({
    mutationFn: (data: SemanticQueryReference) => request.put<unknown, R<SemanticQueryReference>>(endpoint, data),
    onSuccess: (response) => {
      queryClient.setQueryData(queryKey, response);
      void queryClient.invalidateQueries({ queryKey: ['granted-semantic-datasets'] });
      message.success(t('referenceSaved'));
    },
  });
  const remove = useMutation({
    mutationFn: () => request.delete(endpoint),
    onSuccess: () => {
      queryClient.setQueryData(queryKey, { data: null });
      void queryClient.invalidateQueries({ queryKey: ['granted-semantic-datasets'] });
      message.success(t('referenceRemoved'));
    },
  });
  const profile = configuration.queryProfile;
  const primaryObject = configuration.classes.find((item) => item.id === profile?.classId)?.sourceObject;
  const sourceObject = snapshot?.schema.objects.find((item) => item.key === primaryObject);
  const publishedProperties = configuration.properties.filter((property) => property.classId === profile?.classId
    && property.sourceField && (allowedFields === undefined || allowedFields.includes(property.sourceField)));
  const sourceTypeFor = (fieldName?: string) => {
    const source = sourceObject?.fields.find((field) => field.name === fieldName);
    return source ? canonicalType(source.dataType) : undefined;
  };
  const measures = (profile?.measures ?? []).flatMap((item) => {
    const property = publishedProperties.find((entry) => entry.id === item.propertyId);
    return property ? [{
      value: measureKey(item.propertyId, item.aggregation),
      label: `${property.label || property.name} · ${profileText(`aggregationNames.${item.aggregation}`)}`,
      item,
    }] : [];
  });
  const dimensionOptions = (profile?.dimensions ?? []).flatMap((binding) => {
    const property = publishedProperties.find((entry) => entry.id === binding.propertyId);
    const sourceType = sourceTypeFor(property?.sourceField);
    if (!property || !sourceType || property.id === profile?.time?.propertyId
      || property.dataType !== logicalKind(sourceType)) return [];
    return [{ property, sourceType }];
  });
  const timeProperty = publishedProperties.find((entry) => entry.id === profile?.time?.propertyId);
  const timeType = sourceTypeFor(timeProperty?.sourceField);
  const timeKind = timeType && logicalKind(timeType);
  const supportsTime = (timeKind === 'date' || timeKind === 'dateTime') && timeKind === timeProperty?.dataType;
  const views = (snapshot?.schema.objects ?? [])
    .filter((item) => item.type.toUpperCase() === 'VIEW' && item.key !== primaryObject)
    .map((item) => {
      const fields = item.fields.map((field) => ({
        value: field.name,
        label: `${field.name} · ${field.dataType}`,
        type: canonicalType(field.dataType),
      }));
      return { value: item.key, label: item.key, fields,
        columns: fields.filter((field) => integerTypes.has(field.type) || field.type === 'numeric') };
    })
    .filter((item) => item.columns.length > 0);
  const current = reference.data;
  const pending = save.isPending || remove.isPending;

  function selectedView(view: string | undefined) {
    return views.find((item) => item.value === view);
  }

  function compatibleDimensionFields(propertyId: string | undefined, view: string | undefined) {
    const dimension = dimensionOptions.find((item) => item.property.id === propertyId);
    if (!dimension) return [];
    return (selectedView(view)?.fields ?? []).filter((field) => field.type === dimension.sourceType);
  }

  function compatibleTimeFields(view: string | undefined) {
    return (selectedView(view)?.fields ?? []).filter((field) => field.type === timeType);
  }

  function submit(values: ReferenceForm) {
    const measure = measures.find((option) => option.value === values.measure)?.item;
    if (!measure) return;
    save.mutate({
      measurePropertyId: measure.propertyId,
      aggregation: measure.aggregation,
      referenceObject: values.referenceObject,
      referenceColumn: values.referenceColumn,
      dimensions: values.dimensions ?? [],
      timeReferenceColumn: supportsTime ? values.timeReferenceColumn || undefined : undefined,
      label: values.label.trim(),
      tolerance: values.tolerance?.trim() || undefined,
    });
  }

  return (
    <section className="ontology-query-profile-section">
      <h3>{t('configureReference')}</h3>
      <Typography.Paragraph type="secondary">{t('referenceHint')}</Typography.Paragraph>
      {reference.isError && <Alert showIcon type="error" title={t('referenceUnavailable')}
        action={<Button onClick={() => void reference.refetch()}>{t('retry')}</Button>} />}
      {!reference.isPending && !reference.isError && (
        <Form<ReferenceForm> key={JSON.stringify(current ?? null)} layout="vertical" disabled={pending}
          initialValues={current ? { ...current, measure: measureKey(current.measurePropertyId, current.aggregation) } : {}}
          onFinish={submit}>
          <Form.Item name="measure" label={t('referenceMeasure')} rules={[{
            validator: (_rule, value) => measures.some((option) => option.value === value)
              ? Promise.resolve() : Promise.reject(new Error(t('selectReferenceMeasure'))),
          }]}>
            <Select aria-label={t('referenceMeasure')} options={measures} />
          </Form.Item>
          <Form.Item name="referenceObject" label={t('referenceObject')} rules={[{ required: true }]}>
            <Select aria-label={t('referenceObject')} options={views} />
          </Form.Item>
          <Form.Item noStyle dependencies={['referenceObject']}>
            {({ getFieldValue }) => {
              const columns = views.find((option) => option.value === getFieldValue('referenceObject'))?.columns ?? [];
              return (
                <Form.Item name="referenceColumn" label={t('referenceColumn')} rules={[{
                  validator: (_rule, value) => columns.some((item) => item.value === value)
                    ? Promise.resolve() : Promise.reject(new Error(t('selectReferenceColumn'))),
                }]}>
                  <Select aria-label={t('referenceColumn')} options={columns} disabled={!columns.length} />
                </Form.Item>
              );
            }}
          </Form.Item>
          <Form.List name="dimensions">
            {(fields, { add, remove: removeDimension }) => (
              <Space direction="vertical" style={{ width: '100%' }}>
                {fields.map(({ key, name, ...rest }) => (
                  <Space key={key} align="baseline" wrap style={{ width: '100%' }}>
                    <Form.Item noStyle shouldUpdate>
                      {({ getFieldValue }) => {
                        const selectedDimensions = getFieldValue('dimensions') as
                          | ({ propertyId?: string } | undefined)[]
                          | undefined;
                        const usedProperties = (selectedDimensions ?? [])
                          .filter((_item, index) => index !== name)
                          .map((item) => item?.propertyId);
                        return (
                          <Form.Item {...rest} name={[name, 'propertyId']} label={t('referenceDimension')}
                            rules={[{ required: true }]}>
                            <Select aria-label={t('referenceDimension')} style={{ minWidth: 220 }}
                              options={dimensionOptions.filter(({ property }) => !usedProperties.includes(property.id))
                                .map(({ property }) => ({
                                  value: property.id,
                                  label: property.label || property.name,
                                }))} />
                          </Form.Item>
                        );
                      }}
                    </Form.Item>
                    <Form.Item noStyle shouldUpdate>
                      {({ getFieldValue }) => {
                        const propertyId = getFieldValue(['dimensions', name, 'propertyId']) as string | undefined;
                        const columns = compatibleDimensionFields(propertyId, getFieldValue('referenceObject'));
                        return (
                          <Form.Item {...rest} name={[name, 'referenceColumn']} label={t('referenceDimensionColumn')}
                            rules={[{
                              validator: (_rule, value) => columns.some((item) => item.value === value)
                                ? Promise.resolve() : Promise.reject(new Error(t('selectReferenceDimensionColumn'))),
                            }]}>
                            <Select aria-label={t('referenceDimensionColumn')} style={{ minWidth: 220 }}
                              options={columns} disabled={!propertyId} />
                          </Form.Item>
                        );
                      }}
                    </Form.Item>
                    <Button aria-label={t('removeReferenceDimension')} icon={<MinusCircleOutlined />}
                      onClick={() => removeDimension(name)} />
                  </Space>
                ))}
                {fields.length < 3 && dimensionOptions.length > fields.length && (
                  <Button type="dashed" icon={<PlusOutlined />} onClick={() => add()}>
                    {t('addReferenceDimension')}
                  </Button>
                )}
              </Space>
            )}
          </Form.List>
          {supportsTime && (
            <Form.Item noStyle shouldUpdate>
              {({ getFieldValue }) => {
                const columns = compatibleTimeFields(getFieldValue('referenceObject'));
                return (
                  <Form.Item name="timeReferenceColumn" label={t('referenceTimeColumn')} rules={[{
                    validator: (_rule, value) => !value || columns.some((item) => item.value === value)
                      ? Promise.resolve() : Promise.reject(new Error(t('selectReferenceTimeColumn'))),
                  }]}>
                    <Select allowClear aria-label={t('referenceTimeColumn')} options={columns} />
                  </Form.Item>
                );
              }}
            </Form.Item>
          )}
          <Form.Item name="label" label={t('referenceLabel')} rules={[{ required: true, whitespace: true, max: 160 }]}>
            <Input />
          </Form.Item>
          <Form.Item name="tolerance" label={t('referenceTolerance')} rules={[{ pattern: tolerancePattern, message: t('invalidTolerance') }]}>
            <Input inputMode="decimal" placeholder="0" />
          </Form.Item>
          <Space wrap>
            <Button type="primary" htmlType="submit" loading={save.isPending} disabled={!measures.length || !views.length}>
              {t('saveReference')}
            </Button>
            {current && <Popconfirm title={t('removeReferenceConfirm')} onConfirm={() => remove.mutate()}>
              <Button danger loading={remove.isPending}>{t('removeReference')}</Button>
            </Popconfirm>}
          </Space>
        </Form>
      )}
      {(save.isError || remove.isError) && <Alert showIcon type="warning" title={t('referenceUpdateFailed')} />}
    </section>
  );
}
