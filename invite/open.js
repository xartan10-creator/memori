const code=new URLSearchParams(location.search).get('event')||'';
const target=new URL('../',location.href);target.searchParams.set('event',code);location.replace(target.href);
