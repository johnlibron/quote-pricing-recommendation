import pytest
from fastapi.testclient import TestClient

from app import model
from app.config import Settings
from app.main import create_app


@pytest.fixture(scope="session")
def trained_model_path(tmp_path_factory):
    path = tmp_path_factory.mktemp("model") / "model.pkl"
    model.train(rows=12_000, seed=11).save(path)
    return path


@pytest.fixture(scope="session")
def win_model(trained_model_path):
    return model.WinModel.load(trained_model_path)


@pytest.fixture
def client(tmp_path, trained_model_path):
    config = Settings(
        database_url=f"sqlite:///{tmp_path / 'test.db'}",
        model_path=trained_model_path,
        web_origins="http://localhost:3100",
    )
    with TestClient(create_app(config)) as test_client:
        yield test_client


@pytest.fixture
def quote():
    return {
        "client_type": "Major bank",
        "property_type": "House",
        "region": "Metro",
        "state": "NSW",
        "property_value": 950_000,
        "turnaround_days": 5,
        "target_win_rate": 0.7,
    }
