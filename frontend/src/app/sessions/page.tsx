'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getSessions, getSessionStats } from '@/lib/api';
import { FirewallSession, SessionStats } from '@/lib/types';
import SessionStateBadge from '@/components/sessions/SessionStateBadge';
import SessionStateChart from '@/components/sessions/SessionStateChart';

// Helper function to format bytes
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

// Helper function to format duration
function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)}m`;
  return `${(seconds / 3600).toFixed(1)}h`;
}

export default function SessionsPage() {
  const router = useRouter();

  // State management
  const [sessions, setSessions] = useState<FirewallSession[]>([]);
  const [stats, setStats] = useState<SessionStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [total, setTotal] = useState(0);

  // Filter states
  const [stateFilter, setStateFilter] = useState<string>('ALL');
  const [protocolFilter, setProtocolFilter] = useState<string>('ALL');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [blockedOnly, setBlockedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchInput, setSearchInput] = useState('');

  // Fetch data when page or filters change
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const [sessionsData, statsData] = await Promise.all([
          getSessions({
            page,
            page_size: pageSize,
            state: stateFilter !== 'ALL' ? stateFilter : undefined,
            protocol: protocolFilter !== 'ALL' ? protocolFilter : undefined,
            action: actionFilter !== 'ALL' ? actionFilter : undefined,
            is_blocked: blockedOnly ? true : undefined,
            search: searchQuery || undefined,
          }),
          getSessionStats(),
        ]);

        setSessions(sessionsData.items);
        setTotal(sessionsData.total);
        setStats(statsData);
      } catch (error) {
        console.error('Failed to fetch sessions:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [page, pageSize, stateFilter, protocolFilter, actionFilter, blockedOnly, searchQuery]);

  // Handle search
  const handleSearch = () => {
    setSearchQuery(searchInput);
    setPage(1);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  // Handle row click
  const handleRowClick = (sessionId: string) => {
    router.push(`/sessions/${sessionId}`);
  };

  // Calculate total pages
  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8 text-white">Firewall Sessions</h1>

        {/* Stats Cards Row */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {/* Total Sessions */}
            <div className="bg-gray-800 rounded-lg shadow-lg p-6">
              <div className="text-gray-400 text-sm font-medium mb-2">Total Sessions</div>
              <div className="text-3xl font-bold text-white">{stats.total_sessions.toLocaleString()}</div>
            </div>

            {/* Active Sessions */}
            <div className="bg-gray-800 rounded-lg shadow-lg p-6 ring-2 ring-green-500/50 shadow-green-500/20">
              <div className="text-gray-400 text-sm font-medium mb-2">Active Sessions</div>
              <div className="text-3xl font-bold text-green-400">{stats.active_sessions.toLocaleString()}</div>
            </div>

            {/* Blocked Sessions */}
            <div className="bg-gray-800 rounded-lg shadow-lg p-6 ring-2 ring-red-500/50 shadow-red-500/20">
              <div className="text-gray-400 text-sm font-medium mb-2">Blocked Sessions</div>
              <div className="text-3xl font-bold text-red-400">{stats.blocked_sessions.toLocaleString()}</div>
            </div>

            {/* Avg Duration */}
            <div className="bg-gray-800 rounded-lg shadow-lg p-6">
              <div className="text-gray-400 text-sm font-medium mb-2">Avg Duration</div>
              <div className="text-3xl font-bold text-white">{formatDuration(stats.avg_duration)}</div>
            </div>
          </div>
        )}

        {/* Chart and Top Talkers Row */}
        {stats && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* Session State Chart */}
            <div className="bg-gray-800 rounded-lg shadow-lg p-6">
              <h2 className="text-xl font-semibold text-white mb-4">Session State Distribution</h2>
              <SessionStateChart stateDistribution={stats.state_distribution} />
            </div>

            {/* Top Talkers Table */}
            <div className="bg-gray-800 rounded-lg shadow-lg p-6">
              <h2 className="text-xl font-semibold text-white mb-4">Top Talkers</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-700">
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-400">IP Address</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-gray-400">Sessions</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-gray-400">Total Bytes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.top_talkers.map((talker, idx) => (
                      <tr key={idx} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                        <td className="py-3 px-4 text-sm text-gray-200 font-mono"><Link href={`/ips/${talker.ip}`} className="hover:text-blue-400 transition-colors">{talker.ip}</Link></td>
                        <td className="py-3 px-4 text-sm text-gray-300 text-right">{talker.session_count.toLocaleString()}</td>
                        <td className="py-3 px-4 text-sm text-gray-300 text-right">{formatBytes(talker.total_bytes)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Filters Row */}
        <div className="bg-gray-800 rounded-lg shadow-lg p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
            {/* State Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">State</label>
              <select
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">All</option>
                <option value="NEW">NEW</option>
                <option value="ESTABLISHED">ESTABLISHED</option>
                <option value="RELATED">RELATED</option>
                <option value="CLOSED">CLOSED</option>
                <option value="TIMEOUT">TIMEOUT</option>
                <option value="INVALID">INVALID</option>
              </select>
            </div>

            {/* Protocol Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Protocol</label>
              <select
                value={protocolFilter}
                onChange={(e) => {
                  setProtocolFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">All</option>
                <option value="TCP">TCP</option>
                <option value="UDP">UDP</option>
                <option value="ICMP">ICMP</option>
                <option value="HTTP">HTTP</option>
              </select>
            </div>

            {/* Action Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Action</label>
              <select
                value={actionFilter}
                onChange={(e) => {
                  setActionFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">All</option>
                <option value="allow">allow</option>
                <option value="deny">deny</option>
                <option value="drop">drop</option>
              </select>
            </div>

            {/* Blocked Toggle */}
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Filter</label>
              <div className="flex items-center h-10">
                <label className="flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={blockedOnly}
                    onChange={(e) => {
                      setBlockedOnly(e.target.checked);
                      setPage(1);
                    }}
                    className="w-4 h-4 text-red-500 bg-gray-700 border-gray-600 rounded focus:ring-2 focus:ring-red-500"
                  />
                  <span className="ml-2 text-sm text-gray-300">Blocked Only</span>
                </label>
              </div>
            </div>

            {/* IP Search */}
            <div className="lg:col-span-2">
              <label className="block text-sm font-medium text-gray-400 mb-2">IP Search</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Enter IP address..."
                  className="flex-1 bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  onClick={handleSearch}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                >
                  Search
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Sessions Table */}
        <div className="bg-gray-800 rounded-lg shadow-lg overflow-hidden mb-6">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-gray-400 text-lg">Loading sessions...</div>
            </div>
          ) : sessions.length === 0 ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-gray-400 text-lg">No sessions found</div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-700">
                  <tr>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-300">ID</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-300">Source</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-300">Destination</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-300">Protocol</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-300">State</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-300">Action</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-gray-300">Duration</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-gray-300">Bytes</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-gray-300">Risk</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-gray-300">Packets</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((session) => (
                    <tr
                      key={session.id}
                      onClick={() => handleRowClick(session.session_id)}
                      className={`border-b border-gray-700/50 hover:bg-gray-700/50 cursor-pointer transition-colors ${
                        session.is_blocked ? 'border-l-4 border-l-red-500' : ''
                      }`}
                    >
                      <td className="py-3 px-4 text-sm text-gray-200 font-mono">
                        {session.session_id.substring(0, 8)}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-200 font-mono">
                        <Link href={`/ips/${session.src_ip}`} onClick={(e) => e.stopPropagation()} className="hover:text-blue-400 transition-colors">{session.src_ip}</Link>:{session.src_port}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-200 font-mono">
                        <Link href={`/ips/${session.dst_ip}`} onClick={(e) => e.stopPropagation()} className="hover:text-blue-400 transition-colors">{session.dst_ip}</Link>:{session.dst_port}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-300">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-gray-700 text-gray-200 text-xs font-medium">
                          {session.protocol}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm">
                        <SessionStateBadge state={session.state} />
                      </td>
                      <td className="py-3 px-4 text-sm">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                            session.action === 'allow'
                              ? 'bg-green-500/20 text-green-400'
                              : session.action === 'deny'
                              ? 'bg-red-500/20 text-red-400'
                              : 'bg-orange-500/20 text-orange-400'
                          }`}
                        >
                          {session.action}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-300 text-right">
                        {formatDuration(session.duration)}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-300 text-right">
                        {formatBytes(session.total_bytes_sent + session.total_bytes_received)}
                      </td>
                      <td className="py-3 px-4 text-sm text-right">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                            session.risk_score >= 7
                              ? 'bg-red-500/20 text-red-400'
                              : session.risk_score >= 4
                              ? 'bg-yellow-500/20 text-yellow-400'
                              : 'bg-green-500/20 text-green-400'
                          }`}
                        >
                          {session.risk_score.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-300 text-right">
                        {session.total_packets.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination Controls */}
        {!loading && sessions.length > 0 && (
          <div className="flex items-center justify-between bg-gray-800 rounded-lg shadow-lg px-6 py-4">
            <div className="text-sm text-gray-400">
              Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total.toLocaleString()} sessions
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(1)}
                disabled={page === 1}
                className={`px-3 py-1 rounded ${
                  page === 1
                    ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                    : 'bg-gray-700 text-gray-200 hover:bg-gray-600'
                }`}
              >
                First
              </button>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className={`px-3 py-1 rounded ${
                  page === 1
                    ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                    : 'bg-gray-700 text-gray-200 hover:bg-gray-600'
                }`}
              >
                Previous
              </button>
              <span className="text-sm text-gray-300 px-4">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className={`px-3 py-1 rounded ${
                  page === totalPages
                    ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                    : 'bg-gray-700 text-gray-200 hover:bg-gray-600'
                }`}
              >
                Next
              </button>
              <button
                onClick={() => setPage(totalPages)}
                disabled={page === totalPages}
                className={`px-3 py-1 rounded ${
                  page === totalPages
                    ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                    : 'bg-gray-700 text-gray-200 hover:bg-gray-600'
                }`}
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
