# AI Error Handling & Retries

Source of truth: `friends-mobile/lib/ai/ai-service.ts` (`callAI`, `AIErrorType`, `calculateRetryDelay`, the friendly-message builder). Applies to Anthropic and Gemini calls alike. See [AI_EXTRACTION_STRATEGY.md](AI_EXTRACTION_STRATEGY.md) for the pipeline around it.

## Retry

`callAI` retries a failed request only when the error is classified retryable, up to `MAX_RETRIES = 3`.

| Setting | Value |
|---|---|
| Max retries | 3 |
| Delay | `1000 ms × 2^attempt`, so 1 s, 2 s, 4 s |
| Jitter | random 0 to 500 ms added |
| Cap | 10 s |
| `Retry-After` | if the provider sends one, it replaces the computed delay |
| Request timeout | 60 s (Anthropic calls) |

## Classification

`classifyError` maps the provider error (status code, then message text) to one of nine types:

| Type | Retryable | Meaning for the user |
|---|---|---|
| `RATE_LIMIT` | yes | 429, wait and retry |
| `QUOTA_EXCEEDED` | **no** | billing or quota; retrying would burn more quota |
| `INVALID_API_KEY` | no | 401/403; fix the key in Settings |
| `NETWORK_ERROR` | yes | connection problem |
| `TIMEOUT` | yes | try a shorter story or retry |
| `INVALID_RESPONSE` | mostly no | not parseable as JSON; an empty response counts as retryable |
| `CONTENT_POLICY` | no | rephrase the story |
| `SERVER_ERROR` | yes for 5xx | provider outage |
| `UNKNOWN` | no | anything else |

Message matching is substring based on the error text, so a provider that changes its wording can fall through to `UNKNOWN`.

## What the user sees

The raw SDK error is wrapped in a short message that names the provider plus a "Tip:" line, for example:

```
Gemini rate limit reached. Please wait a moment and try again.
Tip: Try again in a few minutes, or consider upgrading your API plan for higher limits.
```

The original error and its `errorType` stay on the thrown error (`originalError`, `errorType`) for the developer screens. Do not put the full story text or keys in the message.

## Local rate limit

`lib/ai/rate-limit.ts`: a sliding window of **20 calls per 60 s** (`AI_RATE_LIMIT`), checked in `callAI` (first attempt only, retries do not count) and in `callAISession`. When the window is full it throws `AIRateLimitError` (with `retryAfterMs`) before any request is made. It lives in memory and resets on app restart. It protects the user's own API quota from loops and double taps; it is not a provider quota.

## Not implemented

- **Fallback to another model** when one provider fails.
- **Partial results**: a response that is only half valid JSON fails the whole extraction.
- **Offline queue**: stories saved without a connection are not extracted later automatically; the user re-runs extraction from the story screen.

## Testing

`lib/ai/__tests__/ai-service.test.ts` covers response parsing and provider calls with mocked SDKs; `lib/ai/__tests__/rate-limit.test.ts` covers the window. Retry timing and classification of real provider errors are not covered; to try them by hand use an invalid key (`INVALID_API_KEY`), airplane mode (`NETWORK_ERROR`) and a very long story (`TIMEOUT`).
