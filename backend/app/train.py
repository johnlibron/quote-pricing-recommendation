"""Train the win-probability model on fresh synthetic history: `python -m app.train`."""

import json

from app import model
from app.config import settings


def main() -> None:
    trained = model.train(settings.training_rows, settings.training_seed)
    trained.save(settings.model_path)
    print(f"Saved {trained.version} to {settings.model_path}")
    print(json.dumps(trained.metrics, indent=2))


if __name__ == "__main__":
    main()
