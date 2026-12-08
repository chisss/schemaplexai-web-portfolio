import type { ReactNode } from 'react';
import { Button, Popover, Tooltip } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';

interface FieldHelpProps {
  title: string;
  content: ReactNode;
  mode?: 'tooltip' | 'popover';
}

/** 字段级帮助：短说明用 Tooltip，长说明用 Popover。 */
export default function FieldHelp({ title, content, mode = 'tooltip' }: FieldHelpProps) {
  const trigger = (
    <Button
      type="text"
      size="small"
      className="ui-field-help"
      icon={<InfoCircleOutlined />}
      aria-label={title}
    />
  );
  return mode === 'popover' ? (
    <Popover title={title} content={content} trigger="click">
      {trigger}
    </Popover>
  ) : (
    <Tooltip title={content}>
      {trigger}
    </Tooltip>
  );
}
