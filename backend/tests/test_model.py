import numpy as np

from app import recommender, synthetic
from app.model import QuoteFeatures

HOUSE = QuoteFeatures("Major bank", "House", "Metro", "NSW", 950_000, 5)


def test_synthetic_history_is_reproducible():
    a, b = synthetic.generate(500, seed=3), synthetic.generate(500, seed=3)
    assert np.array_equal(a.price, b.price)
    assert np.array_equal(a.won, b.won)


def test_synthetic_prices_sit_on_the_price_step():
    history = synthetic.generate(500, seed=3)
    assert np.all(history.price % 5 == 0)


def test_model_beats_guessing_the_average(win_model):
    assert win_model.metrics["auc"] > 0.75
    assert win_model.metrics["brier"] < win_model.metrics["brier_baseline"]


def test_model_stays_close_to_the_hidden_market(win_model):
    assert win_model.metrics["mean_abs_error_vs_true_probability"] < 0.08


def test_win_probability_never_rises_with_price(win_model):
    probs = win_model.win_probabilities(HOUSE, np.arange(150, 900, 5))
    assert np.all(np.diff(probs) <= 0)


def test_higher_target_never_gives_a_higher_price(win_model):
    prices = [recommender.recommend(win_model, HOUSE, t).recommended_price for t in (0.5, 0.7, 0.9)]
    assert prices == sorted(prices, reverse=True)


def test_recommended_price_meets_the_target(win_model):
    result = recommender.recommend(win_model, HOUSE, 0.7)
    assert result.target_met
    assert result.predicted_win_probability >= 0.7


def test_remote_land_is_a_thin_segment(win_model):
    quote = QuoteFeatures("Private client", "Vacant land", "Remote", "NT", 300_000, 5)
    result = recommender.recommend(win_model, quote, 0.7)
    assert result.thin_segment
    assert result.segment_median == win_model.global_median


def test_pick_price_takes_the_dearest_price_meeting_the_target():
    prices = np.array([100.0, 110.0, 120.0, 130.0])
    probs = np.array([0.9, 0.8, 0.6, 0.4])
    assert recommender.pick_price(prices, probs, 0.7) == (1, True)
    assert recommender.pick_price(prices, probs, 0.95) == (0, False)


def test_an_older_saved_model_is_retrained(tmp_path, win_model):
    import dataclasses

    from app.config import Settings
    from app.main import load_or_train

    old = dataclasses.replace(win_model, format=1)
    path = tmp_path / "model.pkl"
    old.save(path)
    config = Settings(model_path=path, training_rows=3_000, training_seed=5)
    assert load_or_train(config).format == 2
