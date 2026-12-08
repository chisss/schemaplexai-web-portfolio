import type { ReactNode } from 'react';
import { Button, Popconfirm, Space, Tooltip } from 'antd';
import type { ButtonProps } from 'antd';
import { useAuthStore } from '@/store/useAuthStore';

export interface ActionItem {
  key: string;
  label: string;
  onClick: () => void;
  icon?: ReactNode;
  permission?: string;
  disabled?: boolean;
  disabledReason?: string;
  danger?: boolean;
  loading?: boolean;
  type?: ButtonProps['type'];
  size?: ButtonProps['size'];
  ghost?: boolean;
  block?: boolean;
  order?: number;
  confirmTitle?: string;
  confirmDescription?: string;
}

interface ActionButtonsProps {
  items: ActionItem[];
  ariaLabel?: string;
  maxVisible?: number;
  className?: string;
}

/** 统一操作语义、顺序、权限、确认和粗指针热区。 */
export default function ActionButtons({
  items,
  ariaLabel,
  className,
}: ActionButtonsProps) {
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const visibleItems = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !item.permission || hasPermission(item.permission))
    .sort((left, right) => (left.item.order ?? left.index) - (right.item.order ?? right.index))
    .map(({ item }) => item);

  if (visibleItems.length === 0) {
    return null;
  }

  return (
    <Space
      size={4}
      wrap
      className={['ui-action-buttons', className].filter(Boolean).join(' ')}
      aria-label={ariaLabel}
    >
      {visibleItems.map((item) => {
        const button = (
          <Button
            key={item.key}
            type={item.type ?? 'text'}
            size={item.size ?? 'small'}
            danger={item.danger}
            loading={item.loading}
            disabled={item.disabled}
            icon={item.icon}
            ghost={item.ghost}
            block={item.block}
            aria-label={item.label}
            className="ui-action-button"
            onClick={item.confirmTitle ? undefined : item.onClick}
          >
            {item.label}
          </Button>
        );

        const guardedButton = item.disabled && item.disabledReason ? (
          <Tooltip title={item.disabledReason}>{button}</Tooltip>
        ) : button;

        if (!item.confirmTitle) {
          return guardedButton;
        }

        return (
          <Popconfirm
            key={item.key}
            title={item.confirmTitle}
            description={item.confirmDescription}
            okButtonProps={{ danger: item.danger }}
            onConfirm={item.onClick}
          >
            {guardedButton}
          </Popconfirm>
        );
      })}
    </Space>
  );
}

export function ActionColumn(props: ActionButtonsProps) {
  return <ActionButtons {...props} />;
}
