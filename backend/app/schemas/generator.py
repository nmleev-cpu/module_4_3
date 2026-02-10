from pydantic import BaseModel, Field


class GenerateLogsRequest(BaseModel):
    count: int = Field(default=10000, ge=1, le=100000, description="Number of log entries to generate")


class GenerateLogsResponse(BaseModel):
    message: str = Field(..., description="Status message")
    count: int = Field(..., description="Number of generated log entries")
