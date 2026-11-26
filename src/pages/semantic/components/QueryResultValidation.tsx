import { Alert, Space, Tag, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import type { SemanticResultValidation } from '@/types/semantic';

const groupCounts = ['missingReferenceGroups', 'extraReferenceGroups', 'differingGroups'] as const;

export default function QueryResultValidation({ evidence, auditId }: { evidence?: SemanticResultValidation; auditId?: string }) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'semantic.resultVerification' });
  const mismatch = evidence?.businessStatus === 'MISMATCH';
  const timestamp = evidence?.checkedAt ? new Date(evidence.checkedAt) : undefined;
  const checkedAt = timestamp && !Number.isNaN(timestamp.getTime())
    ? timestamp.toLocaleString(i18n.resolvedLanguage) : undefined;
  const comparedWindow = evidence?.comparedWindow;
  const showWindow = comparedWindow && [comparedWindow.from, comparedWindow.to, comparedWindow.timeZone]
    .every((value) => typeof value === 'string' && value.trim().length > 0);
  return (
    <Alert showIcon type={mismatch ? 'warning' : evidence?.businessStatus === 'MATCHED' ? 'success' : 'info'}
      title={t('title')}
      description={<Space orientation="vertical" size="small">
        {evidence ? (
          <>
            <Space wrap>
              <Tag>{t(`technical.${evidence.technicalStatus}`, { defaultValue: t('unknown') })}</Tag>
              <Tag>{t(`result.${evidence.resultStatus}`, { defaultValue: t('unknown') })}</Tag>
              <Tag color={mismatch ? 'warning' : 'default'}>
                {t(`business.${evidence.businessStatus}`, { defaultValue: t('unknown') })}
              </Tag>
            </Space>
            {evidence.businessReason && <Typography.Text>{evidence.businessReason}</Typography.Text>}
            {mismatch && <Typography.Text strong>{t('mismatchReview')}</Typography.Text>}
            <Space wrap size="middle">
              {evidence.baselineLabel && <Typography.Text type="secondary">{t('referenceUsed', { name: evidence.baselineLabel })}</Typography.Text>}
              {evidence.comparedRows != null && <Typography.Text type="secondary">{t('comparedRows', { count: evidence.comparedRows })}</Typography.Text>}
              {groupCounts.map((key) => {
                const count = evidence[key];
                return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0
                  ? <Typography.Text key={key} type="secondary">{t(key, { count })}</Typography.Text>
                  : null;
              })}
              {showWindow && <Typography.Text type="secondary">{t('comparedWindow', { ...comparedWindow })}</Typography.Text>}
              {checkedAt && <Typography.Text type="secondary">{t('checkedAt', { time: checkedAt })}</Typography.Text>}
            </Space>
          </>
        ) : <Typography.Text>{t('unavailable')}</Typography.Text>}
        {auditId && <Typography.Text type="secondary">{t('auditId', { id: auditId })}</Typography.Text>}
      </Space>} />
  );
}
