import type { ReactNode } from 'react';
import { Skeleton } from 'antd';

export interface MetricItem {
  key: string;
  label: string;
  value: ReactNode;
  unit?: string;
  description?: ReactNode;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  unavailable?: boolean;
}

interface MetricStripProps {
  items: MetricItem[];
  loading?: boolean;
  error?: boolean;
  className?: string;
  ariaLabel?: string;
}

/** 同一容器承载一组指标，用分隔线建立层级，避免一值一卡。 */
export default function MetricStrip({
  items,
  loading = false,
  error = false,
  className,
  ariaLabel,
}: MetricStripProps) {
  return (
    <section
      className={['ui-metric-strip', className].filter(Boolean).join(' ')}
      aria-label={ariaLabel}
      aria-busy={loading}
    >
      {items.map((item) => (
        <div
          key={item.key}
          className={`ui-metric-strip__item ui-metric-strip__item--${item.tone ?? 'default'}`}
        >
          <div className="ui-metric-strip__label">{item.label}</div>
          {loading ? (
            <Skeleton.Input active size="small" className="ui-metric-strip__skeleton" />
          ) : (
            <div className="ui-metric-strip__value">
              {error || item.unavailable ? (
                <span className="ui-metric-strip__unavailable">—</span>
              ) : (
                <>
                  {item.value}
                  {item.unit ? <span className="ui-metric-strip__unit">{item.unit}</span> : null}
                </>
              )}
            </div>
          )}
          <div className="ui-metric-strip__description">
            {error || item.unavailable ? '数据不可用' : item.description}
          </div>
        </div>
      ))}
    </section>
  );
}
