# Public Memori homepage

The Cloudflare build publishes landing/index.html at / and preserves the original
guest/cinema source byte-for-byte at /experience.html. GitHub's original
index.html is unchanged; existing root event, demo and management cinema links
on Cloudflare are redirected client-side to the same-origin experience with the
same query and fragment. The existing invitation URL uses the Cloudflare-specific
invite redirect to go straight to the original experience. No Supabase change,
guest credential migration or new paid service is needed.

The hero/album/step images are fictional generated editorial imagery, not client
memories. The homepage showcase opens an independent 45-second promotional film with fictional
sample contributions, an instrumental-only soundtrack, and a clear illustrative-memories disclosure. It calls the original album/cinema.js mosaic renderer for the exact production optical reveal.
The original event album renderer and guest experience are unchanged. Guest and organizer routes remain protected by the
existing backend. The public home may be indexed; the original app, management,
invitation and album routes retain noindex headers. Search indexing itself
depends on search engines and is not guaranteed.

The first-visit intro is remembered locally, respects reduced motion, has a
hard timeout, and is never shown to QR/manager/demo links. When storage is blocked
it is skipped rather than repeatedly shown.

Booking uses the owner-approved public email, xhaferidesign@gmail.com. It
prepares a local email draft or copies the full inquiry, never sends or stores
contact form data on a server, and does not promise an automatic booking. A
working mail client is needed to send; a copy fallback works when a mail handler
or clipboard is unavailable. No actual inquiry was sent by tests.

Run `bash scripts/build-pages.sh && node tests/landing.mjs`. Verify the landing
page at phone and desktop widths, including the mail-client handoff on actual
devices, before advertising it publicly.

Run `node tests/showcase.mjs` with Playwright and Chromium installed to check the showcase in desktop and phone viewports.
