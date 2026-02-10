from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, Index
from sqlalchemy.sql import func
from app.database import Base


class FirewallSession(Base):
    __tablename__ = "firewall_sessions"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(36), unique=True, index=True, nullable=False)
    src_ip = Column(String(45), index=True, nullable=False)
    dst_ip = Column(String(45), index=True, nullable=False)
    src_port = Column(Integer, nullable=False)
    dst_port = Column(Integer, nullable=False)
    protocol = Column(String(20), index=True, nullable=False)
    state = Column(String(20), default="NEW", index=True, nullable=False)
    action = Column(String(20), default="allow", index=True, nullable=False)
    first_seen = Column(DateTime, nullable=False)
    last_seen = Column(DateTime, nullable=False)
    duration = Column(Float, default=0.0, nullable=False)
    total_bytes_sent = Column(Integer, default=0, nullable=False)
    total_bytes_received = Column(Integer, default=0, nullable=False)
    total_packets = Column(Integer, default=0, nullable=False)
    log_entry_count = Column(Integer, default=0, nullable=False)
    risk_score = Column(Float, default=0.0, nullable=False)
    is_blocked = Column(Boolean, default=False, index=True, nullable=False)
    block_reason = Column(String(200), nullable=True)
    related_log_ids = Column(Text, nullable=True)
    related_alert_ids = Column(Text, nullable=True)
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
