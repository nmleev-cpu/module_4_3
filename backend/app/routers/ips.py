from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, or_, distinct, case, literal_column, union_all, literal
from typing import Optional

from app.database import get_db
from app.models.log_entry import LogEntry
from app.models.firewall_session import FirewallSession
from app.schemas.ip_profile import IPSummary, IPListResponse, IPDetailProfile
from app.schemas.session import SessionResponse
from app.schemas.log_entry import LogEntryResponse

router = APIRouter(prefix="/api/ips", tags=["ips"])


@router.get("", response_model=IPListResponse)
def get_ip_list(
    sort_by: str = Query("sessions", pattern="^(sessions|bytes|risk)$"),
    is_attacker: Optional[bool] = None,
    protocol: Optional[str] = None,
    limit: int = Query(50, ge=1, le=1000),
    db: Session = Depends(get_db)
):
    """Get list of all unique IPs with aggregated statistics using SQL aggregation."""

    # Build a UNION of src_ip and dst_ip to get all IPs with their log stats
    src_stats = db.query(
        LogEntry.src_ip.label("ip"),
        func.count().label("log_count"),
        func.sum(LogEntry.bytes_sent).label("bytes_sent"),
        func.sum(LogEntry.bytes_received).label("bytes_recv"),
        func.avg(LogEntry.risk_score).label("avg_risk"),
        func.max(LogEntry.risk_score).label("max_risk"),
        func.min(LogEntry.timestamp).label("first_seen"),
        func.max(LogEntry.timestamp).label("last_seen"),
        func.count(LogEntry.attack_type).label("attack_count"),
    ).group_by(LogEntry.src_ip).subquery("src_stats")

    dst_stats = db.query(
        LogEntry.dst_ip.label("ip"),
        func.count().label("log_count"),
        func.sum(LogEntry.bytes_sent).label("bytes_sent"),
        func.sum(LogEntry.bytes_received).label("bytes_recv"),
        func.avg(LogEntry.risk_score).label("avg_risk"),
        func.max(LogEntry.risk_score).label("max_risk"),
        func.min(LogEntry.timestamp).label("first_seen"),
        func.max(LogEntry.timestamp).label("last_seen"),
        func.count(LogEntry.attack_type).label("attack_count"),
    ).group_by(LogEntry.dst_ip).subquery("dst_stats")

    # Get all unique IPs from src stats
    src_ips_set = {row[0] for row in db.query(src_stats.c.ip).all()}
    dst_ips_set = {row[0] for row in db.query(dst_stats.c.ip).all()}
    all_ips = src_ips_set | dst_ips_set

    # Build lookup dicts
    src_lookup = {}
    for row in db.query(src_stats).all():
        src_lookup[row.ip] = row

    dst_lookup = {}
    for row in db.query(dst_stats).all():
        dst_lookup[row.ip] = row

    # Session counts per IP (using SQL)
    src_session_counts = dict(
        db.query(FirewallSession.src_ip, func.count())
        .group_by(FirewallSession.src_ip).all()
    )
    dst_session_counts = dict(
        db.query(FirewallSession.dst_ip, func.count())
        .group_by(FirewallSession.dst_ip).all()
    )

    # Blocked counts per IP
    src_blocked = dict(
        db.query(FirewallSession.src_ip, func.count())
        .filter(FirewallSession.is_blocked == True)
        .group_by(FirewallSession.src_ip).all()
    )
    dst_blocked = dict(
        db.query(FirewallSession.dst_ip, func.count())
        .filter(FirewallSession.is_blocked == True)
        .group_by(FirewallSession.dst_ip).all()
    )

    # Protocol distribution per IP (batch query)
    proto_src = db.query(
        LogEntry.src_ip, LogEntry.protocol, func.count()
    ).group_by(LogEntry.src_ip, LogEntry.protocol).all()

    proto_dst = db.query(
        LogEntry.dst_ip, LogEntry.protocol, func.count()
    ).group_by(LogEntry.dst_ip, LogEntry.protocol).all()

    proto_map: dict[str, dict[str, int]] = {}
    for ip, proto, cnt in proto_src:
        proto_map.setdefault(ip, {})[proto] = proto_map.get(ip, {}).get(proto, 0) + cnt
    for ip, proto, cnt in proto_dst:
        proto_map.setdefault(ip, {})[proto] = proto_map.get(ip, {}).get(proto, 0) + cnt

    # Attack types per IP (batch query)
    attack_src = db.query(
        LogEntry.src_ip, LogEntry.attack_type
    ).filter(LogEntry.attack_type.isnot(None)).distinct().all()

    attack_dst = db.query(
        LogEntry.dst_ip, LogEntry.attack_type
    ).filter(LogEntry.attack_type.isnot(None)).distinct().all()

    attack_map: dict[str, set[str]] = {}
    for ip, atype in attack_src:
        attack_map.setdefault(ip, set()).add(atype)
    for ip, atype in attack_dst:
        attack_map.setdefault(ip, set()).add(atype)

    # Build summaries
    ip_summaries = []
    for ip in all_ips:
        s = src_lookup.get(ip)
        d = dst_lookup.get(ip)

        total_logs = (s.log_count if s else 0) + (d.log_count if d else 0)
        total_bytes_sent = (s.bytes_sent if s else 0) + (d.bytes_sent if d else 0)
        total_bytes_recv = (s.bytes_recv if s else 0) + (d.bytes_recv if d else 0)
        total_sessions = src_session_counts.get(ip, 0) + dst_session_counts.get(ip, 0)
        blocked_count = src_blocked.get(ip, 0) + dst_blocked.get(ip, 0)

        # Risk: weighted average of src and dst
        risk_scores = []
        if s and s.avg_risk is not None:
            risk_scores.append((s.avg_risk, s.log_count))
        if d and d.avg_risk is not None:
            risk_scores.append((d.avg_risk, d.log_count))

        if risk_scores:
            avg_risk = sum(r * c for r, c in risk_scores) / sum(c for _, c in risk_scores)
        else:
            avg_risk = 0.0

        max_risk = max(
            s.max_risk if s and s.max_risk else 0,
            d.max_risk if d and d.max_risk else 0
        )

        protocols = proto_map.get(ip, {})
        attacks = list(attack_map.get(ip, set()))
        is_att = len(attacks) > 0

        first_seen = min(
            x for x in [s.first_seen if s else None, d.first_seen if d else None] if x
        ) if (s or d) else None
        last_seen = max(
            x for x in [s.last_seen if s else None, d.last_seen if d else None] if x
        ) if (s or d) else None

        # Apply filters
        if is_attacker is not None and is_att != is_attacker:
            continue
        if protocol and protocol not in protocols:
            continue

        ip_summaries.append(IPSummary(
            ip=ip,
            total_sessions=total_sessions,
            total_logs=total_logs,
            total_bytes_sent=total_bytes_sent or 0,
            total_bytes_received=total_bytes_recv or 0,
            protocols=protocols,
            avg_risk_score=round(avg_risk, 2),
            max_risk_score=round(max_risk, 2),
            is_attacker=is_att,
            attack_types=attacks,
            blocked_count=blocked_count,
            first_seen=first_seen,
            last_seen=last_seen,
        ))

    # Sort
    if sort_by == "sessions":
        ip_summaries.sort(key=lambda x: x.total_sessions, reverse=True)
    elif sort_by == "bytes":
        ip_summaries.sort(key=lambda x: x.total_bytes_sent + x.total_bytes_received, reverse=True)
    elif sort_by == "risk":
        ip_summaries.sort(key=lambda x: x.max_risk_score, reverse=True)

    total = len(ip_summaries)
    ip_summaries = ip_summaries[:limit]

    return IPListResponse(items=ip_summaries, total=total)


@router.get("/{ip}", response_model=IPDetailProfile)
def get_ip_detail(ip: str, db: Session = Depends(get_db)):
    """Get detailed profile for a specific IP address."""

    # Check if IP exists
    log_count = db.query(func.count()).filter(
        or_(LogEntry.src_ip == ip, LogEntry.dst_ip == ip)
    ).scalar()

    if not log_count:
        raise HTTPException(status_code=404, detail=f"No logs found for IP: {ip}")

    # Get logs for this IP (limit 100 for recent_logs)
    logs = db.query(LogEntry).filter(
        or_(LogEntry.src_ip == ip, LogEntry.dst_ip == ip)
    ).order_by(LogEntry.timestamp.desc()).limit(100).all()

    # Get sessions for this IP
    sessions = db.query(FirewallSession).filter(
        or_(FirewallSession.src_ip == ip, FirewallSession.dst_ip == ip)
    ).all()

    # Compute summary using SQL aggregation
    log_agg = db.query(
        func.count().label("total_logs"),
        func.sum(LogEntry.bytes_sent).label("bytes_sent"),
        func.sum(LogEntry.bytes_received).label("bytes_recv"),
        func.avg(LogEntry.risk_score).label("avg_risk"),
        func.max(LogEntry.risk_score).label("max_risk"),
        func.min(LogEntry.timestamp).label("first_seen"),
        func.max(LogEntry.timestamp).label("last_seen"),
    ).filter(or_(LogEntry.src_ip == ip, LogEntry.dst_ip == ip)).first()

    # Protocol distribution
    proto_rows = db.query(
        LogEntry.protocol, func.count()
    ).filter(
        or_(LogEntry.src_ip == ip, LogEntry.dst_ip == ip)
    ).group_by(LogEntry.protocol).all()
    protocols = {proto: cnt for proto, cnt in proto_rows}

    # Attack types
    attack_rows = db.query(distinct(LogEntry.attack_type)).filter(
        or_(LogEntry.src_ip == ip, LogEntry.dst_ip == ip),
        LogEntry.attack_type.isnot(None)
    ).all()
    attack_types = [row[0] for row in attack_rows]

    # Blocked count
    blocked_count = db.query(func.count()).filter(
        or_(FirewallSession.src_ip == ip, FirewallSession.dst_ip == ip),
        FirewallSession.is_blocked == True
    ).scalar() or 0

    summary = IPSummary(
        ip=ip,
        total_sessions=len(sessions),
        total_logs=log_agg.total_logs or 0,
        total_bytes_sent=log_agg.bytes_sent or 0,
        total_bytes_received=log_agg.bytes_recv or 0,
        protocols=protocols,
        avg_risk_score=round(log_agg.avg_risk or 0, 2),
        max_risk_score=round(log_agg.max_risk or 0, 2),
        is_attacker=len(attack_types) > 0,
        attack_types=attack_types,
        blocked_count=blocked_count,
        first_seen=log_agg.first_seen,
        last_seen=log_agg.last_seen,
    )

    # Session state distribution
    session_state_distribution = {}
    for session in sessions:
        session_state_distribution[session.state] = session_state_distribution.get(session.state, 0) + 1

    # Communication partners
    partners: dict[str, dict] = {}
    for session in sessions:
        partner_ip = session.dst_ip if session.src_ip == ip else session.src_ip
        if partner_ip not in partners:
            partners[partner_ip] = {"ip": partner_ip, "session_count": 0, "total_bytes": 0}
        partners[partner_ip]["session_count"] += 1
        partners[partner_ip]["total_bytes"] += session.total_bytes_sent + session.total_bytes_received

    communication_partners = sorted(
        partners.values(), key=lambda x: x["session_count"], reverse=True
    )[:20]

    # Activity timeline (by hour) - use SQL aggregation
    timeline_rows = db.query(
        func.strftime('%Y-%m-%dT%H:00:00', LogEntry.timestamp).label("hour"),
        func.count().label("logs"),
        func.sum(LogEntry.bytes_sent + LogEntry.bytes_received).label("bytes"),
        func.sum(case((LogEntry.is_anomaly == True, 1), else_=0)).label("anomalies"),
    ).filter(
        or_(LogEntry.src_ip == ip, LogEntry.dst_ip == ip)
    ).group_by("hour").order_by("hour").all()

    activity_timeline = [
        {"hour": row.hour, "logs": row.logs, "bytes": row.bytes or 0, "anomalies": row.anomalies}
        for row in timeline_rows
    ]

    # Recent logs
    recent_logs = [LogEntryResponse.model_validate(log) for log in logs]

    # Session responses
    session_responses = [SessionResponse.model_validate(s) for s in sessions]

    # Threat summary
    attack_log_count = db.query(func.count()).filter(
        or_(LogEntry.src_ip == ip, LogEntry.dst_ip == ip),
        LogEntry.attack_type.isnot(None)
    ).scalar() or 0

    threat_summary = {
        "total_attacks": attack_log_count,
        "attack_types": attack_types,
        "blocked_sessions": blocked_count,
    }

    return IPDetailProfile(
        ip=ip,
        summary=summary,
        sessions=session_responses,
        session_state_distribution=session_state_distribution,
        communication_partners=communication_partners,
        activity_timeline=activity_timeline,
        recent_logs=recent_logs,
        threat_summary=threat_summary,
    )
