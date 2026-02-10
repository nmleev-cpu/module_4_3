'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getIPList } from '@/lib/api';
import { IPSummary } from '@/lib/types';

// Helper function to format bytes
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

// Helper function to format date/time
function formatDateTime(isoString: string | null): string {
  if (!isoString) return 'N/A';
  const date = new Date(isoString);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function IPsPage() {
  const router = useRouter();

  // State management
  const [ipList, setIpList] = useState<IPSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'sessions' | 'bytes' | 'risk'>('sessions');
  const [attackerOnly, setAttackerOnly] = useState(false);
  const [protocolFilter, setProtocolFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch data when sortBy, attackerOnly, or protocolFilter changes
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const data = await getIPList({
          sort_by: sortBy,
          is_attacker: attackerOnly ? true : undefined,
          protocol: protocolFilter !== 'ALL' ? protocolFilter : undefined,
        });

        setIpList(data.items);
        setTotal(data.total);
      } catch (error) {
        console.error('Failed to fetch IP list:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [sortBy, attackerOnly, protocolFilter]);

  // Client-side filter by search query
  const filteredIPs = searchQuery
    ? ipList.filter((ip) => ip.ip.toLowerCase().includes(searchQuery.toLowerCase()))
    : ipList;

  // Calculate KPI values
  const totalIPs = filteredIPs.length;
  const attackerIPs = filteredIPs.filter((ip) => ip.is_attacker).length;
  const mostActiveIP = filteredIPs.length > 0
    ? filteredIPs.reduce((prev, current) =>
        prev.total_sessions > current.total_sessions ? prev : current
      ).ip
    : 'N/A';
  const highestRiskIP = filteredIPs.length > 0
    ? filteredIPs.reduce((prev, current) =>
        prev.max_risk_score > current.max_risk_score ? prev : current
      ).ip
    : 'N/A';

  // Handle row click
  const handleRowClick = (ip: string) => {
    router.push(`/ips/${ip}`);
  };

  // Format protocols as badges
  const formatProtocols = (protocols: Record<string, number>) => {
    const entries = Object.entries(protocols);
    if (entries.length === 0) return 'N/A';
    return entries
      .map(([proto, count]) => `${proto} ${count}`)
      .join(' | ');
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8 text-white">IP Tracker</h1>

        {/* KPI Cards Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* Total IPs */}
          <div className="bg-gray-800 rounded-lg shadow-lg p-6">
            <div className="text-gray-400 text-sm font-medium mb-2">Total IPs</div>
            <div className="text-3xl font-bold text-white">{totalIPs.toLocaleString()}</div>
          </div>

          {/* Attacker IPs */}
          <div className="bg-gray-800 rounded-lg shadow-lg p-6 ring-2 ring-red-500/50 shadow-red-500/20">
            <div className="text-gray-400 text-sm font-medium mb-2">Attacker IPs</div>
            <div className="text-3xl font-bold text-red-400">{attackerIPs.toLocaleString()}</div>
          </div>

          {/* Most Active IP */}
          <div className="bg-gray-800 rounded-lg shadow-lg p-6">
            <div className="text-gray-400 text-sm font-medium mb-2">Most Active IP</div>
            <div className="text-xl font-bold text-white font-mono">{mostActiveIP}</div>
          </div>

          {/* Highest Risk IP */}
          <div className="bg-gray-800 rounded-lg shadow-lg p-6">
            <div className="text-gray-400 text-sm font-medium mb-2">Highest Risk IP</div>
            <div className="text-xl font-bold text-white font-mono">{highestRiskIP}</div>
          </div>
        </div>

        {/* Filters Row */}
        <div className="bg-gray-800 rounded-lg shadow-lg p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Sort By */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Sort By</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'sessions' | 'bytes' | 'risk')}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="sessions">Sessions</option>
                <option value="bytes">Bytes</option>
                <option value="risk">Risk</option>
              </select>
            </div>

            {/* Protocol Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Protocol</label>
              <select
                value={protocolFilter}
                onChange={(e) => setProtocolFilter(e.target.value)}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">All</option>
                <option value="TCP">TCP</option>
                <option value="UDP">UDP</option>
                <option value="ICMP">ICMP</option>
                <option value="HTTP">HTTP</option>
              </select>
            </div>

            {/* Attacker Only */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Filter</label>
              <div className="flex items-center h-10">
                <label className="flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={attackerOnly}
                    onChange={(e) => setAttackerOnly(e.target.checked)}
                    className="w-4 h-4 text-red-500 bg-gray-700 border-gray-600 rounded focus:ring-2 focus:ring-red-500"
                  />
                  <span className="ml-2 text-sm text-gray-300">Attacker Only</span>
                </label>
              </div>
            </div>

            {/* Search */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Search</label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by IP..."
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* IP Table */}
        <div className="bg-gray-800 rounded-lg shadow-lg overflow-hidden mb-6">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-gray-400 text-lg">Loading IPs...</div>
            </div>
          ) : filteredIPs.length === 0 ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-gray-400 text-lg">No IPs found</div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-700">
                  <tr>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-300">IP</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-gray-300">Sessions</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-gray-300">Logs</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-gray-300">Bytes</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-gray-300">Avg Risk</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-gray-300">Max Risk</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-300">Protocols</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-300">Attacker</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-300">Last Seen</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredIPs.map((ip) => (
                    <tr
                      key={ip.ip}
                      onClick={() => handleRowClick(ip.ip)}
                      className={`border-b border-gray-700/50 hover:bg-gray-700/50 cursor-pointer transition-colors ${
                        ip.is_attacker ? 'border-l-4 border-l-red-500' : ''
                      }`}
                    >
                      <td className="py-3 px-4 text-sm text-gray-200 font-mono">{ip.ip}</td>
                      <td className="py-3 px-4 text-sm text-gray-300 text-right">
                        {ip.total_sessions.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-300 text-right">
                        {ip.total_logs.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-300 text-right">
                        {formatBytes(ip.total_bytes_sent + ip.total_bytes_received)}
                      </td>
                      <td className="py-3 px-4 text-sm text-right">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                            ip.avg_risk_score >= 7
                              ? 'bg-red-500/20 text-red-400'
                              : ip.avg_risk_score >= 4
                              ? 'bg-yellow-500/20 text-yellow-400'
                              : 'bg-green-500/20 text-green-400'
                          }`}
                        >
                          {ip.avg_risk_score.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm text-right">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                            ip.max_risk_score >= 7
                              ? 'bg-red-500/20 text-red-400'
                              : ip.max_risk_score >= 4
                              ? 'bg-yellow-500/20 text-yellow-400'
                              : 'bg-green-500/20 text-green-400'
                          }`}
                        >
                          {ip.max_risk_score.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-300">
                        {formatProtocols(ip.protocols)}
                      </td>
                      <td className="py-3 px-4 text-sm">
                        {ip.is_attacker ? (
                          <span className="text-red-400 font-medium">Yes</span>
                        ) : (
                          <span className="text-gray-500">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-300">
                        {formatDateTime(ip.last_seen)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer info */}
        {!loading && filteredIPs.length > 0 && (
          <div className="bg-gray-800 rounded-lg shadow-lg px-6 py-4">
            <div className="text-sm text-gray-400">
              Showing {filteredIPs.length} of {total.toLocaleString()} IPs
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
