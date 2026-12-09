def test_up(client):
    assert client.get("/up").json() == {"status": "ok"}


def test_options_lists_every_category(client):
    body = client.get("/api/v1/options").json()
    assert "Major bank" in body["client_types"]
    assert body["regions"] == ["Metro", "Regional", "Remote"]


def test_model_info_reports_metrics_and_segments(client):
    body = client.get("/api/v1/model").json()
    assert body["metrics"]["auc"] > 0.7
    assert len(body["segments"]) == 15
    assert "log_price_ratio" in body["features"]


def test_recommendation_returns_a_price_and_a_curve(client, quote):
    response = client.post("/api/v1/recommendations", json=quote)
    assert response.status_code == 201
    body = response.json()
    assert body["target_met"]
    assert body["predicted_win_probability"] >= 0.7
    assert any(p["price"] == body["recommended_price"] for p in body["curve"])


def test_recommendation_rejects_unknown_categories(client, quote):
    response = client.post("/api/v1/recommendations", json={**quote, "region": "Moon"})
    assert response.status_code == 422


def test_recommendation_rejects_out_of_range_target(client, quote):
    response = client.post("/api/v1/recommendations", json={**quote, "target_win_rate": 1.5})
    assert response.status_code == 422


def test_feedback_is_logged_against_the_recommendation(client, quote):
    rec = client.post("/api/v1/recommendations", json=quote).json()
    response = client.post(
        f"/api/v1/recommendations/{rec['id']}/feedback",
        json={"accepted": False, "expert_price": rec["recommended_price"] * 1.1, "trust_rating": 3},
    )
    assert response.status_code == 201

    history = client.get("/api/v1/recommendations").json()
    assert history["stats"] == {
        "recommendations": 1,
        "with_feedback": 1,
        "accepted": 0,
        "average_override_percent": 10.0,
    }
    assert history["items"][0]["feedback"][0]["trust_rating"] == 3


def test_override_needs_a_price(client, quote):
    rec = client.post("/api/v1/recommendations", json=quote).json()
    response = client.post(f"/api/v1/recommendations/{rec['id']}/feedback", json={"accepted": False})
    assert response.status_code == 422


def test_feedback_for_a_missing_recommendation_is_404(client):
    response = client.post("/api/v1/recommendations/nope/feedback", json={"accepted": True})
    assert response.status_code == 404


def test_history_is_newest_first(client, quote):
    client.post("/api/v1/recommendations", json=quote)
    client.post("/api/v1/recommendations", json={**quote, "target_win_rate": 0.5})
    items = client.get("/api/v1/recommendations").json()["items"]
    assert [i["target_win_rate"] for i in items] == [0.5, 0.7]


def test_history_times_are_utc(client, quote):
    client.post("/api/v1/recommendations", json=quote)
    created_at = client.get("/api/v1/recommendations").json()["items"][0]["created_at"]
    assert created_at.endswith("Z") or created_at.endswith("+00:00")
