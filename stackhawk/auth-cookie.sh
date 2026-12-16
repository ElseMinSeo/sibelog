#!/bin/sh
# HawkScan 스캔 사용자의 로그인 쿠키 값을 찍는다 (앱이 쓰는 @supabase/ssr 형식: base64-<세션 JSON의 base64url>).
# 쓰는 법: SCAN_AUTH_COOKIE=$(sh stackhawk/auth-cookie.sh) hawk scan
# 필요: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (.env.local), SCAN_USER_PASSWORD
#       (스캔 사용자는 stackhawk/record-server-actions.mjs 가 만든다)
# 세션은 로컬 Supabase의 jwt_expiry(1시간) 동안 유효하다. 스캔마다 새로 만든다.
set -eu
SB="${NEXT_PUBLIC_SUPABASE_URL:-http://127.0.0.1:54321}"
EMAIL="${SCAN_USER_EMAIL:-hawkscan@test.local}"
case "$SB" in
  http://127.0.0.1*|http://localhost*) ;;
  *) echo "로컬 Supabase에서만 쓴다: $SB" >&2; exit 1 ;;
esac
SESSION=$(curl -sf -X POST "$SB/auth/v1/token?grant_type=password" \
  -H "apikey: $NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$SCAN_USER_PASSWORD\"}")
printf 'base64-%s\n' "$(printf '%s' "$SESSION" | base64 | tr -d '\n=' | tr '+/' '-_')"
