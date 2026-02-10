import {
  SessionListResponse,
  SessionStats,
  SessionDetailResponse,
  SessionBuildResponse,
  DashboardData,
  IPListResponse,
  IPDetailProfile,
} from './types';

const API_BASE = '/api';

interface SessionListParams {
  page?: number;
  page_size?: number;
  state?: string;
  protocol?: string;
  action?: string;
  is_blocked?: boolean;
  search?: string;
}

export async function getSessions(params: SessionListParams = {}): Promise<SessionListResponse> {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.page_size) searchParams.set('page_size', String(params.page_size));
  if (params.state) searchParams.set('state', params.state);
  if (params.protocol) searchParams.set('protocol', params.protocol);
  if (params.action) searchParams.set('action', params.action);
  if (params.is_blocked !== undefined) searchParams.set('is_blocked', String(params.is_blocked));
  if (params.search) searchParams.set('search', params.search);

  const qs = searchParams.toString();
  const res = await fetch(`${API_BASE}/sessions${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Failed to fetch sessions');
  return res.json();
}

export async function getSessionStats(): Promise<SessionStats> {
  const res = await fetch(`${API_BASE}/sessions/stats`);
  if (!res.ok) throw new Error('Failed to fetch session stats');
  return res.json();
}

export async function getSessionById(sessionId: string): Promise<SessionDetailResponse> {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}`);
  if (!res.ok) throw new Error('Failed to fetch session detail');
  return res.json();
}

export async function buildSessions(): Promise<SessionBuildResponse> {
  const res = await fetch(`${API_BASE}/sessions/build`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to build sessions');
  return res.json();
}

export async function getDashboard(): Promise<DashboardData> {
  const res = await fetch(`${API_BASE}/dashboard`);
  if (!res.ok) throw new Error('Failed to fetch dashboard');
  return res.json();
}

// IP API functions
interface IPListParams {
  sort_by?: 'sessions' | 'bytes' | 'risk';
  is_attacker?: boolean;
  protocol?: string;
  limit?: number;
}

export async function getIPList(params: IPListParams = {}): Promise<IPListResponse> {
  const searchParams = new URLSearchParams();
  if (params.sort_by) searchParams.set('sort_by', params.sort_by);
  if (params.is_attacker !== undefined) searchParams.set('is_attacker', String(params.is_attacker));
  if (params.protocol) searchParams.set('protocol', params.protocol);
  if (params.limit) searchParams.set('limit', String(params.limit));

  const qs = searchParams.toString();
  const res = await fetch(`${API_BASE}/ips${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Failed to fetch IP list');
  return res.json();
}

export async function getIPDetail(ip: string): Promise<IPDetailProfile> {
  const res = await fetch(`${API_BASE}/ips/${ip}`);
  if (!res.ok) throw new Error('Failed to fetch IP detail');
  return res.json();
}
