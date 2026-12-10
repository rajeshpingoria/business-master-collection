import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';

describe('Single-Origin SPA & API Route Precedence', () => {
  let tmpDistDir;
  let server;
  let baseUrl;

  before(async () => {
    tmpDistDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bmc-spa-'));
    await fs.mkdir(path.join(tmpDistDir, 'assets'), { recursive: true });
    await fs.writeFile(
      path.join(tmpDistDir, 'index.html'),
      '<!doctype html><html><body><div id="root">BMC SPA</div></body></html>'
    );
    await fs.writeFile(path.join(tmpDistDir, 'assets/app.js'), 'console.log("bmc-asset");');

    const app = createApp({
      serveFrontend: true,
      frontendDistDir: tmpDistDir
    });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDistDir, { recursive: true, force: true });
  });

  it('serves built static assets cleanly', async () => {
    const res = await fetch(`${baseUrl}/assets/app.js`);
    const text = await res.text();
    assert.equal(res.status, 200);
    assert.match(text, /bmc-asset/);
  });

  it('serves index.html for root and React Router paths', async () => {
    for (const route of ['/', '/login', '/some/client/route']) {
      const res = await fetch(`${baseUrl}${route}`);
      const html = await res.text();
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-type') || '', /text\/html/);
      assert.match(html, /BMC SPA/);
    }
  });

  it('returns JSON 404 for unknown /api routes instead of falling back to index.html', async () => {
    for (const apiPath of ['/api/v1/does-not-exist', '/api/unknown']) {
      const res = await fetch(`${baseUrl}${apiPath}`);
      const body = await res.json();
      assert.equal(res.status, 404);
      assert.equal(body.success, false);
      assert.equal(body.error.code, 'NOT_FOUND');
    }
  });

  it('preserves /api/v1/health liveness response when SPA serving is active', async () => {
    const res = await fetch(`${baseUrl}/api/v1/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.data.status, 'UP');
  });
});
