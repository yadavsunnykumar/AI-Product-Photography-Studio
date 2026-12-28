from app.models import GeneratedImage, Project, UploadedImage


def summary(client, headers):
    return client.get("/api/v1/dashboard/summary", headers=headers).json()["data"]


def test_requires_authentication(client):
    assert client.get("/api/v1/dashboard/summary").status_code == 401
    assert client.post("/api/v1/projects", json={}).status_code == 401


def test_empty_dashboard(client, make_user):
    data = summary(client, make_user())
    assert data["totals"] == {"projects": 0, "uploaded_images": 0, "generated_images": 0}
    assert data["recent_projects"] == []
    assert data["recent_generations"] == []


def test_counts_are_scoped_to_the_owner(client, db, make_user):
    owner, other = make_user(), make_user("meera@example.com")
    created = client.post(
        "/api/v1/projects", headers=owner, json={"name": " Silk ", "category": "clothing"}
    )
    assert created.status_code == 201
    assert created.json()["data"]["name"] == "Silk"

    project = db.query(Project).one()
    upload = UploadedImage(
        project=project,
        original_filename="saree.jpg",
        storage_url="local://saree.jpg",
        file_type="image/jpeg",
        file_size=1024,
        image_width=800,
        image_height=1200,
    )
    db.add(
        GeneratedImage(
            project=project,
            uploaded_image=upload,
            provider="openai",
            generation_style="studio",
            prompt="p",
        )
    )
    db.commit()

    mine = summary(client, owner)
    assert mine["totals"] == {"projects": 1, "uploaded_images": 1, "generated_images": 1}
    assert mine["recent_generations"][0]["project_name"] == "Silk"
    assert mine["recent_generations"][0]["status"] == "pending"
    assert summary(client, other)["totals"]["projects"] == 0
    assert summary(client, other)["recent_generations"] == []


def test_invalid_category(client, make_user):
    response = client.post(
        "/api/v1/projects", headers=make_user(), json={"name": "x", "category": "toys"}
    )
    assert response.status_code == 422
