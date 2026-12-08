/**
 * 页面容器组件
 * 统一页面英雄区、操作栏与内容节奏
 */
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { resolveRouteContext } from '@/utils/routeContext';

interface PageContainerProps {
  title?: string;
  description?: string;
  extra?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  showModuleLabel?: boolean;
}

export default function PageContainer({
  title,
  description,
  extra,
  children,
  className,
  contentClassName,
  showModuleLabel = false,
}: PageContainerProps) {
  const location = useLocation();
  const { t } = useTranslation();
  const routeContext = resolveRouteContext(location.pathname, t);
  const displayTitle = title ?? routeContext.pageLabel;

  return (
    <div className={['page-shell', className].filter(Boolean).join(' ')}>
      {(displayTitle || extra) && (
        <section className="page-shell__hero animate-fadeInUp" aria-labelledby="page-title">
          <div className="page-shell__header">
            <div className="page-shell__headline">
              {showModuleLabel ? (
                <span className="page-shell__kicker">{routeContext.moduleLabel}</span>
              ) : null}
              <h1 id="page-title" className="page-shell__title">{displayTitle}</h1>
              {description ? <p className="page-shell__description">{description}</p> : null}
            </div>
            {extra && <div className="page-shell__actions">{extra}</div>}
          </div>
        </section>
      )}
      <div className={['page-shell__body', 'animate-fadeInUp', 'delay-1', contentClassName].filter(Boolean).join(' ')}>
        {children}
      </div>
    </div>
  );
}
