"""Thin typed client for the Adaption REST API (docs.adaptionlabs.ai/api). Never logs or prints the API key."""
import hashlib
from pathlib import Path
from typing import Any

import httpx

from common.settings import AdaptionSettings


class AdaptionError(RuntimeError):
    def __init__(self, method: str, path: str, status: int, body: str) -> None:
        super().__init__(f"{method} {path} -> HTTP {status}: {body[:500]}")
        self.status = status


class AdaptionApi:
    def __init__(self, settings: AdaptionSettings, transport: httpx.BaseTransport | None = None) -> None:
        self._client = httpx.Client(
            base_url=settings.ADAPTION_BASE_URL,
            timeout=settings.ADAPTION_TIMEOUT_SECONDS,
            headers={"Authorization": f"Bearer {settings.ADAPTION_API_KEY}"},
            transport=transport,
        )
        # Presigned upload URLs must not receive our Authorization header.
        self._plain = httpx.Client(timeout=settings.ADAPTION_TIMEOUT_SECONDS, transport=transport)

    def close(self) -> None:
        self._client.close()
        self._plain.close()

    def _call(self, method: str, path: str, **kwargs: Any) -> httpx.Response:
        response = self._client.request(method, path, **kwargs)
        if response.status_code >= 400:
            raise AdaptionError(method, path, response.status_code, response.text)
        return response

    def _json(self, method: str, path: str, **kwargs: Any) -> dict:
        return self._call(method, path, **kwargs).json()

    # Datasets: invent, status, download, evaluation
    def invent(self, name: str, rows: int, dataset_prompt: str, estimate: bool, idempotency_key: str) -> dict:
        body = {"name": name, "rows": rows, "dataset_prompt": dataset_prompt, "estimate": estimate,
                "training_type": "instruction_dataset", "idempotency_key": idempotency_key}
        return self._json("POST", "/datasets/invent", json=body)

    def get_dataset(self, dataset_id: str) -> dict:
        return self._json("GET", f"/datasets/{dataset_id}")

    def download_dataset(self, dataset_id: str, file_format: str) -> str:
        return self._call("GET", f"/datasets/{dataset_id}/download", params={"fileFormat": file_format}).text

    def get_evaluation(self, dataset_id: str) -> dict:
        return self._json("GET", f"/datasets/{dataset_id}/evaluation")

    # Raw upload: create -> PUT presigned -> complete
    def upload_raw_jsonl(self, name: str, path: Path, prompt_column: str, completion_column: str) -> str:
        source = {"name": f"{name}.jsonl", "file_format": "jsonl", "processing_mode": "raw",
                  "column_mapping": {"prompt": prompt_column, "completion": completion_column}}
        created = self._json("POST", "/datasets", json={"source": source})
        instructions = created.get("upload_instructions") or {}
        if "url" not in instructions:
            raise AdaptionError("POST", "/datasets", 200, f"no upload_instructions in response: {created}")
        data = path.read_bytes()
        put = self._plain.request(instructions.get("method", "PUT"), instructions["url"], content=data)
        if put.status_code >= 400:
            raise AdaptionError("PUT", "<presigned upload>", put.status_code, put.text)
        dataset_id = created["dataset_id"]
        self._json("POST", f"/datasets/{dataset_id}/upload/complete",
                   json={"file_size_bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()})
        return dataset_id

    # AutoScientist
    def list_models(self) -> list[dict]:
        return self._json("GET", "/autoscientist/models")["models"]

    def create_run(self, body: dict) -> dict:
        return self._json("POST", "/autoscientist", json=body)

    def get_run(self, experiment_id: str) -> dict:
        return self._json("GET", f"/autoscientist/{experiment_id}")

    def cancel_run(self, experiment_id: str) -> dict:
        return self._json("POST", f"/autoscientist/{experiment_id}/cancel")

    def download_run(self, experiment_id: str, target: Path) -> Path:
        target.parent.mkdir(parents=True, exist_ok=True)
        path = f"/autoscientist/{experiment_id}/download"
        with self._client.stream("GET", path, timeout=None) as response:
            if response.status_code >= 400:
                raise AdaptionError("GET", path, response.status_code, response.read().decode(errors="replace"))
            with target.open("wb") as fh:
                for chunk in response.iter_bytes():
                    fh.write(chunk)
        return target
