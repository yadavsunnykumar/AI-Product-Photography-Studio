import base64
import io
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import httpx2
import openai
import pytest
from PIL import Image

from app.ai.image_processing import prepare_reference
from app.ai.options import AspectRatio, Style
from app.ai.prompts import PromptInput, build_prompt, scene_options
from app.ai.providers import get_provider
from app.ai.providers.base import Capabilities, GenerationRequest, ProviderError, ProviderResult
from app.ai.providers.openai_provider import OpenAIImageProvider
from app.core.config import get_settings
from app.main import app
from app.models import GeneratedImage


def png(size=(32, 40), fmt="PNG", **save) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, "navy").save(buffer, fmt, **save)
    return buffer.getvalue()


class FakeProvider:
    name, model = "fake", "fake-1"
    capabilities = Capabilities(reference_image=True, masking=False, max_outputs=4)

    def __init__(self):
        self.requests: list[GenerationRequest] = []
        self.error: str | None = None
        self.images: list[bytes] | None = None

    def generate(self, request):
        self.requests.append(request)
        if self.error:
            raise ProviderError(self.error)
        images = self.images if self.images is not None else [png()] * request.count
        return ProviderResult(images=images, model=self.model)


@pytest.fixture
def provider():
    fake = FakeProvider()
    app.dependency_overrides[get_provider] = lambda: fake
    yield fake
    app.dependency_overrides.clear()


@pytest.fixture
def source(client, make_user):
    headers = make_user()
    project = client.post(
        "/api/v1/projects", headers=headers, json={"name": "S", "category": "clothing"}
    ).json()["data"]
    image = client.post(
        "/api/v1/uploads",
        headers=headers,
        data={"project_id": project["id"]},
        files={"file": ("a.jpg", png(fmt="JPEG"), "image/jpeg")},
    ).json()["data"]
    return headers, project["id"], image["id"]


def generate(client, headers, image_id, **extra):
    body = {"uploaded_image_id": image_id, "style": "studio", **extra}
    return client.post("/api/v1/generation", headers=headers, json=body)


def listing(client, headers, project_id):
    url = f"/api/v1/generation/project/{project_id}"
    return client.get(url, headers=headers).json()["data"]


def stored(prefix):
    root = get_settings().storage_dir / prefix
    return [p for p in root.rglob("*") if p.is_file()]


def test_generates_variations_and_serves_them(client, provider, source):
    headers, project_id, image_id = source
    response = generate(client, headers, image_id, variations=2, product_type="saree")
    assert response.status_code == 202, response.text
    assert [g["status"] for g in response.json()["data"]] == ["pending", "pending"]
    assert "prompt" not in response.json()["data"][0]

    done = listing(client, headers, project_id)  # TestClient runs background tasks first
    assert [g["status"] for g in done] == ["completed", "completed"]
    assert (done[0]["image_width"], done[0]["image_height"]) == (32, 40)
    assert done[0]["settings"] == {"aspect_ratio": "4:5", "product_type": "saree"}
    first, second = provider.requests
    assert first.count == second.count == 1 and "saree" in first.prompt
    assert first.prompt != second.prompt  # each variation gets its own scene
    content = client.get(f"/api/v1/generation/{done[0]['id']}/content", headers=headers)
    assert content.content == png()
    summary = client.get("/api/v1/dashboard/summary", headers=headers).json()["data"]
    assert summary["totals"]["generated_images"] == 2


def test_failure_then_retry(client, provider, source):
    headers, project_id, image_id = source
    provider.error = "The image service is busy."
    generation_id = generate(client, headers, image_id).json()["data"][0]["id"]
    [failed] = listing(client, headers, project_id)
    assert (failed["status"], failed["error_message"]) == ("failed", "The image service is busy.")

    provider.error = None
    url = f"/api/v1/generation/{generation_id}/retry"
    assert client.post(url, headers=headers).status_code == 202
    assert listing(client, headers, project_id)[0]["status"] == "completed"
    assert provider.requests[1].prompt == provider.requests[0].prompt
    assert client.post(url, headers=headers).status_code == 409  # completed: no second charge
    assert len(provider.requests) == 2


def test_damaged_or_missing_output_fails(client, provider, source):
    headers, project_id, image_id = source
    provider.images = [b"garbage"]
    generate(client, headers, image_id, variations=2)
    rows = listing(client, headers, project_id)
    assert {g["status"] for g in rows} == {"failed"}
    assert {g["error_message"] for g in rows} == {"The image service returned a damaged image."}
    assert stored("generated") == [] or all(p.stat().st_size for p in stored("generated"))


def test_stale_jobs_are_expired(client, db, provider, source):
    headers, project_id, image_id = source
    generate(client, headers, image_id)
    db.query(GeneratedImage).update(
        {"status": "processing", "updated_at": datetime.now(UTC) - timedelta(hours=1)}
    )
    db.commit()
    [row] = listing(client, headers, project_id)
    assert (row["status"], row["error_message"]) == (
        "failed",
        "Generation was interrupted. Try again.",
    )


def test_limits_concurrent_jobs(client, db, provider, source):
    headers, _, image_id = source
    generate(client, headers, image_id, variations=4)
    db.query(GeneratedImage).update({"status": "processing"})
    db.commit()
    assert generate(client, headers, image_id).status_code == 409
    assert len(provider.requests) == 4


def test_authorisation_and_validation(client, provider, source, make_user):
    headers, project_id, image_id = source
    generation_id = generate(client, headers, image_id).json()["data"][0]["id"]
    other = make_user("meera@example.com")
    url = f"/api/v1/generation/{generation_id}"
    assert client.get(url, headers=other).status_code == 404
    assert client.get(f"{url}/content", headers=other).status_code == 404
    assert client.post(f"{url}/retry", headers=other).status_code == 404
    assert client.get(f"/api/v1/generation/project/{project_id}", headers=other).status_code == 404
    assert generate(client, other, image_id).status_code == 404
    assert client.get(url).status_code == 401
    assert generate(client, headers, image_id, variations=9).status_code == 422
    assert generate(client, headers, image_id, style="cartoon").status_code == 422
    assert generate(client, headers, image_id, product_type="ring").status_code == 400
    assert len(provider.requests) == 1


def test_deleting_the_source_removes_generated_files(client, provider, source):
    headers, project_id, image_id = source
    before = len(stored("generated"))
    generate(client, headers, image_id)
    assert len(stored("generated")) == before + 1
    client.delete(f"/api/v1/uploads/{image_id}", headers=headers)
    assert len(stored("generated")) == before
    assert listing(client, headers, project_id) == []


def test_without_api_key(client, source, monkeypatch):
    headers, _, image_id = source
    monkeypatch.setattr(get_settings(), "openai_api_key", None)
    response = generate(client, headers, image_id)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "provider_not_configured"


@pytest.mark.parametrize("category", ["clothing", "jewellery", "accessories"])
def test_prompts_demand_preservation(category):
    prompt = build_prompt(PromptInput(category, Style.MODEL, "1:1"))
    assert "Preserve" in prompt and "model" in prompt


def test_white_background_ignores_model_and_backdrop():
    prompt = build_prompt(
        PromptInput(
            "clothing", Style.WHITE_BACKGROUND, "1:1", background="beach", pose="walking"
        )
    )
    assert "beach" not in prompt and "walking" not in prompt and "without any person" in prompt


def test_reference_is_upright_small_and_without_metadata():
    exif = Image.Exif()
    exif[0x0112] = 6
    exif[0x010F] = "PhoneMaker"
    out = prepare_reference(png((3000, 2000), "JPEG", exif=exif))
    image = Image.open(io.BytesIO(out))
    assert image.size == (1365, 2048)
    assert not image.getexif() and b"PhoneMaker" not in out


def openai_provider(outcome):
    calls = []

    def edit(**kwargs):
        calls.append(kwargs)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    client = SimpleNamespace(images=SimpleNamespace(edit=edit))
    return OpenAIImageProvider(client, "gpt-image-2.6-sunburst", "high"), calls


REQUEST = GenerationRequest(png(), "prompt", AspectRatio.STORY, count=2, user_ref="abc")


def test_openai_adapter_request_and_response():
    item = SimpleNamespace(b64_json=base64.b64encode(b"img").decode())
    adapter, calls = openai_provider(SimpleNamespace(data=[item]))
    assert adapter.generate(REQUEST).images == [b"img"]
    assert calls[0]["size"] == "864x1536"
    assert (calls[0]["n"], calls[0]["quality"]) == (2, "high")
    assert calls[0]["image"][2] == "image/png"


@pytest.mark.parametrize(
    ("error", "status", "code", "expected"),
    [
        (openai.AuthenticationError, 401, "invalid_api_key", "API key"),
        (openai.RateLimitError, 429, "insufficient_quota", "no remaining credit"),
        (openai.BadRequestError, 400, "moderation_blocked", "safety system"),
        (openai.InternalServerError, 500, None, "had an error"),
    ],
)
def test_openai_errors_become_safe_messages(error, status, code, expected):
    response = httpx2.Response(status, request=httpx2.Request("POST", "http://test"))
    adapter, _ = openai_provider(error("secret detail", response=response, body={"code": code}))
    with pytest.raises(ProviderError) as caught:
        adapter.generate(REQUEST)
    assert expected in caught.value.message and "secret" not in caught.value.message


@pytest.mark.parametrize("category", ["clothing", "jewellery", "accessories"])
def test_scenes_are_offered_except_on_white(category):
    for style in Style:
        options = scene_options(style, category, uses_model=False)
        assert (options == []) == (style == Style.WHITE_BACKGROUND)
        assert not options or len(options) >= 4  # enough for the most variations


def test_download_needs_approval(client, provider, source, make_user):
    headers, _, image_id = source
    url = f"/api/v1/generation/{generate(client, headers, image_id).json()['data'][0]['id']}"
    assert client.get(f"{url}/download", headers=headers).status_code == 409

    other = make_user("meera@example.com")
    assert client.post(f"{url}/approval", headers=other).status_code == 404
    assert client.post(f"{url}/approval", headers=headers).json()["data"]["approved_at"]
    assert client.get(f"{url}/download", headers=other).status_code == 404

    png_file = client.get(f"{url}/download", headers=headers)
    assert png_file.content == png() and ".png" in png_file.headers["content-disposition"]
    jpg = client.get(f"{url}/download?format=jpg", headers=headers)
    assert jpg.headers["content-type"] == "image/jpeg" and jpg.content[:2] == b"\xff\xd8"
    assert client.get(f"{url}/download?format=gif", headers=headers).status_code == 422

    assert client.delete(f"{url}/approval", headers=headers).json()["data"]["approved_at"] is None
    assert client.get(f"{url}/download", headers=headers).status_code == 409


def test_failed_images_cannot_be_approved(client, provider, source):
    headers, _, image_id = source
    provider.error = "no"
    generation_id = generate(client, headers, image_id).json()["data"][0]["id"]
    response = client.post(f"/api/v1/generation/{generation_id}/approval", headers=headers)
    assert response.status_code == 409


def test_project_list_edit_and_delete(client, provider, source, make_user):
    headers, project_id, image_id = source
    generate(client, headers, image_id)
    url = f"/api/v1/projects/{project_id}"
    other = make_user("meera@example.com")

    page = client.get("/api/v1/projects", headers=headers).json()["data"]
    assert page["total"] == 1
    assert (page["items"][0]["image_count"], page["items"][0]["generated_count"]) == (1, 1)
    assert client.get("/api/v1/projects", headers=other).json()["data"]["total"] == 0
    assert client.get("/api/v1/projects?search=%25", headers=headers).json()["data"]["total"] == 0

    assert client.patch(url, headers=other, json={"name": "x"}).status_code == 404
    renamed = client.patch(url, headers=headers, json={"name": "New name"})
    assert renamed.json()["data"]["name"] == "New name"

    uploads_before, generated_before = len(stored("uploads")), len(stored("generated"))
    assert client.delete(url, headers=other).status_code == 404
    assert client.delete(url, headers=headers).status_code == 204
    assert len(stored("uploads")) == uploads_before - 1
    assert len(stored("generated")) == generated_before - 1
    assert client.get(url, headers=headers).status_code == 404


def test_gallery_filters_and_delete(client, db, provider, source, make_user):
    headers, project_id, image_id = source
    generation_id = generate(client, headers, image_id).json()["data"][0]["id"]
    provider.error = "no"
    generate(client, headers, image_id, style="luxury")

    def gallery(query="", who=headers):
        return client.get(f"/api/v1/gallery{query}", headers=who).json()["data"]

    assert gallery()["total"] == 2
    assert gallery()["items"][0]["project_name"] == "S"
    assert gallery("?show=failed")["total"] == 1
    assert gallery("?show=approved")["total"] == 0
    assert gallery("?style=studio")["items"][0]["id"] == generation_id
    assert gallery("?limit=1&offset=1")["total"] == 2
    other = make_user("meera@example.com")
    assert gallery(who=other)["total"] == 0
    assert gallery(f"?project_id={project_id}", who=other)["total"] == 0

    url = f"/api/v1/generation/{generation_id}"
    files = len(stored("generated"))
    assert client.delete(url, headers=other).status_code == 404
    db.query(GeneratedImage).update({"status": "processing"})
    db.commit()
    assert client.delete(url, headers=headers).status_code == 409
    db.query(GeneratedImage).update({"status": "completed"})
    db.commit()
    assert client.delete(url, headers=headers).status_code == 204
    assert len(stored("generated")) == files - 1
    assert gallery()["total"] == 1
