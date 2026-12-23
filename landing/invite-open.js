// Cloudflare-specific guest entry: skip the marketing page and the intro.
const code = new URLSearchParams(location.search).get('event') || '';
const target = new URL('../experience.html', location.href);
target.searchParams.set('event', code);
target.searchParams.set('v', 'cinema132');
location.replace(target.href);
