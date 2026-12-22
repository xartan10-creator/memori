const code=new URLSearchParams(location.search).get('event')||'';
const target=new URL('../',location.href);target.searchParams.set('event',code);target.searchParams.set('v','cinema130');location.replace(target.href);
