import io

import pytest
from PIL import Image

from app.core.config import get_settings
from app.models import UploadedImage


def image_bytes(fmt="JPEG", size=(40, 60), **save) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, "maroon").save(buffer, fmt, **save)
    return buffer.getvalue()


@pytest.fixture
def owner(client, make_user):
    headers = make_user()
    project = client.post(
        "/api/v1/projects", headers=headers, json={"name": "Sarees", "category": "clothing"}
    ).json()["data"]
    return headers, project["id"]


def upload(client, headers, project_id, data, name="saree.jpg", mime="image/jpeg"):
    return client.post(
        "/api/v1/uploads",
        headers=headers,
        data={"project_id": project_id},
        files={"file": (name, data, mime)},
    )


def stored_files():
    return [p for p in get_settings().storage_dir.rglob("*") if p.is_file()]


@pytest.fixture(autouse=True)
def empty_storage():
    for path in stored_files():
        path.unlink()


@pytest.mark.parametrize(
    ("fmt", "name", "mime"),
    [
        ("JPEG", "a.jpg", "image/jpeg"),
        ("JPEG", "a.JPEG", "image/jpeg"),
        ("PNG", "a.png", "image/png"),
        ("WEBP", "a.webp", "image/webp"),
    ],
)
def test_upload_round_trip(client, owner, fmt, name, mime):
    headers, project_id = owner
    data = image_bytes(fmt)
    response = upload(client, headers, project_id, data, name, mime)
    assert response.status_code == 201, response.text
    image = response.json()["data"]
    assert (image["file_type"], image["image_width"], image["image_height"]) == (mime, 40, 60)
    assert image["file_size"] == len(data)
    assert "storage_url" not in image
    url = f"/api/v1/uploads/{image['id']}"
    assert client.get(url, headers=headers).json()["data"] == image
    content = client.get(f"{url}/content", headers=headers)
    assert content.content == data  # originals are stored byte for byte
    assert content.headers["content-type"] == mime
    detail = client.get(f"/api/v1/projects/{project_id}", headers=headers).json()["data"]
    assert [i["id"] for i in detail["uploaded_images"]] == [image["id"]]


def test_phone_rotation_is_reflected_in_dimensions(client, owner):
    exif = Image.Exif()
    exif[0x0112] = 6
    image = upload(client, *owner, image_bytes(exif=exif)).json()["data"]
    assert (image["image_width"], image["image_height"]) == (60, 40)


@pytest.mark.parametrize(
    ("data", "name"),
    [
        (b"", "empty.jpg"),
        (b"not an image", "fake.jpg"),
        (image_bytes()[:200], "truncated.jpg"),
        (image_bytes("GIF"), "disguised.png"),
        (image_bytes(), "wrong.gif"),
    ],
)
def test_rejects_invalid_files(client, owner, data, name):
    response = upload(client, *owner, data, name)
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_image"
    assert stored_files() == []


@pytest.mark.parametrize("megabytes", [1.5, 3])  # over the file limit, over the body limit
def test_rejects_large_files(client, owner, megabytes):
    response = upload(client, *owner, b"x" * int(megabytes * 1024 * 1024))
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "file_too_large"
    assert stored_files() == []


def test_body_limit_applies_without_content_length(client, owner):
    headers, _ = owner

    def chunks():
        yield b'--b\r\nContent-Disposition: form-data; name="file"; filename="a.jpg"\r\n\r\n'
        for _ in range(48):
            yield b"x" * 65536

    response = client.post(
        "/api/v1/uploads",
        headers={**headers, "Content-Type": "multipart/form-data; boundary=b"},
        content=chunks(),
    )
    assert response.status_code == 413


def test_rejects_too_many_pixels(client, owner, monkeypatch):
    monkeypatch.setattr(get_settings(), "max_image_pixels", 1000)
    assert upload(client, *owner, image_bytes()).status_code == 422


def test_filename_cannot_choose_the_storage_path(client, owner):
    image = upload(client, *owner, image_bytes(), "../../../etc/evil.jpg").json()["data"]
    assert image["original_filename"] == "evil.jpg"
    [path] = stored_files()
    assert path.is_relative_to(get_settings().storage_dir)
    assert "evil" not in path.name


def test_other_users_cannot_touch_images(client, owner, make_user):
    headers, project_id = owner
    image_id = upload(client, headers, project_id, image_bytes()).json()["data"]["id"]
    other = make_user("meera@example.com")
    url = f"/api/v1/uploads/{image_id}"
    assert client.get(url, headers=other).status_code == 404
    assert client.get(f"{url}/content", headers=other).status_code == 404
    assert client.delete(url, headers=other).status_code == 404
    assert client.get(f"/api/v1/projects/{project_id}", headers=other).status_code == 404
    assert upload(client, other, project_id, image_bytes()).status_code == 404
    assert client.get(f"{url}/content").status_code == 401
    assert len(stored_files()) == 1


def test_delete_removes_row_and_file(client, db, owner):
    headers, project_id = owner
    image_id = upload(client, headers, project_id, image_bytes()).json()["data"]["id"]
    assert client.delete(f"/api/v1/uploads/{image_id}", headers=headers).status_code == 200
    assert db.query(UploadedImage).count() == 0
    assert stored_files() == []
    assert client.get(f"/api/v1/uploads/{image_id}", headers=headers).status_code == 404
