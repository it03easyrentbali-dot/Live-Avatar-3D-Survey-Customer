"""MeshLite startup lifecycle; no provider keys or response bodies cross this seam."""
from __future__ import annotations

import asyncio
import logging
from collections.abc import Awaitable, Callable
from typing import Any
from livekit import rtc

logger = logging.getLogger("easyrent-meshlite-startup")
_EXPECTED_CLOSE_ERRORS = {
    "AgentSession is closing, cannot use say()",
    "room disconnected while waiting for participant",
}


async def start_avatar_and_greet(
    avatar: Any, session: Any, room: Any, *, agent: Any,
    room_options: Any, greeting: str, settle_seconds: float = .4,
) -> bool:
    """Wait for authenticated handoff and stop startup if its room/session closes.

    Plugin 0.4.0's public wait_for_join means token handoff, not visual-ready.
    The browser still owns the visual-ready check and must not claim LIVE sooner.
    """
    stopped = asyncio.Event()
    succeeded = False

    def stop(*_: Any) -> None:
        stopped.set()

    def is_stopped() -> bool:
        return stopped.is_set() or not room.isconnected()

    def visitor_left(participant: Any) -> None:
        identity = avatar.visitor_identity
        if identity is not None and participant.identity == identity:
            stop()
        elif identity is None and participant.kind == rtc.ParticipantKind.PARTICIPANT_KIND_STANDARD:
            stop()

    async def step(operation: Callable[[], Awaitable[Any]]) -> bool:
        if is_stopped():
            return False
        running = asyncio.ensure_future(operation())
        closing = asyncio.create_task(stopped.wait())
        try:
            await asyncio.wait({running, closing}, return_when=asyncio.FIRST_COMPLETED)
            if is_stopped():
                return False
            await running  # retain real startup failures; never log raw SDK errors
            return not is_stopped()
        except RuntimeError as error:
            # say() can race a close between the event check and its synchronous
            # call. These exact installed-SDK close errors are normal teardown.
            if is_stopped() or str(error) in _EXPECTED_CLOSE_ERRORS:
                stopped.set()
                return False
            raise
        finally:
            for task in (running, closing):
                if not task.done():
                    task.cancel()
            await asyncio.gather(running, closing, return_exceptions=True)

    async def say_greeting() -> None:
        await session.say(greeting, allow_interruptions=True, add_to_chat_ctx=True)

    room.on("disconnected", stop)
    room.on("participant_disconnected", visitor_left)
    session.on("close", stop)
    try:
        # A visitor may have left before our listener was registered; bound the
        # plugin's visitor wait even when there is no future disconnect event.
        if not await step(lambda: asyncio.wait_for(avatar.start(session, room=room), timeout=45)):
            return False
        if not await step(lambda: session.start(agent=agent, room=room, room_options=room_options)):
            return False
        # Preserve the official plugin's avatar.start -> session.start ordering;
        # wait for the token handoff before greeting, never before voice startup.
        if not await step(lambda: avatar.wait_for_join(timeout=45)):
            return False
        if not await step(lambda: asyncio.sleep(settle_seconds)):
            return False
        succeeded = await step(say_greeting)
        return succeeded
    except asyncio.TimeoutError:
        logger.warning("MeshLite startup stopped: visitor or authenticated handoff timed out")
        return False
    finally:
        room.off("disconnected", stop)
        room.off("participant_disconnected", visitor_left)
        session.off("close", stop)
        if not succeeded:
            # Also closes partial initialization and cancelled visitor waits.
            await asyncio.gather(session.aclose(), avatar.aclose(), return_exceptions=True)
            logger.info("MeshLite startup ended without greeting; partial resources closed")
