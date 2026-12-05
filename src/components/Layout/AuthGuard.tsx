/**
 * 路由守卫组件
 * 1. 未登录自动跳转到登录页
 * 2. 路由级权限检查：按页面路由匹配所需 menu 权限 code，无权则展示 403 页面
 */
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';
import Forbidden from '@/pages/error/Forbidden';
import { findNavigationPermission } from '@/config/navigation';
import { canAccessApprovalCenter } from '@/utils/securityRecovery';
import { buildAuthReturnPath } from '@/utils/authNavigation';

interface AuthGuardProps {
  children: React.ReactNode;
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const { accessToken, hasPermission } = useAuthStore();
  const location = useLocation();

  if (!accessToken) {
    // 未登录，跳转到登录页，并保存完整深链
    return <Navigate to="/login" state={{ from: buildAuthReturnPath(location) }} replace />;
  }

  // 路由级权限检查（精确前缀匹配，越长的前缀越优先）
  const matchedPermission = findNavigationPermission(location.pathname);
  const searchParams = new URLSearchParams(location.search);
  const approvalCenterAccess = location.pathname.startsWith('/approval-center')
    && canAccessApprovalCenter({
      canViewApprovalCenter: hasPermission('approval:center:view'),
      canViewSecurity: hasPermission('security:compliance:view'),
      canDecideSecurity: hasPermission('security:incident:decide'),
      selectedType: searchParams.get('type'),
      selectedId: searchParams.get('id'),
    });

  if (matchedPermission && !hasPermission(matchedPermission) && !approvalCenterAccess) {
    return <Forbidden />;
  }

  return <>{children}</>;
}
