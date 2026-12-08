import { useEffect, useRef } from 'react';
import { Input, Space, Typography } from 'antd';
import type { InputRef } from 'antd';
import { BarcodeOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

const { Text } = Typography;

interface ScanInputProps {
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
}

export default function ScanInput({ value, onChange, disabled }: ScanInputProps) {
  const { t } = useTranslation();
  const inputRef = useRef<InputRef>(null);
  const bufferRef = useRef('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (disabled) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
      if (event.key === 'Enter') {
        if (bufferRef.current.trim()) {
          onChange?.(bufferRef.current.trim());
          bufferRef.current = '';
        }
        return;
      }
      if (event.key.length === 1) {
        bufferRef.current += event.key;
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          bufferRef.current = '';
        }, 100);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timerRef.current);
    };
  }, [disabled, onChange]);

  return (
    <Space direction="vertical" size="small" className="w-full">
      <Input
        ref={inputRef}
        prefix={<BarcodeOutlined />}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={t('sop.ui.scanPlaceholder')}
        disabled={disabled}
        onPressEnter={() => inputRef.current?.blur()}
      />
      <Text type="secondary" className="text-xs">{t('sop.ui.scanHint')}</Text>
    </Space>
  );
}
