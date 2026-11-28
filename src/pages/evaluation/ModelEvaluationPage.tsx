import { Tabs } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import CapabilityExperimentPage from './components/CapabilityExperimentPage';
import EvaluationCenter from './EvaluationCenter';

export default function ModelEvaluationPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <Tabs
      defaultActiveKey="experiment"
      onChange={(key) => {
        if (key === 'legacy') navigate('/evaluation/model/legacy');
      }}
      items={[
        {
          key: 'experiment',
          label: t('evaluation.console.model.experimentTab'),
          children: <CapabilityExperimentPage capability="MODEL" />,
        },
        {
          key: 'legacy',
          label: t('evaluation.console.model.legacyTab'),
          children: <EvaluationCenter />,
        },
      ]}
    />
  );
}
