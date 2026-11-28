import { Navigate, useParams } from 'react-router-dom';

export default function LegacyEvaluationTaskRedirect() {
  const { taskId } = useParams();
  return <Navigate to={`/evaluation/experiments/${taskId}`} replace />;
}
