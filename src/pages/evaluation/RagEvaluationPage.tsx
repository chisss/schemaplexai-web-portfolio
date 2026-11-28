import { Card } from 'antd';
import CapabilityExperimentPage from './components/CapabilityExperimentPage';
import EvalPanel from '@/pages/system/rag/EvalPanel';
import { useTranslation } from 'react-i18next';

export default function RagEvaluationPage() {
  const { t } = useTranslation();
  return (
    <div className="evals-page">
      <CapabilityExperimentPage capability="RAG" />
      <Card title={t('evaluation.console.rag.instantTitle')} className="evals-panel">
        <EvalPanel defaultK={5} />
      </Card>
    </div>
  );
}
