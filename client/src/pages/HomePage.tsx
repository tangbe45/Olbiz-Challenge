import { useEffect, useState } from 'react';
import { getHealth } from '../services/api';
import type { HealthStatus } from '../types/health';
import { AppLayout } from '../layouts/AppLayout';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; data: HealthStatus }
  | { status: 'error'; message: string };

export function HomePage() {
  const [health, setHealth] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const data = await getHealth();
        if (active) {
          setHealth({ status: 'ready', data });
        }
      } catch (error) {
        if (active) {
          const message = error instanceof Error ? error.message : 'Unknown error';
          setHealth({ status: 'error', message });
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, []);

  return (
    <AppLayout>
      <section style={{ maxWidth: 720, margin: '0 auto', padding: '48px 20px' }}>
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#2563eb' }}>
          Full-stack environment ready
        </p>
        <h1 style={{ margin: '8px 0 12px', fontSize: 40, lineHeight: 1.1 }}>
          Olbiz
        </h1>
        <p style={{ margin: '0 0 24px', color: '#475569', fontSize: 18 }}>
          React 19 + Vite frontend connected to an Express + TypeScript API.
        </p>

        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 12,
            padding: 20,
          }}
        >
          <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>API health check</h2>

          {health.status === 'loading' && <p style={{ margin: 0 }}>Checking server status...</p>}

          {health.status === 'error' && (
            <p style={{ margin: 0, color: '#b91c1c' }}>
              Could not reach the API: {health.message}
            </p>
          )}

          {health.status === 'ready' && (
            <div>
              <p style={{ margin: '0 0 8px', color: '#166534', fontWeight: 600 }}>
                Server is {health.data.status}
              </p>
              <dl style={{ margin: 0, display: 'grid', gap: 6 }}>
                <div>
                  <dt style={{ fontSize: 12, color: '#64748b' }}>Timestamp</dt>
                  <dd style={{ margin: 0 }}>{health.data.timestamp}</dd>
                </div>
                <div>
                  <dt style={{ fontSize: 12, color: '#64748b' }}>Uptime (seconds)</dt>
                  <dd style={{ margin: 0 }}>{health.data.uptime.toFixed(2)}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </section>
    </AppLayout>
  );
}
