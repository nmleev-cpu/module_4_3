'use client';

interface SessionStateBadgeProps {
  state: string;
}

const STATE_COLORS: Record<string, string> = {
  NEW: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  ESTABLISHED: 'bg-green-500/20 text-green-400 border-green-500/30',
  RELATED: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  CLOSED: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
  TIMEOUT: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  INVALID: 'bg-red-500/20 text-red-400 border-red-500/30',
};

export default function SessionStateBadge({ state }: SessionStateBadgeProps) {
  const colors = STATE_COLORS[state] || STATE_COLORS.CLOSED;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${colors}`}>
      {state}
    </span>
  );
}
