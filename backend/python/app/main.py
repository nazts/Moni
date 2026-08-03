from uuid import uuid4

from fastapi import FastAPI, Header, HTTPException, status
from pydantic import BaseModel
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    worker_api_key: str = "dev-worker-key"


settings = Settings()
app = FastAPI(title="moni-python-worker", version="0.1.0")


class JobAccepted(BaseModel):
    job_id: str
    status: str
    kind: str


class NotificationJobRequest(BaseModel):
    profile_id: str | None = None
    audience: str = "all"


class ReplayQueueRequest(BaseModel):
    limit: int = 100


class AnalyticsRebuildRequest(BaseModel):
    month: str | None = None


def require_worker_key(x_worker_key: str | None) -> None:
    if x_worker_key != settings.worker_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid worker key",
        )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "moni-python-worker"}


@app.post("/v1/jobs/push-notifications", response_model=JobAccepted, status_code=status.HTTP_202_ACCEPTED)
def queue_push_notifications(
    payload: NotificationJobRequest,
    x_worker_key: str | None = Header(default=None),
) -> JobAccepted:
    require_worker_key(x_worker_key)
    return JobAccepted(job_id=str(uuid4()), status="queued", kind=f"push-notifications:{payload.audience}")


@app.post("/v1/jobs/analytics/rebuild", response_model=JobAccepted, status_code=status.HTTP_202_ACCEPTED)
def queue_analytics_rebuild(
    payload: AnalyticsRebuildRequest,
    x_worker_key: str | None = Header(default=None),
) -> JobAccepted:
    require_worker_key(x_worker_key)
    kind = f"analytics-rebuild:{payload.month or 'all'}"
    return JobAccepted(job_id=str(uuid4()), status="queued", kind=kind)


@app.post("/v1/jobs/offline-queue/replay", response_model=JobAccepted, status_code=status.HTTP_202_ACCEPTED)
def replay_offline_queue(
    payload: ReplayQueueRequest,
    x_worker_key: str | None = Header(default=None),
) -> JobAccepted:
    require_worker_key(x_worker_key)
    return JobAccepted(job_id=str(uuid4()), status="queued", kind=f"offline-queue-replay:{payload.limit}")
