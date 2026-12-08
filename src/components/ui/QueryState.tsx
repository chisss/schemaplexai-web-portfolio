import type { ReactNode } from 'react';
import { Alert, Button, Skeleton, Space } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import EmptyState from '@/components/EmptyState/EmptyState';

export type QueryStateStatus = 'loading' | 'ready' | 'empty' | 'error' | 'partial' | 'stale';

interface QueryStateProps {
  status: QueryStateStatus;
  children?: ReactNode;
  title?: string;
  description?: string;
  error?: unknown;
  onRetry?: () => void;
  lastUpdated?: string;
  compact?: boolean;
  emptyIcon?: ReactNode;
  emptyAction?: ReactNode;
}

function errorText(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return undefined;
}

/** 明确区分加载、成功空数据、失败、部分失败和过期数据。 */
export default function QueryState({
  status,
  children,
  title,
  description,
  error,
  onRetry,
  lastUpdated,
  compact = false,
  emptyIcon,
  emptyAction,
}: QueryStateProps) {
  const { t } = useTranslation();
  const retryAction = onRetry ? (
    <Button icon={<ReloadOutlined />} onClick={onRetry}>
      {t('common.retry')}
    </Button>
  ) : null;
  const timeText = lastUpdated
    ? t('common.lastUpdated', { time: lastUpdated })
    : undefined;

  if (status === 'loading') {
    return (
      <div className="ui-query-state" aria-busy="true" aria-live="polite">
        <Skeleton active paragraph={{ rows: compact ? 2 : 5 }} />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="ui-query-state" role="alert">
        <Alert
          type="error"
          showIcon
          title={title ?? t('common.queryFailed')}
          description={(
            <Space direction="vertical" size={4}>
              <span>{description ?? errorText(error) ?? t('common.queryFailedDescription')}</span>
              {timeText ? <span>{timeText}</span> : null}
            </Space>
          )}
          action={retryAction}
        />
      </div>
    );
  }

  if (status === 'empty') {
    return (
      <div className="ui-query-state">
        <EmptyState
          compact={compact}
          icon={emptyIcon}
          title={title ?? t('common.noData')}
          description={description}
        />
        {emptyAction ? <div className="ui-query-state__action">{emptyAction}</div> : null}
      </div>
    );
  }

  if (status === 'partial' || status === 'stale') {
    return (
      <div className="ui-query-state">
        <Alert
          type="warning"
          showIcon
          title={title ?? (status === 'partial' ? t('common.partialData') : t('common.staleData'))}
          description={description}
          action={retryAction}
        />
        <div className="ui-query-state__content">{children}</div>
      </div>
    );
  }

  return <div className="ui-query-state">{children}</div>;
}
