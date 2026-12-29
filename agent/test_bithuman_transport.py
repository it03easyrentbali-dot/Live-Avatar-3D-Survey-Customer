"""Read-only edge selection: no duplicate mint/start or credentials outside HTTPS."""
import asyncio
import socket
import unittest
from unittest.mock import AsyncMock, patch

from bithuman_transport import open_cloud_http, probe_address, CloudTransportError, OfficialAddressResolver


class Session:
    def __init__(self):
        self.close = AsyncMock()


class RouteTests(unittest.IsolatedAsyncioTestCase):
    async def test_probe_validates_server_key_without_starting_avatar(self):
        class Response:
            status = 200
            async def json(self, **kw): return {'valid':True}
            async def __aenter__(self): return self
            async def __aexit__(self, *args): pass
        class HTTP:
            def __init__(self): self.close=AsyncMock(); self.calls=[]
            def post(self,url,**kw): self.calls.append((url,kw)); return Response()
        http=HTTP()
        with patch('bithuman_transport.aiohttp.ClientSession',return_value=http), patch('bithuman_transport.aiohttp.TCPConnector'):
            result=await probe_address({'family':socket.AF_INET},'server-only-key')
        self.assertIs(result,http)
        self.assertEqual(len(http.calls),1)
        url,kw=http.calls[0]
        self.assertEqual(url,'https://api.bithuman.ai/v1/validate')
        self.assertEqual(kw['headers'],{'Content-Type':'application/json','api-secret':'server-only-key'})
        self.assertNotIn('json',kw)
        self.assertFalse(kw['allow_redirects'])
        self.assertEqual(kw['timeout'].total,5)
        http.close.assert_not_awaited()

    async def test_unresponsive_first_address_does_not_block_healthy_edge(self):
        winner = Session()
        closed = asyncio.Event()

        async def probe(address, secret):
            if address['host'] == '192.0.2.2':
                return winner
            try:
                await asyncio.Event().wait()
            finally:
                closed.set()

        with patch('bithuman_transport.resolve_addresses', AsyncMock(return_value=[{'host':'192.0.2.1'}, {'host':'192.0.2.2'}])), patch('bithuman_transport.probe_address', side_effect=probe):
            result = await asyncio.wait_for(open_cloud_http('key'), timeout=0.2)
        self.assertIs(result, winner)
        self.assertTrue(closed.is_set())
        winner.close.assert_not_awaited()

    async def test_unused_successful_sessions_are_closed(self):
        sessions = [Session(), Session()]
        with patch('bithuman_transport.resolve_addresses', AsyncMock(return_value=[{}, {}])), patch('bithuman_transport.probe_address', AsyncMock(side_effect=sessions)):
            winner = await open_cloud_http('key')
        loser = next(s for s in sessions if s is not winner)
        loser.close.assert_awaited_once()
        winner.close.assert_not_awaited()

    async def test_unavailable_edges_give_safe_error(self):
        with patch('bithuman_transport.resolve_addresses', AsyncMock(return_value=[{}])), patch('bithuman_transport.probe_address', AsyncMock(return_value=None)):
            with self.assertRaisesRegex(CloudTransportError, 'BITHUMAN_NETWORK_UNAVAILABLE'):
                await open_cloud_http('key')

    async def test_cancel_closes_finished_session_and_cancels_pending_probe(self):
        ready = Session()
        cancel_seen = asyncio.Event()
        async def probe(address, secret):
            if address.get('ready'):
                return ready
            try:
                await asyncio.Event().wait()
            finally:
                cancel_seen.set()
        with patch('bithuman_transport.resolve_addresses', AsyncMock(return_value=[{'ready':True}, {}])), patch('bithuman_transport.probe_address', side_effect=probe):
            task = asyncio.create_task(open_cloud_http('key'))
            await asyncio.sleep(0)
            task.cancel()
            with self.assertRaises(asyncio.CancelledError):
                await task
        ready.close.assert_awaited_once()
        self.assertTrue(cancel_seen.is_set())

    async def test_resolver_preserves_official_hostname_and_rejects_other_hosts(self):
        address = {'host':'192.0.2.1','family':socket.AF_INET,'proto':socket.IPPROTO_TCP}
        resolver = OfficialAddressResolver(address)
        result = await resolver.resolve('api.bithuman.ai',443)
        self.assertEqual(result[0]['hostname'], 'api.bithuman.ai')
        self.assertEqual(result[0]['host'], '192.0.2.1')
        with self.assertRaises(OSError):
            await resolver.resolve('unapproved.invalid',443)
        await resolver.close()


if __name__ == '__main__':
    unittest.main()
