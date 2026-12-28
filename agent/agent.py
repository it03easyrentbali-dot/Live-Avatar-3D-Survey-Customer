"""Easy Rent Bali LiveKit Agent worker — Branch 2/4: Simli (LiveKit).

Core unified pipeline (Seksi 2 master plan — identical to Branch 1/4 for apple-to-apple eval):
- Transport : LiveKit Cloud WebRTC (explicit agent_name="easyrent-simli")
- STT       : Deepgram `nova-3` (`language="multi"`, `endpointing_ms=300`)
- LLM       : Shared LLM (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` = `gpt-6-luna`)
- TTS       : ElevenLabs `eleven_flash_v2_5` (native Simli `pcm_16000`, same voice `Eric`)
- Avatar    : Simli (`livekit-plugins-simli`, `simli.AvatarSession`)

Default provider is locked to `simli` on branch `feat/livekit-2-simli`
so Head of IT only needs to switch branch and run `npm run dev`.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import pickle
import re
import sys
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from livekit.agents import Agent, AgentSession, AutoSubscribe, JobContext, JobProcess, WorkerOptions, cli, room_io
from livekit.plugins import cartesia, deepgram, elevenlabs, openai, silero, simli

from knowledge import UNIFORM_GREETING, build_easyrent_instructions
from simli_audio_policy import SIMLI_TTS_ENCODING, simli_turn_handling

# Locked default fallback & explicit agent dispatch name for branch `feat/livekit-2-simli`
BRANCH_DEFAULT_LIVEKIT_PROVIDER = "simli"
AGENT_NAME = "easyrent-simli"
VALID_PROVIDERS = {"spatialreal", "simli", "meshlite", "bithuman"}

# Verified male conversational ElevenLabs voice (identical across branches for apple-to-apple eval)
# Eric - Smooth, Trustworthy (male, conversational). Override anytime via ELEVENLABS_VOICE_ID.
DEFAULT_ELEVENLABS_MALE_VOICE_ID = "cjVigY5qzO86Huf0OWal"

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


def _resolve_elevenlabs_voice_id() -> str:
    if _is_configured("ELEVENLABS_VOICE_ID"):
        return os.environ["ELEVENLABS_VOICE_ID"].strip()
    return DEFAULT_ELEVENLABS_MALE_VOICE_ID


def _resolve_simli_credentials() -> tuple[str, str]:
    api_key = os.getenv("SIMLI_API_KEY", "").strip()
    face_id = os.getenv("SIMLI_FACE_ID", "").strip() or os.getenv("FACE_ID_SIMLI", "").strip()
    return api_key, face_id


def inspect_readiness() -> dict[str, Any]:
    provider = resolve_active_provider()
    missing_core = [k for k in ("LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET") if not _is_configured(k)]

    missing_provider: list[str] = []
    if provider == "simli":
        if not _is_configured("SIMLI_API_KEY"):
            missing_provider.append("SIMLI_API_KEY")
        if not (_is_configured("SIMLI_FACE_ID") or _is_configured("FACE_ID_SIMLI")):
            missing_provider.append("SIMLI_FACE_ID")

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
        f"elevenlabs:{os.getenv('ELEVENLABS_MODEL', 'eleven_flash_v2_5').strip() or 'eleven_flash_v2_5'}:{SIMLI_TTS_ENCODING}(male)"
        if has_elevenlabs
        else (
            f"cartesia:{os.getenv('CARTESIA_MODEL', 'sonic-3').strip() or 'sonic-3'}"
            if has_cartesia
            else ("openai:gpt-4o-mini-tts(ash)" if has_openai else None)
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
        "agent_name": AGENT_NAME,
        "ready": not (missing_core or missing_provider or missing_voice),
        "stt": stt_name,
        "llm": llm_name,
        "tts": tts_name,
        "elevenlabs_voice_id": _resolve_elevenlabs_voice_id(),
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
            endpointing_ms=300,
        )
    elif _is_configured("OPENAI_API_KEY"):
        stt = openai.STT(model="gpt-4o-mini-transcribe", detect_language=True)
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
    # Identical male voice (`Eric`) + smooth PCM chunk schedule across all 4 branches.
    if _is_configured("ELEVENLABS_API_KEY") or _is_configured("ELEVEN_API_KEY"):
        eleven_api_key = (
            os.getenv("ELEVENLABS_API_KEY", "").strip()
            or os.getenv("ELEVEN_API_KEY", "").strip()
        )
        tts = elevenlabs.TTS(
            api_key=eleven_api_key,
            voice_id=_resolve_elevenlabs_voice_id(),
            model=os.getenv("ELEVENLABS_MODEL", "eleven_flash_v2_5").strip() or "eleven_flash_v2_5",
            # Adapter-specific transport format; model, voice and chunk schedule stay shared.
            # LiveKit already resamples 24kHz correctly, but native PCM removes that stage.
            encoding=SIMLI_TTS_ENCODING,
            auto_mode=False,
            chunk_length_schedule=[120, 160, 250, 290],
        )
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
            voice=os.getenv("OPENAI_TTS_VOICE", "ash").strip() or "ash",
            instructions="Speak warmly, naturally, and concisely in a friendly male voice matching the exact language of the text.",
        )
    else:
        raise RuntimeError(
            "PROVIDER_UNCONFIGURED: missing TTS key (ELEVENLABS_API_KEY, CARTESIA_API_KEY, or OPENAI_API_KEY)"
        )

    return stt, llm, tts


# NOTE: EasyRentAssistant, prewarm, and entrypoint MUST stay at module top-level
# so Python multiprocessing (`forkserver`) can pickle them when LiveKit spawns job workers.
class EasyRentAssistant(Agent):
    def __init__(self) -> None:
        super().__init__(instructions=build_easyrent_instructions())


def prewarm(proc: JobProcess) -> None:
    proc.userdata["vad"] = silero.VAD.load(
        min_speech_duration=0.15,
        min_silence_duration=0.65,
        activation_threshold=0.6,
    )


async def entrypoint(ctx: JobContext) -> None:
    provider = resolve_active_provider()
    if provider != "simli":
        raise RuntimeError(
            f"Branch feat/livekit-2-simli only runs Simli (active={provider}). "
            "Switch to the target candidate branch."
        )

    simli_api_key, simli_face_id = _resolve_simli_credentials()
    if not simli_api_key or not simli_face_id:
        raise RuntimeError("PROVIDER_UNCONFIGURED: SIMLI_API_KEY and SIMLI_FACE_ID are required.")

    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
    stt, llm, tts = _build_voice_components()
    vad = ctx.proc.userdata.get("vad") or silero.VAD.load(
        min_speech_duration=0.15,
        min_silence_duration=0.65,
        activation_threshold=0.6,
    )

    session = AgentSession(
        vad=vad,
        stt=stt,
        llm=llm,
        tts=tts,
        # Endpointing VAD alone does not select VAD interruption detection in dev.
        # Simli's DataStreamAudioOutput cannot pause/resume a false interruption.
        turn_handling=simli_turn_handling(),
        aec_warmup_duration=3.0,
    )

    # Support explicit UI "Interupsi" button over LiveKit DataChannel in addition to voice barge-in
    @ctx.room.on("data_received")
    def _on_data_received(packet: Any) -> None:
        try:
            payload = json.loads(packet.data.decode("utf-8"))
            if isinstance(payload, dict) and payload.get("type") == "interrupt":
                session.interrupt()
        except Exception:
            pass

    # Official Simli LiveKit order: start Simli AvatarSession BEFORE session.start()
    simli_config = simli.SimliConfig(
        api_key=simli_api_key,
        face_id=simli_face_id,
        max_session_length=600,
        max_idle_time=90,
    )
    avatar = simli.AvatarSession(simli_config=simli_config)
    await avatar.start(session, room=ctx.room)

    await session.start(
        agent=EasyRentAssistant(),
        room=ctx.room,
        room_options=room_io.RoomOptions(text_input=True),
    )
    # Brief settle so client browser attaches Simli video & audio tracks before greeting starts
    await asyncio.sleep(0.4)
    # Uniform apple-to-apple opening greeting across all 4 candidates
    await session.say(UNIFORM_GREETING, allow_interruptions=True, add_to_chat_ctx=True)


def main() -> None:
    if "--check" in sys.argv:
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
        "Starting Easy Rent LiveKit worker agent_name=%s provider=%s stt=%s llm=%s tts=%s voice=%s",
        AGENT_NAME,
        readiness["provider"],
        readiness["stt"],
        readiness["llm"],
        readiness["tts"],
        readiness["elevenlabs_voice_id"],
    )
    cli.run_app(
        WorkerOptions(
            entrypoint_fnc=entrypoint,
            prewarm_fnc=prewarm,
            agent_name=AGENT_NAME,
        )
    )


if __name__ == "__main__":
    main()
