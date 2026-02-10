'use client';

import { useEffect, useState, useRef } from 'react';
import { getDashboard } from '@/lib/api';
import { DashboardData } from '@/lib/types';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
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

// Tooltip styling
const TOOLTIP_STYLE = {
  backgroundColor: '#1e293b',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#e2e8f0',
};

// Color palettes
const SESSION_STATE_COLORS: Record<string, string> = {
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

const SEVERITY_COLORS: Record<string, string> = {
  low: '#22c55e',
  medium: '#eab308',
  high: '#fb923c',
  critical: '#ef4444',
};

const ACTION_COLORS: Record<string, string> = {
  allow: '#22c55e',
  deny: '#ef4444',
  drop: '#fb923c',
};

// Format helpers
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)}m`;
  return `${(seconds / 3600).toFixed(1)}h`;
}

function formatNumber(num: number): string {
  return num.toLocaleString();
}

// KPI Card Component
function KPICard({
  label,
  value,
  glow,
  icon,
}: {
  label: string;
  value: string | number;
  glow?: 'red' | 'orange' | 'green';
  icon?: string;
}) {
  const glowClasses = {
    red: 'shadow-red-500/50 shadow-lg',
    orange: 'shadow-orange-500/50 shadow-lg',
    green: 'shadow-green-500/50 shadow-lg',
  };

  return (
    <div
      className={`bg-gray-800 rounded-lg border border-gray-700 p-4 transition-all duration-300 ${
        glow ? glowClasses[glow] : ''
      }`}
    >
      {icon && <div className="text-2xl mb-2">{icon}</div>}
      <div className="text-3xl font-bold text-white transition-all duration-500">
        {typeof value === 'number' ? formatNumber(value) : value}
      </div>
      <div className="text-sm text-gray-400 mt-1">{label}</div>
    </div>
  );
}

// TrendPoint interface for real-time data
interface TrendPoint {
  time: string;
  logs: number;
  anomalies: number;
  attacks: number;
  active_sessions: number;
  blocked_sessions: number;
}

export default function NetworkMonitorDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(10000); // 10s default
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const [trendData, setTrendData] = useState<TrendPoint[]>([]);

  // Fetch dashboard data
  const fetchData = async () => {
    try {
      const result = await getDashboard();
      setData(result);
      setLastUpdated(new Date());
      setLoading(false);

      // Append to trend data for real-time chart
      const newPoint: TrendPoint = {
        time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        logs: result.logs.total,
        anomalies: result.logs.anomalies,
        attacks: result.logs.attacks,
        active_sessions: result.sessions.active,
        blocked_sessions: result.sessions.blocked,
      };
      setTrendData(prev => [...prev.slice(-29), newPoint]); // Keep last 30 points
    } catch (error) {
      console.error('Failed to fetch dashboard:', error);
      setLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    fetchData();
  }, []);

  // Auto-refresh logic
  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (autoRefresh && refreshInterval > 0) {
      intervalRef.current = setInterval(fetchData, refreshInterval);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [autoRefresh, refreshInterval]);

  // Loading skeleton
  if (loading || !data) {
    return (
      <main className="min-h-screen bg-gray-900 p-6">
        <div className="max-w-[1600px] mx-auto">
          <div className="flex items-center justify-center h-screen">
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500"></div>
          </div>
        </div>
      </main>
    );
  }

  // Prepare chart data
  const sessionStateData = Object.entries(data.sessions.state_distribution).map(([name, value]) => ({
    name,
    value,
  }));

  const protocolData = Object.entries(data.logs.protocol_distribution).map(([name, value]) => ({
    name,
    value,
  }));

  const severityData = Object.entries(data.logs.severity_distribution).map(([name, value]) => ({
    name,
    value,
  }));

  const attackData = Object.entries(data.logs.attack_distribution).map(([name, value]) => ({
    name,
    value,
  }));

  const actionData = Object.entries(data.logs.action_distribution).map(([name, value]) => ({
    name,
    value,
  }));

  const totalActions = actionData.reduce((sum, item) => sum + item.value, 0);

  return (
    <main className="min-h-screen bg-gray-900 p-6">
      <div className="max-w-[1600px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold text-white">Network Monitor</h1>
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-sm text-gray-400">Live</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-400">
              Last updated: {lastUpdated?.toLocaleTimeString() || 'Never'}
            </span>

            {/* Auto-refresh toggle */}
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-400">Auto-refresh:</label>
              <select
                value={autoRefresh ? refreshInterval : 0}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val === 0) {
                    setAutoRefresh(false);
                  } else {
                    setAutoRefresh(true);
                    setRefreshInterval(val);
                  }
                }}
                className="bg-gray-800 border border-gray-700 text-white rounded px-3 py-1 text-sm"
              >
                <option value={5000}>5s</option>
                <option value={10000}>10s</option>
                <option value={30000}>30s</option>
                <option value={0}>Off</option>
              </select>
            </div>
          </div>
        </div>

        {/* Row 1: KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <KPICard label="Total Logs" value={data.logs.total} icon="📊" />
          <KPICard
            label="Anomalies"
            value={data.logs.anomalies}
            glow={data.logs.anomalies > 0 ? 'red' : undefined}
            icon="⚠️"
          />
          <KPICard
            label="Attacks"
            value={data.logs.attacks}
            glow={data.logs.attacks > 0 ? 'orange' : undefined}
            icon="🛡️"
          />
          <KPICard label="Avg Risk Score" value={data.logs.avg_risk.toFixed(2)} icon="📈" />
          <KPICard
            label="Active Sessions"
            value={data.sessions.active}
            glow={data.sessions.active > 0 ? 'green' : undefined}
            icon="🔗"
          />
          <KPICard
            label="Blocked Sessions"
            value={data.sessions.blocked}
            glow={data.sessions.blocked > 0 ? 'red' : undefined}
            icon="🚫"
          />
        </div>

        {/* Row 2: Real-Time Trend */}
        <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-200">Real-Time Trend</h2>
            <button
              onClick={() => setTrendData([])}
              className="text-xs px-3 py-1 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded border border-gray-600 transition-colors"
            >
              Clear History
            </button>
          </div>
          {trendData.length < 2 ? (
            <div className="h-[300px] flex items-center justify-center text-gray-500">
              Collecting data...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis
                  dataKey="time"
                  stroke="#9ca3af"
                  tick={{ fontSize: 11 }}
                  interval="preserveStartEnd"
                />
                <YAxis stroke="#9ca3af" />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="logs"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                  name="Logs"
                />
                <Line
                  type="monotone"
                  dataKey="anomalies"
                  stroke="#ef4444"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                  name="Anomalies"
                />
                <Line
                  type="monotone"
                  dataKey="attacks"
                  stroke="#fb923c"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                  name="Attacks"
                />
                <Line
                  type="monotone"
                  dataKey="active_sessions"
                  stroke="#22c55e"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                  name="Active Sessions"
                />
                <Line
                  type="monotone"
                  dataKey="blocked_sessions"
                  stroke="#ec4899"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                  name="Blocked Sessions"
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Row 3: 24-Hour Traffic Overview & Session States */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 24-Hour Traffic Overview */}
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-200 mb-4">24-Hour Traffic Overview</h2>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={data.traffic_timeline}>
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
                <XAxis dataKey="hour" stroke="#9ca3af" />
                <YAxis yAxisId="left" stroke="#9ca3af" />
                <YAxis yAxisId="right" orientation="right" stroke="#6b7280" />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="logs"
                  stroke="#3b82f6"
                  fillOpacity={1}
                  fill="url(#colorLogs)"
                  isAnimationActive={true}
                  animationDuration={800}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="anomalies"
                  stroke="#ef4444"
                  fillOpacity={1}
                  fill="url(#colorAnomalies)"
                  isAnimationActive={true}
                  animationDuration={800}
                />
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="bytes"
                  stroke="#6b7280"
                  fill="#6b7280"
                  fillOpacity={0.3}
                  isAnimationActive={true}
                  animationDuration={800}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Session States Pie Chart */}
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-200 mb-4">Session States</h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={sessionStateData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                  label={(entry) => `${entry.name}: ${entry.value}`}
                  isAnimationActive={true}
                  animationDuration={800}
                >
                  {sessionStateData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={SESSION_STATE_COLORS[entry.name] || '#6b7280'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
            <div className="text-center mt-2">
              <div className="text-2xl font-bold text-white">{data.sessions.total}</div>
              <div className="text-sm text-gray-400">Total Sessions</div>
            </div>
          </div>
        </div>

        {/* Row 4: Protocol, Severity, Attack Types */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Protocol Distribution */}
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-200 mb-4">Protocol Distribution</h2>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={protocolData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis type="number" stroke="#9ca3af" />
                <YAxis type="category" dataKey="name" stroke="#9ca3af" width={60} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="value" isAnimationActive={true} animationDuration={800}>
                  {protocolData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={PROTOCOL_COLORS[entry.name] || '#6b7280'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Severity Distribution */}
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-200 mb-4">Severity Distribution</h2>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={severityData}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                  label={(entry) => entry.name}
                  isAnimationActive={true}
                  animationDuration={800}
                >
                  {severityData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={SEVERITY_COLORS[entry.name] || '#6b7280'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Attack Types */}
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-200 mb-4">Attack Types</h2>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={attackData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="name" stroke="#9ca3af" angle={-45} textAnchor="end" height={80} />
                <YAxis stroke="#9ca3af" />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="value" fill="#ef4444" isAnimationActive={true} animationDuration={800} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Row 5: Top Sources & Recent Anomalies */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Source IPs */}
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-200 mb-4">Top Source IPs</h2>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-gray-400 border-b border-gray-700">
                    <th className="pb-2 w-12">#</th>
                    <th className="pb-2">IP Address</th>
                    <th className="pb-2 text-right">Connections</th>
                    <th className="pb-2 text-right">Bytes</th>
                    <th className="pb-2">Traffic</th>
                  </tr>
                </thead>
                <tbody>
                  {data.top_sources.slice(0, 10).map((source, idx) => {
                    const maxBytes = Math.max(...data.top_sources.map((s) => s.bytes));
                    const widthPercent = (source.bytes / maxBytes) * 100;
                    return (
                      <tr
                        key={idx}
                        className="text-sm text-gray-300 border-b border-gray-700/50 hover:bg-gray-700/30 transition-colors"
                      >
                        <td className="py-2">{idx + 1}</td>
                        <td className="py-2 font-mono">{source.ip}</td>
                        <td className="py-2 text-right">{formatNumber(source.count)}</td>
                        <td className="py-2 text-right">{formatBytes(source.bytes)}</td>
                        <td className="py-2">
                          <div className="w-full bg-gray-700 rounded-full h-2 overflow-hidden">
                            <div
                              className="bg-blue-500 h-full transition-all duration-500"
                              style={{ width: `${widthPercent}%` }}
                            ></div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Anomalies */}
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-200 mb-4">Recent Anomalies</h2>
            <div className="space-y-3 max-h-[400px] overflow-y-auto">
              {data.recent_anomalies.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No recent anomalies</p>
              ) : (
                data.recent_anomalies.map((anomaly) => {
                  const severityColor = SEVERITY_COLORS[anomaly.severity] || '#6b7280';
                  return (
                    <div
                      key={anomaly.id}
                      className="bg-gray-700/50 rounded-lg p-3 border-l-4 transition-all hover:bg-gray-700"
                      style={{ borderLeftColor: severityColor }}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="text-xs text-gray-400 mb-1">
                            {anomaly.timestamp
                              ? new Date(anomaly.timestamp).toLocaleString()
                              : 'Unknown time'}
                          </div>
                          <div className="text-sm text-white font-mono">
                            {anomaly.src_ip} → {anomaly.dst_ip}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs px-2 py-0.5 bg-gray-600 rounded text-gray-300">
                              {anomaly.protocol}
                            </span>
                            {anomaly.attack_type && (
                              <span className="text-xs px-2 py-0.5 bg-red-500/20 text-red-400 rounded">
                                {anomaly.attack_type}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="ml-3">
                          <div
                            className="text-lg font-bold px-3 py-1 rounded"
                            style={{
                              backgroundColor: `${severityColor}20`,
                              color: severityColor,
                            }}
                          >
                            {anomaly.risk_score.toFixed(1)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Row 6: Action Distribution Bar */}
        <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-200 mb-4">Action Distribution</h2>
          <div className="relative h-12 bg-gray-700 rounded-lg overflow-hidden flex">
            {actionData.map((action, idx) => {
              const percent = totalActions > 0 ? (action.value / totalActions) * 100 : 0;
              return (
                <div
                  key={idx}
                  className="flex items-center justify-center text-white font-semibold text-sm transition-all duration-500"
                  style={{
                    width: `${percent}%`,
                    backgroundColor: ACTION_COLORS[action.name.toLowerCase()] || '#6b7280',
                  }}
                  title={`${action.name}: ${action.value} (${percent.toFixed(1)}%)`}
                >
                  {percent > 10 && `${action.name} ${percent.toFixed(1)}%`}
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-2 text-xs text-gray-400">
            {actionData.map((action, idx) => (
              <span key={idx}>
                {action.name}: {formatNumber(action.value)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
