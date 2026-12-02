// Run against VS Code's already-running Live/Five Server, without rewriting game responses.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const base = process.env.GAME_TEST_URL || 'http://127.0.0.1:5500/index.html';
const mode = process.argv.includes('--toolbox') ? 'toolbox-click' : process.argv.includes('--edge') ? 'edge' : process.argv.includes('--audit') ? 'audit' : 'enhanced';
const harness = fs.readFileSync(path.join(__dirname, mode + '-harness.js'), 'utf8')
  .replace(/fetch\('\/report',\s*\{method:\s*'POST',\s*body:JSON.stringify\((.*?)\)\}\)/g, 'window.liveReport(JSON.stringify($1))');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const reports = [];
const screenshots = [];
(async () => {
  const response = await fetch(base);
  if (!response.ok || !(await response.text()).includes('지하 시설 탈출')) throw Error('Wrong Live Server root');
  for (const width of [960, 320, 390]) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'escape-live-test-'));
    const child = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
    let socket;
    try {
      const deadline = Date.now() + 120000;
      const portFile = path.join(profile, 'DevToolsActivePort');
      while (!fs.existsSync(portFile)) { if (Date.now() > deadline) throw Error('Chrome start timeout'); await wait(100); }
      const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
      const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      socket = new WebSocket(tabs[0].webSocketDebuggerUrl);
      await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
      let id = 0, result;
      const pending = new Map(), exceptions = [], failedResources = [];
      socket.addEventListener('message', event => {
        const data = JSON.parse(event.data);
        if (data.id) { pending.get(data.id)?.(data); pending.delete(data.id); }
        if (data.method === 'Runtime.bindingCalled' && data.params.name === 'liveReport') result = JSON.parse(data.params.payload);
        if (data.method === 'Runtime.bindingCalled' && data.params.name === 'liveResize') {
          send('Emulation.setDeviceMetricsOverride', { ...JSON.parse(data.params.payload), deviceScaleFactor: 1, mobile: false }).catch(error => exceptions.push(error.message));
        }
        if (data.method === 'Runtime.bindingCalled' && data.params.name === 'liveClick') {
          const point = JSON.parse(data.params.payload);
          send('Input.dispatchMouseEvent', {type:'mousePressed',...point,button:'left',clickCount:1})
            .then(() => send('Input.dispatchMouseEvent', {type:'mouseReleased',...point,button:'left',clickCount:1}))
            .catch(error => exceptions.push(error.message));
        }
        if (data.method === 'Runtime.exceptionThrown') exceptions.push(data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text);
        if (data.method === 'Network.responseReceived' && data.params.response.status >= 400) failedResources.push({ url: data.params.response.url, status: data.params.response.status });
      });
      const send = (method, params = {}) => new Promise((resolve, reject) => {
        const command = ++id;
        pending.set(command, data => data.error ? reject(Error(JSON.stringify(data.error))) : resolve(data.result));
        socket.send(JSON.stringify({ id: command, method, params }));
      });
      await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
      await send('Runtime.addBinding', { name: 'liveReport' });
      await send('Runtime.addBinding', { name: 'liveResize' });
      await send('Runtime.addBinding', { name: 'liveClick' });
      await send('Page.addScriptToEvaluateOnNewDocument', { source: harness });
      await send('Emulation.setDeviceMetricsOverride', { width, height: 780, deviceScaleFactor: 1, mobile: false });
      await send('Page.navigate', { url: base });
      while (!result) { if (Date.now() > deadline) throw Error('Live test timeout: ' + JSON.stringify(exceptions)); await wait(100); }
      const runtime = await send('Runtime.evaluate', { expression: 'JSON.stringify({sdkEnabled:window.oneStore.enabled,phaser:Phaser.VERSION,images:window.escapeGame.textures.getTextureKeys().length,audio:window.escapeGame.cache.audio.getKeys().length})' });
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      screenshots.push({width, data:Buffer.from(shot.data, 'base64')});
      const report = { ...result, width, mode, url: base, runtime: JSON.parse(runtime.result.value), exceptions, failedResources };
      reports.push(report); console.log(JSON.stringify(report));
      if (!result.ok || exceptions.length || failedResources.length) process.exitCode = 1;
    } finally { socket?.close(); child.kill(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  for (const shot of screenshots) fs.writeFileSync(path.join(__dirname, 'live-' + mode + '-' + shot.width + '.png'), shot.data);
  fs.writeFileSync(path.join(__dirname, 'live-' + mode + '-results.json'), JSON.stringify(reports, null, 2) + '\n');
});
