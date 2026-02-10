from datetime import datetime
from typing import Optional
from pydantic import BaseModel
from app.schemas.session import SessionResponse
from app.schemas.log_entry import LogEntryResponse


class IPSummary(BaseModel):
    ip: str
    total_sessions: int
    total_logs: int
    total_bytes_sent: int
    total_bytes_received: int
    protocols: dict[str, int]        # {TCP: 5, UDP: 3}
    avg_risk_score: float
    max_risk_score: float
    is_attacker: bool                # has attack-related logs
    attack_types: list[str]          # ["brute_force", "ddos"]
    blocked_count: int
    first_seen: Optional[datetime] = None
    last_seen: Optional[datetime] = None


class IPListResponse(BaseModel):
    items: list[IPSummary]
    total: int


class IPDetailProfile(BaseModel):
    ip: str
    summary: IPSummary
    sessions: list[SessionResponse]
    session_state_distribution: dict[str, int]   # {ESTABLISHED: 5, CLOSED: 3}
    communication_partners: list[dict]            # [{ip, session_count, total_bytes}]
    activity_timeline: list[dict]                 # [{hour, logs, bytes, anomalies}]
    recent_logs: list[LogEntryResponse]
    threat_summary: dict                          # {total_attacks, attack_types, blocked_sessions}
