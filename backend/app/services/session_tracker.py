"""
Session Tracker Service

Builds and manages firewall sessions from LogEntry records by grouping them
by 5-tuple (src_ip, dst_ip, src_port, dst_port, protocol).
"""

import uuid
from datetime import datetime, timedelta
from collections import defaultdict
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.log_entry import LogEntry
from app.models.firewall_session import FirewallSession


def build_sessions(db: Session) -> dict:
    """
    Rebuild all firewall sessions from log entries.

    Process:
    1. Delete all existing firewall_sessions
    2. Query all LogEntry records ordered by timestamp
    3. Group by 5-tuple (src_ip, dst_ip, src_port, dst_port, protocol)
    4. Create FirewallSession for each group with aggregated data
    5. Bulk insert all sessions
    6. Update session states

    Returns:
        dict: {"sessions_created": int}
    """
    # Step 1: Delete all existing sessions
    db.query(FirewallSession).delete()
    db.commit()

    # Step 2: Query all log entries ordered by timestamp
    log_entries = db.query(LogEntry).order_by(LogEntry.timestamp.asc()).all()

    if not log_entries:
        return {"sessions_created": 0}

    # Step 3: Group by 5-tuple
    session_groups = defaultdict(list)
    for log in log_entries:
        key = (log.src_ip, log.dst_ip, log.src_port, log.dst_port, log.protocol)
        session_groups[key].append(log)

    # Step 4: Create FirewallSession for each group
    sessions_to_insert = []
    for (src_ip, dst_ip, src_port, dst_port, protocol), logs in session_groups.items():
        # Aggregate data
        total_bytes_sent = sum(log.bytes_sent or 0 for log in logs)
        total_bytes_received = sum(log.bytes_received or 0 for log in logs)
        total_packets = sum(log.packets or 0 for log in logs)

        # Time calculations
        first_seen = min(log.timestamp for log in logs)
        last_seen = max(log.timestamp for log in logs)
        duration = (last_seen - first_seen).total_seconds()

        # Log entry count
        log_entry_count = len(logs)

        # Risk score (max of all related logs)
        risk_score = max((log.risk_score or 0.0 for log in logs), default=0.0)

        # Action determination (most strict)
        actions = [log.action for log in logs if log.action]
        if "deny" in actions:
            action = "deny"
        elif "drop" in actions:
            action = "drop"
        else:
            action = "allow"

        # Block status
        is_blocked = action in ("deny", "drop")

        # Block reason (first non-null attack_type if blocked)
        block_reason = None
        if is_blocked:
            for log in logs:
                if log.attack_type:
                    block_reason = log.attack_type
                    break

        # Related log IDs (comma-separated)
        related_log_ids = ",".join(str(log.id) for log in logs)

        # Create session object
        session = FirewallSession(
            session_id=str(uuid.uuid4()),
            src_ip=src_ip,
            dst_ip=dst_ip,
            src_port=src_port,
            dst_port=dst_port,
            protocol=protocol,
            state="NEW",  # Initial state
            action=action,
            first_seen=first_seen,
            last_seen=last_seen,
            duration=duration,
            total_bytes_sent=total_bytes_sent,
            total_bytes_received=total_bytes_received,
            total_packets=total_packets,
            log_entry_count=log_entry_count,
            risk_score=risk_score,
            is_blocked=is_blocked,
            block_reason=block_reason,
            related_log_ids=related_log_ids,
            related_alert_ids=""  # Empty initially
        )
        sessions_to_insert.append(session)

    # Step 5: Bulk insert
    db.bulk_save_objects(sessions_to_insert)
    db.commit()

    # Step 6: Update session states
    update_session_states(db)

    return {"sessions_created": len(sessions_to_insert)}


def update_session_states(db: Session) -> int:
    """
    Update session states based on transition rules.

    State transition rules (in priority order):
    1. INVALID: If majority (>50%) of related logs have is_anomaly=True
    2. CLOSED: If any related log has flags containing "FIN" or "RST"
    3. TIMEOUT: If (now - last_seen) > 300 seconds
    4. ESTABLISHED: If (bytes_sent > 0 AND bytes_received > 0 AND count > 1) OR duration > 5.0

    Returns:
        int: Number of sessions updated
    """
    sessions = db.query(FirewallSession).all()
    updated_count = 0

    if not sessions:
        return 0

    # Batch query all related logs for efficiency
    all_log_ids = set()
    for session in sessions:
        if session.related_log_ids:
            log_ids = [int(lid) for lid in session.related_log_ids.split(",") if lid.strip()]
            all_log_ids.update(log_ids)

    # Query all related logs at once
    logs_dict = {}
    if all_log_ids:
        related_logs = db.query(LogEntry).filter(LogEntry.id.in_(all_log_ids)).all()
        for log in related_logs:
            logs_dict[log.id] = log

    # Process each session
    now = datetime.now()

    for session in sessions:
        new_state = session.state

        # Get related logs for this session
        log_ids = [int(lid) for lid in session.related_log_ids.split(",") if lid.strip()]
        session_logs = [logs_dict[lid] for lid in log_ids if lid in logs_dict]

        if not session_logs:
            continue

        # Rule 1: INVALID - majority of logs have is_anomaly=True
        anomaly_count = sum(1 for log in session_logs if log.is_anomaly)
        if anomaly_count > len(session_logs) / 2:
            new_state = "INVALID"

        # Rule 2: CLOSED - any log has FIN or RST flags
        elif any(log.flags and ("FIN" in log.flags or "RST" in log.flags) for log in session_logs):
            new_state = "CLOSED"

        # Rule 3: TIMEOUT - last_seen > 300 seconds ago
        elif (now - session.last_seen).total_seconds() > 300:
            new_state = "TIMEOUT"

        # Rule 4: ESTABLISHED
        elif (
            (session.total_bytes_sent > 0 and session.total_bytes_received > 0 and session.log_entry_count > 1)
            or session.duration > 5.0
        ):
            new_state = "ESTABLISHED"

        # Update if state changed
        if new_state != session.state:
            session.state = new_state
            session.updated_at = now
            updated_count += 1

    db.commit()
    return updated_count


def get_session_stats(db: Session) -> dict:
    """
    Get comprehensive session statistics using SQLAlchemy aggregate queries.

    Returns:
        dict: Statistics including counts, distributions, and top talkers
    """
    # Total sessions
    total_sessions = db.query(func.count(FirewallSession.id)).scalar() or 0

    # Active sessions (NEW or ESTABLISHED)
    active_sessions = (
        db.query(func.count(FirewallSession.id))
        .filter(FirewallSession.state.in_(["NEW", "ESTABLISHED"]))
        .scalar() or 0
    )

    # Blocked sessions
    blocked_sessions = (
        db.query(func.count(FirewallSession.id))
        .filter(FirewallSession.is_blocked == True)
        .scalar() or 0
    )

    # Average duration
    avg_duration = db.query(func.avg(FirewallSession.duration)).scalar() or 0.0

    # Total bytes (sent + received)
    total_bytes_result = db.query(
        func.sum(FirewallSession.total_bytes_sent + FirewallSession.total_bytes_received)
    ).scalar()
    total_bytes = total_bytes_result or 0

    # State distribution
    state_dist = db.query(
        FirewallSession.state,
        func.count(FirewallSession.id).label("count")
    ).group_by(FirewallSession.state).all()
    state_distribution = {state: count for state, count in state_dist}

    # Protocol distribution
    protocol_dist = db.query(
        FirewallSession.protocol,
        func.count(FirewallSession.id).label("count")
    ).group_by(FirewallSession.protocol).all()
    protocol_distribution = {protocol: count for protocol, count in protocol_dist}

    # Action distribution
    action_dist = db.query(
        FirewallSession.action,
        func.count(FirewallSession.id).label("count")
    ).group_by(FirewallSession.action).all()
    action_distribution = {action: count for action, count in action_dist}

    # Top talkers - get all unique IPs from both src and dst
    # This requires aggregating across both source and destination
    ip_stats = defaultdict(lambda: {"session_count": 0, "total_bytes": 0})

    sessions = db.query(FirewallSession).all()
    for session in sessions:
        session_bytes = session.total_bytes_sent + session.total_bytes_received

        # Count for source IP
        ip_stats[session.src_ip]["session_count"] += 1
        ip_stats[session.src_ip]["total_bytes"] += session_bytes

        # Count for destination IP
        ip_stats[session.dst_ip]["session_count"] += 1
        ip_stats[session.dst_ip]["total_bytes"] += session_bytes

    # Sort by session count and get top 10
    top_talkers = [
        {
            "ip": ip,
            "session_count": stats["session_count"],
            "total_bytes": stats["total_bytes"]
        }
        for ip, stats in sorted(
            ip_stats.items(),
            key=lambda x: x[1]["session_count"],
            reverse=True
        )[:10]
    ]

    return {
        "total_sessions": total_sessions,
        "active_sessions": active_sessions,
        "blocked_sessions": blocked_sessions,
        "avg_duration": float(avg_duration),
        "total_bytes": int(total_bytes),
        "state_distribution": state_distribution,
        "protocol_distribution": protocol_distribution,
        "action_distribution": action_distribution,
        "top_talkers": top_talkers
    }
