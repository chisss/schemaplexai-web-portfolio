import type { ReactNode } from 'react';

interface StatusSummaryProps {
  status: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info';
}

/** 页面业务状态的主锚点，状态标签只在这里出现。 */
export default function StatusSummary({
  status,
  title,
  description,
  action,
  tone = 'default',
}: StatusSummaryProps) {
  return (
    <section className={`ui-status-summary ui-status-summary--${tone}`} aria-live="polite">
      <div className="ui-status-summary__status">{status}</div>
      <div className="ui-status-summary__content">
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </div>
      {action ? <div className="ui-status-summary__action">{action}</div> : null}
    </section>
  );
}
