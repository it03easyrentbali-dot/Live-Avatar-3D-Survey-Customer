"""Easy Rent Bali LiveKit Agent worker — Branch 4/4: bitHuman Cloud (LiveKit).

Core unified pipeline (Seksi 2 master plan — identical to Branch 1/4 for apple-to-apple eval):
- Transport : LiveKit Cloud WebRTC (explicit agent_name="easyrent-bithuman")
- STT       : Deepgram `nova-3` (`language="multi"`, `endpointing_ms=300`)
- LLM       : Shared LLM (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` = `gpt-6-luna`)
- TTS       : Edge online TTS `id-ID-ArdiNeural` (shared PCM 16kHz)
- Avatar    : bitHuman Cloud (`livekit-plugins-bithuman`, Expression2, scoped token)

Default provider is locked to `bithuman` on branch `feat/livekit-4-bithuman`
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
from livekit.plugins import deepgram, openai, silero

from knowledge import UNIFORM_GREETING, build_easyrent_instructions
from voice_turn_policy import avatar_turn_handling
from edge_tts_adapter import shared_edge_tts, EDGE_VOICE
from bithuman_cloud import start_cloud_avatar, remove_cloud_avatar, CloudSessionError

# Locked default fallback & explicit agent dispatch name for branch `feat/livekit-4-bithuman`
BRANCH_DEFAULT_LIVEKIT_PROVIDER = "bithuman"
AGENT_NAME = "easyrent-bithuman"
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


def _resolve_bithuman_credentials() -> dict[str, str]:
    return {
        "master_secret": os.getenv("BITHUMAN_API_SECRET", "").strip() or os.getenv("BITHUMAN_API_KEY", "").strip(),
        "agent_code": os.getenv("BITHUMAN_AGENT_CODE", "").strip(),
    }


def inspect_readiness() -> dict[str, Any]:
    provider = resolve_active_provider()
    missing_core = [k for k in ("LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET") if not _is_configured(k)]

    credentials = _resolve_bithuman_credentials()
    names = {"master_secret": "BITHUMAN_API_SECRET", "agent_code": "BITHUMAN_AGENT_CODE"}
    missing_provider = [names[k] for k,v in credentials.items() if not v]

    has_openai = _is_configured("OPENAI_API_KEY")
    has_deepgram = _is_configured("DEEPGRAM_API_KEY")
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
    tts_name = f"edge-tts:{EDGE_VOICE}:pcm_16000"

    missing_voice: list[str] = []
    if not stt_name:
        missing_voice.append("DEEPGRAM_API_KEY (atau OPENAI_API_KEY)")
    if not llm_name:
        missing_voice.append("LLM_BASE_URL + LLM_API_KEY + LLM_MODEL (atau OPENAI_API_KEY)")

    return {
        "provider": provider,
        "branch_default": BRANCH_DEFAULT_LIVEKIT_PROVIDER,
        "agent_name": AGENT_NAME,
        "ready": not (missing_core or missing_provider or missing_voice),
        "stt": stt_name,
        "llm": llm_name,
        "tts": tts_name,
        "tts_voice": EDGE_VOICE,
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

    # 3. Shared research TTS: native Indonesian male Ardi, same voice/rate on all
    # remaining providers. Full-reply buffering avoids per-sentence early-close gaps.
    tts = shared_edge_tts()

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
    if provider != "bithuman":
        raise RuntimeError(
            f"Branch feat/livekit-4-bithuman only runs bitHuman Cloud (active={provider}). "
            "Switch to the target candidate branch."
        )

    credentials = _resolve_bithuman_credentials()
    if not all(credentials.values()):
        raise RuntimeError("PROVIDER_UNCONFIGURED: BITHUMAN_API_SECRET and BITHUMAN_AGENT_CODE are required.")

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
        # bitHuman's DataStreamAudioOutput cannot pause/resume a false interruption.
        turn_handling=avatar_turn_handling(),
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

    async def cleanup_avatar() -> None:
        await remove_cloud_avatar(room_name=ctx.room.name,
            livekit_url=os.environ["LIVEKIT_URL"], api_key=os.environ["LIVEKIT_API_KEY"],
            api_secret=os.environ["LIVEKIT_API_SECRET"])

    ctx.add_shutdown_callback(cleanup_avatar)
    try:
        avatar = await start_cloud_avatar(session, ctx.room, **credentials,
                                          livekit_url=os.environ["LIVEKIT_URL"])
    except CloudSessionError as exc:
        await ctx.room.local_participant.send_text(str(exc), topic="easyrent.status")
        await cleanup_avatar()
        raise
    ctx.add_shutdown_callback(avatar.aclose)

    await session.start(
        agent=EasyRentAssistant(),
        room=ctx.room,
        room_options=room_io.RoomOptions(text_input=True, audio_output=False),
    )
    # Brief settle so client browser attaches bitHuman video & audio tracks before greeting starts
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
        readiness["tts_voice"],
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
