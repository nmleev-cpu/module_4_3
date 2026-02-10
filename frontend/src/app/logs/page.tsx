'use client';

import { useState, useEffect } from 'react';
import {
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

// Types
interface LogEntry {
  id: number;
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
  created_at: string;
}

interface LogsResponse {
  items: LogEntry[];
  total: number;
  page: number;
  page_size: number;
}

interface StatsData {
  total_logs: number;
  total_anomalies: number;
  total_attacks: number;
  severity_distribution: Record<string, number>;
  protocol_distribution: Record<string, number>;
  action_distribution: Record<string, number>;
  avg_risk_score: number;
}

interface TrafficTimelineEntry {
  hour: string;
  logs: number;
  bytes: number;
  anomalies: number;
}

type SortField = keyof LogEntry;
type SortDirection = 'asc' | 'desc';

// Helper functions
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(2)}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}m ${remainingSeconds.toFixed(0)}s`;
}

function formatDateTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export default function LogsPage() {
  // State
  const [items, setItems] = useState<LogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [loading, setLoading] = useState(true);

  // Stats state
  const [statsData, setStatsData] = useState<StatsData | null>(null);
  const [trafficTimeline, setTrafficTimeline] = useState<TrafficTimelineEntry[]>([]);
  const [showCharts, setShowCharts] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  // Filter state
  const [severity, setSeverity] = useState<string>('');
  const [protocol, setProtocol] = useState<string>('');
  const [action, setAction] = useState<string>('');
  const [isAnomaly, setIsAnomaly] = useState<string>('');
  const [attackType, setAttackType] = useState<string>('');
  const [searchIP, setSearchIP] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Sort state
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Fetch logs
  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
      });

      if (severity) params.append('severity', severity);
      if (protocol) params.append('protocol', protocol);
      if (action) params.append('action', action);
      if (isAnomaly) params.append('is_anomaly', isAnomaly);
      if (attackType) params.append('attack_type', attackType);
      if (searchQuery) params.append('search', searchQuery);

      const response = await fetch(`/api/logs?${params.toString()}`);
      if (!response.ok) throw new Error('Failed to fetch logs');

      const data: LogsResponse = await response.json();
      setItems(data.items);
      setTotal(data.total);
    } catch (error) {
      console.error('Error fetching logs:', error);
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  // Fetch stats
  const fetchStats = async () => {
    setStatsLoading(true);
    setStatsError(null);
    try {
      const [statsResponse, dashboardResponse] = await Promise.all([
        fetch('/api/logs/stats/summary'),
        fetch('/api/dashboard'),
      ]);

      if (statsResponse.ok) {
        const stats = await statsResponse.json();
        setStatsData(stats);
      } else {
        console.error('Stats API error:', statsResponse.status, statsResponse.statusText);
        setStatsError(`Stats API: ${statsResponse.status}`);
      }

      if (dashboardResponse.ok) {
        const dashboard = await dashboardResponse.json();
        // Support both new format (traffic_timeline) and legacy format (time_series)
        if (dashboard.traffic_timeline) {
          setTrafficTimeline(dashboard.traffic_timeline);
        } else if (dashboard.time_series) {
          // Convert legacy time_series format to traffic_timeline format
          setTrafficTimeline(
            dashboard.time_series.map((entry: { time: string; count: number; anomaly_count: number }) => ({
              hour: entry.time,
              logs: entry.count,
              bytes: 0,
              anomalies: entry.anomaly_count,
            }))
          );
        }
      } else {
        console.error('Dashboard API error:', dashboardResponse.status, dashboardResponse.statusText);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
      setStatsError(String(error));
    } finally {
      setStatsLoading(false);
    }
  };

  // Effect to fetch on filter/page change
  useEffect(() => {
    fetchLogs();
  }, [page, pageSize, severity, protocol, action, isAnomaly, attackType, searchQuery]);

  // Effect to fetch stats on mount
  useEffect(() => {
    fetchStats();
  }, []);

  // Filter handlers
  const handleFilterChange = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  const handleSearch = () => {
    setSearchQuery(searchIP);
    setPage(1);
  };

  const handleClearFilters = () => {
    setSeverity('');
    setProtocol('');
    setAction('');
    setIsAnomaly('');
    setAttackType('');
    setSearchIP('');
    setSearchQuery('');
    setPage(1);
  };

  // Sort handler
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Sort items locally
  const sortedItems = [...items].sort((a, b) => {
    if (!sortField) return 0;

    const aVal = a[sortField];
    const bVal = b[sortField];

    if (aVal === null || aVal === undefined) return 1;
    if (bVal === null || bVal === undefined) return -1;

    if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  // Pagination calculations
  const totalPages = Math.ceil(total / pageSize);
  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);

  // Badge components
  const ProtocolBadge = ({ protocol }: { protocol: string }) => {
    const colors = {
      TCP: 'bg-blue-500/20 text-blue-300',
      UDP: 'bg-green-500/20 text-green-300',
      ICMP: 'bg-yellow-500/20 text-yellow-300',
      HTTP: 'bg-purple-500/20 text-purple-300',
    };
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${colors[protocol as keyof typeof colors] || 'bg-gray-500/20 text-gray-300'}`}>
        {protocol}
      </span>
    );
  };

  const ActionBadge = ({ action }: { action: string }) => {
    const colors = {
      allow: 'bg-green-500/20 text-green-300',
      deny: 'bg-red-500/20 text-red-300',
    };
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${colors[action as keyof typeof colors] || 'bg-gray-500/20 text-gray-300'}`}>
        {action}
      </span>
    );
  };

  const SeverityBadge = ({ severity }: { severity: string }) => {
    const colors = {
      low: 'bg-green-500/20 text-green-300',
      medium: 'bg-yellow-500/20 text-yellow-300',
      high: 'bg-orange-500/20 text-orange-300',
      critical: 'bg-red-500/20 text-red-300',
    };
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${colors[severity as keyof typeof colors] || 'bg-gray-500/20 text-gray-300'}`}>
        {severity}
      </span>
    );
  };

  const AnomalyIndicator = ({ isAnomaly }: { isAnomaly: boolean }) => (
    <div className="flex justify-center">
      <div className={`w-3 h-3 rounded-full ${isAnomaly ? 'bg-red-500' : 'bg-gray-600'}`} />
    </div>
  );

  const AttackTypeBadge = ({ attackType }: { attackType: string | null }) => {
    if (!attackType) return <span className="text-gray-500">-</span>;
    return (
      <span className="px-2 py-1 rounded text-xs font-medium bg-red-500/20 text-red-300">
        {attackType}
      </span>
    );
  };

  const RiskScore = ({ score }: { score: number }) => {
    const color = score < 3 ? 'text-green-400' : score <= 7 ? 'text-yellow-400' : 'text-red-400';
    return <span className={`font-medium ${color}`}>{score.toFixed(1)}</span>;
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <span className="text-gray-600 ml-1">↕</span>;
    return <span className="ml-1">{sortDirection === 'asc' ? '↑' : '↓'}</span>;
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <div className="bg-gray-800 border-b border-gray-700 px-6 py-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">Network Logs</h1>
          <span className="px-3 py-1 bg-blue-500/20 text-blue-300 rounded-full text-sm font-medium">
            {total.toLocaleString()} total
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="sticky top-0 z-10 bg-gray-900 border-b border-gray-700 px-6 py-4">
        <div className="flex flex-wrap gap-3">
          {/* Severity */}
          <select
            value={severity}
            onChange={(e) => handleFilterChange(setSeverity)(e.target.value)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Severities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>

          {/* Protocol */}
          <select
            value={protocol}
            onChange={(e) => handleFilterChange(setProtocol)(e.target.value)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Protocols</option>
            <option value="TCP">TCP</option>
            <option value="UDP">UDP</option>
            <option value="ICMP">ICMP</option>
            <option value="HTTP">HTTP</option>
          </select>

          {/* Action */}
          <select
            value={action}
            onChange={(e) => handleFilterChange(setAction)(e.target.value)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Actions</option>
            <option value="allow">Allow</option>
            <option value="deny">Deny</option>
          </select>

          {/* Anomaly */}
          <select
            value={isAnomaly}
            onChange={(e) => handleFilterChange(setIsAnomaly)(e.target.value)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Logs</option>
            <option value="true">Anomalies Only</option>
            <option value="false">Normal Only</option>
          </select>

          {/* Attack Type */}
          <select
            value={attackType}
            onChange={(e) => handleFilterChange(setAttackType)(e.target.value)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Attack Types</option>
            <option value="brute_force">Brute Force</option>
            <option value="port_scan">Port Scan</option>
            <option value="ddos">DDoS</option>
            <option value="exfiltration">Exfiltration</option>
          </select>

          {/* IP Search */}
          <div className="flex gap-2">
            <input
              type="text"
              value={searchIP}
              onChange={(e) => setSearchIP(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search IP..."
              className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={handleSearch}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded text-sm font-medium transition-colors"
            >
              Search
            </button>
          </div>

          {/* Clear Filters */}
          <button
            onClick={handleClearFilters}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded text-sm font-medium transition-colors"
          >
            Clear All
          </button>
        </div>
      </div>

      {/* Stats & Charts Section */}
      <div className="px-6 py-4 border-b border-gray-700">
        {statsLoading ? (
          <div className="flex justify-center items-center py-8">
            <div className="text-gray-400">Loading statistics...</div>
          </div>
        ) : statsError ? (
          <div className="flex justify-center items-center py-8">
            <div className="text-red-400">Failed to load statistics: {statsError}</div>
          </div>
        ) : !statsData ? (
          <div className="flex justify-center items-center py-8">
            <div className="text-gray-400">No statistics data available</div>
          </div>
        ) : (
        <div>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
            <div className="bg-gray-800 rounded-lg p-4">
              <div className="text-sm text-gray-400 mb-1">Total Logs</div>
              <div className="text-2xl font-bold text-white">
                {statsData.total_logs.toLocaleString()}
              </div>
            </div>
            <div className="bg-gray-800 rounded-lg p-4">
              <div className="text-sm text-gray-400 mb-1">Anomalies</div>
              <div className="text-2xl font-bold text-red-400">
                {statsData.total_anomalies.toLocaleString()}
              </div>
            </div>
            <div className="bg-gray-800 rounded-lg p-4">
              <div className="text-sm text-gray-400 mb-1">Attacks</div>
              <div className="text-2xl font-bold text-orange-400">
                {statsData.total_attacks.toLocaleString()}
              </div>
            </div>
            <div className="bg-gray-800 rounded-lg p-4">
              <div className="text-sm text-gray-400 mb-1">Avg Risk Score</div>
              <div className="text-2xl font-bold text-yellow-400">
                {statsData.avg_risk_score.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Toggle Charts Button */}
          <div className="flex justify-end mb-4">
            <button
              onClick={() => setShowCharts(!showCharts)}
              className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded text-sm font-medium transition-colors"
            >
              {showCharts ? 'Hide Charts' : 'Show Charts'}
            </button>
          </div>

          {/* Charts Grid */}
          {showCharts && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* 24-Hour Traffic Timeline */}
              <div className="bg-gray-800 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 text-gray-300">24-Hour Traffic Timeline</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={trafficTimeline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                    <XAxis
                      dataKey="hour"
                      stroke="#9ca3af"
                      style={{ fontSize: '12px' }}
                    />
                    <YAxis stroke="#9ca3af" style={{ fontSize: '12px' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1f2937',
                        border: '1px solid #374151',
                        borderRadius: '8px',
                      }}
                    />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="logs"
                      stroke="#3b82f6"
                      fill="#3b82f6"
                      fillOpacity={0.6}
                      name="Logs"
                    />
                    <Area
                      type="monotone"
                      dataKey="anomalies"
                      stroke="#ef4444"
                      fill="#ef4444"
                      fillOpacity={0.6}
                      name="Anomalies"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Severity Distribution */}
              <div className="bg-gray-800 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 text-gray-300">Severity Distribution</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={Object.entries(statsData.severity_distribution).map(([name, value]) => ({
                        name,
                        value,
                      }))}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={(entry) => {
                        const percent = entry.percent ?? 0;
                        return `${entry.name}: ${(percent * 100).toFixed(0)}%`;
                      }}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {Object.keys(statsData.severity_distribution).map((key) => {
                        const colors: Record<string, string> = {
                          low: '#10b981',
                          medium: '#f59e0b',
                          high: '#f97316',
                          critical: '#ef4444',
                        };
                        return <Cell key={key} fill={colors[key] || '#6b7280'} />;
                      })}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1f2937',
                        border: '1px solid #374151',
                        borderRadius: '8px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Protocol Distribution */}
              <div className="bg-gray-800 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 text-gray-300">Protocol Distribution</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={Object.entries(statsData.protocol_distribution).map(([name, value]) => ({
                        name,
                        value,
                      }))}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={(entry) => {
                        const percent = entry.percent ?? 0;
                        return `${entry.name}: ${(percent * 100).toFixed(0)}%`;
                      }}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {Object.keys(statsData.protocol_distribution).map((key) => {
                        const colors: Record<string, string> = {
                          TCP: '#3b82f6',
                          UDP: '#10b981',
                          ICMP: '#f59e0b',
                          HTTP: '#8b5cf6',
                        };
                        return <Cell key={key} fill={colors[key] || '#6b7280'} />;
                      })}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1f2937',
                        border: '1px solid #374151',
                        borderRadius: '8px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Action Distribution */}
              <div className="bg-gray-800 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 text-gray-300">Action Distribution</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={Object.entries(statsData.action_distribution).map(([name, value]) => ({
                    name,
                    value,
                  }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                    <XAxis dataKey="name" stroke="#9ca3af" style={{ fontSize: '12px' }} />
                    <YAxis stroke="#9ca3af" style={{ fontSize: '12px' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1f2937',
                        border: '1px solid #374151',
                        borderRadius: '8px',
                      }}
                    />
                    <Bar dataKey="value" name="Count">
                      {Object.keys(statsData.action_distribution).map((key) => {
                        const colors: Record<string, string> = {
                          allow: '#10b981',
                          deny: '#ef4444',
                        };
                        return <Cell key={key} fill={colors[key] || '#6b7280'} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
        )}
      </div>

      {/* Table */}
      <div className="px-6 py-4">
        {loading ? (
          <div className="flex justify-center items-center py-12">
            <div className="text-gray-400">Loading logs...</div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex justify-center items-center py-12">
            <div className="text-gray-400">No logs found</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-800 text-left">
                  <th className="px-4 py-3 text-sm font-medium text-gray-300">#</th>
                  <th
                    onClick={() => handleSort('timestamp')}
                    className="px-4 py-3 text-sm font-medium text-gray-300 cursor-pointer hover:bg-gray-700"
                  >
                    Timestamp <SortIcon field="timestamp" />
                  </th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-300">Source</th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-300">Destination</th>
                  <th
                    onClick={() => handleSort('protocol')}
                    className="px-4 py-3 text-sm font-medium text-gray-300 cursor-pointer hover:bg-gray-700"
                  >
                    Protocol <SortIcon field="protocol" />
                  </th>
                  <th
                    onClick={() => handleSort('bytes_sent')}
                    className="px-4 py-3 text-sm font-medium text-gray-300 cursor-pointer hover:bg-gray-700"
                  >
                    Bytes Sent <SortIcon field="bytes_sent" />
                  </th>
                  <th
                    onClick={() => handleSort('bytes_received')}
                    className="px-4 py-3 text-sm font-medium text-gray-300 cursor-pointer hover:bg-gray-700"
                  >
                    Bytes Recv <SortIcon field="bytes_received" />
                  </th>
                  <th
                    onClick={() => handleSort('packets')}
                    className="px-4 py-3 text-sm font-medium text-gray-300 cursor-pointer hover:bg-gray-700"
                  >
                    Packets <SortIcon field="packets" />
                  </th>
                  <th
                    onClick={() => handleSort('duration')}
                    className="px-4 py-3 text-sm font-medium text-gray-300 cursor-pointer hover:bg-gray-700"
                  >
                    Duration <SortIcon field="duration" />
                  </th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-300">Flags</th>
                  <th
                    onClick={() => handleSort('action')}
                    className="px-4 py-3 text-sm font-medium text-gray-300 cursor-pointer hover:bg-gray-700"
                  >
                    Action <SortIcon field="action" />
                  </th>
                  <th
                    onClick={() => handleSort('severity')}
                    className="px-4 py-3 text-sm font-medium text-gray-300 cursor-pointer hover:bg-gray-700"
                  >
                    Severity <SortIcon field="severity" />
                  </th>
                  <th
                    onClick={() => handleSort('is_anomaly')}
                    className="px-4 py-3 text-sm font-medium text-gray-300 cursor-pointer hover:bg-gray-700"
                  >
                    Anomaly <SortIcon field="is_anomaly" />
                  </th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-300">Attack Type</th>
                  <th
                    onClick={() => handleSort('risk_score')}
                    className="px-4 py-3 text-sm font-medium text-gray-300 cursor-pointer hover:bg-gray-700"
                  >
                    Risk Score <SortIcon field="risk_score" />
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedItems.map((log, index) => {
                  const rowClasses = [
                    'border-b border-gray-800 transition-colors cursor-default',
                    log.is_anomaly ? 'border-l-4 border-l-red-500 bg-red-500/5' : '',
                    log.attack_type ? 'border-l-4 border-l-orange-500' : '',
                    'hover:bg-gray-700/30',
                  ].filter(Boolean).join(' ');

                  return (
                    <tr key={log.id} className={rowClasses}>
                      <td className="px-4 py-3 text-sm text-gray-400">{startItem + index}</td>
                      <td className="px-4 py-3 text-sm">{formatDateTime(log.timestamp)}</td>
                      <td className="px-4 py-3 text-sm font-mono text-blue-400">
                        {log.src_ip}:{log.src_port}
                      </td>
                      <td className="px-4 py-3 text-sm font-mono text-green-400">
                        {log.dst_ip}:{log.dst_port}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <ProtocolBadge protocol={log.protocol} />
                      </td>
                      <td className="px-4 py-3 text-sm">{formatBytes(log.bytes_sent)}</td>
                      <td className="px-4 py-3 text-sm">{formatBytes(log.bytes_received)}</td>
                      <td className="px-4 py-3 text-sm">{log.packets}</td>
                      <td className="px-4 py-3 text-sm">{formatDuration(log.duration)}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {log.flags || '-'}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <ActionBadge action={log.action} />
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <SeverityBadge severity={log.severity} />
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <AnomalyIndicator isAnomaly={log.is_anomaly} />
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <AttackTypeBadge attackType={log.attack_type} />
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <RiskScore score={log.risk_score} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && items.length > 0 && (
          <div className="mt-6 flex items-center justify-between">
            <div className="text-sm text-gray-400">
              Showing {startItem} to {endItem} of {total.toLocaleString()} logs
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(1)}
                disabled={page === 1}
                className="px-3 py-2 bg-gray-800 hover:bg-gray-700 disabled:bg-gray-800 disabled:text-gray-600 disabled:cursor-not-allowed rounded text-sm font-medium transition-colors"
              >
                First
              </button>
              <button
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
                className="px-3 py-2 bg-gray-800 hover:bg-gray-700 disabled:bg-gray-800 disabled:text-gray-600 disabled:cursor-not-allowed rounded text-sm font-medium transition-colors"
              >
                Prev
              </button>
              <span className="px-4 py-2 bg-gray-800 rounded text-sm">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage(page + 1)}
                disabled={page === totalPages}
                className="px-3 py-2 bg-gray-800 hover:bg-gray-700 disabled:bg-gray-800 disabled:text-gray-600 disabled:cursor-not-allowed rounded text-sm font-medium transition-colors"
              >
                Next
              </button>
              <button
                onClick={() => setPage(totalPages)}
                disabled={page === totalPages}
                className="px-3 py-2 bg-gray-800 hover:bg-gray-700 disabled:bg-gray-800 disabled:text-gray-600 disabled:cursor-not-allowed rounded text-sm font-medium transition-colors"
              >
                Last
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
