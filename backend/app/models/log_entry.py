from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text
from sqlalchemy.sql import func

from app.database import Base


class LogEntry(Base):
    __tablename__ = "log_entries"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime(timezone=True), nullable=False, index=True)
    src_ip = Column(String(45), nullable=False, index=True)  # Support IPv6
    dst_ip = Column(String(45), nullable=False, index=True)
    src_port = Column(Integer, nullable=False)
    dst_port = Column(Integer, nullable=False, index=True)
    protocol = Column(String(20), nullable=False, index=True)
    bytes_sent = Column(Integer, nullable=False)
    bytes_received = Column(Integer, nullable=False)
    packets = Column(Integer, nullable=False)
    duration = Column(Float, nullable=False)
    flags = Column(String(50), nullable=True)
    action = Column(String(20), nullable=False, index=True)
    severity = Column(String(20), nullable=False, index=True)
    is_anomaly = Column(Boolean, default=False, index=True)
    attack_type = Column(String(50), nullable=True, index=True)
    risk_score = Column(Float, default=0.0)
    raw_log = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
