"""Offline official-boundary checks: credentials never fall back to master."""
import asyncio
import os
import unittest
from unittest.mock import patch,AsyncMock
from types import SimpleNamespace
from bithuman_cloud import mint_runtime_token,start_cloud_avatar,CloudSessionError,AVATAR_IDENTITY,RoutedCloudAvatarSession,CLOUD_URL
from livekit.plugins import bithuman
from livekit.agents import APIStatusError
from livekit.agents import APIConnectOptions

class Response:
    status=200
    async def json(self,**kw):return {'scoped_token':'short-lived-room-token'}
    async def __aenter__(self):return self
    async def __aexit__(self,*a):pass
class HTTP:
    def __init__(self,response):self.response=response;self.calls=[];self.close=AsyncMock()
    def post(self,url,**kw):self.calls.append((url,kw));return self.response
    async def __aenter__(self):return self
    async def __aexit__(self,*a):pass

class CloudTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.routed_http = HTTP(Response())
        self.route_patch = patch('bithuman_cloud.open_cloud_http', AsyncMock(return_value=self.routed_http))
        self.route_patch.start()
        self.addCleanup(self.route_patch.stop)

    async def test_mint_scope_room_and_response_contract(self):
        http=HTTP(Response())
        with patch('bithuman_cloud.aiohttp.ClientSession',return_value=http):
            token=await mint_runtime_token(master_secret='master-only-server',agent_code='AGENT',room_name='one-room',livekit_url='wss://local.invalid')
        self.assertEqual(token,'short-lived-room-token')
        url,request=http.calls[0]
        self.assertEqual(request['json'],{'scope':'livekit-cloud','agent_code':'AGENT','room_name':'one-room','livekit_url':'wss://local.invalid'})
        self.assertFalse(request['allow_redirects'])
        self.assertEqual(request['headers']['api-secret'],'master-only-server')

    async def test_bad_mint_never_becomes_master_fallback(self):
        response=Response();response.status=401;http=HTTP(response)
        with patch('bithuman_cloud.aiohttp.ClientSession',return_value=http):
            with self.assertRaisesRegex(CloudSessionError,'HTTP 401'):
                await mint_runtime_token(master_secret='private-master',agent_code='A',room_name='R',livekit_url='wss://local.invalid')

    async def test_official_plugin_cloud_receives_scoped_token_not_environment_master(self):
        room=SimpleNamespace(name='one-room')
        with patch.dict(os.environ,{'BITHUMAN_API_SECRET':'private-master','BITHUMAN_MODEL_PATH':''}), patch('bithuman_cloud.mint_runtime_token',AsyncMock(return_value='scoped-room-token')), patch.object(bithuman.AvatarSession,'start',AsyncMock()), patch.object(bithuman.AvatarSession,'wait_for_join',AsyncMock()):
            avatar=await start_cloud_avatar(object(),room,master_secret='private-master',agent_code='A',livekit_url='wss://local.invalid')
        self.assertEqual(avatar._mode,'cloud')
        self.assertEqual(avatar._api_secret,'scoped-room-token')
        self.assertEqual(avatar._model,'expression-2')
        self.assertEqual(avatar.avatar_identity,AVATAR_IDENTITY)
        self.assertIs(avatar._ensure_http_session(),self.routed_http)
        with patch.object(avatar,'_send_request_with_retry',AsyncMock()) as send:
            await avatar._send_json_request('wss://local.invalid','short-lived-lk-token','one-room')
        request=send.await_args.kwargs
        self.assertEqual(request['headers']['api-secret'],'scoped-room-token')
        self.assertNotIn('private-master',str(request))
        self.assertEqual(request['json_data']['model'],'expression-2')

    async def test_plan_refusal_is_friendly_and_does_not_leak_response(self):
        room=SimpleNamespace(name='one-room')
        error=APIStatusError('refused',status_code=403,body='{"error":{"code":"PLAN_REQUIRED","private":"should-not-appear"}}')
        with patch('bithuman_cloud.mint_runtime_token',AsyncMock(return_value='scoped-room-token')), patch.object(bithuman.AvatarSession,'start',AsyncMock(side_effect=error)), patch.object(bithuman.AvatarSession,'aclose',AsyncMock()) as close:
            with self.assertRaises(CloudSessionError) as result:
                await start_cloud_avatar(object(),room,master_secret='master',agent_code='A',livekit_url='wss://local.invalid')
        self.assertIn('PLAN_REQUIRED',str(result.exception))
        self.assertIn('Creator',str(result.exception))
        self.assertNotIn('should-not-appear',str(result.exception))
        close.assert_awaited_once()
        self.routed_http.close.assert_awaited_once()

    async def test_mint_cancellation_propagates(self):
        class Waiting(Response):
            async def json(self,**kw):await asyncio.Event().wait()
        with patch('bithuman_cloud.aiohttp.ClientSession',return_value=HTTP(Waiting())):
            task=asyncio.create_task(mint_runtime_token(master_secret='master',agent_code='A',room_name='R',livekit_url='wss://local.invalid'))
            await asyncio.sleep(0)
            task.cancel()
            with self.assertRaises(asyncio.CancelledError):await task

    async def test_actual_sdk_sends_one_start_on_selected_session_with_scoped_token(self):
        class Refused(Response):
            status=403
            ok=False
            async def text(self):return '{"error":{"code":"PLAN_REQUIRED"}}'
        http=HTTP(Refused())
        avatar=RoutedCloudAvatarSession(http=http,api_url=CLOUD_URL,api_secret='scoped-token',avatar_id='A',model='expression-2',conn_options=APIConnectOptions(max_retry=0,timeout=20))
        try:
            with self.assertRaises(APIStatusError) as result:
                await avatar._send_json_request('wss://local.invalid','short-lived-lk-token','one-room')
            self.assertEqual(result.exception.status_code,403)
            self.assertEqual(len(http.calls),1)
            url,kw=http.calls[0]
            self.assertEqual(url,CLOUD_URL)
            self.assertEqual(kw['headers']['api-secret'],'scoped-token')
            self.assertEqual(kw['json']['model'],'expression-2')
        finally:
            await avatar.aclose()
        http.close.assert_awaited_once()

    async def test_mint_timeout_is_safe_and_stops_before_avatar_start(self):
        class TimedOut(Response):
            async def __aenter__(self):
                raise asyncio.TimeoutError('private-upstream-detail')
        http = HTTP(TimedOut())
        with patch('bithuman_cloud.open_cloud_http', AsyncMock(return_value=http)), patch.object(bithuman.AvatarSession, 'start', AsyncMock()) as start:
            with self.assertRaises(CloudSessionError) as result:
                await start_cloud_avatar(object(), SimpleNamespace(name='one-room'), master_secret='private-master', agent_code='A', livekit_url='wss://local.invalid')
        message = str(result.exception)
        self.assertIn('BITHUMAN_AUTH_TIMEOUT', message)
        self.assertIn('20 detik', message)
        self.assertNotIn('TimeoutError', message)
        self.assertNotIn('private-', message)
        self.assertNotIn('PLAN_REQUIRED', message)
        self.assertEqual(len(http.calls), 1)
        self.assertEqual(http.calls[0][1]['timeout'].total, 20)
        start.assert_not_awaited()
        http.close.assert_awaited_once()

    async def test_cloud_start_timeout_is_distinct_and_closes_plugin(self):
        with patch('bithuman_cloud.mint_runtime_token', AsyncMock(return_value='scoped-room-token')), patch.object(bithuman.AvatarSession, 'start', AsyncMock(side_effect=asyncio.TimeoutError('private-upstream-detail'))), patch.object(bithuman.AvatarSession, 'aclose', AsyncMock()) as close:
            with self.assertRaises(CloudSessionError) as result:
                await start_cloud_avatar(object(), SimpleNamespace(name='one-room'), master_secret='private-master', agent_code='A', livekit_url='wss://local.invalid')
        message = str(result.exception)
        self.assertIn('BITHUMAN_AVATAR_TIMEOUT', message)
        self.assertNotIn('BITHUMAN_AUTH_TIMEOUT', message)
        self.assertNotIn('private-', message)
        self.assertNotIn('PLAN_REQUIRED', message)
        close.assert_awaited_once()

if __name__=='__main__':unittest.main()
