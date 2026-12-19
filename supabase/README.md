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
