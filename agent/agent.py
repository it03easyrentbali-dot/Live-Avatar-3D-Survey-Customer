"""Easy Rent Bali LiveKit Agent worker — Branch 1/4: SpatialReal.

Core unified pipeline (Seksi 2 master plan):
- Transport : LiveKit Cloud WebRTC
- STT       : Deepgram `nova-3` (`language="multi"`)
- LLM       : Shared LLM (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` = `gpt-6-luna`)
- TTS       : ElevenLabs `eleven_flash_v2_5` (multilingual low-latency)
- Avatar    : SpatialReal (`livekit-plugins-spatialreal-ai`)

Default provider is locked to `spatialreal` on branch `feat/livekit-1-spatialreal`
so Head of IT only needs to switch branch and run `npm run dev`.
"""

from __future__ import annotations

import json
import logging
import os
import pickle
import re
import sys
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from livekit.agents import Agent, AgentSession, AutoSubscribe, JobContext, JobProcess, WorkerOptions, cli
from livekit.plugins import cartesia, deepgram, elevenlabs, openai, silero, spatialreal_ai

from knowledge import UNIFORM_GREETING, build_easyrent_instructions

# Locked default fallback for branch `feat/livekit-1-spatialreal`
BRANCH_DEFAULT_LIVEKIT_PROVIDER = "spatialreal"
VALID_PROVIDERS = {"spatialreal", "simli", "meshlite", "bithuman"}

AGENT_DIR = Path(__file__).resolve().parent
ROOT_DIR = AGENT_DIR.parent

# Load agent/.env first, then fill any unset keys from root .env.local
load_dotenv(AGENT_DIR / ".env", override=False)
load_dotenv(ROOT_DIR / ".env.local", override=False)

logger = logging.getLogger("easyrent-livekit-agent")


def _is_configured(name: str) -> bool:
    raw = os.getenv(name, "").strip().strip('"').strip("'").strip()
    if not raw:
        return False
    upper = raw.upper()
    if (
        raw.startswith("<")
        or "ISI_" in upper
        or "YOUR_" in upper
        or "PASTE_" in upper
        or raw in {"...", "xxx", "changeme"}
    ):
        return False
    if name == "LIVEKIT_URL":
        return bool(re.match(r"^wss?://[a-zA-Z0-9.-]+", raw))
    if name.endswith("_URL") or name.endswith("_BASE_URL") or name.endswith("_ORIGIN"):
        return bool(re.match(r"^(https?|wss?)://[a-zA-Z0-9.-]+", raw))
    return True


def resolve_active_provider() -> str:
    env_val = os.getenv("ACTIVE_LIVEKIT_PROVIDER", "").strip().lower()
    if env_val in VALID_PROVIDERS:
        return env_val
    return BRANCH_DEFAULT_LIVEKIT_PROVIDER


def _normalize_openai_base_url(url: str) -> str:
    cleaned = url.strip().rstrip("/")
    if cleaned.endswith("/v1"):
        return cleaned
    return f"{cleaned}/v1"


def inspect_readiness() -> dict[str, Any]:
    provider = resolve_active_provider()
    missing_core = [k for k in ("LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET") if not _is_configured(k)]

    missing_provider: list[str] = []
    if provider == "spatialreal":
        missing_provider = [
            k for k in ("SPATIALREAL_API_KEY", "SPATIALREAL_APP_ID", "SPATIALREAL_AVATAR_ID") if not _is_configured(k)
        ]

    has_openai = _is_configured("OPENAI_API_KEY")
    has_deepgram = _is_configured("DEEPGRAM_API_KEY")
    has_elevenlabs = _is_configured("ELEVENLABS_API_KEY") or _is_configured("ELEVEN_API_KEY")
    has_cartesia = _is_configured("CARTESIA_API_KEY")
    has_shared_llm = all(_is_configured(k) for k in ("LLM_BASE_URL", "LLM_API_KEY", "LLM_MODEL"))
    has_luna_llm = all(_is_configured(k) for k in ("LUNA_API_BASE_URL", "LUNA_API_KEY", "LUNA_MODEL"))

    stt_name = "deepgram:nova-3(multi)" if has_deepgram else ("openai:gpt-4o-mini-transcribe" if has_openai else None)
    llm_name = (
        f"shared-llm:{os.getenv('LLM_MODEL', '').strip()}"
        if has_shared_llm
        else (
            f"openai:{os.getenv('OPENAI_LLM_MODEL', 'gpt-4o-mini').strip() or 'gpt-4o-mini'}"
            if has_openai
            else (f"luna-fallback:{os.getenv('LUNA_MODEL', '').strip()}" if has_luna_llm else None)
        )
    )
    tts_name = (
        f"elevenlabs:{os.getenv('ELEVENLABS_MODEL', 'eleven_flash_v2_5').strip() or 'eleven_flash_v2_5'}"
        if has_elevenlabs
        else (
            f"cartesia:{os.getenv('CARTESIA_MODEL', 'sonic-3').strip() or 'sonic-3'}"
            if has_cartesia
            else ("openai:gpt-4o-mini-tts" if has_openai else None)
        )
    )

    missing_voice: list[str] = []
    if not stt_name:
        missing_voice.append("DEEPGRAM_API_KEY (atau OPENAI_API_KEY)")
    if not llm_name:
        missing_voice.append("LLM_BASE_URL + LLM_API_KEY + LLM_MODEL (atau OPENAI_API_KEY)")
    if not tts_name:
        missing_voice.append("ELEVENLABS_API_KEY (atau CARTESIA_API_KEY / OPENAI_API_KEY)")

    return {
        "provider": provider,
        "branch_default": BRANCH_DEFAULT_LIVEKIT_PROVIDER,
        "ready": not (missing_core or missing_provider or missing_voice),
        "stt": stt_name,
        "llm": llm_name,
        "tts": tts_name,
        "missing_core": missing_core,
        "missing_provider": missing_provider,
        "missing_voice": missing_voice,
    }


def _build_voice_components():
    # 1. STT: Deepgram nova-3 multilingual (auto code-switching ID/EN/foreign languages)
    if _is_configured("DEEPGRAM_API_KEY"):
        stt = deepgram.STT(
            model="nova-3",
            language="multi",
            api_key=os.environ["DEEPGRAM_API_KEY"].strip(),
            interim_results=True,
            punctuate=True,
        )
        turn_detection: Any = "stt"
    elif _is_configured("OPENAI_API_KEY"):
        stt = openai.STT(model="gpt-4o-mini-transcribe", detect_language=True)
        turn_detection = None
    else:
        raise RuntimeError("PROVIDER_UNCONFIGURED: missing STT key (DEEPGRAM_API_KEY or OPENAI_API_KEY)")

    # 2. LLM: Shared LLM (`sub2api` `gpt-6-luna`) preferred, fallback OpenAI / Luna
    if all(_is_configured(k) for k in ("LLM_BASE_URL", "LLM_API_KEY", "LLM_MODEL")):
        llm = openai.LLM(
            model=os.environ["LLM_MODEL"].strip(),
            base_url=_normalize_openai_base_url(os.environ["LLM_BASE_URL"]),
            api_key=os.environ["LLM_API_KEY"].strip(),
            temperature=0.4,
        )
    elif _is_configured("OPENAI_API_KEY"):
        llm = openai.LLM(
            model=os.getenv("OPENAI_LLM_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini",
            temperature=0.4,
        )
    elif all(_is_configured(k) for k in ("LUNA_API_BASE_URL", "LUNA_API_KEY", "LUNA_MODEL")):
        llm = openai.LLM(
            model=os.environ["LUNA_MODEL"].strip(),
            base_url=_normalize_openai_base_url(os.environ["LUNA_API_BASE_URL"]),
            api_key=os.environ["LUNA_API_KEY"].strip(),
            temperature=0.4,
        )
    else:
        raise RuntimeError("PROVIDER_UNCONFIGURED: missing LLM key (LLM_* or OPENAI_API_KEY)")

    # 3. TTS: ElevenLabs `eleven_flash_v2_5` multilingual low-latency (Seksi 2 standard)
    # Note: livekit-plugins-elevenlabs defaults to ELEVEN_API_KEY, so pass ELEVENLABS_API_KEY explicitly.
    if _is_configured("ELEVENLABS_API_KEY") or _is_configured("ELEVEN_API_KEY"):
        eleven_api_key = (
            os.getenv("ELEVENLABS_API_KEY", "").strip()
            or os.getenv("ELEVEN_API_KEY", "").strip()
        )
        eleven_kwargs: dict[str, Any] = {
            "api_key": eleven_api_key,
            "model": os.getenv("ELEVENLABS_MODEL", "eleven_flash_v2_5").strip() or "eleven_flash_v2_5",
            "auto_mode": True,
        }
        if _is_configured("ELEVENLABS_VOICE_ID"):
            eleven_kwargs["voice_id"] = os.environ["ELEVENLABS_VOICE_ID"].strip()
        tts = elevenlabs.TTS(**eleven_kwargs)
    elif _is_configured("CARTESIA_API_KEY"):
        cartesia_kwargs: dict[str, Any] = {
            "model": os.getenv("CARTESIA_MODEL", "sonic-3").strip() or "sonic-3",
            "language": os.getenv("CARTESIA_LANGUAGE", "").strip() or None,
        }
        if _is_configured("CARTESIA_VOICE_ID"):
            cartesia_kwargs["voice"] = os.environ["CARTESIA_VOICE_ID"].strip()
        tts = cartesia.TTS(**cartesia_kwargs)
    elif _is_configured("OPENAI_API_KEY"):
        tts = openai.TTS(
            model="gpt-4o-mini-tts",
            voice=os.getenv("OPENAI_TTS_VOICE", "nova").strip() or "nova",
            instructions="Speak warmly, naturally, and concisely in the exact language of the text.",
        )
    else:
        raise RuntimeError(
            "PROVIDER_UNCONFIGURED: missing TTS key (ELEVENLABS_API_KEY, CARTESIA_API_KEY, or OPENAI_API_KEY)"
        )

    return stt, llm, tts, turn_detection


# NOTE: EasyRentAssistant, prewarm, and entrypoint MUST stay at module top-level
# so Python multiprocessing (`forkserver`) can pickle them when LiveKit spawns job workers.
class EasyRentAssistant(Agent):
    def __init__(self) -> None:
        super().__init__(instructions=build_easyrent_instructions())


def prewarm(proc: JobProcess) -> None:
    proc.userdata["vad"] = silero.VAD.load()


async def entrypoint(ctx: JobContext) -> None:
    provider = resolve_active_provider()
    if provider != "spatialreal":
        raise RuntimeError(
            f"Branch feat/livekit-1-spatialreal only runs SpatialReal (active={provider}). "
            "Switch to the target candidate branch."
        )

    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
    stt, llm, tts, turn_detection = _build_voice_components()
    vad = ctx.proc.userdata.get("vad") or silero.VAD.load()

    session_kwargs: dict[str, Any] = {
        "vad": vad,
        "stt": stt,
        "llm": llm,
        "tts": tts,
        "allow_interruptions": True,
    }
    if turn_detection is not None:
        session_kwargs["turn_detection"] = turn_detection

    session = AgentSession(**session_kwargs)

    # Official SpatialReal order: start avatar BEFORE session.start()
    avatar = spatialreal_ai.AvatarSession()
    await avatar.start(session, room=ctx.room)

    await session.start(agent=EasyRentAssistant(), room=ctx.room)
    # Uniform apple-to-apple opening greeting across all 4 candidates
    await session.say(UNIFORM_GREETING, allow_interruptions=True, add_to_chat_ctx=True)


def main() -> None:
    if "--check" in sys.argv:
        # Verify multiprocessing forkserver picklability of worker callbacks
        pickle.dumps(prewarm)
        pickle.dumps(entrypoint)
        info = inspect_readiness()
        info["picklable"] = True
        print(json.dumps(info, indent=2))
        return

    readiness = inspect_readiness()
    if not readiness["ready"]:
        missing = readiness["missing_core"] + readiness["missing_provider"] + readiness["missing_voice"]
        print(
            f"[agent] PROVIDER_UNCONFIGURED ({readiness['provider']}): missing {', '.join(missing)}",
            file=sys.stderr,
        )
        sys.exit(2)

    logger.info(
        "Starting Easy Rent LiveKit worker provider=%s stt=%s llm=%s tts=%s",
        readiness["provider"],
        readiness["stt"],
        readiness["llm"],
        readiness["tts"],
    )
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint, prewarm_fnc=prewarm))


if __name__ == "__main__":
    main()
