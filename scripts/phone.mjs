// Shows the built site to phones on the same Wi-Fi, over https. Phones only share their motion sensor and
// camera with secure pages. The certificate is made here, so the phone warns about it once.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:https';
import { networkInterfaces } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';

const PORT = 3443;
const project = resolve(import.meta.dirname, '..');
const site = join(project, 'out');
const folder = join(project, '.phone');
const files = { key: join(folder, 'key.pem'), cert: join(folder, 'cert.pem'), address: join(folder, 'address.txt') };

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
};

const address = Object.values(networkInterfaces())
  .flat()
  .find((each) => each && each.family === 'IPv4' && !each.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(each.address))?.address;

if (!address) {
  console.error('This computer is not on a Wi-Fi or home network, so a phone cannot reach it.');
  process.exit(1);
}
if (!existsSync(join(site, 'index.html'))) {
  console.error('The site has not been built yet. Run: npm run phone');
  process.exit(1);
}

/** Makes a certificate for this address, unless there is one already. */
function prepareCertificate() {
  const known = existsSync(files.address) && existsSync(files.key) && existsSync(files.cert) && readFileSync(files.address, 'utf8') === address;
  if (known) return;
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  execFileSync(
    'openssl',
    [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '365',
      '-keyout', files.key, '-out', files.cert,
      '-subj', '/CN=Portfolio preview',
      '-addext', `subjectAltName=IP:${address},IP:127.0.0.1,DNS:localhost`,
      '-addext', 'extendedKeyUsage=serverAuth',
    ],
    { stdio: 'ignore' },
  );
  writeFileSync(files.address, address);
}

/** The file behind an address, or null if there is none or it lies outside the site. */
async function findFile(url) {
  try {
    let file = resolve(site, `.${decodeURIComponent(new URL(url, 'https://x').pathname)}`);
    if (file !== site && !file.startsWith(site + sep)) return null;
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    await stat(file);
    return file;
  } catch {
    return null;
  }
}

prepareCertificate();
const server = createServer({ key: readFileSync(files.key), cert: readFileSync(files.cert) }, async (request, response) => {
  const file = await findFile(request.url ?? '/');
  try {
    const body = await readFile(file ?? join(site, '404.html'));
    response.writeHead(file ? 200 : 404, { 'content-type': types[extname(file ?? '.html')] ?? 'application/octet-stream' });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(500).end();
  }
});
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? 'The phone preview is already running in another window.' : error.message);
  process.exit(1);
});
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\nOpen this on your phone, on the same Wi-Fi:\n\n  https://${address}:${PORT}\n`);
  console.log('The first time, the phone warns that the connection is not private, because the certificate was made on this computer.');
  console.log('iPhone: Show Details, then visit this website. Android: Advanced, then Proceed.');
  console.log('\nPress Ctrl+C to stop.\n');
});
