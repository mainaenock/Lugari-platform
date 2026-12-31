import { createServer } from 'node:http';
import next from 'next';
import { localCommunity } from './community-local.mjs';

function option(name, fallback) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : process.argv[index + 1];
}
const hostname = option('--hostname', '127.0.0.1');
const port = Number(option('--port', process.env.PORT || 3000));
const app = next({ dev: true, hostname, port });
const serve = app.getRequestHandler();
await app.prepare();
createServer((req, res) => {
  if (req.url.split('?')[0] === '/api/community' || req.url.startsWith('/media/post-')) return localCommunity(req, res);
  return serve(req, res);
}).listen(port, hostname, () => console.log('Lugari at http://' + hostname + ':' + port));
