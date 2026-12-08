import { useEffect, useRef, useState } from 'react';
import {
  ThunderboltOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Empty,
  Input,
  List,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Timeline,
  Typography,
} from 'antd';
import PageContainer from '@/components/PageContainer/PageContainer';
import { QueryState } from '@/components/ui';
import OntologyDatasetAccess from '@/pages/semantic/components/OntologyDatasetAccess';
import QueryResultValidation from '@/pages/semantic/components/QueryResultValidation';
import { useAuthStore } from '@/store/useAuthStore';
import { useTranslation } from 'react-i18next';
import {
  useExecuteSemanticQuery,
  useGrantedSemanticDatasets,
  useExplainSemanticQuery,
  streamSemanticQueryPlans,
} from '@/api/semantic';
import type {
  SemanticQueryExecutionResult,
  SemanticQueryExplain,
  SemanticQueryPlan,
} from '@/types/semantic';

const { Text, Paragraph } = Typography;

type QueryAction = 'explain' | 'execute';

interface QueryEntry {
  id: string;
  question: string;
  context?: string;
  steps: string[];
  plan?: SemanticQueryPlan;
  explain?: SemanticQueryExplain;
  execution?: SemanticQueryExecutionResult;
  pending?: QueryAction;
  error?: string;
}

const queryLimits = { maxRows: 5000, timeoutSeconds: 30 };

function MonthlyComparison({ entries }: { entries: QueryEntry[] }) {
  if (entries.length < 2) return null;
  const series: Array<Map<string, unknown>> = [];
  for (const { plan, execution } of entries) {
    const columns = execution?.columns ?? [];
    const metric = columns.find((column) => column.role === 'metric');
    const dimension = columns.find((column) => column.role === 'dimension');
    if (!execution || execution.truncated || execution.validation?.technicalStatus !== 'PASSED'
        || columns.length !== 2 || !metric || !dimension || plan?.databaseType !== 'mysql'
        || plan.intent?.dimensions[0]?.timeGrain !== 'month') return null;
    const values = new Map<string, unknown>();
    for (const row of execution.rows) {
      const month = String(row[dimension.alias]);
      if (!/^\d{4}-(0[1-9]|1[0-2])(-01)?$/.test(month) || values.has(month.slice(0, 7))) return null;
      values.set(month.slice(0, 7), row[metric.alias]);
    }
    series.push(values);
  }
  const months = [...new Set(series.flatMap((values) => [...values.keys()]))].sort();
  return (
    <section aria-label="按月对照">
      <Typography.Title level={5}>按月对照</Typography.Title>
      <Table size="small" rowKey="month" scroll={{ x: true }} pagination={{ pageSize: 10 }}
        dataSource={months.map((month) => ({ month }))}
        columns={[
          { title: '月份', dataIndex: 'month' },
          ...entries.map((entry, index) => ({
            key: entry.id,
            title: entry.question,
            render: (_: unknown, row: { month: string }) => String(series[index].get(row.month) ?? '—'),
          })),
        ]} />
    </section>
  );
}

function QueryPlanPanel({
  plan,
  explain,
  execution,
  canQuery,
  datasetLabel,
  routeLabel,
  explainLoading,
  executeLoading,
  clarificationDisabled,
  onExplain,
  onExecute,
  onClarification,
}: {
  plan?: SemanticQueryPlan;
  explain?: SemanticQueryExplain;
  execution?: SemanticQueryExecutionResult;
  canQuery: boolean;
  datasetLabel?: string;
  routeLabel?: string;
  explainLoading: boolean;
  executeLoading: boolean;
  clarificationDisabled: boolean;
  onExplain: () => void;
  onExecute: () => void;
  onClarification: (option: string) => void;
}) {
  if (!plan) return null;
  if (plan.status !== 'READY') {
    return (
      <Space orientation="vertical">
        <Alert
          type={plan.status === 'CLARIFICATION' ? 'warning' : 'error'}
          showIcon
          title={plan.status === 'CLARIFICATION' ? '计划生成仍需澄清' : '无法生成计划'}
          description={plan.reasons.join('；') || '请调整问题后重试。'}
        />
        {plan.clarifications.map((item) => (
          <div key={item.code}>
            {!plan.reasons.includes(item.question) && <Paragraph>{item.question}</Paragraph>}
            <Space wrap>{item.options.map((option) => (
              <Button key={option} disabled={clarificationDisabled} onClick={() => onClarification(option)}>{option}</Button>
            ))}</Space>
          </div>
        ))}
      </Space>
    );
  }

  const intent = plan.intent;
  function columnTitle(column: SemanticQueryPlan['columns'][number]) {
    const match = /^(metric|dimension)_(\d+)$/.exec(column.alias);
    const items = match?.[1] === 'metric' ? intent?.metrics : intent?.dimensions;
    const item = match ? items?.[Number(match[2]) - 1] : undefined;
    return item && item.iri === column.semanticIri ? item.alias : column.alias;
  }

  const resultColumns = (execution?.columns ?? []).map((column) => ({
    title: columnTitle(column),
    dataIndex: column.alias,
    key: column.alias,
    ellipsis: true,
    render: (value: unknown) => value === null || value === undefined ? '-' : String(value),
  }));

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Alert
        type="success"
        showIcon
        message={<Space wrap><span>计划已生成</span>{routeLabel && <Tag color="blue">{routeLabel}</Tag>}
          {datasetLabel && <Tag>{datasetLabel}</Tag>}
          <Tag color="green">{plan.language}</Tag></Space>}
        description={plan.routeReason}
      />
      {plan.statement && (
        <Card size="small" title="只读计划预览">
          <pre style={{ margin: 0, maxHeight: 220, overflow: 'auto', whiteSpace: 'pre-wrap' }}>
            {plan.statement}
          </pre>
        </Card>
      )}
      {intent && (
        <section aria-label="统计口径">
          <Space orientation="vertical">
            <Text strong>统计口径</Text>
            <Space wrap>
            {intent.metrics.map((item) => <Tag key={`${item.iri}-${item.aggregation}`}>{item.alias} · {item.aggregation}</Tag>)}
            {intent.dimensions.map((item) => <Tag key={`${item.iri}-${item.timeGrain}`}>按 {item.alias}{item.timeGrain ? ` · ${item.timeGrain}` : ''}</Tag>)}
            {intent.filters.map((item, index) => <Tag key={`${item.iri}-${index}`}>{item.alias} {item.operator} {item.value}</Tag>)}
            {intent.timeRange?.from && intent.timeRange?.to && <Tag>{intent.timeRange.from} 至 {intent.timeRange.to}</Tag>}
            {intent.timeRange?.relativeDays != null && <Tag>最近 {intent.timeRange.relativeDays} 天</Tag>}
            </Space>
          </Space>
        </section>
      )}
      <Card size="small" title={plan.lineage.length ? '计划列与物理血缘' : '返回字段'}>
        <List
          size="small"
          dataSource={plan.columns}
          renderItem={(column) => (
            <List.Item>
              <List.Item.Meta
                title={<Text strong>{columnTitle(column)}</Text>}
                description={<><Tag>{column.role}</Tag>{column.expression && <Text code>{column.expression}</Text>}</>}
              />
            </List.Item>
          )}
        />
        <Space direction="vertical" size={4} style={{ width: '100%', marginTop: 8 }}>
          {plan.lineage.map((item) => (
            <Text key={`${item.semanticIri}-${item.physicalObject}-${item.physicalField}`} type="secondary">
              {item.semanticIri} → {item.physicalObject}.{item.physicalField}
            </Text>
          ))}
        </Space>
      </Card>
      {plan.warnings.length > 0 && <Alert type="warning" showIcon message={plan.warnings.join('；')} />}
      <Space wrap>
        <Button disabled={!canQuery || !plan.planHash || executeLoading} loading={explainLoading} onClick={onExplain}>查看 EXPLAIN</Button>
        <Button type="primary" disabled={!canQuery || !plan.planHash || explainLoading} loading={executeLoading} onClick={onExecute}>确认并执行</Button>
      </Space>
      {explain && (
        <Alert
          type="info"
          showIcon
          message="EXPLAIN 已完成"
          description={explain.warnings.length ? explain.warnings.join('；') : '源端已完成计划检查。'}
        />
      )}
      {execution && (
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <QueryResultValidation evidence={execution.validation} auditId={execution.auditId} />
          <Row gutter={[12, 12]}>
            <Col xs={12} md={8}><Statistic title="返回行数" value={execution.rowCount} /></Col>
            <Col xs={12} md={8}><Statistic title="执行耗时" value={execution.elapsedMs} suffix="ms" /></Col>
            <Col xs={12} md={8}><Statistic title="计划 hash" value={execution.planHash.slice(0, 12)} /></Col>
          </Row>
          {execution.warnings.length > 0 && <Alert type="warning" showIcon message={execution.warnings.join('；')} />}
          <Table
            rowKey={(_, index) => String(index)}
            size="small"
            pagination={{ pageSize: 10 }}
            scroll={{ x: true }}
            columns={resultColumns}
            dataSource={execution.rows}
          />
        </Space>
      )}
    </Space>
  );
}

function ClarificationForm({ disabled, onSubmit }: { disabled: boolean; onSubmit: (value: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <Space.Compact style={{ width: '100%' }}>
      <Input
        aria-label="补充统计口径"
        placeholder="补充业务范围、时间或统计口径"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        maxLength={1000}
        disabled={disabled}
        onPressEnter={() => { if (!disabled && value.trim()) onSubmit(value); }}
      />
      <Button disabled={disabled || !value.trim()} onClick={() => onSubmit(value)}>更新计划</Button>
    </Space.Compact>
  );
}

export default function DatabaseText2Sql() {
  const { t } = useTranslation(undefined, { keyPrefix: 'semantic.queryProfile' });
  const canInterpret = useAuthStore((auth) => auth.hasPermission('semantic:query:interpret'));
  const canExecute = useAuthStore((auth) => auth.hasPermission('semantic:query:execute'));
  const canViewSources = useAuthStore((auth) => auth.hasPermission('database:source:view'));
  const canManageSources = useAuthStore((auth) => auth.hasPermission('database:source:manage'));
  const datasets = useGrantedSemanticDatasets(canInterpret);
  const explainMutation = useExplainSemanticQuery();
  const executeMutation = useExecuteSemanticQuery();
  const [question, setQuestion] = useState('');
  const [entries, setEntries] = useState<QueryEntry[]>([]);
  const [alignMonths, setAlignMonths] = useState(false);
  const [steps, setSteps] = useState<string[]>([]);
  const [planning, setPlanning] = useState(false);
  const [planningError, setPlanningError] = useState<string>();
  const stream = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  useEffect(() => () => stream.current?.abort(), []);

  const routeLabels = {
    PUBLISHED_ONTOLOGY: t('semanticRoute'), LEGACY_SEMANTIC: t('legacyRoute'), NL2SQL: t('explorationRoute'),
  };

  const updateEntry = (id: string, update: (entry: QueryEntry) => QueryEntry) => {
    setEntries((current) => current.map((entry) => entry.id === id ? update(entry) : entry));
  };

  const changeQuestion = (value: string) => {
    stream.current?.abort();
    stream.current = null;
    setQuestion(value);
    setPlanning(false);
    setPlanningError(undefined);
    setSteps([]);
    setAlignMonths(false);
    setEntries([]);
  };

  const preparePlan = async (submittedQuestion: string, context?: string, retryId?: string) => {
    if (!canInterpret || !submittedQuestion.trim()) return;
    stream.current?.abort();
    const controller = new AbortController();
    stream.current = controller;
    const group = ++sequence.current;
    setPlanning(true);
    setPlanningError(undefined);
    if (!retryId) setAlignMonths(false);
    setSteps([]);
    setEntries((current) => retryId ? current.map((entry) => entry.id === retryId
      ? { id: retryId, question: submittedQuestion, context, steps: [] }
      : entry) : []);

    try {
      await streamSemanticQueryPlans({ question: submittedQuestion.trim(), context, ...queryLimits }, (event) => {
        if (stream.current !== controller) return;
        if (event.type === 'done' && !retryId) setAlignMonths(event.presentation === 'ALIGN_MONTH');
        if (event.index == null) {
          if (event.type === 'progress' && event.message) {
            const message = event.message;
            setSteps((current) => [...current, message]);
          }
          return;
        }
        const id = retryId ?? `${group}-${event.index}`;
        setEntries((current) => {
          const existing = current.find((entry) => entry.id === id);
          const entry = existing ?? { id, question: event.question ?? submittedQuestion, context, steps: [] };
          const next = {
            ...entry,
            question: event.question ?? entry.question,
            steps: event.type === 'progress' && event.message ? [...entry.steps, event.message] : entry.steps,
            plan: event.plan ?? entry.plan,
            error: event.type === 'error' ? event.message ?? '无法生成查询计划' : entry.error,
          };
          return existing ? current.map((item) => item.id === id ? next : item) : [...current, next];
        });
      }, controller.signal);
    } catch (error) {
      if (stream.current === controller && !controller.signal.aborted) {
        setPlanningError(error instanceof Error ? error.message : '查询计划生成失败，请重试。');
      }
    } finally {
      if (stream.current === controller) {
        stream.current = null;
        setPlanning(false);
      }
    }
  };

  const chooseClarification = (entry: QueryEntry, option: string) => {
    const context = [entry.context, option.trim()].filter(Boolean).join('\n').slice(0, 1000);
    if (context) void preparePlan(entry.question, context, entry.id);
  };

  const confirmPlan = async (entry: QueryEntry, action: QueryAction) => {
    const { plan } = entry;
    if (!plan?.planHash || !plan.datasetId || !canExecute || entry.pending) return;
    const request = {
      datasetId: plan.datasetId,
      question: plan.question,
      context: entry.context,
      expectedPlanHash: plan.planHash,
      ...queryLimits,
    };
    updateEntry(entry.id, (current) => ({ ...current, pending: action, error: undefined }));
    try {
      if (action === 'explain') {
        const response = await explainMutation.mutateAsync(request);
        updateEntry(entry.id, (current) => ({ ...current, explain: response.data }));
      } else {
        const response = await executeMutation.mutateAsync(request);
        updateEntry(entry.id, (current) => ({ ...current, execution: response.data }));
      }
    } catch (error) {
      updateEntry(entry.id, (current) => ({
        ...current,
        error: error instanceof Error ? error.message : '查询操作失败，请重试。',
      }));
    } finally {
      updateEntry(entry.id, (current) => ({ ...current, pending: undefined }));
    }
  };

  return (
    <PageContainer title={t('workbenchTitle')} extra={
      canViewSources && canManageSources ? <OntologyDatasetAccess /> : undefined
    }>
      {datasets.isError ? (
        <QueryState
          status="error"
          title={t('datasetCatalogUnavailable')}
          description={t('datasetCatalogUnavailableDescription')}
          error={datasets.error}
          onRetry={() => void datasets.refetch()}
          lastUpdated={datasets.dataUpdatedAt
            ? new Date(datasets.dataUpdatedAt).toLocaleString()
            : undefined}
        />
      ) : (
      <Row gutter={[20, 20]}>
        <Col xs={24} xl={9}>
          <Card title={t('questionTitle')}>
            <Space orientation="vertical" size={16} style={{ width: '100%' }}>
              <Input.TextArea
                aria-label={t('questionTitle')}
                rows={6}
                value={question}
                onChange={(event) => changeQuestion(event.target.value)}
                placeholder={t('questionPlaceholder')}
                maxLength={2000}
                showCount
              />
              <Button
                type="primary"
                icon={<ThunderboltOutlined />}
                loading={planning}
                disabled={!canInterpret || datasets.isLoading || !question.trim()}
                onClick={() => void preparePlan(question)}
                block
              >
                {t('prepareQuestion')}
              </Button>
            </Space>
          </Card>
        </Col>

        <Col xs={24} xl={15}>
          <Typography.Title level={4}>计划与执行</Typography.Title>
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            <div role="status" aria-live="polite">
              {steps.length > 0 && <Timeline items={steps.map((step) => ({ content: step }))} />}
              {planning && <Text type="secondary">正在生成查询计划…</Text>}
            </div>
            {planningError && <Alert type="error" showIcon title={planningError} />}
            {alignMonths && <MonthlyComparison entries={entries} />}
            {entries.map((entry, index) => {
              const { plan } = entry;
              const dataset = datasets.data?.find((item) => item.id === plan?.datasetId);
              return (
                <section key={entry.id} aria-label={entry.question}>
                  {index > 0 && <Divider />}
                  <Typography.Title level={5}>{entry.question}</Typography.Title>
                  <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                    {entry.steps.length > 0 && (
                      <div role="log" aria-label="查询过程">
                        <Timeline items={entry.steps.map((step) => ({ content: step }))} />
                      </div>
                    )}
                    <QueryPlanPanel
                      plan={plan}
                      explain={entry.explain}
                      execution={entry.execution}
                      canQuery={canExecute && !!plan?.datasetId && !!dataset?.canQuery}
                      datasetLabel={plan?.datasetName ?? dataset?.name}
                      routeLabel={plan?.queryPath ? routeLabels[plan.queryPath] : undefined}
                      explainLoading={entry.pending === 'explain'}
                      executeLoading={entry.pending === 'execute'}
                      clarificationDisabled={planning}
                      onExplain={() => void confirmPlan(entry, 'explain')}
                      onExecute={() => void confirmPlan(entry, 'execute')}
                      onClarification={(option) => chooseClarification(entry, option)}
                    />
                    {plan?.status === 'CLARIFICATION' && (
                      <ClarificationForm disabled={planning} onSubmit={(value) => chooseClarification(entry, value)} />
                    )}
                    {entry.error && <Alert type="error" showIcon title={entry.error} />}
                  </Space>
                </section>
              );
            })}
            {entries.length === 0 && !planning && !planningError && (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('queryPlanEmpty')} />
            )}
          </Space>
        </Col>
      </Row>
      )}
    </PageContainer>
  );
}
