import { createServer } from 'node:http'
import { createServer as createPortServer } from 'node:net'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'

const root = resolve('src/assets/pune')
const files = {
  'temple.webp': 'dagaduseth.png',
  'heritage.webp': 'shaniwarwada.png',
  'cafes.webp': 'cafes.png',
  'flea-market.webp': 'flea.png',
  'house.webp': 'house.png',
  'skyline.webp': 'footer.png',
  'river.webp': 'riverbridge.png',
}

const html = `<!doctype html><meta charset="utf-8"><title>Pune WebP conversion</title><body><script>
const files = ${JSON.stringify(files)};
async function convert() {
  document.body.dataset.started = 'true';
  for (const [target, source] of Object.entries(files)) {
    const bitmap = await createImageBitmap(await (await fetch('/source/' + source)).blob());
    const scale = Math.min(1, 1600 / bitmap.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const webp = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .82));
    if (!webp || webp.type !== 'image/webp') throw new Error('WebP encoding is unavailable for ' + source);
    const response = await fetch('/write/' + target, { method: 'POST', body: webp });
    if (!response.ok) throw new Error('Could not save ' + target);
    document.body.append(target + ': ' + canvas.width + 'x' + canvas.height + '; ');
  }
  document.body.dataset.complete = 'true';
}
convert().catch(error => { document.body.dataset.error = error.message; document.body.append('ERROR ' + error.message); });
</script></body>`

const server = createServer(async (request, response) => {
  try {
    if (request.method === 'GET' && request.url === '/convert') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html)
      return
    }
    if (request.method === 'GET' && request.url?.startsWith('/source/')) {
      const source = decodeURIComponent(request.url.slice('/source/'.length))
      if (!Object.values(files).includes(source)) throw new Error('Unknown source image')
      response.writeHead(200, { 'content-type': 'image/png', 'access-control-allow-origin': '*' }).end(await readFile(resolve(root, source)))
      return
    }
    if (request.method === 'POST' && request.url?.startsWith('/write/')) {
      const target = decodeURIComponent(request.url.slice('/write/'.length))
      if (!Object.hasOwn(files, target)) throw new Error('Unknown target image')
      const chunks = []
      for await (const chunk of request) chunks.push(chunk)
      const out = Buffer.concat(chunks)
      if (!out.subarray(0, 4).equals(Buffer.from('RIFF')) || !out.subarray(8, 12).equals(Buffer.from('WEBP'))) throw new Error('Invalid WebP output')
      await writeFile(resolve(root, target), out)
      response.writeHead(204).end()
      return
    }
    response.writeHead(404).end()
  } catch (error) {
    response.writeHead(500).end(String(error.message))
  }
})

await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen))
const { port } = server.address()
const portServer = createPortServer()
await new Promise(resolveListen => portServer.listen(0, '127.0.0.1', resolveListen))
const debugPort = portServer.address().port
await new Promise(resolveClose => portServer.close(resolveClose))
const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const child = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${debugPort}`, '--remote-allow-origins=*', `--user-data-dir=${resolve(tmpdir(), `pune-webp-${randomUUID()}`)}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
let stderr = ''
child.stderr.on('data', chunk => { stderr += chunk.toString() })
async function waitForDebug() {
  const stopAt = Date.now() + 10000
  while (Date.now() < stopAt) {
    try { return await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json() } catch { await new Promise(resolveWait => setTimeout(resolveWait, 100)) }
  }
  throw new Error(`Chrome DevTools did not start. ${stderr.slice(-1200)}`)
}
await waitForDebug()
const target = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(`http://127.0.0.1:${port}/convert`)}`, { method: 'PUT' })).json()
const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolveOpen, rejectOpen) => { socket.addEventListener('open', resolveOpen, { once: true }); socket.addEventListener('error', rejectOpen, { once: true }) })
let nextId = 0
const pending = new Map()
socket.addEventListener('message', async event => {
  const message = JSON.parse(typeof event.data === 'string' ? event.data : await event.data.text())
  if (message.id && pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id) }
})
function send(method, params = {}) {
  const id = ++nextId
  socket.send(JSON.stringify({ id, method, params }))
  return new Promise(resolveReply => pending.set(id, resolveReply))
}
await send('Runtime.enable')
await send('Page.enable')
await send('Page.navigate', { url: `http://127.0.0.1:${port}/convert` })
const result = await send('Runtime.evaluate', { expression: `new Promise(resolve => { const check = () => { const body = document.body; if (body && (body.dataset.complete || body.dataset.error)) resolve({ complete: body.dataset.complete, error: body.dataset.error, text: body.innerText }); else setTimeout(check, 100); }; check(); })`, awaitPromise: true, returnByValue: true, timeout: 60000 })
socket.close()
try { await fetch(`http://127.0.0.1:${debugPort}/json/close/${target.id}`) } catch { /* Chrome may close with its child process instead. */ }
child.kill()
server.close()
const output = result.result?.result?.value
if (!output?.complete || output.error) throw new Error(`Chrome conversion did not complete. ${output?.error || stderr.slice(-1200)}`)
for (const target of Object.keys(files)) console.log(`${target} <- ${files[target]}`)
