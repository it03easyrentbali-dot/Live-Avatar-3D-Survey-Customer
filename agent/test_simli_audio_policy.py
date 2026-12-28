"""Regression checks against the installed SDK, without network/credentials."""
import unittest
from livekit.agents import AgentSession
from livekit.plugins import elevenlabs
from livekit.plugins.simli.avatar import SAMPLE_RATE
from simli_audio_policy import SIMLI_TTS_ENCODING, simli_turn_handling

class AudioPolicyTests(unittest.TestCase):
    def test_native_format_agrees_with_actual_plugin(self):
        tts=elevenlabs.TTS(api_key='local-test-only',encoding=SIMLI_TTS_ENCODING,model='eleven_flash_v2_5',auto_mode=False,chunk_length_schedule=[120,160,250,290])
        self.assertEqual(tts.sample_rate,SAMPLE_RATE)
        self.assertEqual(tts.num_channels,1)
    def test_dev_does_not_auto_select_adaptive_interruption(self):
        session=AgentSession(turn_handling=simli_turn_handling())
        self.assertEqual(session.interruption_detection,'vad')
        self.assertTrue(session.options.interruption['enabled'])
        self.assertEqual(session.options.interruption['min_words'],2)
        self.assertFalse(session.options.interruption['resume_false_interruption'])
    def test_policy_is_not_shared_mutable_state(self):
        a=simli_turn_handling();a['interruption']['enabled']=False
        self.assertTrue(simli_turn_handling()['interruption']['enabled'])

if __name__=='__main__':unittest.main()
