import { Navigate, useLocation } from 'react-router-dom';
import { toSopPath } from '@/utils/sopRoutes';

/**
 * /spec/* 兼容跳转，保留详情 ID、查询参数与锚点
 */
export default function LegacySpecRedirect() {
  const location = useLocation();
  const target = toSopPath(location.pathname);
  return <Navigate to={`${target}${location.search}${location.hash}`} replace />;
}
