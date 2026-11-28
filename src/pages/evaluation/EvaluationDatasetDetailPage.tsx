import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Drawer,
  Empty,
  Input,
  Modal,
  Row,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableColumnsType } from 'antd';
import {
  CheckCircleOutlined,
  CloudUploadOutlined,
  PlusOutlined,
  RocketOutlined,
} from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
  useApproveEvaluationDatasetVersion,
  useCreateEvaluationDatasetVersion,
  useEvaluationDataset,
  useEvaluationDatasetItems,
  useEvaluationDatasetVersions,
  usePreviewEvaluationImport,
  usePublishEvaluationDatasetVersion,
} from '@/api/evaluation';
import { formatDateTime } from '@/utils/date';
import type {
  EvalDatasetItem,
  EvalCapability,
  EvaluationDatasetVersion,
  EvaluationImportPreview,
} from '@/types/evaluation';
import EvaluationPageHeader from './components/EvaluationPageHeader';
import { CapabilityPill, StatusTag } from './components/EvaluationPrimitives';

const { Text, Paragraph } = Typography;

const buildSampleCases = (t: TFunction): Record<EvalCapability, Array<Record<string, unknown>>> => ({
  MODEL: [
    {
      caseKey: 'model-001',
      inputPayload: { question: t('evaluation.console.datasetDetail.sampleModelQuestion') },
      referencePayload: { answer: t('evaluation.console.datasetDetail.sampleAnswer') },
      sliceTags: ['language:zh', 'difficulty:easy'],
      reviewStatus: 'DRAFT',
    },
  ],
  AGENT: [
    {
      caseKey: 'agent-001',
      inputPayload: { question: t('evaluation.console.datasetDetail.sampleAgentQuestion') },
      expectedTools: [{ tool: 'file.read', required: true }],
      assertions: [{ type: 'no_write_tool' }],
      sliceTags: ['risk:readonly'],
      reviewStatus: 'DRAFT',
    },
  ],
  SEMANTIC: [
    {
      caseKey: 'semantic-001',
      inputPayload: { question: t('evaluation.console.datasetDetail.sampleSemanticQuestion') },
      contextPayload: { sourceId: 'source-id' },
      referencePayload: { expectedClarification: false },
      sliceTags: ['source:postgresql', 'intent:aggregation'],
      reviewStatus: 'DRAFT',
    },
  ],
  RAG: [
    {
      caseKey: 'rag-001',
      inputPayload: { query: t('evaluation.console.datasetDetail.sampleRagQuery') },
      contextPayload: { expectedDocIds: ['doc-1'] },
      referencePayload: { expectedReject: false },
      sliceTags: ['hop:single', 'style:specific'],
      reviewStatus: 'DRAFT',
    },
  ],
});

export default function EvaluationDatasetDetailPage() {
  const { datasetId } = useParams();
  const { t } = useTranslation();
  const dataset = useEvaluationDataset(datasetId);
  const versions = useEvaluationDatasetVersions(datasetId);
  const [selectedVersionId, setSelectedVersionId] = useState<string>();
  const items = useEvaluationDatasetItems(selectedVersionId);
  const createVersion = useCreateEvaluationDatasetVersion();
  const approveVersion = useApproveEvaluationDatasetVersion();
  const publishVersion = usePublishEvaluationDatasetVersion();
  const importPreview = usePreviewEvaluationImport();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<'TABLE' | 'JSON'>('TABLE');
  const [jsonDraft, setJsonDraft] = useState('');
  const [detailItem, setDetailItem] = useState<EvalDatasetItem>();
  const [importOpen, setImportOpen] = useState(false);
  const [importFormat, setImportFormat] = useState<'CSV' | 'JSONL' | 'JSON'>('JSONL');
  const [importContent, setImportContent] = useState('');
  const [preview, setPreview] = useState<EvaluationImportPreview>();

  const capability = (dataset.data?.capability || 'MODEL') as EvalCapability;
  const versionRecords = useMemo(() => versions.data?.records || [], [versions.data?.records]);
  const activeVersion = useMemo(
    () => versionRecords.find((item) => item.id === selectedVersionId) || versionRecords[0],
    [selectedVersionId, versionRecords],
  );

  useEffect(() => {
    if (!selectedVersionId && versionRecords.length) {
      const published = versionRecords.find((item) => item.status === 'PUBLISHED');
      setSelectedVersionId(published?.id || versionRecords[0].id);
    }
  }, [selectedVersionId, versionRecords]);

  useEffect(() => {
    setJsonDraft(JSON.stringify(buildSampleCases(t)[capability], null, 2));
  }, [capability, t]);

  const createFromEditor = async () => {
    if (!datasetId) return;
    let cases: Array<Record<string, unknown>>;
    try {
      cases = JSON.parse(jsonDraft);
      if (!Array.isArray(cases)) throw new Error(t('evaluation.console.datasetDetail.invalidArray'));
    } catch (error) {
      message.error(t('evaluation.console.datasetDetail.invalidJson', { message: (error as Error).message }));
      return;
    }
    const result = await createVersion.mutateAsync({
      datasetId,
      data: {
        source: 'MANUAL',
        golden: true,
        cases: cases as never,
      },
    });
    message.success(t('evaluation.console.datasetDetail.newDraftCreated'));
    setEditorOpen(false);
    setSelectedVersionId(result.data.id);
    versions.refetch();
  };

  const runImportPreview = async () => {
    const result = await importPreview.mutateAsync({
      format: importFormat,
      content: importContent,
    });
    setPreview(result.data);
  };

  const createVersionFromImport = async () => {
    if (!datasetId || !preview) return;
    const mapped = preview.cases.map((item, index) => {
      const question =
        item.question || item.query || item.input || t('evaluation.console.datasetDetail.importedCase', { index: index + 1 });
      const answer = item.answer || item.expectedOutput || item.reference;
      return {
        caseKey: String(item.caseKey || item.case_key || `${capability.toLowerCase()}-${index + 1}`),
        inputPayload:
          capability === 'RAG'
            ? { query: String(question) }
            : capability === 'SEMANTIC'
              ? { question: String(question) }
              : { question: String(question) },
        referencePayload: answer == null ? undefined : { answer: String(answer) },
        contextPayload: item.context && typeof item.context === 'object'
          ? (item.context as Record<string, unknown>)
          : undefined,
        sliceTags: ['source:import'],
        reviewStatus: 'DRAFT',
        source: 'IMPORT',
      };
    });
    const result = await createVersion.mutateAsync({
      datasetId,
      data: {
        source: 'IMPORT',
        golden: false,
        cases: mapped as never,
      },
    });
    message.success(t('evaluation.console.datasetDetail.importDraftCreated'));
    setImportOpen(false);
    setPreview(undefined);
    setSelectedVersionId(result.data.id);
    versions.refetch();
  };

  const handleApprove = async (version: EvaluationDatasetVersion) => {
    await approveVersion.mutateAsync(version.id);
    message.success(t('evaluation.console.datasetDetail.approved'));
    versions.refetch();
  };

  const handlePublish = async (version: EvaluationDatasetVersion) => {
    await publishVersion.mutateAsync(version.id);
    message.success(t('evaluation.console.datasetDetail.published'));
    versions.refetch();
    dataset.refetch();
  };

  const versionColumns: TableColumnsType<EvaluationDatasetVersion> = [
    {
      title: t('evaluation.console.datasetDetail.columns.version'),
      dataIndex: 'versionNo',
      width: 100,
      render: (value: number) => <Text strong>v{value}</Text>,
    },
    { title: t('evaluation.console.datasetDetail.columns.status'), dataIndex: 'status', width: 120, render: (value: string) => <StatusTag status={value} /> },
    {
      title: t('evaluation.console.datasetDetail.columns.type'),
      dataIndex: 'golden',
      width: 100,
      render: (value: boolean) => (value ? <Tag color="gold">GOLDEN</Tag> : <Tag>{t('evaluation.console.datasetDetail.regular')}</Tag>),
    },
    { title: t('evaluation.console.datasetDetail.columns.cases'), dataIndex: 'itemCount', width: 90 },
    { title: t('evaluation.console.datasetDetail.columns.source'), dataIndex: 'source', width: 110 },
    {
      title: t('evaluation.console.datasetDetail.columns.checksum'),
      dataIndex: 'checksum',
      width: 150,
      render: (value: string) => (value ? <Text code>{value.slice(0, 12)}…</Text> : '—'),
    },
    {
      title: t('evaluation.console.datasetDetail.columns.publishedAt'),
      dataIndex: 'publishedAt',
      width: 170,
      render: (value: string) => (value ? formatDateTime(value) : '—'),
    },
    {
      title: t('evaluation.console.datasetDetail.columns.actions'),
      width: 260,
      render: (_, version) => (
        <Space>
          <Button size="small" type="link" onClick={() => setSelectedVersionId(version.id)}>
            {t('evaluation.console.datasetDetail.view')}
          </Button>
          {(version.status === 'DRAFT' || version.status === 'IN_REVIEW') && (
            <Button
              size="small"
              icon={<CheckCircleOutlined />}
              onClick={() => handleApprove(version)}
            >
              {t('evaluation.console.datasetDetail.approve')}
            </Button>
          )}
          {version.status === 'IN_REVIEW' && (
            <Button
              size="small"
              type="primary"
              icon={<RocketOutlined />}
              onClick={() => handlePublish(version)}
            >
              {t('evaluation.console.datasetDetail.publish')}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const itemColumns: TableColumnsType<EvalDatasetItem> = [
    { title: t('evaluation.console.datasetDetail.columns.caseKey'), dataIndex: 'caseKey', width: 170 },
    {
      title: t('evaluation.console.datasetDetail.columns.input'),
      dataIndex: 'inputText',
      ellipsis: true,
      render: (value: string, record) => value || JSON.stringify(record.metadata || {}),
    },
    {
      title: t('evaluation.console.datasetDetail.columns.review'),
      dataIndex: 'reviewStatus',
      width: 110,
      render: (value: string) => <StatusTag status={value} />,
    },
    {
      title: t('evaluation.console.datasetDetail.columns.slices'),
      dataIndex: 'sliceTags',
      width: 240,
      render: (values: string[]) => (
        <Space size={[4, 4]} wrap>
          {(values || []).slice(0, 5).map((value) => <Tag key={value}>{value}</Tag>)}
        </Space>
      ),
    },
    {
      title: '',
      width: 80,
      render: (_, record) => <Button type="link" onClick={() => setDetailItem(record)}>{t('evaluation.console.datasetDetail.view')}</Button>,
    },
  ];

  return (
    <div className="evals-page">
      <EvaluationPageHeader
        kicker="EVALS / DATASET"
        title={dataset.data?.name || t('evaluation.console.datasetDetail.titleFallback')}
        description={dataset.data?.description || t('evaluation.console.datasetDetail.descriptionFallback')}
        status={dataset.data?.status || 'DRAFT'}
        actions={
          <>
            <Button icon={<CloudUploadOutlined />} onClick={() => setImportOpen(true)}>
              {t('evaluation.console.datasetDetail.import')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditorOpen(true)}>
              {t('evaluation.console.datasetDetail.createVersion')}
            </Button>
          </>
        }
      />

      <Card className="evals-panel">
        <Descriptions column={4} size="small">
          <Descriptions.Item label={t('evaluation.console.datasetDetail.capability')}><CapabilityPill capability={capability} /></Descriptions.Item>
          <Descriptions.Item label={t('evaluation.console.datasetDetail.currentPublishedVersion')}>
            {dataset.data?.currentVersionId ? <Text code>{dataset.data.currentVersionId.slice(0, 8)}</Text> : t('evaluation.console.datasetList.unpublished')}
          </Descriptions.Item>
          <Descriptions.Item label={t('evaluation.console.datasetDetail.itemCount')}>{dataset.data?.itemCount || 0}</Descriptions.Item>
          <Descriptions.Item label={t('evaluation.console.datasetDetail.lastUsed')}>
            {dataset.data?.lastUsedAt ? formatDateTime(dataset.data.lastUsedAt) : '—'}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title={t('evaluation.console.datasetDetail.versionTimeline')} className="evals-panel">
        <Table
          rowKey="id"
          size="small"
          dataSource={versionRecords}
          columns={versionColumns}
          loading={versions.isLoading}
          pagination={false}
          scroll={{ x: 1100 }}
        />
      </Card>

      <Card
        title={`${t('evaluation.console.datasetDetail.versionItems')}${activeVersion ? ` · v${activeVersion.versionNo}` : ''}`}
        className="evals-panel"
        extra={
          <Space>
            <Select
              value={activeVersion?.id}
              onChange={setSelectedVersionId}
              style={{ width: 240 }}
              options={versionRecords.map((version) => ({
                value: version.id,
                label: `v${version.versionNo} · ${version.status}`,
              }))}
            />
            <Segmented
              value={editorMode}
              onChange={(value) => setEditorMode(value as 'TABLE' | 'JSON')}
              options={['TABLE', 'JSON']}
            />
          </Space>
        }
      >
        {!activeVersion ? (
          <Empty description={t('evaluation.console.datasetDetail.noVersion')} />
        ) : editorMode === 'TABLE' ? (
          <Table
            rowKey="id"
            size="small"
            dataSource={items.data?.records || []}
            columns={itemColumns}
            loading={items.isLoading}
            pagination={{ pageSize: 20 }}
          />
        ) : (
          <pre className="evals-json">
            {JSON.stringify(items.data?.records || [], null, 2)}
          </pre>
        )}
        {activeVersion.status === 'PUBLISHED' && (
          <Alert
            style={{ marginTop: 16 }}
            type="success"
            showIcon
            message={t('evaluation.console.datasetDetail.frozenTitle')}
            description={t('evaluation.console.datasetDetail.frozenDescription', {
              checksum: activeVersion.checksum || t('evaluation.console.common.notAvailable'),
            })}
          />
        )}
      </Card>

      <Drawer
        width={640}
        open={!!detailItem}
        onClose={() => setDetailItem(undefined)}
        title={detailItem?.caseKey}
      >
        <Paragraph type="secondary">{t('evaluation.console.datasetDetail.schemaRaw')}</Paragraph>
        <pre className="evals-json">{JSON.stringify(detailItem, null, 2)}</pre>
      </Drawer>

      <Modal
        width={780}
        title={t('evaluation.console.datasetDetail.createVersionTitle')}
        open={editorOpen}
        onCancel={() => setEditorOpen(false)}
        onOk={createFromEditor}
        confirmLoading={createVersion.isPending}
        okText={t('evaluation.console.datasetList.createAction')}
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('evaluation.console.datasetDetail.sampleInfo')}
          description={t('evaluation.console.datasetDetail.sampleHint')}
        />
        <Input.TextArea
          value={jsonDraft}
          onChange={(event) => setJsonDraft(event.target.value)}
          rows={22}
          style={{ fontFamily: 'var(--font-code, monospace)' }}
        />
      </Modal>

      <Modal
        width={860}
        title={t('evaluation.console.datasetDetail.importTitle')}
        open={importOpen}
        onCancel={() => setImportOpen(false)}
        footer={
          preview ? (
            <Space>
              <Button onClick={() => setPreview(undefined)}>{t('evaluation.console.datasetDetail.previewAgain')}</Button>
              <Button type="primary" onClick={createVersionFromImport}>
                {t('evaluation.console.datasetDetail.createDraft')}
              </Button>
            </Space>
          ) : (
            <Button type="primary" onClick={runImportPreview} loading={importPreview.isPending}>
              {t('evaluation.console.datasetDetail.validatePreview')}
            </Button>
          )
        }
      >
        {!preview ? (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Select
              value={importFormat}
              onChange={setImportFormat}
              style={{ width: 180 }}
              options={[
                { value: 'CSV', label: 'CSV' },
                { value: 'JSONL', label: 'JSONL' },
                { value: 'JSON', label: 'JSON Array' },
              ]}
            />
            <Input.TextArea
              rows={14}
              value={importContent}
              onChange={(event) => setImportContent(event.target.value)}
              placeholder={
                importFormat === 'CSV'
                  ? t('evaluation.console.datasetDetail.csvPlaceholder')
                  : t('evaluation.console.datasetDetail.jsonPlaceholder')
              }
            />
          </Space>
        ) : (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Row gutter={12}>
              <Col span={6}><Alert message={t('evaluation.console.datasetDetail.totalRows', { count: preview.totalRows })} /></Col>
              <Col span={6}><Alert type="success" message={t('evaluation.console.datasetDetail.validRows', { count: preview.validRows })} /></Col>
              <Col span={6}><Alert type="warning" message={t('evaluation.console.datasetDetail.duplicateRows', { count: preview.duplicateRows })} /></Col>
              <Col span={6}><Alert type="error" message={t('evaluation.console.datasetDetail.sensitiveRows', { count: preview.sensitiveRows })} /></Col>
            </Row>
            {preview.errors?.length > 0 && (
              <Alert
                type="warning"
                message={t('evaluation.console.datasetDetail.rowErrors')}
                description={preview.errors.slice(0, 8).join('；')}
              />
            )}
            <pre className="evals-json" style={{ maxHeight: 360 }}>
              {JSON.stringify(preview.cases.slice(0, 50), null, 2)}
            </pre>
          </Space>
        )}
      </Modal>
    </div>
  );
}
