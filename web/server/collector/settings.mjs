import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CollectorError } from './errors.mjs';

export function chromeProfile(value) {
  if (typeof value !== 'string' || !/^(Default|Profile [1-9]\d{0,3})$/.test(value)) {
    throw new CollectorError('请选择有效的 Chrome 配置，如 Default 或 Profile 1');
  }
  return value;
}

function parseToken(input) {
  const value = typeof input === 'string' ? input.trim().replace(/^PLAYWRIGHT_MCP_EXTENSION_TOKEN\s*=\s*/, '') : '';
  if (!/^[A-Za-z0-9_-]{32,256}={0,2}$/.test(value)) throw new CollectorError('请检查扩展 Token 格式');
  return value;
}

// Only the operation name is embedded in the command. Both directions use binary-safe pipes.
function windowsDpapi(operation, input, signal) {
  const script = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$stream = [System.IO.MemoryStream]::new()
[Console]::OpenStandardInput().CopyTo($stream)
$bytes = [System.Security.Cryptography.ProtectedData]::${operation}($stream.ToArray(), $null,
  [System.Security.Cryptography.DataProtectionScope]::CurrentUser)
[Console]::Write([Convert]::ToBase64String($bytes))`;
  const shell = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return new Promise((resolve, reject) => {
    const child = spawn(shell, ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], {
      windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], timeout: 10000, signal,
    });
    let result = '';
    child.stdout.setEncoding('ascii');
    child.stdout.on('data', chunk => { result += chunk; });
    child.once('error', reject);
    child.stdin.once('error', reject);
    child.once('close', status => {
      if (status !== 0 || !/^[a-zA-Z0-9+/]+={0,2}$/.test(result)) reject(new Error('DPAPI'));
      else resolve(Buffer.from(result, 'base64'));
    });
    child.stdin.end(input);
  });
}

export class BrowserSettings {
  constructor(dir, dpapi = windowsDpapi) {
    this.dir = dir;
    this.file = join(dir, 'playwright.json');
    this.dpapi = dpapi;
  }

  async #load() {
    try {
      const { profile, encrypted } = JSON.parse(await readFile(this.file, 'utf8'));
      if (typeof encrypted !== 'string') throw new Error();
      return { profile: chromeProfile(profile), encrypted };
    } catch (error) {
      if (error.code === 'ENOENT') return { profile: 'Default', encrypted: '' };
      throw new CollectorError('无法读取 Chrome 连接设置，请检查设置文件');
    }
  }

  async view() {
    const { profile, encrypted } = await this.#load();
    return { profile, hasToken: Boolean(encrypted) };
  }

  async read(signal) {
    const { profile, encrypted } = await this.#load();
    signal?.throwIfAborted();
    if (!encrypted) return { profile, token: '' };
    try {
      const secret = await this.dpapi('Unprotect', Buffer.from(encrypted, 'base64'), signal);
      return { profile, token: parseToken(secret.toString('utf8')) };
    } catch {
      signal?.throwIfAborted();
      throw new CollectorError('无法解密扩展 Token，请在当前 Windows 用户下重新保存');
    }
  }

  async patch(body, signal) {
    if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length
      || Object.keys(body).some(key => !['profile', 'token', 'clearToken'].includes(key))
      || ('clearToken' in body && (body.clearToken !== true || 'token' in body))) {
      throw new CollectorError('连接设置参数无效');
    }
    const settings = await this.#load();
    if ('profile' in body) settings.profile = chromeProfile(body.profile);
    if (body.clearToken) settings.encrypted = '';
    if ('token' in body) {
      const secret = Buffer.from(parseToken(body.token), 'utf8');
      try {
        settings.encrypted = (await this.dpapi('Protect', secret, signal)).toString('base64');
      } catch {
        signal?.throwIfAborted();
        throw new CollectorError('无法加密扩展 Token，请检查 Windows 用户账户或使用手动配对');
      }
    }
    const temp = this.file + '.' + randomUUID();
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    try {
      await writeFile(temp, JSON.stringify(settings), { flag: 'wx', mode: 0o600, signal });
      await rename(temp, this.file);
    } finally {
      await rm(temp, { force: true });
    }
    return this.view();
  }
}
