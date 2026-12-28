"""Regression checks against the installed SDK, without network/credentials."""
import unittest
from livekit.agents import AgentSession
from edge_tts_adapter import EdgeTTS
from livekit.plugins.simli.avatar import SAMPLE_RATE
from simli_audio_policy import simli_turn_handling

class AudioPolicyTests(unittest.TestCase):
    def test_native_format_agrees_with_actual_plugin(self):
        tts=EdgeTTS()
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
