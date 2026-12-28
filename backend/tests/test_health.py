def test_health_and_readiness(client):
    assert client.get("/api/v1/health").json() == {"success": True, "data": {"status": "ok"}}
    assert client.get("/api/v1/health/ready").json()["data"]["database"] == "ok"


def test_unknown_route_uses_error_envelope(client):
    response = client.get("/api/v1/nope")
    assert response.status_code == 404
    assert response.json()["success"] is False


def test_cors_allows_only_configured_origin(client):
    def preflight(origin):
        return client.options(
            "/api/v1/health",
            headers={"Origin": origin, "Access-Control-Request-Method": "GET"},
        )

    assert preflight("http://localhost:5173").headers["access-control-allow-origin"]
    assert "access-control-allow-origin" not in preflight("http://evil.test").headers
