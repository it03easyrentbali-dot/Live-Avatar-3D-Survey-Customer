"""Bounded research-only Edge TTS, shared across avatar adapters."""
from __future__ import annotations

import asyncio
import textwrap
from contextlib import aclosing

import edge_tts
from livekit.agents import APIError, tokenize, tts, utils
from livekit.agents.types import APIConnectOptions, DEFAULT_API_CONNECT_OPTIONS

EDGE_VOICE = "id-ID-ArdiNeural"
MAX_TEXT_CHARS = 5000
MAX_MP3_BYTES = 2_000_000


def speech_chunks(text: str) -> list[str]:
    """Keep words/numbers intact; group sentences to reduce network overhead."""
    if len(text) > MAX_TEXT_CHARS:
        raise ValueError("Research speech text exceeds size limit")
    sentences = tokenize.basic.SentenceTokenizer(min_sentence_len=160).tokenize(text)
    return [part for sentence in sentences for part in textwrap.wrap(
        sentence, width=240, break_long_words=False, break_on_hyphens=False,
    )]


class EdgeTTS(tts.TTS):
    def __init__(self, *, sample_rate: int = 16000) -> None:
        if sample_rate not in (16000, 24000):
            raise ValueError("Edge adapter output must be 16000 or 24000 Hz")
        super().__init__(capabilities=tts.TTSCapabilities(streaming=False),
                         sample_rate=sample_rate, num_channels=1)

    @property
    def model(self) -> str:
        return EDGE_VOICE

    @property
    def provider(self) -> str:
        return "edge-tts"

    def synthesize(self, text: str, *, conn_options: APIConnectOptions = DEFAULT_API_CONNECT_OPTIONS) -> tts.ChunkedStream:
        return EdgeChunkedStream(tts=self, input_text=text, conn_options=conn_options)


async def fetch_mp3(text: str) -> bytes:
    communicate = edge_tts.Communicate(
        text, EDGE_VOICE, rate="+0%", pitch="+0Hz", volume="+0%",
        connect_timeout=10, receive_timeout=20, max_retries=2, retry_delay=0.5,
    )
    audio = bytearray()
    async with aclosing(communicate.stream()) as stream:
        async for chunk in stream:
            if chunk["type"] == "audio":
                audio.extend(chunk["data"])
                if len(audio) > MAX_MP3_BYTES:
                    raise ValueError("Speech response exceeds size limit")
    if not audio:
        raise ValueError("Empty speech response")
    return bytes(audio)


async def decode_mp3(data: bytes, sample_rate: int):
    # Each service response is an independent MP3 stream: never concatenate
    # compressed files or mislabel MP3 bytes as PCM.
    decoder = utils.codecs.AudioStreamDecoder(
        sample_rate=sample_rate, num_channels=1, format="audio/mpeg",
    )
    try:
        decoder.push(data)
        decoder.end_input()
        frames = [frame async for frame in decoder]
        if not frames:
            raise ValueError("Empty decoded speech")
        return frames
    finally:
        await decoder.aclose()


class EdgeChunkedStream(tts.ChunkedStream):
    async def _run(self, output_emitter: tts.AudioEmitter) -> None:
        semaphore = asyncio.Semaphore(3)
        tasks: list[asyncio.Task] = []

        async def fetch(text: str):
            async with semaphore:
                data = await fetch_mp3(text)
                return data

        try:
            # Await complete provider responses before releasing audio. Bounded
            # prefetch avoids serial network stalls. Results retain text order.
            async with asyncio.timeout(90):
                chunks = speech_chunks(self.input_text)
                tasks = [asyncio.create_task(fetch(text)) for text in chunks]
                blobs = await asyncio.gather(*tasks)
                if not blobs or sum(map(len, blobs)) > MAX_MP3_BYTES:
                    raise ValueError("Speech response exceeds size limit")
                frames = []
                for blob in blobs:
                    frames.extend(await decode_mp3(blob, self._tts.sample_rate))
                output_emitter.initialize(
                    request_id=utils.shortuuid(), sample_rate=self._tts.sample_rate,
                    num_channels=1, mime_type="audio/pcm", frame_size_ms=20,
                )
                for frame in frames:
                    output_emitter.push_frame(frame)
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            # No service bodies, text, signed URLs or silent voice fallback.
            raise APIError(
                f"Edge TTS unavailable ({type(exc).__name__}, HTTP {getattr(exc, 'status', 'n/a')}); retry later",
                retryable=False,
            ) from None
        finally:
            for task in tasks:
                if not task.done():
                    task.cancel()
            if tasks:
                await asyncio.gather(*tasks, return_exceptions=True)


def shared_edge_tts() -> tts.StreamAdapter:
    """Identical reply buffering/voice/rate across the remaining branches."""
    return tts.StreamAdapter(
        tts=EdgeTTS(sample_rate=16000),
        sentence_tokenizer=tokenize.basic.SentenceTokenizer(
            min_sentence_len=4096, stream_context_len=20,
        ),
    )
