"""Offline lifecycle checks; optional real synthesis exercised separately."""
import asyncio
import unittest
from unittest.mock import patch, AsyncMock
from livekit.agents import APIError
from edge_tts_adapter import EdgeTTS, EdgeChunkedStream, EDGE_VOICE, shared_edge_tts

class Emitter:
    def initialize(self, **kwargs):self.options=kwargs
    def push(self, data):self.data=data
    def push_frame(self, frame):self.data=frame

class EdgeAdapterTests(unittest.IsolatedAsyncioTestCase):
    async def test_shared_buffer_preserves_whole_benchmark_answer(self):
        adapter=shared_edge_tts()
        tokenizer=adapter._sentence_tokenizer.stream()
        for fragment in ['Tarif Avanza lepas kunci Rp350.000. ', 'Sopir dan BBM Rp850.000. ', 'Konfirmasi harga ke tim Easy Rent Bali.']:
            tokenizer.push_text(fragment)
        tokenizer.end_input()
        chunks=[event.token async for event in tokenizer]
        await tokenizer.aclose()
        self.assertEqual(len(chunks),1)
        self.assertIn('Rp350.000',chunks[0])
        self.assertIn('Rp850.000',chunks[0])

    async def test_decoder_contract_uses_mp3_not_raw_pcm(self):
        class Communicate:
            def __init__(self,*a,**kw):
                self.test_voice=a[1]
                assert self.test_voice==EDGE_VOICE
            async def stream(self):yield {'type':'audio','data':b'mp3-fixture'}
        owner=EdgeTTS(sample_rate=24000)
        # Call actual _run, with only the external boundary and emitter replaced.
        probe=object.__new__(EdgeChunkedStream);probe._tts=owner;probe._input_text='Halo Bali'
        emitter=Emitter()
        with patch('edge_tts_adapter.edge_tts.Communicate',Communicate), patch('edge_tts_adapter.decode_mp3',AsyncMock(return_value=[b'pcm-frame'])) as decoder:
            await probe._run(emitter)
        decoder.assert_awaited_once_with(b'mp3-fixture',24000)
        self.assertEqual(emitter.options['mime_type'],'audio/pcm')
        self.assertEqual(emitter.options['sample_rate'],24000)
        self.assertEqual(emitter.data,b'pcm-frame')

    async def test_prefetch_is_bounded_and_preserves_output_order(self):
        active=0;peak=0
        async def fetch(text):
            nonlocal active,peak
            active+=1;peak=max(peak,active)
            try:
                await asyncio.sleep((5-int(text))*.005)
                return text.encode()
            finally:active-=1
        async def decode(data,rate):return [data]
        class OrderedEmitter(Emitter):
            def __init__(self):self.frames=[]
            def push_frame(self,frame):self.frames.append(frame)
        probe=object.__new__(EdgeChunkedStream);probe._tts=EdgeTTS();probe._input_text='test'
        emitter=OrderedEmitter()
        with patch('edge_tts_adapter.speech_chunks',return_value=['0','1','2','3','4']), patch('edge_tts_adapter.fetch_mp3',fetch), patch('edge_tts_adapter.decode_mp3',decode):
            await probe._run(emitter)
        self.assertEqual(emitter.frames,[b'0',b'1',b'2',b'3',b'4'])
        self.assertLessEqual(peak,3)
        self.assertGreater(peak,1)

    async def test_partial_response_is_not_released(self):
        class Communicate:
            def __init__(self,*a,**kw):pass
            async def stream(self):
                yield {'type':'audio','data':b'partial-mp3'}
                raise RuntimeError('truncated service response')
        owner=EdgeTTS();probe=object.__new__(EdgeChunkedStream);probe._tts=owner;probe._input_text='Halo'
        emitter=Emitter()
        with patch('edge_tts_adapter.edge_tts.Communicate',Communicate):
            with self.assertRaises(APIError):await probe._run(emitter)
        self.assertFalse(hasattr(emitter,'data'))

    async def test_stream_close_cancels_and_closes_service(self):
        started=asyncio.Event();closed=asyncio.Event()
        class Communicate:
            def __init__(self,*a,**kw):pass
            async def stream(self):
                try:
                    started.set()
                    await asyncio.Event().wait()
                    yield {}
                finally:closed.set()
        owner=EdgeTTS()
        with patch('edge_tts_adapter.edge_tts.Communicate',Communicate):
            stream=owner.synthesize('Pertanyaan panjang')
            await asyncio.wait_for(started.wait(),2)
            await asyncio.wait_for(stream.aclose(),2)
        self.assertTrue(closed.is_set())
        self.assertTrue(stream.done)

    async def test_service_error_is_sanitized_and_not_retried(self):
        class Communicate:
            def __init__(self,*a,**kw):pass
            async def stream(self):
                raise RuntimeError('private service details')
                yield {}
        owner=EdgeTTS();probe=object.__new__(EdgeChunkedStream);probe._tts=owner;probe._input_text='Halo'
        with patch('edge_tts_adapter.edge_tts.Communicate',Communicate):
            with self.assertRaises(APIError) as result:await probe._run(Emitter())
        self.assertFalse(result.exception.retryable)
        self.assertNotIn('private',str(result.exception))

if __name__=='__main__':unittest.main()
