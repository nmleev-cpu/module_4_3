'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getIPDetail } from '@/lib/api';
import { IPDetailProfile } from '@/lib/types';
import {
  AreaChart,
  Area,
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
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)}m`;
  return `${(seconds / 3600).toFixed(1)}h`;
}

function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

const TOOLTIP_STYLE = {
  backgroundColor: '#1e293b',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#e2e8f0',
};

const STATE_COLORS: Record<string, string> = {
  NEW: '#3b82f6',
  ESTABLISHED: '#22c55e',
  RELATED: '#a855f7',
  CLOSED: '#6b7280',
  TIMEOUT: '#eab308',
  INVALID: '#ef4444',
};

const PROTOCOL_COLORS: Record<string, string> = {
  TCP: '#3b82f6',
  UDP: '#22c55e',
  ICMP: '#eab308',
  HTTP: '#a855f7',
};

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

function getStateBadgeColor(state: string): string {
  switch (state.toUpperCase()) {
    case 'NEW':
      return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    case 'ESTABLISHED':
      return 'bg-green-500/20 text-green-400 border-green-500/30';
    case 'RELATED':
      return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
    case 'CLOSED':
      return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    case 'TIMEOUT':
      return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
    case 'INVALID':
      return 'bg-red-500/20 text-red-400 border-red-500/30';
    default:
      return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
  }
}

export default function IPDetailPage() {
  const params = useParams();
  const router = useRouter();
  const ip = decodeURIComponent(params.ip as string);

  const [data, setData] = useState<IPDetailProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ip) {
      fetchData();
    }
  }, [ip]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await getIPDetail(ip);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load IP details');
    } finally {
      setLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-gray-900 text-white p-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-center h-64">
            <div className="text-gray-400">Loading IP details...</div>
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
            {error || 'IP details not found'}
          </div>
          <button
            onClick={() => router.push('/ips')}
            className="mt-4 px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors"
          >
            ← Back to IP Tracker
          </button>
        </div>
      </div>
    );
  }

  const { summary, sessions, session_state_distribution, communication_partners, activity_timeline, recent_logs, threat_summary } = data;

  // Prepare chart data
  const activityData = activity_timeline.map((item) => ({
    hour: new Date(item.hour).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    logs: item.logs,
    anomalies: item.anomalies,
  }));

  const statePieData = Object.entries(session_state_distribution).map(([name, value]) => ({
    name,
    value,
    fill: STATE_COLORS[name] || '#6b7280',
  }));

  const protocolPieData = Object.entries(summary.protocols).map(([name, value]) => ({
    name,
    value,
    fill: PROTOCOL_COLORS[name] || '#6b7280',
  }));

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Row */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/ips')}
              className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors"
            >
              ← Back to IP Tracker
            </button>
            <h1 className="text-3xl font-bold font-mono">{ip}</h1>
            {summary.is_attacker && (
              <span className="px-3 py-1 bg-red-500/20 text-red-400 border border-red-500/30 rounded-full text-sm font-semibold">
                Attacker
              </span>
            )}
          </div>
        </div>

        {/* Row 1: Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="text-gray-400 text-xs mb-1">Total Sessions</div>
            <div className="text-2xl font-bold">{summary.total_sessions}</div>
          </div>
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="text-gray-400 text-xs mb-1">Total Logs</div>
            <div className="text-2xl font-bold">{summary.total_logs}</div>
          </div>
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="text-gray-400 text-xs mb-1">Total Bytes</div>
            <div className="text-2xl font-bold">
              {formatBytes(summary.total_bytes_sent + summary.total_bytes_received)}
            </div>
          </div>
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="text-gray-400 text-xs mb-1">Avg Risk</div>
            <div className="text-2xl font-bold">{summary.avg_risk_score.toFixed(1)}</div>
          </div>
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="text-gray-400 text-xs mb-1">Max Risk</div>
            <div className="text-2xl font-bold">{summary.max_risk_score.toFixed(1)}</div>
          </div>
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="text-gray-400 text-xs mb-1">Blocked</div>
            <div className="text-2xl font-bold">{summary.blocked_count}</div>
          </div>
        </div>

        {/* Row 2: Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Activity Timeline */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">Activity Timeline</h2>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={activityData}>
                <defs>
                  <linearGradient id="colorLogs" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorAnomalies" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="hour" stroke="#9ca3af" style={{ fontSize: '12px' }} />
                <YAxis stroke="#9ca3af" style={{ fontSize: '12px' }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="logs"
                  stroke="#3b82f6"
                  fillOpacity={1}
                  fill="url(#colorLogs)"
                  name="Logs"
                />
                <Area
                  type="monotone"
                  dataKey="anomalies"
                  stroke="#ef4444"
                  fillOpacity={1}
                  fill="url(#colorAnomalies)"
                  name="Anomalies"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Session State Distribution */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">Session State Distribution</h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={statePieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                >
                  {statePieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Row 3: Communication Partners & Protocol Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Communication Partners */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">Communication Partners</h2>
            {communication_partners.length === 0 ? (
              <div className="text-gray-400 text-center py-8">No communication partners found</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-700">
                      <th className="text-left py-3 px-2 text-gray-400 font-medium">IP</th>
                      <th className="text-left py-3 px-2 text-gray-400 font-medium">Sessions</th>
                      <th className="text-left py-3 px-2 text-gray-400 font-medium">Total Bytes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {communication_partners.slice(0, 10).map((partner, idx) => (
                      <tr
                        key={idx}
                        className="border-b border-gray-700/50 hover:bg-gray-700/30 transition-colors cursor-pointer"
                        onClick={() => router.push(`/ips/${encodeURIComponent(partner.ip)}`)}
                      >
                        <td className="py-3 px-2 font-mono text-blue-400 hover:text-blue-300">
                          {partner.ip}
                        </td>
                        <td className="py-3 px-2">{partner.session_count}</td>
                        <td className="py-3 px-2">{formatBytes(partner.total_bytes)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Protocol Distribution */}
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">Protocol Distribution</h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={protocolPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                >
                  {protocolPieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Row 4: Threat Summary (conditionally shown) */}
        {threat_summary.total_attacks > 0 && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4 text-red-400">Threat Summary</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <div className="text-gray-400 text-sm mb-1">Total Attacks</div>
                <div className="text-2xl font-bold text-red-400">{threat_summary.total_attacks}</div>
              </div>
              <div>
                <div className="text-gray-400 text-sm mb-1">Attack Types</div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {threat_summary.attack_types.map((type, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-1 bg-red-500/20 text-red-400 border border-red-500/30 rounded text-xs"
                    >
                      {type}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-gray-400 text-sm mb-1">Blocked Sessions</div>
                <div className="text-2xl font-bold text-red-400">{threat_summary.blocked_sessions}</div>
              </div>
            </div>
          </div>
        )}

        {/* Row 5: Related Sessions */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Related Sessions ({sessions.length})</h2>
          {sessions.length === 0 ? (
            <div className="text-gray-400 text-center py-8">No related sessions found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-700">
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Session ID</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Direction</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Peer IP</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Protocol</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">State</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Duration</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Bytes</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Risk</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((session) => {
                    const isSrc = session.src_ip === ip;
                    const peerIp = isSrc ? session.dst_ip : session.src_ip;
                    const direction = isSrc ? '→' : '←';

                    return (
                      <tr
                        key={session.id}
                        className={`border-b border-gray-700/50 hover:bg-gray-700/30 transition-colors cursor-pointer ${
                          session.is_blocked ? 'border-l-4 border-l-red-500' : ''
                        }`}
                        onClick={() => router.push(`/sessions/${session.session_id}`)}
                      >
                        <td className="py-3 px-2 font-mono text-xs text-blue-400 hover:text-blue-300">
                          {session.session_id.substring(0, 8)}
                        </td>
                        <td className="py-3 px-2 text-center font-mono">{direction}</td>
                        <td
                          className="py-3 px-2 font-mono text-xs text-blue-400 hover:text-blue-300"
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/ips/${encodeURIComponent(peerIp)}`);
                          }}
                        >
                          {peerIp}
                        </td>
                        <td className="py-3 px-2 text-xs">{session.protocol}</td>
                        <td className="py-3 px-2">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-xs border ${getStateBadgeColor(
                              session.state
                            )}`}
                          >
                            {session.state}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-xs">{formatDuration(session.duration)}</td>
                        <td className="py-3 px-2 text-xs">
                          {formatBytes(session.total_bytes_sent + session.total_bytes_received)}
                        </td>
                        <td className="py-3 px-2 text-xs">{session.risk_score.toFixed(1)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Row 6: Recent Logs */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Recent Logs ({recent_logs.length})</h2>
          {recent_logs.length === 0 ? (
            <div className="text-gray-400 text-center py-8">No recent logs found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-700">
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">ID</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Timestamp</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Source</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Destination</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Protocol</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Action</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Severity</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Risk</th>
                    <th className="text-left py-3 px-2 text-gray-400 font-medium">Anomaly</th>
                  </tr>
                </thead>
                <tbody>
                  {recent_logs.slice(0, 20).map((log) => (
                    <tr
                      key={log.id}
                      className={`border-b border-gray-700/50 hover:bg-gray-700/30 transition-colors ${
                        log.is_anomaly ? 'border-l-4 border-l-red-500' : ''
                      }`}
                    >
                      <td className="py-3 px-2 font-mono text-xs">{log.id}</td>
                      <td className="py-3 px-2 text-xs">{formatDateTime(log.timestamp)}</td>
                      <td className="py-3 px-2 font-mono text-xs">
                        {log.src_ip}:{log.src_port}
                      </td>
                      <td className="py-3 px-2 font-mono text-xs">
                        {log.dst_ip}:{log.dst_port}
                      </td>
                      <td className="py-3 px-2 text-xs">{log.protocol}</td>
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
