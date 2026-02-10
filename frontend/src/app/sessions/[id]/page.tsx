'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { getSessionById } from '@/lib/api';
import { SessionDetailResponse } from '@/lib/types';
import SessionStateBadge from '@/components/sessions/SessionStateBadge';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
} from 'recharts';

// Helper functions
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  }
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days} day${days > 1 ? 's' : ''} ago`;
  if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  return `${seconds} second${seconds !== 1 ? 's' : ''} ago`;
}

function getRiskLevel(score: number): { level: string; color: string } {
  if (score < 3) return { level: 'Low', color: 'text-green-400' };
  if (score < 5) return { level: 'Medium', color: 'text-yellow-400' };
  if (score < 8) return { level: 'High', color: 'text-orange-400' };
  return { level: 'Critical', color: 'text-red-400' };
}

function getActionBadgeColor(action: string): string {
  switch (action.toLowerCase()) {
    case 'allow':
      return 'bg-green-500/20 text-green-400 border-green-500/30';
    case 'deny':
      return 'bg-red-500/20 text-red-400 border-red-500/30';
    case 'drop':
      return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
    default:
      return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
  }
}

function getSeverityColor(severity: string): string {
  switch (severity.toLowerCase()) {
    case 'low':
      return 'bg-green-500/20 text-green-400 border-green-500/30';
    case 'medium':
      return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
    case 'high':
      return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
    case 'critical':
      return 'bg-red-500/20 text-red-400 border-red-500/30';
    default:
      return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
  }
}

function getSeverityBarColor(severity: string): string {
  switch (severity.toLowerCase()) {
    case 'low':
      return '#22c55e';
    case 'medium':
      return '#eab308';
    case 'high':
      return '#f97316';
    case 'critical':
      return '#ef4444';
    default:
      return '#6b7280';
  }
}

const TOOLTIP_STYLE = {
  backgroundColor: '#1e293b',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#e2e8f0',
};

const SEVERITY_COLORS: Record<string, string> = {
  low: '#22c55e',
  medium: '#eab308',
  high: '#f97316',
  critical: '#ef4444',
};

interface LogEntry {
  id: number | string;
  timestamp: string;
  src_ip: string;
  dst_ip: string;
  src_port: number;
  dst_port: number;
  protocol: string;
  bytes_sent: number;
  bytes_received: number;
  packets: number;
  duration: number;
  flags: string | null;
  action: string;
  severity: string;
  is_anomaly: boolean;
  attack_type: string | null;
  risk_score: number;
}

export default function SessionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.id as string;

  const [data, setData] = useState<SessionDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [sortField, setSortField] = useState<keyof LogEntry>('timestamp');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await getSessionById(sessionId);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load session');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (sessionId) {
      fetchData();
    }
  }, [sessionId]);

  useEffect(() => {
    if (autoRefresh && sessionId) {
      const interval = setInterval(() => {
        fetchData();
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [autoRefresh, sessionId]);

  const handleSort = (field: keyof LogEntry) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-gray-900 text-white p-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-center h-64">
            <div className="text-gray-400">Loading session details...</div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-gray-900 text-white p-8">
        <div className="max-w-7xl mx-auto">
          <div className="bg-red-500/20 border border-red-500/30 rounded-lg p-4 text-red-400">
            {error || 'Session not found'}
          </div>
          <button
            onClick={() => router.push('/sessions')}
            className="mt-4 px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors"
          >
            ← Back to Sessions
          </button>
        </div>
      </div>
    );
  }

  const { session, related_logs } = data;
  const logs = related_logs as unknown as LogEntry[];

  // Sort logs
  const sortedLogs = [...logs].sort((a, b) => {
    const aVal = a[sortField];
    const bVal = b[sortField];
    const direction = sortDirection === 'asc' ? 1 : -1;
    if (aVal == null) return 1;
    if (bVal == null) return -1;
    if (aVal < bVal) return -1 * direction;
    if (aVal > bVal) return 1 * direction;
    return 0;
  });

  // Prepare chart data
  const trafficData = [...logs]
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    .map((log) => ({
      timestamp: new Date(log.timestamp).toLocaleTimeString(),
      bytes_sent: log.bytes_sent,
      bytes_received: log.bytes_received,
    }));

  const packetData = logs.map((log, idx) => ({
    name: `Log ${idx + 1}`,
    packets: log.packets,
    severity: log.severity,
    fill: getSeverityBarColor(log.severity),
  }));

  const severityCounts = logs.reduce((acc, log) => {
    const sev = log.severity.toLowerCase();
    acc[sev] = (acc[sev] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const severityPieData = Object.entries(severityCounts).map(([name, value]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    value,
    fill: SEVERITY_COLORS[name] || '#6b7280',
  }));

  const anomalyCount = logs.filter((log) => log.is_anomaly).length;
  const riskInfo = getRiskLevel(session.risk_score);

  // State descriptions
  const stateDescriptions: Record<string, string> = {
    NEW: 'Connection initiated',
    ESTABLISHED: 'Active connection',
    RELATED: 'Associated with existing session',
    CLOSED: 'Connection terminated',
    TIMEOUT: 'Connection timed out',
    INVALID: 'Invalid connection state',
  };

  const stateColors: Record<string, string> = {
    NEW: 'bg-blue-500',
    ESTABLISHED: 'bg-green-500',
    RELATED: 'bg-purple-500',
    CLOSED: 'bg-gray-500',
    TIMEOUT: 'bg-yellow-500',
    INVALID: 'bg-red-500',
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/sessions')}
              className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors inline-flex items-center"
            >
              ← Back to Sessions
            </button>
            <div className="flex items-center gap-3">
              <span className="text-gray-400 font-mono text-sm">
                {session.session_id.substring(0, 8)}...
              </span>
              <SessionStateBadge state={session.state} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                autoRefresh
                  ? 'bg-green-600 hover:bg-green-700'
                  : 'bg-gray-700 hover:bg-gray-600'
              }`}
            >
              {autoRefresh ? '✓ Auto-refresh (5s)' : 'Auto-refresh'}
            </button>
          </div>
        </div>

        {/* Row 1: Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-gray-800 rounded-lg p-6">
            <div className="flex items-center gap-3">
              <div className="text-3xl">⏱️</div>
              <div>
                <div className="text-gray-400 text-sm">Duration</div>
                <div className="text-2xl font-bold">{formatDuration(session.duration)}</div>
              </div>
            </div>
          </div>
          <div className="bg-gray-800 rounded-lg p-6">
            <div className="flex items-center gap-3">
              <div className="text-3xl">📊</div>
              <div>
                <div className="text-gray-400 text-sm">Total Bytes</div>
                <div className="text-2xl font-bold">
                  {formatBytes(session.total_bytes_sent + session.total_bytes_received)}
                </div>
              </div>
            </div>
          </div>
          <div className="bg-gray-800 rounded-lg p-6">
            <div className="flex items-center gap-3">
              <div className="text-3xl">📦</div>
              <div>
                <div className="text-gray-400 text-sm">Packets</div>
                <div className="text-2xl font-bold">{session.total_packets.toLocaleString()}</div>
              </div>
            </div>
          </div>
          <div className="bg-gray-800 rounded-lg p-6">
            <div className="flex items-center gap-3">
              <div className="text-3xl">📝</div>
              <div>
                <div className="text-gray-400 text-sm">Log Entries</div>
                <div className="text-2xl font-bold">{session.log_entry_count}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Row 2: Connection Info & Risk Assessment */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Connection Info */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-6">Connection Info</h2>
            <div className="space-y-6">
              {/* Flow Diagram */}
              <div className="flex items-center justify-between bg-gray-900 rounded-lg p-4">
                <div className="text-center">
                  <div className="text-xs text-gray-400 mb-1">Source</div>
                  <Link href={`/ips/${session.src_ip}`} className="font-mono text-sm font-semibold hover:text-blue-400 transition-colors">{session.src_ip}</Link>
                  <div className="font-mono text-xs text-gray-400">:{session.src_port}</div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-px w-8 bg-gradient-to-r from-blue-500 to-transparent"></div>
                  <div className="px-3 py-1 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-full text-xs font-medium">
                    {session.protocol}
                  </div>
                  <div className="h-px w-8 bg-gradient-to-l from-blue-500 to-transparent"></div>
                </div>
                <div className="text-center">
                  <div className="text-xs text-gray-400 mb-1">Destination</div>
                  <Link href={`/ips/${session.dst_ip}`} className="font-mono text-sm font-semibold hover:text-blue-400 transition-colors">{session.dst_ip}</Link>
                  <div className="font-mono text-xs text-gray-400">:{session.dst_port}</div>
                </div>
              </div>

              {/* Timestamps */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-gray-400 text-sm mb-1">First Seen</div>
                  <div className="text-sm">{formatDateTime(session.first_seen)}</div>
                  <div className="text-xs text-gray-500">{getRelativeTime(session.first_seen)}</div>
                </div>
                <div>
                  <div className="text-gray-400 text-sm mb-1">Last Seen</div>
                  <div className="text-sm">{formatDateTime(session.last_seen)}</div>
                  <div className="text-xs text-gray-500">{getRelativeTime(session.last_seen)}</div>
                </div>
              </div>

              {/* State */}
              <div>
                <div className="text-gray-400 text-sm mb-2">State</div>
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${stateColors[session.state] || 'bg-gray-500'}`}></div>
                  <span className="font-semibold">{session.state}</span>
                  <span className="text-gray-400 text-sm">
                    - {stateDescriptions[session.state] || 'Unknown state'}
                  </span>
                </div>
              </div>

              {/* Action & Blocked */}
              <div className="flex items-center gap-4">
                <div>
                  <div className="text-gray-400 text-sm mb-2">Action</div>
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ${getActionBadgeColor(
                      session.action
                    )}`}
                  >
                    {session.action.toUpperCase()}
                  </span>
                </div>
                <div>
                  <div className="text-gray-400 text-sm mb-2">Blocked</div>
                  <div className="flex items-center gap-2">
                    {session.is_blocked ? (
                      <span className="text-red-400 font-semibold">Yes</span>
                    ) : (
                      <span className="text-green-400 font-semibold">No</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Risk Assessment */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-6">Risk Assessment</h2>
            <div className="flex flex-col items-center justify-center space-y-6">
              {/* Risk Gauge */}
              <div className="relative w-48 h-48">
                <svg className="transform -rotate-90" width="192" height="192">
                  {/* Background circle */}
                  <circle
                    cx="96"
                    cy="96"
                    r="80"
                    fill="none"
                    stroke="#374151"
                    strokeWidth="16"
                  />
                  {/* Progress circle */}
                  <circle
                    cx="96"
                    cy="96"
                    r="80"
                    fill="none"
                    stroke={
                      session.risk_score < 3
                        ? '#22c55e'
                        : session.risk_score < 5
                        ? '#eab308'
                        : session.risk_score < 8
                        ? '#f97316'
                        : '#ef4444'
                    }
                    strokeWidth="16"
                    strokeDasharray={`${2 * Math.PI * 80}`}
                    strokeDashoffset={`${2 * Math.PI * 80 * (1 - session.risk_score / 10)}`}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center flex-col">
                  <div className="text-4xl font-bold">{session.risk_score.toFixed(1)}</div>
                  <div className="text-sm text-gray-400">/ 10</div>
                </div>
              </div>

              {/* Risk Level */}
              <div className="text-center">
                <div className="text-gray-400 text-sm mb-1">Risk Level</div>
                <div className={`text-2xl font-bold ${riskInfo.color}`}>{riskInfo.level}</div>
              </div>

              {/* Block Reason */}
              {session.block_reason && (
                <div className="w-full bg-red-500/10 border border-red-500/30 rounded-lg p-3">
                  <div className="text-red-400 text-sm font-semibold mb-1">Block Reason</div>
                  <div className="text-red-300 text-sm">{session.block_reason}</div>
                </div>
              )}

              {/* Anomaly Ratio */}
              <div className="w-full text-center">
                <div className="text-gray-400 text-sm mb-1">Anomalies Detected</div>
                <div className="text-lg">
                  <span className={anomalyCount > 0 ? 'text-red-400 font-bold' : 'text-green-400'}>
                    {anomalyCount}
                  </span>
                  <span className="text-gray-400"> of {logs.length} logs</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Row 3: Traffic Analysis */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Traffic Over Time</h2>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={trafficData}>
              <defs>
                <linearGradient id="colorSent" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorReceived" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="timestamp" stroke="#9ca3af" style={{ fontSize: '12px' }} />
              <YAxis stroke="#9ca3af" style={{ fontSize: '12px' }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend />
              <Area
                type="monotone"
                dataKey="bytes_sent"
                stroke="#3b82f6"
                fillOpacity={1}
                fill="url(#colorSent)"
                name="Bytes Sent"
              />
              <Area
                type="monotone"
                dataKey="bytes_received"
                stroke="#22c55e"
                fillOpacity={1}
                fill="url(#colorReceived)"
                name="Bytes Received"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Row 4: Packet Distribution & Severity Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Packet Distribution */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">Packet Distribution</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={packetData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="name" stroke="#9ca3af" style={{ fontSize: '12px' }} />
                <YAxis stroke="#9ca3af" style={{ fontSize: '12px' }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="packets" fill="#8884d8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Severity Breakdown */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">Log Severity Breakdown</h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={severityPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                >
                  {severityPieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Row 5: State Timeline */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-6">Session State Transitions</h2>
          <div className="flex items-center justify-center gap-4 py-8">
            <div className="flex items-center gap-2">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center border-4 ${
                  session.state === 'NEW'
                    ? 'border-blue-500 bg-blue-500/20 animate-pulse'
                    : 'border-gray-600 bg-gray-700'
                }`}
              >
                <span className="text-sm font-bold">NEW</span>
              </div>
              <div className="text-xs text-gray-400">{formatDateTime(session.first_seen)}</div>
            </div>
            <div className="h-1 w-12 bg-gray-600"></div>
            <div className="flex items-center gap-2">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center border-4 ${
                  session.state === 'ESTABLISHED'
                    ? 'border-green-500 bg-green-500/20 animate-pulse'
                    : session.state !== 'NEW'
                    ? 'border-gray-500 bg-gray-700'
                    : 'border-gray-700 bg-gray-800'
                }`}
              >
                <span className="text-xs font-bold text-center">EST</span>
              </div>
            </div>
            <div className="h-1 w-12 bg-gray-600"></div>
            <div className="flex items-center gap-2">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center border-4 ${
                  session.state === 'CLOSED' || session.state === 'TIMEOUT'
                    ? `border-${stateColors[session.state]} ${stateColors[session.state]}/20 animate-pulse`
                    : 'border-gray-700 bg-gray-800'
                }`}
              >
                <span className="text-xs font-bold">{session.state}</span>
              </div>
              <div className="text-xs text-gray-400">{formatDateTime(session.last_seen)}</div>
            </div>
          </div>
        </div>

        {/* Row 6: Related Log Entries */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">
            Related Log Entries ({logs.length})
          </h2>
          {logs.length === 0 ? (
            <div className="text-gray-400 text-center py-8">No related log entries found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-700">
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">ID</th>
                    <th
                      className="text-left py-3 px-2 text-gray-400 font-medium cursor-pointer hover:text-gray-300"
                      onClick={() => handleSort('timestamp')}
                    >
                      Timestamp {sortField === 'timestamp' && (sortDirection === 'asc' ? '↑' : '↓')}
                    </th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Source</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Dest</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Protocol</th>
                    <th
                      className="text-left py-3 px-2 text-gray-400 font-medium cursor-pointer hover:text-gray-300"
                      onClick={() => handleSort('bytes_sent')}
                    >
                      Bytes Sent {sortField === 'bytes_sent' && (sortDirection === 'asc' ? '↑' : '↓')}
                    </th>
                    <th
                      className="text-left py-3 px-2 text-gray-400 font-medium cursor-pointer hover:text-gray-300"
                      onClick={() => handleSort('bytes_received')}
                    >
                      Bytes Recv {sortField === 'bytes_received' && (sortDirection === 'asc' ? '↑' : '↓')}
                    </th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Action</th>
                    <th
                      className="text-left py-3 px-2 text-gray-400 font-medium cursor-pointer hover:text-gray-300"
                      onClick={() => handleSort('severity')}
                    >
                      Severity {sortField === 'severity' && (sortDirection === 'asc' ? '↑' : '↓')}
                    </th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Risk</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Anomaly</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Attack Type</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedLogs.map((log) => (
                    <tr
                      key={log.id}
                      className={`border-b border-gray-700/50 hover:bg-gray-700/30 transition-colors ${
                        log.is_anomaly ? 'border-l-4 border-l-red-500' : ''
                      }`}
                    >
                      <td className="py-3 px-2 font-mono text-xs">{log.id}</td>
                      <td className="py-3 px-2 text-xs">{formatDateTime(log.timestamp)}</td>
                      <td className="py-3 px-2 font-mono text-xs">
                        <Link href={`/ips/${log.src_ip}`} className="hover:text-blue-400 transition-colors">{log.src_ip}</Link>:{log.src_port}
                      </td>
                      <td className="py-3 px-2 font-mono text-xs">
                        <Link href={`/ips/${log.dst_ip}`} className="hover:text-blue-400 transition-colors">{log.dst_ip}</Link>:{log.dst_port}
                      </td>
                      <td className="py-3 px-2 font-mono text-xs">{log.protocol}</td>
                      <td className="py-3 px-2 text-xs">{formatBytes(log.bytes_sent)}</td>
                      <td className="py-3 px-2 text-xs">{formatBytes(log.bytes_received)}</td>
                      <td className="py-3 px-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs border ${getActionBadgeColor(
                            log.action
                          )}`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs border ${getSeverityColor(
                            log.severity
                          )}`}
                        >
                          {log.severity}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-xs">{log.risk_score.toFixed(1)}</td>
                      <td className="py-3 px-2 text-xs">
                        {log.is_anomaly ? <span className="text-red-400">✓</span> : '-'}
                      </td>
                      <td className="py-3 px-2 text-xs">{log.attack_type || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
