from typing import Optional, Any
from pydantic import BaseModel
from datetime import datetime


class SessionBase(BaseModel):
    id: int
    session_id: str
    src_ip: str
    dst_ip: str
    src_port: int
    dst_port: int
    protocol: str
    state: str
    action: str
    first_seen: datetime
    last_seen: datetime
    duration: float
    total_bytes_sent: int
    total_bytes_received: int
    total_packets: int
    log_entry_count: int
    risk_score: float
    is_blocked: bool
    block_reason: Optional[str] = None
    related_log_ids: Optional[str] = None
    related_alert_ids: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


class SessionResponse(SessionBase):
    class Config:
        from_attributes = True


class SessionListResponse(BaseModel):
    items: list[SessionResponse]
    total: int
    page: int
    page_size: int


class SessionDetailResponse(BaseModel):
    session: SessionResponse
    related_logs: list[Any]


class SessionStats(BaseModel):
    total_sessions: int
    active_sessions: int
    blocked_sessions: int
    avg_duration: float
    total_bytes: int
    state_distribution: dict[str, int]
    protocol_distribution: dict[str, int]
    action_distribution: dict[str, int]
    top_talkers: list[dict]


class SessionBuildResponse(BaseModel):
    message: str
    sessions_created: int
