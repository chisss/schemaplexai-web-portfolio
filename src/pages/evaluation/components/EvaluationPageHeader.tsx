import type { ReactNode } from 'react';
import { Tag, Typography } from 'antd';
import { useTranslation } from 'react-i18next';

const { Title, Paragraph } = Typography;

interface EvaluationPageHeaderProps {
  kicker?: string;
  title: string;
  description?: string;
  status?: string;
  actions?: ReactNode;
}

export default function EvaluationPageHeader({
  title,
  description,
  status,
  actions,
}: EvaluationPageHeaderProps) {
  const { t } = useTranslation();
  return (
    <div className="evals-page-header">
      <div>
        <div className="evals-kicker">
          <span className="evals-kicker-dot" />
          {t('menu.evaluation')}
          {status && <Tag variant="filled">{status}</Tag>}
        </div>
        <Title level={1}>{title}</Title>
        {description && <Paragraph>{description}</Paragraph>}
      </div>
      {actions && <div className="evals-page-actions">{actions}</div>}
    </div>
  );
}
