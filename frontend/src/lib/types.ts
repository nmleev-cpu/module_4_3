export interface FirewallSession {
  id: number;
  session_id: string;
  src_ip: string;
  dst_ip: string;
  src_port: number;
  dst_port: number;
  protocol: string;
  state: string;
  action: string;
  first_seen: string;
  last_seen: string;
  duration: number;
  total_bytes_sent: number;
  total_bytes_received: number;
  total_packets: number;
  log_entry_count: number;
  risk_score: number;
  is_blocked: boolean;
  block_reason: string | null;
  related_log_ids: string | null;
  related_alert_ids: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface SessionListResponse {
  items: FirewallSession[];
  total: number;
  page: number;
  page_size: number;
}

export interface SessionStats {
  total_sessions: number;
  active_sessions: number;
  blocked_sessions: number;
  avg_duration: number;
  total_bytes: number;
  state_distribution: Record<string, number>;
  protocol_distribution: Record<string, number>;
  action_distribution: Record<string, number>;
  top_talkers: { ip: string; session_count: number; total_bytes: number }[];
}

export interface SessionDetailResponse {
  session: FirewallSession;
  related_logs: Record<string, unknown>[];
}

export interface SessionBuildResponse {
  message: string;
  sessions_created: number;
}

// Dashboard types
export interface DashboardData {
  timestamp: string;
  logs: {
    total: number;
    anomalies: number;
    attacks: number;
    avg_risk: number;
    severity_distribution: Record<string, number>;
    protocol_distribution: Record<string, number>;
    action_distribution: Record<string, number>;
    attack_distribution: Record<string, number>;
  };
  sessions: {
    total: number;
    active: number;
    blocked: number;
    avg_duration: number;
    total_bytes: number;
    state_distribution: Record<string, number>;
  };
  traffic_timeline: {
    hour: string;
    logs: number;
    bytes: number;
    anomalies: number;
  }[];
  top_sources: { ip: string; count: number; bytes: number }[];
  recent_anomalies: {
    id: number;
    timestamp: string | null;
    src_ip: string;
    dst_ip: string;
    protocol: string;
    risk_score: number;
    attack_type: string | null;
    severity: string;
  }[];
}

// IP Profile types
export interface IPSummary {
  ip: string;
  total_sessions: number;
  total_logs: number;
  total_bytes_sent: number;
  total_bytes_received: number;
  protocols: Record<string, number>;
  avg_risk_score: number;
  max_risk_score: number;
  is_attacker: boolean;
  attack_types: string[];
  blocked_count: number;
  first_seen: string | null;
  last_seen: string | null;
}

export interface IPListResponse {
  items: IPSummary[];
  total: number;
}

export interface IPDetailProfile {
  ip: string;
  summary: IPSummary;
  sessions: FirewallSession[];
  session_state_distribution: Record<string, number>;
  communication_partners: { ip: string; session_count: number; total_bytes: number }[];
  activity_timeline: { hour: string; logs: number; bytes: number; anomalies: number }[];
  recent_logs: {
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
  }[];
  threat_summary: {
    total_attacks: number;
    attack_types: string[];
    blocked_sessions: number;
  };
}
