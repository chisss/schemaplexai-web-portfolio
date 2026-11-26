import { useState } from 'react';
import { Alert, Button, Card, Space, Statistic, Typography, message } from 'antd';
import { BuildOutlined, CheckOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useRagReindex } from '@/api/rag';
import type { RagReindexReport } from '@/types/rag';

const { Text } = Typography;

/**
 * 索引维护：存量文档重建索引。
 *
 * 交互刻意做成两步：先 dry-run 看"这次会动多少篇"，再确认执行。
 * 原因很直接 —— 重建会触发重新解析与向量化，是一次真实的算力消耗，
 * 不该让管理员在没有数量预期的情况下一点就走。
 */
export default function ReindexCard() {
  const { t } = useTranslation();
  const mutation = useRagReindex();
  const [plan, setPlan] = useState<RagReindexReport | null>(null);
  const [lastRun, setLastRun] = useState<RagReindexReport | null>(null);

  const handleDryRun = async () => {
    const report = await mutation.mutateAsync({ dryRun: true, limit: 200 });
    setPlan(report);
    setLastRun(null);
    if (report.scanned === 0) {
      message.info(t('system.rag.v2.reindexNone', { defaultValue: '当前没有需要重建的文档' }));
    }
  };

  const handleRun = async () => {
    const report = await mutation.mutateAsync({ dryRun: false, limit: 200 });
    setLastRun(report);
    setPlan(null);
    if (report.rejected > 0) {
      message.warning(
        t('system.rag.v2.reindexPartial', {
          defaultValue: '已提交 {{queued}} 篇，{{rejected}} 篇入队失败（状态已回滚）',
          queued: report.queued,
          rejected: report.rejected,
        }),
      );
    } else {
      message.success(
        t('system.rag.v2.reindexDone', { defaultValue: '已提交 {{queued}} 篇文档重建索引', queued: report.queued }),
      );
    }
  };

  return (
    <Card
      size="small"
      title={
        <Space size={6}>
          <BuildOutlined />
          <span>{t('system.rag.v2.reindexTitle', { defaultValue: '索引维护' })}</span>
        </Space>
      }
      style={{ borderRadius: 12 }}
      extra={
        <Space size={8}>
          <Button onClick={handleDryRun} loading={mutation.isPending && mutation.variables?.dryRun === true}>
            {t('system.rag.v2.reindexDryRun', { defaultValue: '预检数量' })}
          </Button>
          {plan && plan.scanned > 0 && (
            <Button type="primary" icon={<CheckOutlined />} onClick={handleRun} loading={mutation.isPending}>
              {t('system.rag.v2.reindexConfirm', { defaultValue: '确认重建 {{count}} 篇', count: plan.scanned })}
            </Button>
          )}
        </Space>
      }
    >
      <Text type="secondary" style={{ fontSize: 12, lineHeight: 1.7 }}>
        {t('system.rag.v2.reindexHint', {
          defaultValue:
            'v2 的切分策略与锚点与旧版本不同，存量文档需重新摄入才能获得双索引与来源锚点。重建会重新解析并向量化，单批上限 200 篇。',
        })}
      </Text>

      {plan && plan.scanned > 0 && (
        <Alert
          type="info"
          showIcon
          style={{ marginTop: 12, borderRadius: 8 }}
          message={t('system.rag.v2.reindexPlan', {
            defaultValue: '本次将重建 {{count}} 篇文档（按最近更新时间升序取前 {{limit}} 篇）',
            count: plan.scanned,
            limit: 200,
          })}
        />
      )}

      {lastRun && (
        <Space size={24} style={{ marginTop: 16 }}>
          <Statistic title={t('system.rag.v2.reindexQueued', { defaultValue: '已提交' })} value={lastRun.queued} />
          <Statistic
            title={t('system.rag.v2.reindexRejected', { defaultValue: '入队失败' })}
            value={lastRun.rejected}
            valueStyle={{ color: lastRun.rejected > 0 ? '#d46b08' : undefined }}
          />
          <Statistic title={t('system.rag.v2.reindexScanned', { defaultValue: '扫描' })} value={lastRun.scanned} />
        </Space>
      )}
    </Card>
  );
}
