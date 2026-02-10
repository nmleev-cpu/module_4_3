from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, case, desc
from datetime import datetime, timedelta
from app.database import get_db
from app.models.log_entry import LogEntry
from app.models.firewall_session import FirewallSession

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

@router.get("")
def get_dashboard(db: Session = Depends(get_db)):
    """Combined dashboard stats for real-time display."""
    now = datetime.now()

    # --- Log Stats ---
    total_logs = db.query(func.count(LogEntry.id)).scalar() or 0
    total_anomalies = db.query(func.count(LogEntry.id)).filter(LogEntry.is_anomaly == True).scalar() or 0
    total_attacks = db.query(func.count(LogEntry.id)).filter(LogEntry.attack_type.isnot(None)).scalar() or 0
    avg_risk = db.query(func.avg(LogEntry.risk_score)).scalar() or 0.0

    # Severity distribution
    severity_rows = db.query(LogEntry.severity, func.count(LogEntry.id)).group_by(LogEntry.severity).all()
    severity_distribution = {s: c for s, c in severity_rows}

    # Protocol distribution (from logs)
    proto_rows = db.query(LogEntry.protocol, func.count(LogEntry.id)).group_by(LogEntry.protocol).all()
    protocol_distribution = {p: c for p, c in proto_rows}

    # Action distribution (from logs)
    action_rows = db.query(LogEntry.action, func.count(LogEntry.id)).group_by(LogEntry.action).all()
    action_distribution = {a: c for a, c in action_rows}

    # Attack type distribution (non-null only)
    attack_rows = db.query(LogEntry.attack_type, func.count(LogEntry.id)).filter(LogEntry.attack_type.isnot(None)).group_by(LogEntry.attack_type).all()
    attack_distribution = {a: c for a, c in attack_rows}

    # --- Session Stats ---
    total_sessions = db.query(func.count(FirewallSession.id)).scalar() or 0
    active_sessions = db.query(func.count(FirewallSession.id)).filter(FirewallSession.state.in_(["NEW", "ESTABLISHED"])).scalar() or 0
    blocked_sessions = db.query(func.count(FirewallSession.id)).filter(FirewallSession.is_blocked == True).scalar() or 0
    avg_duration = db.query(func.avg(FirewallSession.duration)).scalar() or 0.0
    total_bytes = db.query(func.sum(FirewallSession.total_bytes_sent + FirewallSession.total_bytes_received)).scalar() or 0

    # Session state distribution
    state_rows = db.query(FirewallSession.state, func.count(FirewallSession.id)).group_by(FirewallSession.state).all()
    state_distribution = {s: c for s, c in state_rows}

    # --- Traffic Timeline (last 24 hours, hourly buckets) ---
    # We'll create 24 hourly buckets from logs
    timeline = []
    for i in range(24, 0, -1):
        bucket_start = now - timedelta(hours=i)
        bucket_end = now - timedelta(hours=i-1)

        bucket_logs = db.query(func.count(LogEntry.id)).filter(
            LogEntry.timestamp >= bucket_start,
            LogEntry.timestamp < bucket_end
        ).scalar() or 0

        bucket_bytes = db.query(func.sum(LogEntry.bytes_sent + LogEntry.bytes_received)).filter(
            LogEntry.timestamp >= bucket_start,
            LogEntry.timestamp < bucket_end
        ).scalar() or 0

        bucket_anomalies = db.query(func.count(LogEntry.id)).filter(
            LogEntry.timestamp >= bucket_start,
            LogEntry.timestamp < bucket_end,
            LogEntry.is_anomaly == True
        ).scalar() or 0

        timeline.append({
            "hour": bucket_start.strftime("%H:%M"),
            "logs": bucket_logs,
            "bytes": int(bucket_bytes),
            "anomalies": bucket_anomalies,
        })

    # --- Top Source IPs by traffic ---
    top_src = db.query(
        LogEntry.src_ip,
        func.count(LogEntry.id).label("count"),
        func.sum(LogEntry.bytes_sent).label("bytes")
    ).group_by(LogEntry.src_ip).order_by(desc("count")).limit(10).all()

    top_sources = [{"ip": ip, "count": c, "bytes": int(b or 0)} for ip, c, b in top_src]

    # --- Recent Anomalies (last 10) ---
    recent_anomalies = db.query(LogEntry).filter(
        LogEntry.is_anomaly == True
    ).order_by(LogEntry.timestamp.desc()).limit(10).all()

    recent_anomaly_list = []
    for log in recent_anomalies:
        recent_anomaly_list.append({
            "id": log.id,
            "timestamp": log.timestamp.isoformat() if log.timestamp else None,
            "src_ip": log.src_ip,
            "dst_ip": log.dst_ip,
            "protocol": log.protocol,
            "risk_score": log.risk_score,
            "attack_type": log.attack_type,
            "severity": log.severity,
        })

    return {
        "timestamp": now.isoformat(),
        "logs": {
            "total": total_logs,
            "anomalies": total_anomalies,
            "attacks": total_attacks,
            "avg_risk": round(float(avg_risk), 2),
            "severity_distribution": severity_distribution,
            "protocol_distribution": protocol_distribution,
            "action_distribution": action_distribution,
            "attack_distribution": attack_distribution,
        },
        "sessions": {
            "total": total_sessions,
            "active": active_sessions,
            "blocked": blocked_sessions,
            "avg_duration": round(float(avg_duration), 2),
            "total_bytes": int(total_bytes),
            "state_distribution": state_distribution,
        },
        "traffic_timeline": timeline,
        "top_sources": top_sources,
        "recent_anomalies": recent_anomaly_list,
    }
