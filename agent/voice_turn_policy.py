"""Shared deterministic turn policy for avatar outputs (no model or voice overrides)."""
from livekit.agents.voice.turn import TurnHandlingOptions



def avatar_turn_handling() -> TurnHandlingOptions:
    """Keep VAD behavior deterministic across dev/start and honor avatar capabilities.

    This is a shared turn-policy candidate for later provider branches. Automatic
    resume is disabled specifically because the data-stream output cannot pause.
    Intentional voice interruption and the UI interrupt command remain enabled.
    """
    return {
        "turn_detection": "vad",
        "endpointing": {"min_delay": 0.6},
        "interruption": {
            "enabled": True,
            "mode": "vad",
            "min_duration": 0.7,
            "min_words": 2,
            "false_interruption_timeout": 1.5,
            "resume_false_interruption": False,
        },
    }
