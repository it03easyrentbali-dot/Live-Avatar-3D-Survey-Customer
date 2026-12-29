"""Official bitHuman Cloud adapter. Never pass a master secret to room attributes."""
from __future__ import annotations

import asyncio
import json
from contextlib import suppress

import aiohttp
from livekit import api
from livekit.agents import APIConnectOptions, APIStatusError
from livekit.plugins import bithuman
from bithuman_transport import open_cloud_http, CloudTransportError

AVATAR_IDENTITY = "bithuman-avatar-agent"
MINT_URL = "https://api.bithuman.ai/v1/runtime-tokens/mint"
CLOUD_URL = "https://api.bithuman.ai/v1/runtime-tokens/request"


class CloudSessionError(RuntimeError):
    """Safe error: no provider response bodies, session IDs or credentials."""


class RoutedCloudAvatarSession(bithuman.AvatarSession):
    """Keep the official1.9.x protocol; own the selected HTTPS connection.

    The installed SDK has no public HTTP-session injection argument. Its
    _http_session seam is verified by tests against the actual SDK source.
    """
    def __init__(self, *, http: aiohttp.ClientSession, **kwargs):
        super().__init__(**kwargs)
        self._http_session = http

    async def aclose(self):
        try:
            await super().aclose()
        finally:
            await self._http_session.close()


async def mint_runtime_token(*, master_secret: str, agent_code: str, room_name: str, livekit_url: str,
                             http: aiohttp.ClientSession | None = None) -> str:
    if http is None:
        async with aiohttp.ClientSession() as owned_http:
            return await mint_runtime_token(master_secret=master_secret, agent_code=agent_code,
                room_name=room_name, livekit_url=livekit_url, http=owned_http)
    try:
        async with http.post(
            MINT_URL, headers={"api-secret": master_secret},
            json={"agent_code": agent_code, "scope": "livekit-cloud",
                  "room_name": room_name, "livekit_url": livekit_url},
            timeout=aiohttp.ClientTimeout(total=20), allow_redirects=False,
        ) as response:
            if response.status != 200:
                raise CloudSessionError(f"bitHuman runtime authorization rejected (HTTP {response.status})")
            payload = await response.json(content_type=None)
            # Verified against live official response29Dec: scoped_token.
            token = payload.get("scoped_token") if isinstance(payload, dict) else None
            if not isinstance(token, str) or not token or token == master_secret:
                raise CloudSessionError("bitHuman did not return a valid scoped runtime token")
            return token
    except asyncio.CancelledError:
        raise
    except CloudSessionError:
        raise
    except asyncio.TimeoutError:
        raise CloudSessionError(
            "bitHuman belum merespons permintaan otorisasi dalam 20 detik "
            "(BITHUMAN_AUTH_TIMEOUT). Avatar belum dimulai. "
            "Periksa koneksi atau coba lagi nanti; timeout ini tidak memastikan status paket."
        ) from None
    except Exception as exc:
        raise CloudSessionError(f"bitHuman runtime authorization unavailable ({type(exc).__name__})") from None


async def start_cloud_avatar(session, room, *, master_secret: str, agent_code: str, livekit_url: str):
    # Entire startup (route + mint + SDK/join) must end before the75s UI deadline.
    try:
        async with asyncio.timeout(65):
            return await _start_cloud_avatar(session, room, master_secret=master_secret,
                                             agent_code=agent_code, livekit_url=livekit_url)
    except asyncio.TimeoutError:
        raise CloudSessionError(
            "bitHuman Cloud melewati batas waktu total startup65 detik "
            "(BITHUMAN_AVATAR_TIMEOUT). Sesi dihentikan sebelum batas waktu browser."
        ) from None


async def _start_cloud_avatar(session, room, *, master_secret: str, agent_code: str, livekit_url: str):
    try:
        http = await open_cloud_http(master_secret)
    except CloudTransportError as exc:
        raise CloudSessionError(str(exc)) from None
    try:
        token = await mint_runtime_token(master_secret=master_secret, agent_code=agent_code,
                                         room_name=room.name, livekit_url=livekit_url, http=http)
        avatar = RoutedCloudAvatarSession(
            http=http,
            avatar_id=agent_code, api_secret=token, model="expression-2",
            # Pin official endpoint; no legacy/custom endpoint may receive the token.
            api_url=CLOUD_URL,
            conn_options=APIConnectOptions(max_retry=0, timeout=20),
        )
    except BaseException:
        await http.close()
        raise
    try:
        async with asyncio.timeout(60):
            await avatar.start(session, room=room)
            await avatar.wait_for_join(timeout=45)
        return avatar
    except asyncio.CancelledError:
        await avatar.aclose()
        raise
    except asyncio.TimeoutError:
        await avatar.aclose()
        raise CloudSessionError(
            "bitHuman Cloud melewati batas waktu startup avatar "
            "(BITHUMAN_AVATAR_TIMEOUT). Otentikasi token selesai, tetapi avatar belum siap."
        ) from None
    except Exception as exc:
        await avatar.aclose()
        status = exc.status_code if isinstance(exc, APIStatusError) else None
        if isinstance(exc, APIStatusError):
            try:
                payload = json.loads(exc.body) if isinstance(exc.body, str) else exc.body
                error = payload.get("error") if isinstance(payload, dict) else None
                code = error.get("code") if isinstance(error, dict) else None
            except (ValueError, TypeError):
                code = None
            if code == "PLAN_REQUIRED":
                raise CloudSessionError(
                    "bitHuman Cloud memerlukan paket Creator untuk akses API/SDK (PLAN_REQUIRED)."
                ) from None
        suffix = f" (HTTP {status})" if status else ""
        # Suppress the SDK's raw upstream error body, which could contain auth data.
        raise CloudSessionError("bitHuman Cloud avatar did not become ready" + suffix) from None


async def remove_cloud_avatar(*, room_name: str, livekit_url: str, api_key: str, api_secret: str) -> None:
    # The official plugin does not expose a cloud stop endpoint. Remove this
    # job's fixed avatar participant on visitor exit/worker shutdown, then close.
    async with api.LiveKitAPI(url=livekit_url, api_key=api_key, api_secret=api_secret) as service:
        with suppress(Exception):
            await asyncio.wait_for(service.room.remove_participant(
                api.RoomParticipantIdentity(room=room_name, identity=AVATAR_IDENTITY)), timeout=8)
