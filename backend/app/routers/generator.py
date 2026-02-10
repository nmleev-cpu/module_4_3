from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.log_generator import generate_logs, generate_session_traffic
from app.services.session_tracker import build_sessions
from app.schemas.generator import GenerateLogsResponse

router = APIRouter(prefix="/api/generator", tags=["generator"])


@router.post("/generate", response_model=GenerateLogsResponse)
def generate(
    count: int = Query(default=10000, ge=1, le=100000, description="Number of log entries to generate"),
    db: Session = Depends(get_db)
):
    """
    Generate simulated network log data.

    Args:
        count: Number of log entries to generate (default: 10000, max: 100000)
        db: Database session (injected)

    Returns:
        JSON response with generation status and count
    """
    generated = generate_logs(db, count)
    return {"message": f"Generated {generated} log entries", "count": generated}


@router.post("/generate-sessions")
def generate_session_data(
    session_count: int = Query(default=200, ge=1, le=5000, description="Number of session templates to generate"),
    db: Session = Depends(get_db)
):
    """
    Generate session-based traffic data with realistic 5-tuple grouping.

    Creates session templates with fixed 5-tuples, then generates multiple logs
    per session to enable proper session state transitions (NEW → ESTABLISHED).

    Args:
        session_count: Number of session templates to generate (default: 200, max: 5000)
        db: Database session (injected)

    Returns:
        JSON response with generation status, log count, and session build results
    """
    # Generate session-based logs
    result = generate_session_traffic(db, session_count)

    # Automatically build sessions from generated logs
    session_result = build_sessions(db)

    return {
        "message": f"Generated {result['logs_created']} logs from {result['session_templates']} session templates",
        "logs_created": result["logs_created"],
        "session_templates": result["session_templates"],
        "sessions_built": session_result["sessions_created"]
    }
