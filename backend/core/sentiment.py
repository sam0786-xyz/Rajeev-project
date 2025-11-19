from typing import Optional

try:
    from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
except Exception:
    SentimentIntensityAnalyzer = None

_analyzer = SentimentIntensityAnalyzer() if SentimentIntensityAnalyzer else None

def analyze_sentiment(text: str) -> float:
    if not _analyzer:
        return 0.0
    scores = _analyzer.polarity_scores(text or "")
    return scores.get("compound", 0.0)

def supportive_hint(score: float) -> Optional[str]:
    if score < -0.4:
        return "I sense some frustration. Let's tackle this step by step."
    if score < -0.2:
        return "No worries—bugs happen. We'll figure it out together."
    return None
