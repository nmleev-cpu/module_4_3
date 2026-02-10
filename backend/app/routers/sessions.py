from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.firewall_session import FirewallSession
from app.schemas.session import (
    SessionResponse, SessionListResponse, SessionDetailResponse,
    SessionStats, SessionBuildResponse
)
from app.services.session_tracker import build_sessions, get_session_stats
from app.models.log_entry import LogEntry

router = APIRouter(prefix="/api/sessions", tags=["sessions"])


@router.get("", response_model=SessionListResponse)
def get_sessions(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    state: str | None = None,
    protocol: str | None = None,
    action: str | None = None,
    is_blocked: bool | None = None,
    search: str | None = None,
    db: Session = Depends(get_db)
):
    """Get paginated list of firewall sessions with filtering."""
    query = db.query(FirewallSession)

    # Apply filters
    if state:
        query = query.filter(FirewallSession.state == state)
    if protocol:
        query = query.filter(FirewallSession.protocol == protocol)
    if action:
        query = query.filter(FirewallSession.action == action)
    if is_blocked is not None:
        query = query.filter(FirewallSession.is_blocked == is_blocked)
    if search:
        query = query.filter(
            (FirewallSession.src_ip.contains(search)) |
            (FirewallSession.dst_ip.contains(search))
        )

    # Get total count
    total = query.count()

    # Order by last_seen DESC and paginate
    offset = (page - 1) * page_size
    items = query.order_by(FirewallSession.last_seen.desc()).offset(offset).limit(page_size).all()

    return SessionListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size
    )


@router.get("/stats", response_model=SessionStats)
def get_stats(db: Session = Depends(get_db)):
    """Get session statistics."""
    return get_session_stats(db)


@router.get("/{session_id}", response_model=SessionDetailResponse)
def get_session_detail(
    session_id: str,
    db: Session = Depends(get_db)
):
    """Get detailed information about a specific session."""
    # Find session by session_id
    session = db.query(FirewallSession).filter(FirewallSession.session_id == session_id).first()

    if not session:
        raise HTTPException(status_code=404, detail=f"Session {session_id} not found")

    # Get related logs
    related_logs = []
    if session.related_log_ids:
        log_ids = [int(id_str.strip()) for id_str in session.related_log_ids.split(",") if id_str.strip()]
        logs = db.query(LogEntry).filter(LogEntry.id.in_(log_ids)).all()
        related_logs = [log.__dict__ for log in logs]
        # Remove SQLAlchemy internal state
        for log_dict in related_logs:
            log_dict.pop("_sa_instance_state", None)

    return SessionDetailResponse(
        session=session,
        related_logs=related_logs
    )


@router.post("/build", response_model=SessionBuildResponse)
def build_sessions_endpoint(db: Session = Depends(get_db)):
    """Build sessions from log entries."""
    result = build_sessions(db)
    count = result["sessions_created"]
    return SessionBuildResponse(
        message=f"Built {count} sessions from log entries",
        sessions_created=count
    )
