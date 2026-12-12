// Auxiliar de prueba-barra.mjs: dice qué elemento hay en un punto de la portada (para elegir dónde hacer el clic «fuera»).
const tgt = await (await fetch('http://127.0.0.1:9333/json/new?http://localhost:3210/', { method: 'PUT' })).json();
const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r, { once: true }));
await new Promise((r) => setTimeout(r, 3000));
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); console.log(JSON.stringify(m.result?.result?.value)); ws.close(); });
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { returnByValue: true, expression: `(() => { const e = document.elementFromPoint(400, 700); const c = e?.closest('a, button, input, select, textarea, [tabindex]'); return [innerWidth, e?.tagName, e?.className, c?.tagName, c?.className]; })()` } }));
