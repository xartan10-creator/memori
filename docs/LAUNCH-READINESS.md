# Memori — launch readiness, 22 December 2026

## Locked product
The approved cinematic tabletop and phone/projector reveal are unchanged. Guest defaults 6 photos, 2 notes, 1 voice recording of up to 60 seconds. Four guest languages. Both managers can control reveal. Seven-day guest access enforced by database. No paid plan or destructive data cleanup authorized.

## Evidence from the dedicated test project
- 10 public tables have RLS enabled; both media buckets are private. A read-only query with a synthetic, unregistered authenticated anonymous identity returned zero rows from the 10 public tables and private storage objects. Manager role helper checks the verified Auth email, not user-editable metadata. Ingest and verification are service-only; manager wrappers require assigned roles. This is an internal audit, not a third-party penetration test.
- Lifecycle cron is enabled, every minute; last checked run succeeded.
- Recorded object usage: 137,645,721 bytes in 4 videos and 14,474,777 bytes in 70 media objects (152,120,498 bytes total, ~152 MB). This is a snapshot, not monthly usage or reserved bytes.
- The security advisor flags anonymous-role policies (intentional guest auth; specific policies must continue to be checked) and leaked-password protection not enabled. Health advisor reported no findings; performance advisor reported one informational unindexed foreign key and unused indexes. Do not disable RLS or remove indexes just because the test project has low traffic.
- No pending/failed contributions in the count snapshot (67 photos, 8 notes, 3 tapes ready; 12 removed photo records). No private images or names were read for the audit.
- Local tests cover four-language copy, large film planning, 30 FPS timing/missed-frame detection, real MP4 fixtures and malformed containers, recovery and reveal playback. Actual concurrent guest load and physical-device checks remain necessary.

## Storage and transfer
A maximum contribution per guest uses 6 x 400,000 JPEG bytes + 1 x (44 + 60 x 32,000) WAV bytes = 4,320,044 bytes, excluding notes stored in the database. Two finished films reserve 90 MB maximum. At defaults:
- 100 fully participating guests: up to 522 MB including both films.
- 200: up to 954 MB (exceeds the 800 MB shared internal media guard).
- 500: up to 2.25 GB.
- At 30 MB per phone film, 500 downloads = 15 GB; a viewing plus a download = 30 GB. Range requests, retries and other traffic are additional. 5 GB uncached and 5 GB cached pools are separate, not a guaranteed 10 GB per event. A private signed URL may not benefit from cache sharing.
- The project-wide guard currently counts media plus album reservations but does not reserve missing album slots in advance. Therefore collection can exhaust the budget before rendering. V1.3.2 adds estimates and specific error messages but does not change the server admission policy. Proposed next server change: under the existing media-budget advisory lock, reserve up to 45 MB for each missing film of each collecting/preparing event; check at start of collection and on new media admission, preserving idempotent retries. Test multiple simultaneous events and existing reservations in rollback/synthetic tests before deploying. No existing memories should be removed.
- The plan helper uses decimal storage units, full allowances and one event's settings. It does not know monthly transfer consumption or other events' future contributions. It must not be advertised as a guaranteed capacity meter.

## Deployment and operating decisions
1. Keep GitHub as source control. GitHub Pages terms prohibit running a commercial SaaS on its free hosting. For launch, use a host permitting this use; Cloudflare Pages provides a free static-assets tier. This requires account connection, reviewing CORS allowlists in all three edge functions, organizer PKCE redirects, public invitation URLs, exact origin checks, and existing guest session continuity (browser storage is per origin). Keep the test link working; never silently migrate an active event. Do not enable any paid plan.
2. Cloudflare R2 standard storage offers 10 GB-month included and free egress, but requires enabling a usage-billed subscription. Do not activate without explicit approval and implementing quota monitoring/limits. Preserve private storage authorization and time-limited links. A separate R2 integration is a migration, not a setting toggle.
3. Default Supabase SMTP is restricted to project team members. A real organizer needs a custom SMTP provider, verified sender and external-email end-to-end test. Compare Brevo/Resend free tiers and verify sender requirements; no signup or billing changes without user approval.
4. Anonymous signup has a default 30 requests/hour per IP. A venue Wi-Fi public IP may be shared by hundreds of guests. Confirm actual project configuration, implement free Turnstile if approved, then carefully test controlled simultaneous joins and adjust rate limits only after anti-abuse protection. No large traffic test on the active event.
5. Preserve seven-day guest access. Decide administrator archive retention and create/verify a private backup before any destructive cleanup. Automatic event archive is not deletion. Do not auto-delete existing events.
6. A normal browser remembers the guest. Clearing both localStorage and IndexedDB (including Private Browsing) can remove the guest credential permanently; names are not authentication. Optional secure recovery code requires deliberate product design and authorization; never recover another guest's memories by name.
7. Before first paid wedding: verify organizer external magic link, normal iPhone and Android browser re-entry, actual poor-network retries; full projector audio/HDMI/offline MP4 fallback, portrait playback/download, 15-minute signed-url replay refresh, scheduled reveal and seven-day expiry; backups/retention and applicable privacy/consent disclosures. Physical-device and controlled load testing cannot be replaced with planner simulation. Organizer/admin dashboard localization is still pending.

## Sources
- Supabase free limits: https://supabase.com/pricing
- Anonymous auth and IP rate limits: https://supabase.com/docs/guides/auth/auth-anonymous
- Default and custom SMTP: https://supabase.com/docs/guides/auth/auth-smtp
- GitHub Pages terms: https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features#pages
- Cloudflare Pages free static asset requests: https://developers.cloudflare.com/pages/functions/pricing/
- Cloudflare R2 free allowance and billing: https://developers.cloudflare.com/r2/pricing/ and https://developers.cloudflare.com/r2/get-started/
- Cloudflare Turnstile: https://developers.cloudflare.com/turnstile/plans/
- Brevo free plan: https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan
