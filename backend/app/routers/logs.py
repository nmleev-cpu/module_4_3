from fastapi import APIRouter, Depends, Query, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, case
from app.database import get_db
from app.models.log_entry import LogEntry
from app.schemas.log_entry import LogEntryResponse, LogListResponse, LogStats
from app.services.log_parser import parse_csv, parse_json

router = APIRouter(prefix="/api/logs", tags=["logs"])


@router.get("", response_model=LogListResponse)
def get_logs(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    severity: str | None = None,
    protocol: str | None = None,
    action: str | None = None,
    is_anomaly: bool | None = None,
    attack_type: str | None = None,
    search: str | None = None,
    db: Session = Depends(get_db),
):
    """Get paginated log entries with optional filters."""
    query = db.query(LogEntry)

    if severity:
        query = query.filter(LogEntry.severity == severity)
    if protocol:
        query = query.filter(LogEntry.protocol == protocol)
    if action:
        query = query.filter(LogEntry.action == action)
    if is_anomaly is not None:
        query = query.filter(LogEntry.is_anomaly == is_anomaly)
    if attack_type:
        query = query.filter(LogEntry.attack_type == attack_type)
    if search:
        query = query.filter(
            (LogEntry.src_ip.contains(search)) | (LogEntry.dst_ip.contains(search))
        )

    total = query.count()
    items = (
        query.order_by(LogEntry.timestamp.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return LogListResponse(items=items, total=total, page=page, page_size=page_size)


@router.get("/stats/summary", response_model=LogStats)
def get_log_stats(db: Session = Depends(get_db)):
    """Get summary statistics of all logs."""
    total_logs = db.query(func.count(LogEntry.id)).scalar() or 0
    total_anomalies = (
        db.query(func.count(LogEntry.id)).filter(LogEntry.is_anomaly == True).scalar()
        or 0
    )
    total_attacks = (
        db.query(func.count(LogEntry.id))
        .filter(LogEntry.attack_type.isnot(None))
        .scalar()
        or 0
    )

    # Severity distribution
    severity_results = (
        db.query(LogEntry.severity, func.count(LogEntry.id))
        .group_by(LogEntry.severity)
        .all()
    )
    severity_distribution = {sev: count for sev, count in severity_results}

    # Protocol distribution
    protocol_results = (
        db.query(LogEntry.protocol, func.count(LogEntry.id))
        .group_by(LogEntry.protocol)
        .all()
    )
    protocol_distribution = {proto: count for proto, count in protocol_results}

    # Action distribution
    action_results = (
        db.query(LogEntry.action, func.count(LogEntry.id))
        .group_by(LogEntry.action)
        .all()
    )
    action_distribution = {act: count for act, count in action_results}

    # Average risk score
    avg_risk_score = db.query(func.avg(LogEntry.risk_score)).scalar() or 0.0

    return LogStats(
        total_logs=total_logs,
        total_anomalies=total_anomalies,
        total_attacks=total_attacks,
        severity_distribution=severity_distribution,
        protocol_distribution=protocol_distribution,
        action_distribution=action_distribution,
        avg_risk_score=float(avg_risk_score),
    )


@router.get("/{log_id}", response_model=LogEntryResponse)
def get_log(log_id: int, db: Session = Depends(get_db)):
    """Get a single log entry by ID."""
    log = db.query(LogEntry).filter(LogEntry.id == log_id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Log entry not found")
    return log


@router.post("/upload")
async def upload_logs(file: UploadFile = File(...), db: Session = Depends(get_db)):
    """Upload CSV or JSON log file."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")

    try:
        content = (await file.read()).decode("utf-8")
    except UnicodeDecodeError:
        raise HTTPException(
            status_code=400, detail="File must be a valid UTF-8 encoded text file"
        )

    try:
        if file.filename.endswith(".csv"):
            count = parse_csv(content, db)
        elif file.filename.endswith(".json"):
            count = parse_json(content, db)
        else:
            raise HTTPException(
                status_code=400, detail="Only CSV and JSON files are supported"
            )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error processing file: {str(e)}"
        )

    return {"message": f"Uploaded {count} log entries", "count": count}
