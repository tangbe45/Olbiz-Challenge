import type { HealthStatus } from '../types/health';
import type { TopClientsResponse } from '../types/client';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = (await response.json()) as {
        error?: { message?: string } | string;
        message?: string;
      };
      if (typeof body.error === 'string') {
        message = body.error;
      } else if (body.error?.message) {
        message = body.error.message;
      } else if (body.message) {
        message = body.message;
      }
    } catch {
      // Ignore JSON parse errors and use the default message.
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export const getHealth = (): Promise<HealthStatus> => request<HealthStatus>('/health');

export const getTopClients = (
  startDate: string,
  endDate: string,
  limit = 10,
): Promise<TopClientsResponse> => {
  const params = new URLSearchParams({
    startDate,
    endDate,
    limit: String(limit),
  });

  return request<TopClientsResponse>(`/clients/top?${params.toString()}`);
};
