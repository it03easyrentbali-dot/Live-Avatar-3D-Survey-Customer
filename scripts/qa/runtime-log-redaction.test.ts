import { expect, test } from "bun:test";
import { redactRuntimeLog } from "../redact-runtime-log.mjs";
test("provider SDK logs cannot echo configured secrets, JWTs or session identifiers",()=>{
  const line='api-secret=private-master-token {"room_id":"RM_sensitive","sessionToken":"temporary-value"} eyJhbGciOiJIUzI1NiJ9.eyJleHAiOjF9.signature';
  const safe=redactRuntimeLog(line,["private-master-token"]);
  for(const value of ["private-master-token","RM_sensitive","temporary-value","eyJhbGci"])expect(safe.includes(value)).toBe(false);
  expect(redactRuntimeLog('HTTP403 PLAN_REQUIRED',[])).toBe('HTTP403 PLAN_REQUIRED');
});
