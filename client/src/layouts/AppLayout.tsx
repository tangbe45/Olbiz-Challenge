import type { PropsWithChildren } from 'react';

export function AppLayout({ children }: PropsWithChildren) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header
        style={{
          borderBottom: '1px solid #e2e8f0',
          background: '#ffffff',
          padding: '14px 20px',
        }}
      >
        <div style={{ maxWidth: 960, margin: '0 auto', fontWeight: 700 }}>Olbiz</div>
      </header>
      <main style={{ flex: 1 }}>{children}</main>
      <footer
        style={{
          borderTop: '1px solid #e2e8f0',
          padding: '16px 20px',
          color: '#64748b',
          fontSize: 14,
        }}
      >
        <div style={{ maxWidth: 960, margin: '0 auto' }}>
          Development environment &middot; Express API at <code>/api</code>
        </div>
      </footer>
    </div>
  );
}
