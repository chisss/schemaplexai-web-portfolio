import { useState } from 'react';
import { Alert, Button, Card, Col, Empty, Input, InputNumber, Row, Space, Statistic, Table, Tag, Typography, message } from 'antd';
import type { TableColumnsType } from 'antd';
import { PlayCircleOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useRunRagRetrievalEval, useRunRagRerankAb } from '@/api/rag';
import type { RagEvalCase, RagEvalCaseResult, RagRerankAbReport } from '@/types/rag';

const { Text } = Typography;
const { TextArea } = Input;

const PLACEHOLDER = `[
  { "query": "现金贷最高额度是多少", "expectedDocIds": ["<文档ID>"] },
  { "query": "逾期罚息怎么计算", "expectedDocIds": ["<文档ID>", "<文档ID>"] }
]`;

interface EvalPanelProps {
  defaultK?: number;
}

/**
 * 检索评测执行器。
 *
 * 不追求做成完整评测平台：这里只解决"改完配置，召回到底变好还是变差"这个具体问题。
 * 贴入黄金集 JSON、跑一次真实链路，看 Recall@K / MRR / 上下文成本三组数字。
 *
 * A/B 用法：同一批 case 分别在「从不精排」与「每次精排」下各跑一次，对比质量提升与 token 增量。
 */
export default function EvalPanel({ defaultK }: EvalPanelProps) {
  const { t } = useTranslation();
  const [rawCases, setRawCases] = useState('');
  const [k, setK] = useState<number | undefined>(defaultK);
  const mutation = useRunRagRetrievalEval();
  const abMutation = useRunRagRerankAb();
  const [abReport, setAbReport] = useState<RagRerankAbReport | null>(null);

  const columns: TableColumnsType<RagEvalCaseResult> = [
    {
      title: t('system.rag.v2.evalQuery', { defaultValue: '查询' }),
      dataIndex: 'query',
      ellipsis: true,
      width: 260,
    },
    {
      title: t('system.rag.v2.evalRecall', { defaultValue: 'Recall@K' }),
      dataIndex: 'recallAtK',
      width: 110,
      render: (value: number) => <Tag color={value >= 0.8 ? 'success' : value >= 0.5 ? 'warning' : 'error'}>{value.toFixed(2)}</Tag>,
    },
    {
      title: 'MRR',
      dataIndex: 'mrr',
      width: 90,
      render: (value: number) => value.toFixed(2),
    },
    {
      title: t('system.rag.v2.evalRetrieved', { defaultValue: '命中片段' }),
      dataIndex: 'retrieved',
      width: 100,
    },
    {
      title: t('system.rag.v2.evalTokens', { defaultValue: '上下文 token' }),
      dataIndex: 'contextTokens',
      width: 130,
    },
    {
      title: t('system.rag.v2.evalKeptRatio', { defaultValue: '装配率' }),
      dataIndex: 'keptRatio',
      width: 100,
      render: (value: number) => `${(value * 100).toFixed(0)}%`,
    },
    {
      title: t('system.rag.v2.evalLatency', { defaultValue: '耗时' }),
      dataIndex: 'latencyMs',
      width: 90,
      render: (value: number) => `${value}ms`,
    },
  ];

  const handleRun = async () => {
    let cases: RagEvalCase[];
    try {
      const parsed = JSON.parse(rawCases) as RagEvalCase[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        message.error(t('system.rag.v2.evalEmpty', { defaultValue: '评测集不能为空' }));
        return;
      }
      cases = parsed;
    } catch {
      message.error(t('system.rag.v2.evalInvalidJson', { defaultValue: 'JSON 格式不正确，请检查评测集' }));
      return;
    }
    await mutation.mutateAsync({ cases, k });
  };

  const handleRunAb = async () => {
    let cases: RagEvalCase[];
    try {
      const parsed = JSON.parse(rawCases) as RagEvalCase[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        message.error(t('system.rag.v2.evalEmpty', { defaultValue: '评测集不能为空' }));
        return;
      }
      cases = parsed;
    } catch {
      message.error(t('system.rag.v2.evalInvalidJson', { defaultValue: 'JSON 格式不正确，请检查评测集' }));
      return;
    }
    const report = await abMutation.mutateAsync({ cases, k });
    setAbReport(report);
  };

  const report = mutation.data;

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Alert
        type="info"
        showIcon
        message={t('system.rag.v2.evalTitle', { defaultValue: '检索层评测（Recall@K / MRR）' })}
        description={t('system.rag.v2.evalDesc', {
          defaultValue:
            '评测跑的是真实检索链路（含双路召回、RRF、精排门禁与过滤），因此数字能反映线上实际效果。期望只需标注文档 ID。',
        })}
      />

      <Row gutter={24}>
        <Col xs={24} md={18}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {t('system.rag.v2.evalCasesLabel', { defaultValue: '黄金集（JSON 数组）' })}
          </Text>
          <TextArea
            rows={8}
            value={rawCases}
            onChange={(event) => setRawCases(event.target.value)}
            placeholder={PLACEHOLDER}
            style={{ fontFamily: 'monospace', fontSize: 12, marginTop: 4 }}
          />
        </Col>
        <Col xs={24} md={6}>
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {t('system.rag.v2.evalK', { defaultValue: '截断位 K' })}
              </Text>
              <InputNumber min={1} max={200} value={k} onChange={(value) => setK(value ?? undefined)} style={{ width: '100%', marginTop: 4 }} />
            </div>
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              loading={mutation.isPending}
              disabled={!rawCases.trim()}
              onClick={handleRun}
              block
            >
              {t('system.rag.v2.evalRun', { defaultValue: '运行评测' })}
            </Button>
            <Button
              loading={abMutation.isPending}
              disabled={!rawCases.trim()}
              onClick={handleRunAb}
              block
            >
              {t('system.rag.v2.abRun', { defaultValue: '精排 A/B 对比' })}
            </Button>
          </Space>
        </Col>
      </Row>

      {mutation.isError && (
        <Alert type="error" showIcon message={t('system.rag.v2.evalFailed', { defaultValue: '评测执行失败，请检查文档 ID 与检索配置' })} />
      )}

      {abReport && (
        <Card
          size="small"
          style={{ borderRadius: 12 }}
          title={t('system.rag.v2.abTitle', { defaultValue: '精排 A/B：仅 RRF vs RRF + Cross-Encoder' })}
        >
          {abReport.rerankEffectiveCases === 0 && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 12, borderRadius: 8 }}
              message={t('system.rag.v2.abNotEffective', {
                defaultValue: '实验组中精排一次都没真正执行（模型不可用或超时），下面的增量不可信',
              })}
            />
          )}
          <Table
            size="small"
            pagination={false}
            rowKey="metric"
            dataSource={[
              {
                metric: `Recall@${abReport.k}`,
                baseline: abReport.rrfOnly.meanRecallAtK,
                experiment: abReport.withRerank.meanRecallAtK,
                delta: abReport.delta.recallAtK,
              },
              {
                metric: 'MRR',
                baseline: abReport.rrfOnly.meanMrr,
                experiment: abReport.withRerank.meanMrr,
                delta: abReport.delta.mrr,
              },
              {
                metric: t('system.rag.v2.abAvgTokens', { defaultValue: '平均 token' }),
                baseline: abReport.rrfOnly.avgContextTokens,
                experiment: abReport.withRerank.avgContextTokens,
                delta: abReport.delta.avgContextTokens,
              },
              {
                metric: t('system.rag.v2.abAvgLatency', { defaultValue: '平均延迟(ms)' }),
                baseline: abReport.rrfOnly.avgLatencyMs ?? 0,
                experiment: abReport.withRerank.avgLatencyMs ?? 0,
                delta: abReport.delta.avgLatencyMs,
              },
            ]}
            columns={[
              { title: t('system.rag.v2.abMetric', { defaultValue: '指标' }), dataIndex: 'metric' },
              {
                title: t('system.rag.v2.abBaseline', { defaultValue: '仅 RRF' }),
                dataIndex: 'baseline',
                render: (value: number) => Number(value ?? 0).toFixed(2),
              },
              {
                title: t('system.rag.v2.abExperiment', { defaultValue: '含精排' }),
                dataIndex: 'experiment',
                render: (value: number) => Number(value ?? 0).toFixed(2),
              },
              {
                title: t('system.rag.v2.abDelta', { defaultValue: '差值' }),
                dataIndex: 'delta',
                render: (value: number) => {
                  const numeric = Number(value ?? 0);
                  return (
                    <Tag color={numeric > 0 ? 'success' : numeric < 0 ? 'error' : 'default'}>
                      {numeric > 0 ? '+' : ''}
                      {numeric.toFixed(2)}
                    </Tag>
                  );
                },
              },
            ]}
          />
        </Card>
      )}

      {report ? (
        <>
          <Row gutter={16}>
            <Col xs={12} md={6}>
              <Card size="small" style={{ borderRadius: 12 }}>
                <Statistic
                  title={`Recall@${report.k}`}
                  value={report.meanRecallAtK}
                  precision={2}
                  valueStyle={{ color: report.meanRecallAtK >= 0.8 ? '#cf1322' : '#d46b08' }}
                />
              </Card>
            </Col>
            <Col xs={12} md={6}>
              <Card size="small" style={{ borderRadius: 12 }}>
                <Statistic title="MRR" value={report.meanMrr} precision={2} />
              </Card>
            </Col>
            <Col xs={12} md={6}>
              <Card size="small" style={{ borderRadius: 12 }}>
                <Statistic
                  title={t('system.rag.v2.evalAvgTokens', { defaultValue: '平均上下文 token' })}
                  value={report.avgContextTokens}
                  precision={0}
                />
              </Card>
            </Col>
            <Col xs={12} md={6}>
              <Card size="small" style={{ borderRadius: 12 }}>
                <Statistic
                  title={t('system.rag.v2.evalAvgKept', { defaultValue: '平均装配率' })}
                  value={report.avgKeptRatio * 100}
                  precision={0}
                  suffix="%"
                />
              </Card>
            </Col>
          </Row>

          <Table<RagEvalCaseResult>
            size="small"
            rowKey="query"
            columns={columns}
            dataSource={report.cases ?? []}
            pagination={false}
            scroll={{ x: 900 }}
          />
        </>
      ) : (
        !mutation.isPending && (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t('system.rag.v2.evalNoResult', { defaultValue: '尚未运行评测' })}
          />
        )
      )}
    </Space>
  );
}
