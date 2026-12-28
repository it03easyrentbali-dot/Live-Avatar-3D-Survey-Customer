"""Local-only diagnostic worker. Never used by the production dev runner.

Runs the real agent entrypoint with a separate dispatch identity and records
TTS/output PCM plus timing. No credentials, tokens or participant IDs are logged.
"""
from __future__ import annotations
import json
import logging
import os
import time
import wave
from pathlib import Path
from livekit import rtc
from livekit.agents import Agent, WorkerOptions, cli
from livekit.agents.voice.avatar import DataStreamAudioOutput
import agent as app

OUT = Path(__file__).resolve().parent.parent / 'artifacts/recordings/simli-audio'
OUT.mkdir(parents=True, exist_ok=True)
CASE = 'unset'
SEQ = {'tts': 0, 'adapter': 0}
FIXED = (
    'Selamat datang di Easy Rent Bali. Saya akan menjelaskan alur sewa mobil secara lengkap. '
    'Pertama, pilih jenis mobil yang sesuai dengan jumlah penumpang dan rencana perjalanan Anda. '
    'Untuk contoh pengujian ini, tarif Avanza lepas kunci menggunakan data placeholder tiga ratus lima puluh ribu rupiah per hari. '
    'Jika Anda membutuhkan sopir dan bahan bakar, tarif placeholder adalah delapan ratus lima puluh ribu rupiah per hari. '
    'Harga tersebut belum merupakan penawaran resmi dan tetap harus dikonfirmasi bersama tim kami. '
    'Selanjutnya, tentukan tanggal mulai, durasi penyewaan, serta lokasi pengambilan dan pengembalian mobil. '
    'Siapkan identitas dan surat izin mengemudi yang masih berlaku. Setelah jadwal dan dokumen dikonfirmasi, '
    'tim menjelaskan pembayaran, deposit, serta pemeriksaan kondisi mobil. '
    'Layanan antar ke bandara atau hotel dapat diminta sesuai lokasi dan jadwal yang disepakati.'
)


def event(kind, **data):
    with (OUT / f'{CASE}-events.jsonl').open('a') as f:
        f.write(json.dumps({'time': time.monotonic(), 'kind': kind, **data}) + '\n')


class Recorder:
    def __init__(self, layer):
        SEQ[layer] += 1
        self.layer, self.n = layer, SEQ[layer]
        self.file = None
        self.rows = []
        self.start = time.monotonic()
        self.duration = 0.0
    def frame(self, frame):
        now = time.monotonic()
        if self.file is None:
            self.file = wave.open(str(OUT / f'{CASE}-{self.layer}-{self.n}.wav'), 'wb')
            self.file.setnchannels(frame.num_channels)
            self.file.setsampwidth(2)
            self.file.setframerate(frame.sample_rate)
        self.file.writeframesraw(bytes(frame.data))
        self.rows.append({'at_ms': (now-self.start)*1000, 'duration_ms': frame.duration*1000, 'sample_rate': frame.sample_rate})
        self.duration += frame.duration
    def close(self):
        if self.file is None:
            return
        self.file.close()
        (OUT / f'{CASE}-{self.layer}-{self.n}-timing.json').write_text(json.dumps({'duration_s':self.duration, 'frames':self.rows}))
        event('audio_saved', layer=self.layer, segment=self.n, duration_s=round(self.duration,3), frames=len(self.rows))
        self.file = None


class ProbeAssistant(app.EasyRentAssistant):
    async def tts_node(self, text, model_settings):
        rec = Recorder('tts')
        async def input_text():
            async for chunk in text:
                event('tts_text', chars=len(chunk))
                yield chunk
        try:
            async for frame in Agent.default.tts_node(self, input_text(), model_settings):
                if isinstance(frame, rtc.AudioFrame):
                    rec.frame(frame)
                yield frame
        finally:
            rec.close()


BaseSession = app.AgentSession
class ProbeSession(BaseSession):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.on('agent_state_changed', lambda e: event('agent_state', state=e.new_state))
        self.on('user_state_changed', lambda e: event('user_state', state=e.new_state))
        self.on('conversation_item_added', lambda e: event('message', role=getattr(e.item,'role','handoff'), text=getattr(e.item,'text_content',''), interrupted=getattr(e.item,'interrupted',False)))
        self.on('agent_false_interruption', lambda e: event('false_interruption'))
        self.on('error', lambda e: event('error', type=type(e.error).__name__))
    def say(self, text, **kwargs):
        if text == app.UNIFORM_GREETING and 'fixed' in CASE:
            text = FIXED if 'short' not in CASE else FIXED[:FIXED.index('Selanjutnya,')]
        return super().say(text, **kwargs)


base_capture = DataStreamAudioOutput.capture_frame
base_flush = DataStreamAudioOutput.flush
base_finished = DataStreamAudioOutput._handle_playback_finished
base_clear = DataStreamAudioOutput.clear_buffer
def finished(self, data):
    payload=json.loads(data.payload)
    event('remote_playback_finished', playback_position=payload.get('playback_position'), interrupted=payload.get('interrupted'))
    return base_finished(self,data)
def clear(self):
    event('clear_buffer')
    return base_clear(self)
async def capture(self, frame):
    if not hasattr(self, '_qa_rec') or self._qa_rec.file is None:
        self._qa_rec = Recorder('adapter')
    self._qa_rec.frame(frame)
    await base_capture(self, frame)
def flush(self):
    if hasattr(self, '_qa_rec'):
        self._qa_rec.close()
    return base_flush(self)


async def entrypoint(ctx):
    global CASE
    CASE = ctx.room.name.split('-room-')[0]
    app.EasyRentAssistant = ProbeAssistant
    app.AgentSession = ProbeSession
    DataStreamAudioOutput.capture_frame = capture
    DataStreamAudioOutput.flush = flush
    DataStreamAudioOutput._handle_playback_finished = finished
    DataStreamAudioOutput.clear_buffer = clear
    event('start', variant=os.environ.get('SIMLI_QA_VARIANT','baseline'))
    await app.entrypoint(ctx)


if __name__ == '__main__':
    logging.getLogger('httpx').setLevel(logging.WARNING)
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint, prewarm_fnc=app.prewarm, agent_name='easyrent-simli-audio-qa'))
