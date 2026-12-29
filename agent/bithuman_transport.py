"""Select a responsive DNS route to the same official bitHuman HTTPS API.

Only read-only credential validation probes race. Minting and Cloud
startup each use one selected connection; no duplicate paid starts or IP list
is persisted. Hostname/SNI, certificate verification and API contract stay intact.
"""
from __future__ import annotations

import asyncio
import socket

import aiohttp
from aiohttp.abc import AbstractResolver

OFFICIAL_HOST = "api.bithuman.ai"
VALIDATE_URL = f"https://{OFFICIAL_HOST}/v1/validate"
MAX_ROUTES = 4


class CloudTransportError(RuntimeError):
    """Safe connectivity error without auth or upstream response contents."""


class OfficialAddressResolver(AbstractResolver):
    def __init__(self, address: dict):
        self.address = address

    async def resolve(self, host: str, port: int = 0, family: int = socket.AF_UNSPEC):
        if host != OFFICIAL_HOST or port != 443:
            raise OSError("Unexpected bitHuman API destination")
        return [{**self.address, "hostname": host, "port": port,
                 "flags": socket.AI_NUMERICHOST}]

    async def close(self):
        pass


async def resolve_addresses() -> list[dict]:
    records = await asyncio.wait_for(asyncio.get_running_loop().getaddrinfo(
        OFFICIAL_HOST, 443, type=socket.SOCK_STREAM), timeout=3)
    addresses = []
    seen = set()
    for family, _, proto, _, address in records:
        ip = address[0]
        if ip not in seen:
            addresses.append({"host": ip, "family": family, "proto": proto})
            seen.add(ip)
        if len(addresses) == MAX_ROUTES:
            break
    return addresses


async def probe_address(address: dict, master_secret: str) -> aiohttp.ClientSession | None:
    connector = aiohttp.TCPConnector(resolver=OfficialAddressResolver(address),
                                     family=address["family"])
    http = aiohttp.ClientSession(connector=connector)
    keep = False
    try:
        # An unauthenticated response may be generated at the edge while the
        # authenticated backend route is stalled. Validate the actual key;
        # it travels only in this official-host server request, never defaults.
        async with http.post(VALIDATE_URL, headers={"Content-Type": "application/json",
                                                  "api-secret": master_secret},
                             timeout=aiohttp.ClientTimeout(total=5),
                             allow_redirects=False) as response:
            payload = await response.json(content_type=None)
            keep = response.status == 200 and isinstance(payload, dict) and isinstance(payload.get("valid"), bool)
        return http if keep else None
    except (aiohttp.ClientError, OSError, ValueError, asyncio.TimeoutError):
        return None
    finally:
        if not keep:
            await http.close()


async def open_cloud_http(master_secret: str) -> aiohttp.ClientSession:
    tasks = []
    winner = None
    delivered = False
    try:
        addresses = await resolve_addresses()
        tasks = [asyncio.create_task(probe_address(a, master_secret)) for a in addresses]
        for completed in asyncio.as_completed(tasks):
            candidate = await completed
            if candidate is not None:
                winner = candidate
                break
        if winner is None:
            raise CloudTransportError(
                "bitHuman belum dapat dijangkau melalui rute HTTPS resmi "
                "(BITHUMAN_NETWORK_UNAVAILABLE). Avatar belum dimulai.")
        delivered = True
        return winner
    except asyncio.CancelledError:
        raise
    except (OSError, asyncio.TimeoutError):
        raise CloudTransportError(
            "bitHuman gagal menyelesaikan koneksi DNS/HTTPS "
            "(BITHUMAN_NETWORK_UNAVAILABLE). Avatar belum dimulai.") from None
    finally:
        for task in tasks:
            if not task.done():
                task.cancel()
        try:
            results = await asyncio.gather(*tasks, return_exceptions=True)
        except asyncio.CancelledError:
            if winner is not None:
                await winner.close()
            raise
        for result in results:
            if result is not None and not isinstance(result, BaseException):
                if result is not winner or not delivered:
                    await result.close()
