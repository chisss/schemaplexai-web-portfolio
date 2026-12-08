/**
 * 系统状态卡片组件
 */
import { Card, Progress, Row, Col, Typography } from 'antd';
import { DashboardOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { BRAND_PRIMARY } from '@/theme/tokens';
import './SystemStatusCard.css';

const { Text } = Typography;

interface SystemStatusCardProps {
  systemHealth?: {
    cpuUsage?: number;
    memoryUsage?: number;
    diskUsage?: number;
  };
}

export default function SystemStatusCard({ systemHealth }: SystemStatusCardProps) {
  const { t } = useTranslation();

  const statusItems = [
    { label: t('dashboard.cpuUsage'), value: systemHealth?.cpuUsage ?? 0, color: BRAND_PRIMARY },
    { label: t('dashboard.memoryUsage'), value: systemHealth?.memoryUsage ?? 0, color: '#F53F3F' },
    { label: t('dashboard.storageUsage'), value: systemHealth?.diskUsage ?? 0, color: BRAND_PRIMARY },
  ];

  return (
    <Card
      title={
        <span className="system-status-card__title">
          <DashboardOutlined style={{ color: 'var(--color-primary)' }} />
          <strong>{t('dashboard.systemStatus')}</strong>
        </span>
      }
      className="system-status-card"
    >
      <Row gutter={[0, 16]}>
        {statusItems.map((item, index) => (
          <Col span={24} key={index}>
            <div className="system-status-card__row">
              <Text className="system-status-card__label">
                {item.label}
              </Text>
              <Text className="system-status-card__value">
                {item.value}%
              </Text>
            </div>
            <Progress
              percent={item.value}
              strokeColor={item.color}
              showInfo={false}
              trailColor="var(--color-border)"
              size="small"
            />
          </Col>
        ))}
      </Row>
    </Card>
  );
}
