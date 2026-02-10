from datetime import datetime
from pydantic import BaseModel, Field
from typing import Optional


class LogEntryBase(BaseModel):
    timestamp: datetime
    src_ip: str
    dst_ip: str
    src_port: int
    dst_port: int
    protocol: str
    bytes_sent: int
    bytes_received: int
    packets: int
    duration: float
    flags: Optional[str] = None
    action: str
    severity: str
    attack_type: Optional[str] = None
    raw_log: Optional[str] = None


class LogEntryCreate(LogEntryBase):
    pass


class LogEntryResponse(LogEntryBase):
    id: int
    is_anomaly: bool = False
    risk_score: float = 0.0
    created_at: datetime

    class Config:
        from_attributes = True


class LogListResponse(BaseModel):
    items: list[LogEntryResponse]
    total: int
    page: int
    page_size: int


class LogStats(BaseModel):
    total_logs: int
    total_anomalies: int
    total_attacks: int
    severity_distribution: dict[str, int]
    protocol_distribution: dict[str, int]
    action_distribution: dict[str, int]
    avg_risk_score: float
