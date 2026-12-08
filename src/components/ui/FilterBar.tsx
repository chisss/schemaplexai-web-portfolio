import type { ReactNode } from 'react';
import { Button, Collapse } from 'antd';
import { FilterOutlined, ReloadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

export interface FilterBarProps {
  children: ReactNode;
  actions?: ReactNode;
  advanced?: ReactNode;
  onReset?: () => void;
  activeFilterCount?: number;
  label?: string;
  className?: string;
}

/** 统一筛选区：12px 间距、移动端 100% 控件宽度和可折叠高级条件。 */
export default function FilterBar({
  children,
  actions,
  advanced,
  onReset,
  activeFilterCount = 0,
  label,
  className,
}: FilterBarProps) {
  const { t } = useTranslation();

  return (
    <section
      className={['ui-filter-bar', className].filter(Boolean).join(' ')}
      aria-label={label ?? t('common.filters')}
    >
      <div className="ui-filter-bar__conditions">{children}</div>
      {(actions || onReset) && (
        <div className="ui-filter-bar__actions">
          {onReset ? (
            <Button icon={<ReloadOutlined />} onClick={onReset}>
              {t('common.reset')}
            </Button>
          ) : null}
          {actions}
        </div>
      )}
      {advanced ? (
        <Collapse
          ghost
          className="ui-filter-bar__advanced"
          items={[
            {
              key: 'advanced',
              label: (
                <span>
                  <FilterOutlined aria-hidden="true" />
                  {t('common.advancedFilters')}
                  {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                </span>
              ),
              children: <div className="ui-filter-bar__conditions">{advanced}</div>,
            },
          ]}
        />
      ) : null}
    </section>
  );
}
