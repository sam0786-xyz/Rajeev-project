from typing import Tuple
try:
    from faster_whisper import WhisperModel
except Exception:
    WhisperModel = None

_model = None

def get_model():
    global _model
    if _model is None and WhisperModel:
        try:
            _model = WhisperModel("base", device="cpu", compute_type="int8")
        except Exception:
            _model = None
    return _model

def transcribe_file(path: str) -> Tuple[str, float]:
    model = get_model()
    if not model:
        return "", 0.0
    segments, info = model.transcribe(path, language=None)
    text = "".join([seg.text for seg in segments])
    return text.strip(), getattr(info, "language_probability", 0.0)
