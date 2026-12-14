# Phone app call sync: API

The Sunset CRM phone app (Android) reads the phone's own call log and sends the calls made to
leads. Calls go out on the phone's SIM, so no telecom API is needed. All paths are under
`https://crm.sunsetgroup.tech/api/v1`.

## Sign in

```http
POST /auth/login
{"job_id": "20260001", "password": "..."}
```

The response has `access_token` (30 minutes) and `refresh_token` (7 days). Send
`Authorization: Bearer <access_token>` on every call. When a call returns 401, get new tokens.
Each refresh token works once:

```http
POST /auth/refresh
{"refresh_token": "..."}
```

When refresh fails, show the sign-in screen. `POST /auth/logout {"refresh_token": "..."}` signs out.

## 1. Which numbers are leads?

The app asks first, and sends only calls to leads, so personal calls never leave the phone.

```http
POST /crm/call-sync/match
{"phones": ["+8801712340001", "01811111111"]}
```

```json
{"matches": [{"phone": "+8801712340001", "mobile": "01712340001",
              "lead_id": "…", "lead_code": "L000123", "name": "Rahim Uddin"}]}
```

- Numbers in any Bangladeshi format work (`+880…`, `880…`, `01…`, with spaces or dashes).
- A batch can hold up to 500 numbers.
- Only leads the signed-in user can see in the CRM are returned.

## 2. Send calls

```http
POST /crm/call-sync
{
  "device_id": "a1b2c3d4",
  "calls": [
    {"call_id": "5821", "phone": "+8801712340001", "call_type": "outgoing",
     "started_at": "2026-12-14T06:30:00Z", "duration_seconds": 125, "lead_code": "L000123"}
  ]
}
```

| Field | Rules |
| --- | --- |
| `device_id` | 4–60 characters, stable for the app install (e.g. Android ID). |
| `call_id` | The call log's `_ID`, up to 50 characters. `device_id` + `call_id` identify the call. |
| `call_type` | `outgoing`, `incoming` or `missed`. Send Android REJECTED and BLOCKED as `missed`. |
| `started_at` | ISO 8601. Send UTC (`Z`) or include the offset; a time without an offset is read as UTC. |
| `duration_seconds` | 0–86400. |
| `lead_code` | Optional: the lead the user tapped Call on. It is used only when the number dialled is that lead's. |

```json
{"saved": 1, "duplicate": 0, "not_a_lead": 0,
 "results": [{"call_id": "5821", "status": "saved", "lead_code": "L000123", "connected": true}]}
```

- **Status per call:**
  - `saved`: stored on the lead;
  - `duplicate`: already stored, so sending the same call again is safe;
  - `not_a_lead`: ignored and not stored.
- **Connected:** a call counts as connected when it is not missed and lasted at least 1 second. An outgoing call
  with 0 seconds shows as "Not connected".
- **Needs CRM Edit permission:** without it, the call returns 403.
- **Batch size:** up to 500 calls per request.
- **Retries:** on a network error, send the same batch again.

The calls appear in the lead's **Call Log** tab as "Phone app". They also appear in the **Call log** and
**Call log details** reports, which have Connected and Not connected counts and a Result column.
