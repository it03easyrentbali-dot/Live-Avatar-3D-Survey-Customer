"""Exercise the real startup orchestration at its SDK/room boundaries."""
import asyncio
import unittest
from unittest.mock import AsyncMock, Mock
from types import SimpleNamespace
from livekit import rtc

from meshlite_startup import start_avatar_and_greet


class Events:
    def __init__(self):
        self.handlers = {}

    def on(self, event, callback):
        self.handlers.setdefault(event, []).append(callback)

    def off(self, event, callback):
        self.handlers[event].remove(callback)

    def emit(self, event, value=None):
        for callback in list(self.handlers.get(event, [])):
            callback(value)


class StartupTests(unittest.IsolatedAsyncioTestCase):
    def setup_case(self):
        self.room = Events()
        self.room.connected = True
        self.room.isconnected = lambda: self.room.connected
        self.session = Events()
        self.session.start = AsyncMock()
        self.session.say = Mock(return_value=asyncio.sleep(0))
        self.session.aclose = AsyncMock()
        self.avatar = Mock(start=AsyncMock(), wait_for_join=AsyncMock(), aclose=AsyncMock())
        self.avatar.visitor_identity = None

    async def run_start(self, **kwargs):
        return await start_avatar_and_greet(
            self.avatar, self.session, self.room, agent=object(),
            room_options=object(), greeting="Hey selamat datang, apakah ada yang bisa dibantu?",
            settle_seconds=0, **kwargs,
        )

    async def test_greeting_waits_for_authenticated_handoff(self):
        self.setup_case()
        handed = asyncio.Event()
        async def wait(**_): await handed.wait()
        self.avatar.wait_for_join.side_effect = wait
        task = asyncio.create_task(self.run_start())
        await asyncio.sleep(.01)
        self.session.start.assert_awaited_once()
        self.session.say.assert_not_called()
        handed.set()
        self.assertTrue(await task)
        self.session.say.assert_called_once()
        self.avatar.aclose.assert_not_awaited()
        self.assertTrue(all(not h for h in self.room.handlers.values()))

    async def test_disconnect_while_waiting_for_visitor_cancels_start(self):
        self.setup_case()
        begun = asyncio.Event(); cancelled = asyncio.Event()
        async def start(*_, **__):
            begun.set()
            try: await asyncio.Event().wait()
            finally: cancelled.set()
        self.avatar.start.side_effect = start
        task = asyncio.create_task(self.run_start())
        await begun.wait()
        self.room.connected = False
        self.room.emit("disconnected")
        self.assertFalse(await asyncio.wait_for(task, 1))
        self.assertTrue(cancelled.is_set())
        self.session.say.assert_not_called()
        self.avatar.aclose.assert_awaited_once()

    async def test_close_during_session_start_never_says_greeting(self):
        self.setup_case()
        async def start(**_): self.session.emit("close")
        self.session.start.side_effect = start
        self.assertFalse(await self.run_start())
        self.session.say.assert_not_called()

    async def test_visitor_departure_cancels_handoff_even_while_agent_room_is_connected(self):
        self.setup_case()
        begun = asyncio.Event()
        async def wait(**_):
            begun.set()
            await asyncio.Event().wait()
        self.avatar.wait_for_join.side_effect = wait
        task = asyncio.create_task(self.run_start())
        await begun.wait()
        self.room.emit("participant_disconnected", SimpleNamespace(identity="guest",kind=rtc.ParticipantKind.PARTICIPANT_KIND_STANDARD))
        self.assertFalse(await asyncio.wait_for(task,1))
        self.session.say.assert_not_called()
        self.avatar.aclose.assert_awaited_once()

    async def test_closing_race_at_say_is_normal_teardown(self):
        self.setup_case()
        self.session.say.side_effect = RuntimeError("AgentSession is closing, cannot use say()")
        self.assertFalse(await self.run_start())
        self.session.aclose.assert_awaited_once()

    async def test_unknown_startup_error_is_not_silenced(self):
        self.setup_case()
        self.session.start.side_effect = RuntimeError("genuine integration defect")
        with self.assertRaisesRegex(RuntimeError, "genuine integration defect"):
            await self.run_start()
        self.avatar.aclose.assert_awaited_once()

    async def test_handoff_timeout_closes_resources_without_greeting(self):
        self.setup_case()
        self.avatar.wait_for_join.side_effect = asyncio.TimeoutError()
        self.assertFalse(await self.run_start())
        self.session.say.assert_not_called()
        self.avatar.aclose.assert_awaited_once()

    async def test_job_cancellation_closes_partial_start_and_propagates(self):
        self.setup_case()
        begun = asyncio.Event()
        async def wait(**_):
            begun.set()
            await asyncio.Event().wait()
        self.avatar.wait_for_join.side_effect = wait
        task = asyncio.create_task(self.run_start())
        await begun.wait()
        task.cancel()
        with self.assertRaises(asyncio.CancelledError): await task
        self.session.say.assert_not_called()
        self.avatar.aclose.assert_awaited_once()
        self.assertTrue(all(not h for h in self.room.handlers.values()))

    async def asyncTearDown(self):
        # Close the unused mock coroutine for tests that intentionally never speak.
        self.session.say.return_value.close()


if __name__ == "__main__": unittest.main()
