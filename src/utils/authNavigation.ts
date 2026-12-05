export interface NavigationLocation {
  pathname: string;
  search?: string;
  hash?: string;
}

export function buildAuthReturnPath(location: NavigationLocation): string {
  return `${location.pathname}${location.search || ''}${location.hash || ''}`;
}

export function buildLoginRedirectPath(location: NavigationLocation): string {
  return `/login?from=${encodeURIComponent(buildAuthReturnPath(location))}`;
}

export function resolvePostLoginPath(
  from: string | null | undefined,
  origin: string,
): string {
  if (!from || !origin) {
    return '/';
  }
  try {
    const target = new URL(from, origin);
    if (target.origin !== new URL(origin).origin) {
      return '/';
    }
    // 防止 //host 在 location.replace 二次解析成 protocol-relative URL。
    const pathname = `/${target.pathname.replace(/^\/+/, '')}`;
    return `${pathname}${target.search}${target.hash}`;
  } catch {
    return '/';
  }
}

export function resolveLoginReturnPath(
  search: string,
  stateFrom?: string | null,
  origin?: string,
): string {
  return resolvePostLoginPath(
    new URLSearchParams(search).get('from') || stateFrom,
    origin || (typeof window === 'undefined' ? '' : window.location.origin),
  );
}
