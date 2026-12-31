"""DELETE /api/documents/{id}: a deletion a person can rely on - everything the
document left behind goes, nothing of any other document does."""

import hashlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from src.api import jobs
from src.api.jobs import Job, JobStatus
from src.api.main import app

JOB = "a" * 32
OTHER = "b" * 32


@pytest.fixture
def outputs(tmp_path, monkeypatch):
    monkeypatch.setattr(jobs, "DEFAULT_OUTPUT_ROOT", tmp_path)
    monkeypatch.setattr(jobs, "JOBS_DIR", tmp_path / "jobs")
    monkeypatch.setenv("RAWRS_OCR_CACHE_DIR", str(tmp_path / "cache" / "ocr"))
    for job_id in (JOB, OTHER):
        for name in (
            f"uploads/{job_id}.pdf",
            f"uploads/{job_id}_images/fig.png",
            f"jobs/{job_id}.json",
            f"documents/{job_id}.json",
            f"images/{job_id}/page1.png",
            f"reports/{job_id}.metrics.json",
            f"learning/{job_id}/review.json",
        ):
            path = tmp_path / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(job_id)
        sha = hashlib.sha256(job_id.encode()).hexdigest()
        cached = tmp_path / "cache" / "ocr" / "docling" / sha[:2] / f"{sha}-x-p1.json"
        cached.parent.mkdir(parents=True, exist_ok=True)
        cached.write_text("ocr text")
        jobs._jobs[job_id] = Job(job_id, "paper.pdf", tmp_path / f"uploads/{job_id}.pdf", status=JobStatus.COMPLETE)
    yield tmp_path
    for job_id in (JOB, OTHER):
        jobs._jobs.pop(job_id, None)


def _files(root: Path) -> set:
    return {p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()}


def test_deletes_every_file_of_that_document_and_only_that_document(outputs):
    sha = hashlib.sha256(JOB.encode()).hexdigest()
    expected = {f for f in _files(outputs) if JOB not in f and sha not in f}

    client = TestClient(app)
    assert client.delete(f"/api/documents/{JOB}").status_code == 204
    assert _files(outputs) == expected
    assert client.get(f"/api/documents/{JOB}").status_code == 404
    assert client.get(f"/api/documents/{OTHER}").status_code == 200


def test_refuses_while_processing_and_reports_unknown_documents(outputs):
    jobs._jobs[JOB].status = JobStatus.PROCESSING
    client = TestClient(app)
    assert client.delete(f"/api/documents/{JOB}").status_code == 409
    assert (outputs / f"uploads/{JOB}.pdf").is_file()
    assert client.delete("/api/documents/nope").status_code == 404


def test_a_locked_file_leaves_the_document_listed_so_deletion_can_be_retried(outputs, monkeypatch):
    def locked(self, missing_ok=False):
        raise PermissionError("in use")

    client = TestClient(app)
    with monkeypatch.context() as patch:
        patch.setattr(Path, "unlink", locked)
        assert client.delete(f"/api/documents/{JOB}").status_code == 500
    assert client.get(f"/api/documents/{JOB}").status_code == 200
    assert client.delete(f"/api/documents/{JOB}").status_code == 204


def test_upload_over_the_limit_is_refused(monkeypatch):
    monkeypatch.setenv("RAWRS_MAX_UPLOAD_MB", "0.001")
    response = TestClient(app).post("/api/documents", files={"file": ("big.pdf", b"%PDF" + b"0" * 2000)})
    assert response.status_code == 413
