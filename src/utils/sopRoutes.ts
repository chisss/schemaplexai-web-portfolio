/**
 * Spec 到 SOP 的路径兼容映射
 */
export function toSopPath(pathname: string): string {
  if (pathname === '/spec' || pathname === '/spec/') {
    return '/sop';
  }
  if (pathname.startsWith('/spec/')) {
    return `/sop${pathname.slice('/spec'.length)}`;
  }
  return pathname;
}
