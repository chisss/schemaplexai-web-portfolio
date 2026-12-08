import type { ReactNode } from 'react';
import { Collapse } from 'antd';

interface ConfigSectionProps {
  title: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
  advanced?: boolean;
  defaultOpen?: boolean;
  className?: string;
}

/** 基础配置优先，高级配置默认折叠，避免长表单被教程和高级项淹没。 */
export default function ConfigSection({
  title,
  description,
  children,
  actions,
  advanced = false,
  defaultOpen = true,
  className,
}: ConfigSectionProps) {
  const heading = (
    <div className="ui-config-section__heading">
      <div>
        <h2 className="ui-config-section__title">{title}</h2>
        {description ? <p className="ui-config-section__description">{description}</p> : null}
      </div>
      {actions ? <div className="ui-config-section__actions">{actions}</div> : null}
    </div>
  );

  if (advanced) {
    return (
      <Collapse
        className={['ui-config-section', className].filter(Boolean).join(' ')}
        defaultActiveKey={defaultOpen ? ['advanced'] : []}
        items={[{ key: 'advanced', label: heading, children }]}
      />
    );
  }

  return (
    <section className={['ui-config-section', className].filter(Boolean).join(' ')}>
      {heading}
      <div className="ui-config-section__body">{children}</div>
    </section>
  );
}
