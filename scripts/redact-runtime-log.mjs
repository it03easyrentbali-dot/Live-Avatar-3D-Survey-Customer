/** Provider SDK logs may contain participant authorization; keep diagnostics safe. */
export function redactRuntimeLog(line, secretValues = []) {
  let safe = line;
  for (const value of secretValues) if (value.length > 8) safe = safe.split(value).join("<redacted-secret>");
  return safe
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "<redacted-jwt>")
    .replace(/\b(?:RM_|SID_|ST_)[A-Za-z0-9_-]+\b/g, "<redacted-session>")
    .replace(/("(?:session_id|sessionId|sid|room_id|sessionToken|roomToken|scoped_token|api_secret)"\s*:\s*)"[^"\n]*"/g, '$1"<redacted>"');
}
