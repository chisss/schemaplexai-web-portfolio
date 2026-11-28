import type { ReactNode } from 'react';
import { Tag, Typography } from 'antd';

const { Title, Paragraph } = Typography;

interface EvaluationPageHeaderProps {
  kicker?: string;
  title: string;
  description?: string;
  status?: string;
  actions?: ReactNode;
}

export default function EvaluationPageHeader({
  kicker = 'EVALS CONTROL PLANE',
  title,
  description,
  status,
  actions,
}: EvaluationPageHeaderProps) {
  return (
    <div className="evals-page-header">
      <div>
        <div className="evals-kicker">
          <span className="evals-kicker-dot" />
          {kicker}
          {status && <Tag bordered={false}>{status}</Tag>}
        </div>
        <Title level={2}>{title}</Title>
        {description && <Paragraph>{description}</Paragraph>}
      </div>
      {actions && <div className="evals-page-actions">{actions}</div>}
    </div>
  );
}
