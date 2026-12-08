import { Avatar, Button, Tooltip, Typography } from 'antd';
import { CopyOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { openGlobalMessage } from '@/utils/antdMessageBridge';

const { Text } = Typography;

export interface PersonValue {
  id?: string;
  name?: string;
  username?: string;
  avatarUrl?: string;
}

interface PersonDisplayProps {
  person: PersonValue;
  secondary?: 'username' | 'id' | 'none';
  compact?: boolean;
}

export function PersonDisplay({ person, secondary = 'username', compact = false }: PersonDisplayProps) {
  const { t } = useTranslation();
  const name = person.name?.trim() || person.username?.trim() || t('common.unknownUser');
  const secondaryText = secondary === 'username'
    ? person.username
    : secondary === 'id'
      ? person.id
      : undefined;

  return (
    <div className="ui-entity-display">
      {!compact ? (
        <Avatar size={28} src={person.avatarUrl}>
          {name.slice(0, 1).toUpperCase()}
        </Avatar>
      ) : null}
      <span className="ui-entity-display__copy">
        <Text strong={!compact} ellipsis={{ tooltip: name }}>{name}</Text>
        {secondaryText && secondaryText !== name ? (
          <Text type="secondary" ellipsis={{ tooltip: secondaryText }}>{secondaryText}</Text>
        ) : null}
      </span>
    </div>
  );
}

export interface DepartmentValue {
  id?: string;
  name?: string;
  unavailable?: boolean;
}

export function DepartmentDisplay({ department }: { department: DepartmentValue }) {
  const { t } = useTranslation();
  if (department.unavailable) {
    return <Text type="secondary">{t('common.departmentUnavailable')}</Text>;
  }
  return <Text ellipsis={{ tooltip: department.name }}>{department.name || t('common.unknownDepartment')}</Text>;
}

export function IdText({ value, label }: { value?: string; label?: string }) {
  const { t } = useTranslation();
  if (!value) {
    return <Text type="secondary">—</Text>;
  }
  return (
    <span className="ui-id-text">
      {label ? <span>{label}</span> : null}
      <Text code copyable={{ text: value, tooltips: [t('common.copy'), t('common.copied')] }}>
        <span title={value}>{value}</span>
      </Text>
    </span>
  );
}

interface EntityLinkProps {
  to: string;
  name?: string;
  code?: string;
  technicalId?: string;
}

export function EntityLink({ to, name, code, technicalId }: EntityLinkProps) {
  return (
    <div className="ui-entity-link">
      <Link to={to}>{name || code || technicalId || '—'}</Link>
      {technicalId && technicalId !== name ? <IdText value={technicalId} /> : null}
    </div>
  );
}

export function CopyTextButton({ value, label }: { value: string; label: string }) {
  return (
    <Tooltip title={label}>
      <Button
        type="text"
        size="small"
        icon={<CopyOutlined />}
        aria-label={label}
        onClick={() => {
          void navigator.clipboard.writeText(value).then(() => openGlobalMessage('success', label));
        }}
      />
    </Tooltip>
  );
}
