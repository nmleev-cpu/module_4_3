'use client';

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface SessionStateChartProps {
  stateDistribution: Record<string, number>;
}

const STATE_CHART_COLORS: Record<string, string> = {
  NEW: '#3b82f6',
  ESTABLISHED: '#22c55e',
  RELATED: '#a855f7',
  CLOSED: '#6b7280',
  TIMEOUT: '#eab308',
  INVALID: '#ef4444',
};

const TOOLTIP_STYLE = {
  backgroundColor: '#1e293b',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#e2e8f0',
};

export default function SessionStateChart({ stateDistribution }: SessionStateChartProps) {
  const data = Object.entries(stateDistribution).map(([name, value]) => ({
    name,
    value,
  }));

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        No session data available
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={2}
          dataKey="value"
          label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
          labelLine={false}
        >
          {data.map((entry) => (
            <Cell
              key={entry.name}
              fill={STATE_CHART_COLORS[entry.name] || '#6b7280'}
              stroke="transparent"
            />
          ))}
        </Pie>
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend
          wrapperStyle={{ color: '#94a3b8' }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
