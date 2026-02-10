from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.session_tracker import build_sessions

router = APIRouter(prefix="/api/pipeline", tags=["pipeline"])


@router.post("/run-all")
def run_all(db: Session = Depends(get_db)):
    """Run the full analysis pipeline including session building."""
    # Build sessions as the pipeline step
    result = build_sessions(db)
    return {
        "message": "Pipeline completed successfully",
        "steps": {
            "sessions": result
        }
    }
