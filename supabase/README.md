# Memori V1.0 — Phase 1

Database foundation applied to the dedicated development Supabase project on 2026-12-19. The existing V0.9 frontend remains unchanged and does not yet read or write this database.

## Database and roles

Nine public tables: `admins`, `events`, `organizers`, `guests`, `event_settings`, `contributions`, `albums`, `render_jobs`, `activity_logs`. All have RLS and explicit client grants.

- Admins are explicitly provisioned by a trusted operator after the first verified, nonanonymous Auth account is created. Do not add an unverified email or create an admin from client-supplied claims.
- Organizer permissions are assigned by admin to a verified email address, compared against the current Auth user record. Revoking the assignment takes effect at the database. Anonymous users cannot become organizers or admins. Magic-link delivery and redirects are not configured yet.
- Guests will use Supabase Auth anonymous sign-in (must be enabled and rate-limited in the next phase), then call `memori_lookup_event` and `memori_join_event` with the event join code. Persist the authenticated session on the device; clearing browser data can create a new identity. Joining twice under the same identity returns the same guest ID and preserves their name.
- Every event uses a random UUID join code as an invitation capability. Treat it as shareable only with intended guests; it is not an organizer or admin credential. Do not expose an event directory. 
- Private, fixed-search-path definer routines implement authorization; public RPC wrappers are invoker routines with explicitly granted execution. Direct browser writes to contributions, album verification, guest counters, roles, event state, and render jobs are denied. Only admins can directly edit event metadata and settings.
- Default quotas per guest: **6 photos, 2 notes, 1 tape (60 seconds)**. Each event may override them; NULL means no fixed per-guest count limit and 0 disables a type. Reservation counters include pending/failed/removed contributions to prevent bypass and repeated removal abuse. The service still needs event-wide storage/request budgets.

## RPC contract

All public RPC names have the `memori_` prefix.
- `create_event(title, event_date, event_type)` — admin only; auto-creates settings.
- `set_organizer(event, email, enabled)` — admin only; assignment/revocation.
- `lookup_event(code)` — authenticated; minimal event data for the exact join code.
- `join_event(code, display_name)` — authenticated; idempotent guest enrollment.
- `reserve_contribution(event, client_id, kind, note_payload)` — registered guest; atomic quota reservation, per-guest idempotency key; returns contribution UUID. Reuse the same client-generated UUID for retries, with identical kind/payload. A reservation is not an uploaded or verified asset. A trusted service must validate actual bytes, size, MIME, ownership, tape duration and notes; it marks them ready or failed.
- `set_schedule(event, close, reveal)` — manager only.
- `transition_event(event, action)` — manager only; start, prepare, reveal, archive. Manual confirmation remains a UI requirement; the database enforces state and readiness.
- `moderate_contribution(event, contribution, remove, pinned)` — manager only, before rendering begins; soft removal or highlight pinning. Render invalidation/regeneration after selection changes is a later integration.
- `advance_due_events()` — trusted service only. pg_cron runs the private routine every minute, independently of browsers. Uses row locks and skips locked events. A scheduled close falls back to scheduled reveal time if no close was specified. Inactive/paused database projects cannot execute cron.

PostgreSQL parameter names use the `p_` prefix (e.g. `p_event`, `p_client_id`, `p_event_date`). Consult the migration for exact names.

## Reveal and storage

Lifecycle: upcoming → collecting → preparing → revealed → archived. A reveal requires at least one ready contribution, no pending/failed contributions, a verified landscape highlight and verified portrait complete video. Otherwise it waits. Guest album access expires 7 days from actual reveal, enforced in RLS even if archival is delayed. Organizer retention/deletion policy is not yet approved; archive does not delete assets. Published asset writes are frozen in DB. Verification fields are only writable by trusted backend; they are not a substitute for real object validation.

Cloudflare R2 is not connected; no public file bucket or signing credentials have been created. The database contains private object-key conventions, not public URLs. A trusted upload/download service must enforce identity, membership, expiry, quotas, object ownership, file integrity, signed URL expiration and request limits. No service-role key belongs in browser code or this repository.

Render jobs track pending/running/failed/succeeded work, progress, attempts, and lease expiry. The renderer must implement durable download, processing, validation, upload, locking and retry; no worker is running yet. The event scheduler only transitions state and will never render a video.

## Verification

`tests/phase1_security.sql` uses synthetic Auth users and events inside a rollback-only transaction. Run as authorized database owner on a test database; do not use it as sample production data. The live test passed role separation, own-event privacy, admin-only event creation, default/custom quotas, idempotency, manual and scheduled reveal readiness, and expiry. Synthetic rows were rolled back. Security advisor was rerun after revoking public execution on the built-in auto-RLS event-trigger procedure; zero security findings were reported. New unused indexes are expected before real traffic. The lifecycle cron job was registered and completed its first run successfully.

This is foundation verification, not an independent security audit or an end-to-end test. Real browser sessions, concurrency/load, real storage/uploads, private video delivery, renderer, UI, backups and recovery remain to be tested.

## Applying migrations

The three timestamped migrations match the applied remote history. The second assumes the Supabase auto-RLS event trigger created during initial project setup exists (as it did in Memori). Keep the trigger enabled; only its direct browser execution privilege is removed. Do not apply these again on the already migrated project. Use the free plan and do not enable paid services without approval.

## V1.0 Phase 2 — management dashboards

Development URLs:
- Administrator: https://xartan10-creator.github.io/memori/admin/
- Organizer: https://xartan10-creator.github.io/memori/organizer/
- Guest invitation placeholder: https://xartan10-creator.github.io/memori/invite/?event=<join_code>

The original V0.9 root index.html is intentionally unchanged. Its organizer/admin menus remain local demos, not authenticated management routes. No production guest collection is enabled. Do not distribute QR codes until Phase 3 connects the guest experience.

The management UI bundles the pinned Supabase JS SDK and QR generator locally. Rebuild: `cd manage && npm ci && npm run build`. The bundle only contains the publishable API key; all DB authorization is server enforced. Auth sessions are tab-scoped; organizer PKCE verifier slots use localStorage to permit the email callback in a different tab of the same browser. Administrator role is provisioned separately on the verified auth user by a trusted operator, not via front-end claims. No administrator email or password is committed.

Configure the exact organizer redirect URL in Supabase Auth URL Configuration. Organizer assignment enables an email-address grant but does not email the organizer automatically; organizers request magic links using the organizer sign-in page. The Auth signup flow can create a verified account, but no event access is granted until an admin assigns its email. Default SMTP is restricted to project-team addresses and rate-limited; configure a suitable production SMTP provider and test delivery before launching. Enforce strong, unique admin passwords and review rate limits/account-creation controls before production. Supabase's leaked-password screening is a paid-plan capability and remains disabled under the zero-cost constraint. No paid services were enabled.

The administrator creates and manages multiple events, sets names/dates/type, guest language (en/sq/mk/tr), charcoal/burgundy/ivory theme and accent, limits (6/2/1 and 60 seconds by default), assigns or revokes organizers, views counts and recorded bytes, and schedules or manually controls lifecycle. Organizers can manage their assigned event(s), including the reveal schedule. Overview statistics use the manager-only RLS-respecting RPC and poll every 15 seconds while the tab is visible; actual recorded sizes are not metered provider usage. Settings save atomically via the new admin-only RPC. Scheduled and manual reveal remain gated by verified videos and ready memories. Invitation links point to a real development placeholder, not the local prototype. QR generation happens on device without a third-party QR service. Real guest collection, object storage, media moderation/viewing, cinematic rendering, video delivery, live SMTP and end-to-end login still need integration/verification.

The applied migration is `20261219121101_memori_phase2_manager_stats_and_settings.sql`. The rollback-only SQL test `tests/phase2_management.sql` passed on the dedicated development database. The browser smoke test `../tests/management_browser.py` uses mocked Auth/Data API requests to verify desktop/mobile layout, unauthorized login denial, default limits, on-device QR, manual reveal gating, and the magic-link request. Run it with Playwright and a Chromium executable (`CHROMIUM_PATH` environment variable). Real administrator sign-in is tested privately by the administrator. npm audit reported no known production-package findings at build time. The security advisor flagged leaked-password screening (paid plan); no new database findings were reported. These checks are not an independent security audit or load test.


## V1.0 Phase 3 — guest collection (development)

The original guest design is connected to the invitation QR route. The QR redirects to the original root with the event code. Returning to the root resumes the last event from the device. The local prototype remains accessible explicitly at `/?demo=1` and real invitations hide its demo controls. Browser storage and anonymous Auth sessions preserve guest identity on the same browser/device; clearing site data or using another browser creates a different identity. Event settings control the four languages, charcoal/burgundy/ivory theme, accent, dates, and quotas. Only saved memories count as verified. An IndexedDB outbox keeps a submitted memory for retry with the same client ID; unsent items are not silently counted as saved. Local note drafts are event-scoped. Unsaved tape drafts remain in the current page session. No fully offline guest workflow or push notifications yet.

Anonymous sign-ins were enabled on the development project. Before real public events, configure anti-abuse CAPTCHA/rate limits, review anonymous-account cleanup/retention and load-test crowded venue connections. The root uses a separately scoped guest Auth storage key. Do not disable RLS. A guest can register only with a valid event invitation, and only see their own eligible contributions. Production SMTP and video rendering/download remain separate work.

Media is temporarily stored in a private Supabase Storage bucket (`memori-media`), created through the Storage API by the trusted Edge Function. This avoids provisioning another provider or paid plan for the development test. Browser uploads use a bounded, authenticated `memori-ingest` Edge Function. It validates JPEG encoding/dimensions and enforces a 400,000-byte photo maximum; browser resizes/compresses to 1,400 px maximum. Tapes are converted to mono 16-bit 16 kHz PCM WAV and server-validated against their actual sample count (maximum 60 seconds and the event-specific limit); notes are UTF-8 up to 500 characters. JPEG decoding is bounded. All three kinds use a stable client UUID and SHA-256 for retry idempotency. No browser can insert storage objects, reserve unvalidated contributions, or mark a contribution ready. A short global transaction lock enforces an 800,000,000-byte reserved/recorded media ceiling across all events, with room below the development project's 1 GB storage allocation; this is not a provider billing meter. Removed/pending bytes still count until explicit trusted cleanup. No auto-deletion of guest memories is enabled yet.

The manager dashboard includes a paginated Memories tab with filters, private authenticated photo/tape downloads, note viewer, confirmation before removal, and automatically updated counts. Existing reveal readiness gates still apply; album rendering, projector delivery, 7-day video download, retention cleanup and production readiness remain outstanding.

Applied migration: `20261219135629_memori_phase3_verified_guest_ingest.sql`. It supersedes the Phase 1 raw browser reserve RPC by revoking its authenticated execution (the historical Phase 1 test therefore applies only to the Phase 1 schema). The Phase 3 rollback-only SQL test passed, as did both the guest and management local browser smoke tests. The guest browser test uses mocked backend and Chromium fake camera/mic devices; it verifies returning guest, real browser JPEG/WAV conversion, note save, queued retry across reload and UI limits. The live server was tested with an actual anonymous Auth guest named **Memori QA (test)** in the existing designated test event: one sample note, JPEG and one-second WAV were marked ready, counters were 1/1/1, and both private media downloads succeeded under that same guest session. Physical iPhone camera/mic testing is still needed. Security advisor still flags the previously documented paid-plan leaked-password screening; no additional RLS/security findings were reported. No paid services enabled.

## V1.1 — guest photographs
- Guest gallery uses authenticated, owner-scoped contribution queries plus the existing private Storage RLS. It fetches only ready photos, paginates metadata, and downloads visible thumbnails. No public links or duplicate stored filter variants.
- `memori-photo` is a JWT-authenticated Edge Function. Its service-role-only removal RPC locks the event and owner, refuses foreign or frozen photos, refunds the guest once, and records a removed tombstone. The Storage API removes the private file; accounting is released only after successful cleanup. A confirmed removal with interrupted cleanup is retried when the guest is online again. The existing media budget remains conservative while cleanup is pending.
- Cinema is a presentation-grade adjustment (original JPEG retained). Preview, gallery, organizer photo viewing and the existing cinematic canvas renderer use a consistent grade. Hardware zoom and continuous camera modes are enabled only when reported as supported.
- Regression: `python tests/guest_browser.py`, `MEMORI_TEST_STORAGE_ERROR=1 MEMORI_TEST_ZOOM=1 python tests/guest_browser.py`, `CHROMIUM_PATH=/tmp/chromium python tests/management_browser.py` (set the path to your installed Chromium); database rollback tests in `supabase/tests/v11_photo_management.sql`. Real iOS/Android hardware and low-light venue checks remain necessary.
