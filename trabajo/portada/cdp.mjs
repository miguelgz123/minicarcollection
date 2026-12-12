// Auxiliar mínimo para hablar con Chrome sin ventana por CDP (sin dependencias). Lo usan prueba-*.mjs de esta carpeta.
// Chrome: --headless=new --remote-debugging-port=9334
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function abrir(port = 9334) {
  const tgt = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(tgt.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let n = 0; const wait = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } });
  const cmd = (method, params = {}) => new Promise((r) => { const id = ++n; wait.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (expr) => { const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result?.result?.value; };
  await cmd('Page.enable'); await cmd('Runtime.enable');
  const ver = async (url, w, h = 900, { noche = false, menos = false } = {}) => {
    await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 500 });
    await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: menos ? 'reduce' : 'no-preference' }] });
    await cmd('Network.setCookie', { name: 'modo', value: noche ? 'noche' : 'dia', url });
    await cmd('Page.navigate', { url }); await sleep(2500);
    await ev(`document.fonts.ready.then(() => 1)`);
  };
  const foto = async (file, { y = 0, h, w } = {}) => {
    const W = w ?? await ev('innerWidth'); const H = h ?? await ev('innerHeight');
    const r = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 72, captureBeyondViewport: true, clip: { x: 0, y, width: W, height: H, scale: W > 900 ? 0.6 : 0.8 } });
    const { writeFileSync } = await import('node:fs');
    writeFileSync(file, Buffer.from(r.result.data, 'base64'));
  };
  const clic = async (x, y) => {
    await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };
  const tecla = async (key, code, vk) => {
    await cmd('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk });
    await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk });
  };
  return { cmd, ev, ver, foto, clic, tecla, cerrar: () => ws.close() };
}
