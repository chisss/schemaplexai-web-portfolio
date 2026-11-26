import type { ReactNode } from 'react';

/** 分区标题：图标 + 主标题 + 副说明，统一视觉层级 */
export default function SectionTitle({ icon, title, hint }: { icon: ReactNode; title: string; hint?: string }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 16, color: 'var(--ant-color-primary, #1677ff)' }}>{icon}</span>
        <span style={{ fontSize: 15, fontWeight: 600 }}>{title}</span>
      </div>
      {hint && (
        <div style={{ marginTop: 4, marginLeft: 24, fontSize: 12, color: 'var(--ant-color-text-tertiary, #999)', lineHeight: 1.6 }}>
          {hint}
        </div>
      )}
    </div>
  );
}
