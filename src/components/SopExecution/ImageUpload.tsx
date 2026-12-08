import { useRef, useState } from 'react';
import { Button, Image, Space, Typography } from 'antd';
import { CameraOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

const { Text } = Typography;

interface ImageUploadProps {
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
}

export default function ImageUpload({ value, onChange, disabled }: ImageUploadProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onChange?.(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  return (
    <Space direction="vertical" size="small" className="w-full">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
        disabled={disabled}
      />
      {value ? (
        <div className="flex items-center gap-3">
          <Image
            src={value}
            alt="evidence"
            width={96}
            height={96}
            className="rounded-lg object-cover"
            preview={{ open: previewOpen, onOpenChange: setPreviewOpen }}
          />
          <Space direction="vertical">
            <Button size="small" icon={<EyeOutlined />} onClick={() => setPreviewOpen(true)}>
              {t('sop.ui.preview')}
            </Button>
            {!disabled && (
              <Button size="small" danger icon={<DeleteOutlined />} onClick={() => onChange?.('')}>
                {t('sop.ui.remove')}
              </Button>
            )}
          </Space>
        </div>
      ) : (
        <Button
          icon={<CameraOutlined />}
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
          block
        >
          {t('sop.ui.takePhotoOrUpload')}
        </Button>
      )}
      {!value && <Text type="secondary" className="text-xs">{t('sop.ui.photoHint')}</Text>}
    </Space>
  );
}
