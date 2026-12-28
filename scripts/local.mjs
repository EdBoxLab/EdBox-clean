import crypto from 'crypto';
import { execFileSync, spawn } from 'child_process';
import fs from 'fs';
import http from 'http';
import net from 'net';
import path from 'path';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { uuid_ossp } from '@electric-sql/pglite/contrib/uuid_ossp';
import { vector } from '@electric-sql/pglite-pgvector';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { readChoice, toEnv } from './ai.mjs';

const HOST = '127.0.0.1';
const PORTS = { app: 3000, api: 54321, rest: 54330, db: 54329, backend: 8787 };
const HOME = path.resolve('.local');
const DEV_USER = { email: 'dev@edbox.local', password: 'edbox-local' };
const POSTGREST = {
  'win32-x64': ['windows-x86-64.zip', 'e78d098287053bd4cdc81158a96028f45257210a2509e4f47828c22ac648e750'],
  'linux-x64': ['linux-static-x86-64.tar.xz', 'b71a3d14938c9539d04080d14ecfb21bf2ee010feb8f20261abd38eabcaf2fac'],
  'darwin-arm64': ['macos-aarch64.tar.xz', '44d414776e6f3f2ee0082557e7bfbc63fbebe258431a6de6a71d4d010033bcad'],
};

const children = [];
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const isPortFree = (port) => new Promise((resolve) => {
  const probe = net.createServer().once('error', () => resolve(false));
  probe.listen(port, HOST, () => probe.close(() => resolve(true)));
});

const readSecret = () => {
  const file = path.join(HOME, 'secret');
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'));
  return fs.readFileSync(file, 'utf8');
};

const createTokens = (secret) => {
  const signature = (body) => crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return {
    sign: (claims, seconds) => {
      const now = Math.floor(Date.now() / 1000);
      const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ iat: now, exp: now + seconds, ...claims })}`;
      return `${body}.${signature(body)}`;
    },
    verify: (token = '') => {
      const [header, payload, received = ''] = token.split('.');
      const expected = signature(`${header}.${payload}`);
      if (received.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected))) return null;
      const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
      return claims.exp > Date.now() / 1000 ? claims : null;
    },
  };
};

const startDatabase = async () => {
  const db = await PGlite.create(path.join(HOME, 'db'), { extensions: { pg_trgm, uuid_ossp, vector } });
  await db.exec(`
    DO $$ BEGIN
      IF to_regrole('anon') IS NULL THEN
        CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
        CREATE PUBLICATION supabase_realtime;
      END IF;
    END $$;
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE SCHEMA IF NOT EXISTS local;
    CREATE TABLE IF NOT EXISTS local.migrations (name TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS auth.users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      raw_user_meta_data JSONB NOT NULL DEFAULT '{}',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS
      $$ SELECT NULLIF(current_setting('request.jwt.claims', TRUE)::JSONB->>'sub', '')::UUID $$;
    GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
    GRANT ALL ON auth.users TO service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
  `);

  const { rows } = await db.query('SELECT name FROM local.migrations');
  const applied = new Set(rows.map(({ name }) => name));
  const files = fs.readdirSync('supabase/migrations').filter((file) => file.endsWith('.sql')).sort();
  for (const file of files.filter((name) => !applied.has(name))) {
    try {
      await db.exec(`BEGIN; ${fs.readFileSync(path.join('supabase/migrations', file), 'utf8')}\n; INSERT INTO local.migrations VALUES ('${file}'); COMMIT;`);
    } catch (error) {
      throw new Error(`Migration ${file} failed: ${error.message}`);
    }
  }

  await new PGLiteSocketServer({ db, host: HOST, port: PORTS.db, maxConnections: 10 }).start();
  return db;
};

const installPostgrest = async () => {
  const binary = path.join(HOME, process.platform === 'win32' ? 'postgrest.exe' : 'postgrest');
  if (fs.existsSync(binary)) return binary;

  const [asset, checksum] = POSTGREST[`${process.platform}-${process.arch}`] ?? [];
  if (!asset) throw new Error(`Local mode does not support ${process.platform}-${process.arch} yet`);

  console.log('Downloading the local database API (one time only)...');
  const response = await fetch(`https://github.com/PostgREST/postgrest/releases/download/v16.8/postgrest-v16.8-${asset}`);
  const file = Buffer.from(await response.arrayBuffer());
  if (crypto.createHash('sha256').update(file).digest('hex') !== checksum) throw new Error('Download was incomplete. Run it again.');

  const archive = path.join(HOME, asset);
  fs.writeFileSync(archive, file);
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';
  execFileSync(tar, ['-xf', asset], { cwd: HOME });
  fs.rmSync(archive);
  return binary;
};

const findPostgresLibraries = () => {
  if (process.platform !== 'win32') return [];
  const root = path.join(process.env.ProgramFiles, 'PostgreSQL');
  const versions = fs.existsSync(root) ? fs.readdirSync(root).sort((a, b) => Number(b) - Number(a)) : [];
  const folder = versions.map((version) => path.join(root, version, 'bin')).find((bin) => fs.existsSync(path.join(bin, 'libpq.dll')));
  if (!folder) throw new Error('Local mode on Windows needs PostgreSQL installed: https://www.postgresql.org/download/windows/');
  return [folder];
};

const startPostgrest = async (secret) => {
  const log = fs.openSync(path.join(HOME, 'postgrest.log'), 'w');
  children.push(spawn(await installPostgrest(), [], {
    stdio: ['ignore', log, log],
    env: {
      ...process.env,
      PATH: [...findPostgresLibraries(), process.env.PATH].join(path.delimiter),
      PGRST_DB_URI: `postgres://postgres:postgres@${HOST}:${PORTS.db}/postgres?sslmode=disable`,
      PGRST_DB_SCHEMAS: 'public,auth',
      PGRST_DB_ANON_ROLE: 'anon',
      PGRST_DB_POOL: '1',
      PGRST_DB_CHANNEL_ENABLED: 'false',
      PGRST_DB_PREPARED_STATEMENTS: 'false',
      PGRST_JWT_SECRET: secret,
      PGRST_SERVER_HOST: HOST,
      PGRST_SERVER_PORT: String(PORTS.rest),
    },
  }));

  for (let attempt = 0; attempt < 60; attempt++) {
    const response = await fetch(`http://${HOST}:${PORTS.rest}/`).catch(() => null);
    if (response?.ok) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('The local database API did not start. See .local/postgrest.log');
};

const hashPassword = (password, salt = crypto.randomBytes(16).toString('hex')) =>
  `${salt}:${crypto.scryptSync(password, salt, 32).toString('hex')}`;

const createApi = ({ tokens, serviceKey }) => {
  const users = async (query, options = {}) => {
    const response = await fetch(`http://${HOST}:${PORTS.rest}/users${query}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        'Accept-Profile': 'auth',
        'Content-Profile': 'auth',
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
    });
    const body = await response.json();
    if (!response.ok) throw Object.assign(new Error(body.message), { code: body.code });
    return body[0];
  };

  const publicUser = (user) => ({
    id: user.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: user.email,
    email_confirmed_at: user.created_at,
    created_at: user.created_at,
    updated_at: user.created_at,
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: user.raw_user_meta_data,
    identities: [{ id: user.id, user_id: user.id, identity_id: user.id, provider: 'email', identity_data: { email: user.email } }],
  });

  const session = (user) => ({
    access_token: tokens.sign({ sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated' }, 3600),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: tokens.sign({ sub: user.id, use: 'refresh' }, 30 * 24 * 3600),
    user: publicUser(user),
  });

  const createUser = ({ email, password, data = {} }) => users('', {
    method: 'POST',
    body: JSON.stringify({ email: email.toLowerCase(), password_hash: hashPassword(password), raw_user_meta_data: data }),
  });

  const auth = async (request, url, body) => {
    const route = `${request.method} ${url.pathname.replace('/auth/v1', '')}`;
    const claims = tokens.verify(request.headers.authorization?.replace('Bearer ', ''));

    switch (route) {
      case 'POST /signup':
        return [200, session(await createUser(body))];
      case 'POST /token': {
        if (url.searchParams.get('grant_type') === 'refresh_token') {
          const refresh = tokens.verify(body.refresh_token);
          const user = refresh?.use === 'refresh' && await users(`?id=eq.${refresh.sub}`);
          return user ? [200, session(user)] : [400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Session expired' }];
        }
        const user = await users(`?email=eq.${encodeURIComponent(String(body.email).toLowerCase())}`);
        const isMatch = user && hashPassword(body.password, user.password_hash.split(':')[0]) === user.password_hash;
        return isMatch ? [200, session(user)] : [400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }];
      }
      case 'GET /user':
      case 'PUT /user': {
        let user = claims?.sub && await users(`?id=eq.${claims.sub}`);
        if (!user) return [401, { code: 401, error_code: 'bad_jwt', msg: 'Not signed in' }];
        if (request.method === 'PUT') {
          user = await users(`?id=eq.${user.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              raw_user_meta_data: { ...user.raw_user_meta_data, ...body.data },
              ...(body.password && { password_hash: hashPassword(body.password) }),
            }),
          });
        }
        return [200, publicUser(user)];
      }
      case 'POST /logout':
      case 'POST /recover':
        return [200, {}];
      case 'GET /authorize':
        return [302, null, { Location: `http://localhost:${PORTS.app}/login?error=Use+email+and+password+locally` }];
      default:
        return [404, { msg: 'Not available locally' }];
    }
  };

  const storage = async (request, url, raw) => {
    const root = path.join(HOME, 'storage');
    const name = decodeURIComponent(url.pathname.replace(/^\/storage\/v1\/object\/(public\/)?/, ''));
    const file = path.resolve(root, name);
    if (!file.startsWith(root + path.sep)) return [400, { message: 'Invalid path' }];

    if (request.method === 'GET') {
      if (!fs.existsSync(file)) return [404, { message: 'Not found' }];
      return [200, fs.readFileSync(file), { 'Content-Type': fs.readFileSync(`${file}.type`, 'utf8') }];
    }
    if (tokens.verify(request.headers.authorization?.replace('Bearer ', ''))?.role !== 'authenticated') {
      return [401, { message: 'Not signed in' }];
    }

    const type = request.headers['content-type'] ?? 'application/octet-stream';
    const form = type.startsWith('multipart/') && await new Response(raw, { headers: { 'Content-Type': type } }).formData();
    const upload = form && [...form.values()].find((value) => value instanceof Blob);
    const mime = upload ? upload.type : type;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, upload ? Buffer.from(await upload.arrayBuffer()) : raw);
    fs.writeFileSync(`${file}.type`, mime.startsWith('image/') && !mime.includes('svg') ? mime : 'application/octet-stream');
    return [200, { Key: name, path: name, Id: name }];
  };

  const rest = async (request, url, raw) => {
    const { host, connection, 'content-length': _length, 'accept-encoding': _encoding, ...headers } = request.headers;
    const response = await fetch(`http://${HOST}:${PORTS.rest}${url.pathname.replace('/rest/v1', '')}${url.search}`, {
      method: request.method,
      headers,
      body: raw.length ? raw : undefined,
    });
    const kept = ['content-type', 'content-range', 'preference-applied', 'location'].filter((name) => response.headers.has(name));
    return [response.status, Buffer.from(await response.arrayBuffer()), Object.fromEntries(kept.map((name) => [name, response.headers.get(name)]))];
  };

  const server = http.createServer(async (request, response) => {
    const origin = request.headers.origin;
    const cors = origin && ['localhost', HOST].includes(new URL(origin).hostname) ? {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': request.headers['access-control-request-headers'] ?? '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS',
      'Access-Control-Expose-Headers': 'Content-Range',
    } : {};
    const reply = ([status, body, headers = {}]) => {
      const isRaw = Buffer.isBuffer(body);
      response.writeHead(status, { ...cors, ...(!isRaw && { 'Content-Type': 'application/json' }), ...headers });
      response.end(isRaw || body === null ? body : JSON.stringify(body));
    };

    try {
      if (request.method === 'OPTIONS') return reply([204, null]);
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const raw = Buffer.concat(chunks);
      const url = new URL(request.url, `http://${HOST}`);

      if (url.pathname.startsWith('/rest/v1/')) return reply(await rest(request, url, raw));
      if (url.pathname.startsWith('/storage/v1/object/')) return reply(await storage(request, url, raw));
      if (url.pathname.startsWith('/auth/v1/')) return reply(await auth(request, url, raw.length ? JSON.parse(raw) : {}));
      return reply([404, { message: 'Not available locally' }]);
    } catch (error) {
      if (error.code === '23505') return reply([422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' }]);
      console.error('Local API error:', error.message);
      return reply([500, { message: error.message }]);
    }
  });

  return { server, createUser };
};

const startBackend = async (env) => {
  const binary = path.join(HOME, process.platform === 'win32' ? 'backend.exe' : 'backend');
  console.log('Building the Go backend...');
  try {
    execFileSync('go', ['build', '-o', binary, '.'], { cwd: path.resolve('backend'), stdio: 'inherit' });
  } catch (error) {
    throw new Error(error.code === 'ENOENT' ? 'EdBox needs Go 1.25 or newer: https://go.dev/dl' : 'The Go backend did not build. See above.');
  }
  children.push(spawn(binary, [], { stdio: 'inherit', env: { ...process.env, ...env, APP_ENV: 'development', PORT: String(PORTS.backend) } }));
  for (let attempt = 0; attempt < 40; attempt++) {
    const response = await fetch(`http://${HOST}:${PORTS.backend}/healthz`).catch(() => null);
    if (response?.ok) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('The Go backend did not start.');
};

const main = async () => {
  for (const port of Object.values(PORTS)) {
    if (!await isPortFree(port)) throw new Error(`Port ${port} is busy. Close whatever is using it and try again.`);
  }

  const ai = readChoice();
  fs.mkdirSync(HOME, { recursive: true });
  const secret = readSecret();
  const tokens = createTokens(secret);
  const year = 365 * 24 * 3600;
  const anonKey = tokens.sign({ role: 'anon' }, year);
  const serviceKey = tokens.sign({ role: 'service_role' }, year);

  console.log('Starting the local database...');
  const db = await startDatabase();
  await startPostgrest(secret);

  const api = createApi({ tokens, serviceKey });
  await new Promise((resolve) => api.server.listen(PORTS.api, HOST, resolve));
  await api.createUser({ ...DEV_USER, data: { full_name: 'Local Dev' } }).catch((error) => {
    if (error.code !== '23505') throw error;
  });

  const env = {
    ...toEnv(ai),
    NEXT_PUBLIC_APP_URL: `http://localhost:${PORTS.app}`,
    NEXT_PUBLIC_SUPABASE_URL: `http://${HOST}:${PORTS.api}`,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey,
    SUPABASE_SERVICE_ROLE_KEY: serviceKey,
  };
  await startBackend(env);

  execFileSync(process.execPath, ['scripts/build-widget-runtime.mjs'], { stdio: 'inherit' });
  console.log(`\n  EdBox: http://localhost:${PORTS.app}\n  Login: ${DEV_USER.email} / ${DEV_USER.password}\n  AI:    ${ai.name}, on your own login\n`);

  const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--turbo', '-H', 'localhost', '-p', String(PORTS.app)], {
    stdio: 'inherit',
    env: { ...process.env, ...env, BACKEND_URL: `http://${HOST}:${PORTS.backend}` },
  });
  children.push(app);

  const stop = async () => {
    children.forEach((child) => child.kill());
    await db.close().catch(() => undefined);
    process.exit();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  app.on('exit', stop);
};

main().catch((error) => {
  console.error(`\n${error.message}\n`);
  children.forEach((child) => child.kill());
  process.exit(1);
});
