import { Card, Col, Progress, Row, Statistic, Typography } from 'antd';
import {
  FireOutlined,
  LineChartOutlined,
  RiseOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { useDashboard, useActiveAgents, useSystemHealth } from '@/api/monitor';
import { BRAND_PRIMARY } from '@/theme/tokens';
import './QuickStatsPanel.css';

const { Text } = Typography;

const accentMap = [BRAND_PRIMARY, '#0f766e', '#ea580c', '#7c3aed'];

export default function QuickStatsPanel() {
  const { data: dashboard } = useDashboard();
  const { data: activeAgents = [] } = useActiveAgents();
  const { data: systemHealth } = useSystemHealth();

  const stats = [
    { title: '运行中 Agent', value: dashboard?.activeAgentCount ?? activeAgents.length, suffix: '个', icon: <FireOutlined /> },
    { title: '待审批事项', value: dashboard?.pendingApprovalCount ?? 0, suffix: '项', icon: <SafetyCertificateOutlined /> },
    { title: '今日 Token', value: dashboard?.todayTokenConsumption ?? 0, suffix: '', icon: <LineChartOutlined /> },
    { title: '成功率', value: dashboard?.taskSuccessRate ?? 0, suffix: '%', icon: <RiseOutlined /> },
  ];

  return (
    <Card
      variant="borderless"
      className="quick-stats-panel"
    >
      <div className="quick-stats-panel__heading">
        <Text className="quick-stats-panel__eyebrow">快捷统计</Text>
        <div className="quick-stats-panel__title">
          平台运行概览
        </div>
      </div>
      <Row gutter={[12, 12]}>
        {stats.map((item, index) => (
          <Col span={12} key={item.title}>
            <div className="quick-stats-panel__item">
              <div
                className="quick-stats-panel__icon"
                style={{
                  background: `${accentMap[index]}16`,
                  color: accentMap[index],
                }}
              >
                {item.icon}
              </div>
              <Statistic
                title={item.title}
                value={item.value}
                suffix={item.suffix}
              />
            </div>
          </Col>
        ))}
      </Row>
      <div className="quick-stats-panel__resources">
        <div className="quick-stats-panel__resource-row">
          <Text>系统资源健康</Text>
          <Text>{systemHealth?.status || 'normal'}</Text>
        </div>
        <div className="quick-stats-panel__resource-item">
          <Text type="secondary">CPU</Text>
          <Progress percent={systemHealth?.cpuUsage ?? 0} showInfo={false} strokeColor={BRAND_PRIMARY} />
        </div>
        <div className="quick-stats-panel__resource-item">
          <Text type="secondary">内存</Text>
          <Progress percent={systemHealth?.memoryUsage ?? 0} showInfo={false} strokeColor="#0f766e" />
        </div>
        <div className="quick-stats-panel__resource-item">
          <Text type="secondary">磁盘</Text>
          <Progress percent={systemHealth?.diskUsage ?? 0} showInfo={false} strokeColor="#ea580c" />
        </div>
      </div>
    </Card>
  );
}
