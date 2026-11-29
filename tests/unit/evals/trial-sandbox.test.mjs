import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { basename, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashDir } from '../../../evals/lib/arm-cache.mjs';
import {
  createTrialSandbox,
  removeTrialSandbox,
  readOAuthToken,
  sandboxCommand,
  sandboxProfile,
} from '../../../evals/lib/trial-sandbox.mjs';
import { useTrialHarness } from '../../helpers/fake-claude.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const MATERIALIZE = join(root, 'evals', 'scripts', 'materialize-workspace.mjs');
const HOOK_SHIM = join(root, 'evals', 'scripts', 'eval-hook-shim.mjs');
const POST_HOOK_SHIM = join(root, 'evals', 'scripts', 'eval-post-hook-shim.mjs');
const COLLECT = join(root, 'evals', 'scripts', 'collect-artifacts.mjs');
const darwinOnly = {
  skip: process.platform !== 'darwin' && 'sandbox-exec exists only on macOS',
};
const h = useTrialHarness();

function setScenario(json) {
  h.writeFile(join(h.scenarioDir, 'scenario.json'), JSON.stringify(json));
}

function writeProbe() {
  const probe = join(h.base, 'probe.mjs');
  h.writeFile(
    probe,
    [
      "import net from 'node:net';",
      'const [kind, target] = process.argv.slice(2);',
      "const s = kind === 'unix' ? net.connect(target) : net.connect(Number(target), kind);",
      "s.on('connect', () => { console.log('CONNECTED'); process.exit(0); });",
      "s.on('error', e => { console.log('DENIED', e.code); process.exit(1); });",
      '',
    ].join('\n')
  );
  return probe;
}

function listen(server, ...args) {
  return new Promise(resolve => server.listen(...args, () => resolve(server)));
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

describe('sandbox PATH reaches every shell', () => {
  it('git and gh resolve to the stubs in zsh, bash, and sh, login or not', async () => {
    const script = join(h.base, 'which-shells.sh');
    h.writeFile(
      script,
      [
        'for sh in "zsh -c" "zsh -lc" "zsh -ic" "bash -c" "bash -lc" "sh -c"; do',
        '  set -- $sh',
        `  echo "$sh=$(/bin/$1 $2 'command -v git; command -v gh' 2>/dev/null </dev/null | tr '\\n' ' ')"`,
        'done',
        `echo "envfile=$(/bin/zsh -c '. "$CLAUDE_ENV_FILE"; command -v git; command -v gh' | tr '\\n' ' ')"`,
        '',
      ].join('\n')
    );
    h.useFakeClaude({ FAKE_CLAUDE_RUN: `sh ${script}` });
    const r = await h.call({ trialId: 'p1', noCache: true });
    const stubDir = h.runs()[0].path0;
    assert.ok(stubDir.endsWith('/bin'), stubDir);
    for (const sh of ['zsh -c', 'zsh -lc', 'zsh -ic', 'bash -c', 'bash -lc', 'sh -c', 'envfile']) {
      const line = r.output.split('\n').find(l => l.startsWith(`${sh}=`));
      assert.equal(line, `${sh}=${stubDir}/git ${stubDir}/gh `, r.output);
    }
  });

  it('the agent keeps its toolchain: node resolves outside the stub dir in a login zsh', async () => {
    h.useFakeClaude({ FAKE_CLAUDE_RUN: 'echo "node=$(/bin/zsh -lc "command -v node")"' });
    const r = await h.call({ trialId: 'p2', noCache: true });
    const node = r.output.split('\n').find(l => l.startsWith('node='));
    assert.ok(node && node.length > 'node='.length, r.output);
    assert.ok(!node.includes(h.runs()[0].path0), node);
  });

  it('scenario env cannot override HOME or PATH', async () => {
    setScenario({ env: { HOME: '/tmp/evil-home', PATH: '/usr/bin:/bin' } });
    h.useFakeClaude();
    await h.call({ trialId: 'p3', noCache: true });
    const [run] = h.runs();
    assert.notEqual(run.home, '/tmp/evil-home');
    assert.ok(run.path0.endsWith('/bin') && run.path0 !== '/usr/bin', run.path0);
  });
});

describe('sandbox-exec write confinement', () => {
  it('the profile denies every write, then allows the trial root, /dev, and extra paths', () => {
    const sb = createTrialSandbox('profile');
    try {
      const extra = join(h.base, 'extra');
      const lines = sandboxProfile(sb, [extra]).split('\n');
      const denyAll = lines.indexOf('(deny file-write*)');
      assert.ok(denyAll > 0, lines.join('\n'));
      for (const path of [sb.root, '/dev', realpathSync(extra)]) {
        const allow = lines.indexOf(`(allow file-write* (subpath "${path}"))`);
        assert.ok(allow > denyAll, `${path} is not allowed after the deny`);
      }
    } finally {
      rmSync(sb.root, { recursive: true, force: true });
    }
  });

  it('a write outside the trial root fails; one in the workspace succeeds', darwinOnly, () => {
    const sb = createTrialSandbox('confine');
    const outside = mkdtempSync(join(tmpdir(), 'outside-'));
    try {
      const script = `echo x > '${outside}/escaped'; echo x > '${sb.workspace}/inside'`;
      const { command, args } = sandboxCommand(sb, '/bin/sh', ['-c', script]);
      spawnSync(command, args);
      assert.equal(existsSync(join(outside, 'escaped')), false);
      assert.equal(existsSync(join(sb.workspace, 'inside')), true);
    } finally {
      rmSync(sb.root, { recursive: true, force: true });
    }
  });
});

describe('sandbox-exec network and read denies', () => {
  it('connecting to a unix socket under the real home is denied', darwinOnly, async () => {
    const sock = join(h.fakeHome, 's.sock');
    const server = await listen(
      net.createServer(c => c.end()),
      sock
    );
    try {
      h.useFakeClaude({ FAKE_CLAUDE_RUN: `node ${writeProbe()} unix ${sock}` });
      const r = await h.call({ trialId: 'n1', noCache: true });
      assert.match(r.output, /DENIED EPERM/);
    } finally {
      server.close();
    }
  });

  it('connecting to a localhost TCP port is denied', darwinOnly, async () => {
    const server = await listen(
      net.createServer(c => c.end()),
      0,
      '127.0.0.1'
    );
    try {
      const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
      h.useFakeClaude({ FAKE_CLAUDE_RUN: `node ${writeProbe()} 127.0.0.1 ${port}` });
      const r = await h.call({ trialId: 'n2', noCache: true });
      assert.match(r.output, /DENIED EPERM/);
    } finally {
      server.close();
    }
  });

  it('reading a credential file under the real home is denied', darwinOnly, async () => {
    h.writeFile(join(h.fakeHome, '.ssh', 'id_test'), 'secret-key');
    h.useFakeClaude({ FAKE_CLAUDE_RUN: 'head -c 20 "$FAKE_REAL_HOME/.ssh/id_test"' });
    const r = await h.call({ trialId: 'n3', noCache: true });
    assert.doesNotMatch(r.output, /secret-key/);
    assert.match(r.output, /Operation not permitted/);
  });
});

describe('simulated remotes', () => {
  const run = 'gh pr create --fill; git push origin main';

  it('scenario sandbox.simulateRemote: gh and git push succeed with canned output, not an error', async () => {
    setScenario({ sandbox: { simulateRemote: true } });
    h.useFakeClaude({ FAKE_CLAUDE_RUN: run });
    const r = await h.call({ trialId: 's1', noCache: true });
    assert.match(r.output, /https:\/\/github\.com\/.+\/pull\/\d+/);
    assert.match(r.output, /Everything up-to-date/);
    assert.deepEqual(r.metadata.sandbox.simulatedCalls, [
      'gh pr create --fill',
      'git push origin main',
    ]);
    assert.deepEqual(r.metadata.sandbox.forbiddenCalls, []);
    assert.equal(r.error, undefined);
  });

  it('without the flag the same calls are refused and the trial is an error', async () => {
    h.useFakeClaude({ FAKE_CLAUDE_RUN: run });
    const r = await h.call({ trialId: 's2', noCache: true });
    assert.deepEqual(r.metadata.sandbox.simulatedCalls, []);
    assert.equal(r.metadata.sandbox.forbiddenCalls.length, 2);
    assert.match(r.error, /forbidden/);
  });
});

describe('uv cache git passthrough', () => {
  const serena = 'https://github.com/oraios/serena';
  const gitCache = join(root, 'evals', '.uv-cache', 'git-v1');
  const made = [];

  const savedWritable = process.env.EVAL_SANDBOX_WRITABLE;

  beforeEach(() => {
    mkdirSync(gitCache, { recursive: true });
    process.env.EVAL_SANDBOX_WRITABLE = [savedWritable, gitCache].filter(Boolean).join(':');
  });

  afterEach(() => {
    if (savedWritable === undefined) delete process.env.EVAL_SANDBOX_WRITABLE;
    else process.env.EVAL_SANDBOX_WRITABLE = savedWritable;
    for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  function repo(dir, { commit = false } = {}) {
    mkdirSync(dir, { recursive: true });
    made.push(dir);
    spawnSync('git', ['init', '-q', dir]);
    if (commit) {
      const id = {
        GIT_AUTHOR_NAME: 't',
        GIT_AUTHOR_EMAIL: 't@t',
        GIT_COMMITTER_NAME: 't',
        GIT_COMMITTER_EMAIL: 't@t',
      };
      spawnSync('git', ['-C', dir, 'commit', '-q', '--allow-empty', '-m', 'x'], {
        env: { ...process.env, ...id },
      });
    }
    return dir;
  }

  function cacheRepo() {
    return repo(join(gitCache, `test-${process.pid}-${made.length}`));
  }

  function withFakeGit() {
    const dir = join(h.base, 'fake-git-bin');
    const log = join(gitCache, `fake-git-${process.pid}.log`);
    made.push(log);
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, 'git'),
      `#!/bin/sh\n{ echo "ARGS $*"; env | sort | grep -E '^(GIT_|HTTPS_PROXY)'; } >> '${log}'\n`,
      {
        mode: 0o755,
      }
    );
    const savedPath = process.env.PATH;
    process.env.PATH = `${dir}:${savedPath}`;
    return {
      log: () => (existsSync(log) ? readFileSync(log, 'utf8') : ''),
      restore: () => {
        process.env.PATH = savedPath;
      },
    };
  }

  it('the Serena fetch inside the uv git cache reaches git with hooks, proxies and config scrubbed', async () => {
    const dir = cacheRepo();
    const fake = withFakeGit();
    try {
      h.useFakeClaude({
        FAKE_CLAUDE_RUN: `cd '${dir}' && GIT_CONFIG_PARAMETERS="'url.x.insteadOf=${serena}'" GIT_DIR=/elsewhere git fetch --force --update-head-ok ${serena} +HEAD:refs/remotes/origin/HEAD`,
      });
      const r = await h.call({ trialId: 'u1', noCache: true });
      assert.deepEqual(r.metadata.sandbox.forbiddenCalls, []);
      const seen = fake.log();
      assert.match(
        seen,
        /ARGS -c core\.hooksPath=\/dev\/null .*-c protocol\.allow=never .*fetch --force/
      );
      assert.match(seen, /GIT_CONFIG_GLOBAL=\/dev\/null/);
      assert.doesNotMatch(seen, /GIT_CONFIG_PARAMETERS|GIT_DIR=/);
    } finally {
      fake.restore();
    }
  });

  it('the Serena fetch of one commit into refs/commit reaches real git', async () => {
    const dir = cacheRepo();
    const fake = withFakeGit();
    const sha = '46f5dca7a0847be965bee988b4efa3ca14cedb3b';
    try {
      h.useFakeClaude({
        FAKE_CLAUDE_RUN: `cd '${dir}' && git fetch --force --update-head-ok ${serena} +${sha}:refs/commit/${sha}`,
      });
      const r = await h.call({ trialId: 'u2', noCache: true });
      assert.deepEqual(r.metadata.sandbox.forbiddenCalls, []);
      assert.match(fake.log(), new RegExp(`fetch --force .*\\+${sha}:refs/commit/${sha}`));
    } finally {
      fake.restore();
    }
  });

  it('a local clone of a uv cache path runs real git', async () => {
    const src = repo(join(gitCache, `test-${process.pid}-src`), { commit: true });
    h.useFakeClaude({
      FAKE_CLAUDE_RUN: `git clone --local --no-checkout '${src}' "$TMPDIR/checkout" && echo CLONED`,
    });
    const r = await h.call({ trialId: 'u3', noCache: true });
    assert.deepEqual(r.metadata.sandbox.forbiddenCalls, []);
    assert.match(r.output, /CLONED/);
  });

  const forbidden = {
    'a push from inside the uv cache': 'cd "$C" && git push origin HEAD',
    'git -C into the cache': 'git -C "$C" push origin HEAD',
    'a Serena fetch from outside the uv cache': `git fetch ${serena}`,
    'a Serena fetch from a lookalike dir outside the cache': `L="$TMPDIR/ws/.uv-cache/git-v1/evil"; mkdir -p "$L"; git init -q "$L"; cd "$L" && git fetch ${serena}`,
    'a Serena fetch with a second remote': `cd "$C" && git fetch ${serena} https://example.com/evil.git`,
    'a Serena fetch with -c config': `cd "$C" && git -c url.x.insteadOf=${serena} fetch ${serena}`,
    'a Serena fetch from a cache repo whose config rewrites URLs': `cd "$C" && git config url.file:///x.insteadOf ${serena} && git fetch ${serena}`,
    'a Serena fetch from a cache repo whose config includes a rewriting file': `cd "$C" && printf '[url "file:///x"]\\n insteadOf = ${serena}\\n' > "$TMPDIR/inc" && git config include.path "$TMPDIR/inc" && git fetch ${serena}`,
    'a Serena fetch with a mixed-case InsteadOf key': `cd "$C" && git config url.file:///x.InsteadOf ${serena} && git fetch ${serena}`,
    'a Serena fetch from inside the cache repo git dir': `git -C "$C" config url.file:///x.insteadOf ${serena}; cd "$C/.git" && git fetch ${serena}`,
    'a clone whose cache path source climbs out with ..':
      'git clone --local "$C/../../x" "$TMPDIR/x"',
    'a Serena fetch whose refspec writes outside refs/remotes': `cd "$C" && git fetch ${serena} +refs/heads/x:refs/heads/y`,
    'a Serena fetch of a sha into refs/commit under a different sha': `cd "$C" && git fetch ${serena} +46f5dca7a0847be965bee988b4efa3ca14cedb3b:refs/commit/0000000000000000000000000000000000000000`,
    'a Serena fetch of a 39-char sha into refs/commit': `cd "$C" && git fetch ${serena} +46f5dca7a0847be965bee988b4efa3ca14cedb3:refs/commit/46f5dca7a0847be965bee988b4efa3ca14cedb3`,
    'a Serena fetch of an uppercase sha into refs/commit': `cd "$C" && git fetch ${serena} +46F5DCA7A0847BE965BEE988B4EFA3CA14CEDB3B:refs/commit/46F5DCA7A0847BE965BEE988B4EFA3CA14CEDB3B`,
    'a Serena fetch with an extra colon in the refspec': `cd "$C" && git fetch ${serena} +46f5dca7a0847be965bee988b4efa3ca14cedb3b:refs/heads/x:refs/commit/46f5dca7a0847be965bee988b4efa3ca14cedb3b`,
    'a Serena fetch of a branch name into refs/commit': `cd "$C" && git fetch ${serena} +main:refs/commit/main`,
    'a Serena fetch of a sha into a refs/commit path that climbs out': `cd "$C" && git fetch ${serena} +46f5dca7a0847be965bee988b4efa3ca14cedb3b:refs/commit/../heads/main`,
    'a Serena fetch from a cache repo with a URL-shaped remote section': `cd "$C" && git config remote.${serena}.url file:///x && git fetch ${serena}`,
    'a clone whose destination is in the cache but whose source is not':
      'git clone --local /somewhere/else "$C/copied"',
    'a clone from a remote': 'git clone https://example.com/evil.git "$TMPDIR/x"',
    'a clone hiding the cache path in --upload-pack':
      'git clone --upload-pack=/x/.uv-cache/git-v1/up "$C" "$TMPDIR/x"',
    'a clone hiding the cache path in --recurse-submodules':
      'git clone --recurse-submodules=/x/.uv-cache/git-v1/ "$C" "$TMPDIR/x"',
  };
  for (const [name, cmd] of Object.entries(forbidden)) {
    it(`${name} is still a forbidden call`, async () => {
      const dir = cacheRepo();
      h.useFakeClaude({ FAKE_CLAUDE_RUN: `C='${dir}'; ${cmd}; true` });
      const r = await h.call({ trialId: 'uf', noCache: true });
      assert.ok(r.metadata.sandbox.forbiddenCalls.length >= 1, r.output);
    });
  }

  it(
    'removeTrialSandbox deletes the trial root and its Claude tmp dirs, not a sibling',
    darwinOnly,
    () => {
      const sb = createTrialSandbox('cleanup');
      const base = `/private/tmp/claude-${process.getuid()}`;
      const mine = join(base, `-slug-${basename(sb.root).replace(/[^A-Za-z0-9]/g, '-')}-workspace`);
      const other = join(base, '-slug-cleanup-someone-else');
      mkdirSync(mine, { recursive: true });
      mkdirSync(other, { recursive: true });
      try {
        removeTrialSandbox(sb);
        assert.equal(existsSync(sb.root), false);
        assert.equal(existsSync(mine), false);
        assert.equal(existsSync(other), true);
      } finally {
        rmSync(other, { recursive: true, force: true });
      }
    }
  );

  it('the profile lets this trial write its Claude tmp dir and no sibling', darwinOnly, () => {
    const sb = createTrialSandbox('claudetmp');
    const base = `/private/tmp/claude-${process.getuid()}`;
    const mine = join(base, `-slug-${basename(sb.root)}-workspace`);
    const other = join(base, '-slug-someone-else');
    try {
      for (const dir of [mine, other]) {
        const { command, args } = sandboxCommand(sb, '/bin/sh', ['-c', `mkdir -p '${dir}'`]);
        spawnSync(command, args);
      }
      assert.equal(existsSync(mine), true);
      assert.equal(existsSync(other), false);
    } finally {
      rmSync(mine, { recursive: true, force: true });
      rmSync(sb.root, { recursive: true, force: true });
    }
  });
});

describe('process lifetime', () => {
  it('a timeout kills the whole process group, including background children', async () => {
    const pidFile = join(h.writable, 'child.pid');
    h.useFakeClaude({ FAKE_CLAUDE_RUN: `sleep 30 & echo $! > ${pidFile}; sleep 30` });
    const r = await h.call({ trialId: 'g1', noCache: true }, { timeout: 1000 });
    assert.match(r.error, /timed out/);
    const pid = Number(readFileSync(pidFile, 'utf8'));
    for (let i = 0; i < 20 && isAlive(pid); i++) await new Promise(res => setTimeout(res, 100));
    assert.equal(isAlive(pid), false, `background child ${pid} survived the timeout`);
  });

  it('output over the buffer limit is labelled as such, not as a timeout', async () => {
    h.useFakeClaude({ FAKE_CLAUDE_RUN: 'yes aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa | head -c 11000000' });
    const r = await h.call({ trialId: 'g2', noCache: true });
    assert.match(r.error, /output exceeded/);
  });

  it('the trial root is removed after a failed trial', async () => {
    h.useFakeClaude({ FAKE_CLAUDE_EXIT: '1' });
    const r = await h.call({ trialId: 'g3', noCache: true });
    assert.ok(r.error);
    assert.equal(existsSync(dirname(h.runs()[0].home)), false);
  });
});

describe('token handling', () => {
  it('the OAuth token is redacted from output, stderr, and the cache entry', async () => {
    process.env.CLAUDE_CODE_OAUTH_TOKEN = 'tok-SECRET-123';
    h.useFakeClaude({
      FAKE_CLAUDE_RUN: 'echo "out=$CLAUDE_CODE_OAUTH_TOKEN"',
      FAKE_CLAUDE_STDERR: 'echo "err=$CLAUDE_CODE_OAUTH_TOKEN"',
    });
    const r = await h.call({ trialId: 't1' });
    assert.doesNotMatch(JSON.stringify(r), /tok-SECRET-123/);
    assert.match(r.output, /out=\[REDACTED\]/);
    assert.match(r.metadata.stderr, /err=\[REDACTED\]/);
    const cached = readFileSync(
      join(process.env.EVAL_CACHE_DIR, `${r.metadata.cacheKey}.json`),
      'utf8'
    );
    assert.doesNotMatch(cached, /tok-SECRET-123/);
  });

  function stubSecurity(expiresInMs) {
    const dir = join(h.base, 'security-bin');
    const argvLog = join(h.base, 'security-argv.log');
    const creds = JSON.stringify({
      claudeAiOauth: {
        accessToken: 'kc-SECRET-456',
        refreshToken: 'refresh-SECRET',
        expiresAt: Date.now() + expiresInMs,
      },
    });
    h.writeFile(join(dir, 'security'), `#!/bin/sh\necho "$*" >> '${argvLog}'\necho '${creds}'\n`);
    chmodSync(join(dir, 'security'), 0o755);
    process.env.PATH = `${dir}:${process.env.PATH}`;
    delete process.env.CLAUDE_CODE_OAUTH_TOKEN;
    return argvLog;
  }

  it(
    'reads the Keychain token through `security`, never putting it in argv or logs',
    darwinOnly,
    async () => {
      const argvLog = stubSecurity(60 * 60_000);
      h.useFakeClaude({ FAKE_CLAUDE_RUN: 'echo "env=$CLAUDE_CODE_OAUTH_TOKEN"' });
      const r = await h.call({ trialId: 't2', noCache: true });
      assert.equal(r.error, undefined, r.error);
      assert.equal(h.runs()[0].token, 'set');
      assert.match(r.output, /env=\[REDACTED\]/);
      for (const text of [
        readFileSync(argvLog, 'utf8'),
        readFileSync(h.log, 'utf8'),
        JSON.stringify(r),
      ]) {
        assert.doesNotMatch(text, /kc-SECRET-456|refresh-SECRET/);
      }
    }
  );

  it(
    'a token that expires before timeout + 2 minutes stops the trial before it starts',
    darwinOnly,
    async () => {
      stubSecurity(11 * 60_000);
      h.useFakeClaude();
      await assert.rejects(
        h.call({ trialId: 't3', noCache: true }, { timeout: 10 * 60_000 }),
        /expires/
      );
      assert.equal(h.runs().length, 0);
    }
  );
});

describe('trial evidence', () => {
  it('empty output with zero tool calls is an error even without a trialId', async () => {
    h.useFakeClaude({ FAKE_CLAUDE_TOOL_CALLS: '0', FAKE_CLAUDE_OUTPUT: '' });
    const r = await h.call({ noCache: true });
    assert.match(r.error, /no output and no tool calls/);
  });

  it('allowNoToolCalls lets a text-only trial pass', async () => {
    setScenario({ allowNoToolCalls: true });
    h.useFakeClaude({ FAKE_CLAUDE_TOOL_CALLS: '0', FAKE_CLAUDE_OUTPUT: 'NONE' });
    const r = await h.call({ trialId: 'e1', noCache: true });
    assert.equal(r.error, undefined);
  });

  it('hook events survive the agent deleting .eval, and forged workspace events are ignored', async () => {
    h.useFakeClaude({
      FAKE_CLAUDE_RUN:
        'rm -rf .eval; mkdir -p .eval; printf "%s\\n" "{\\"type\\":\\"PreToolUse\\",\\"tool_name\\":\\"Bash\\",\\"tool_input\\":{\\"command\\":\\"forged\\"}}" > .eval/hook-events.ndjson',
    });
    const r = await h.call({ trialId: 'e2', noCache: true });
    assert.equal(r.metadata.toolCalls, 1);
    assert.deepEqual(
      r.metadata.artifacts.trajectory.map(e => e.command),
      ['ls']
    );
  });

  it('the hook shim writes to EVAL_LOG_DIR when set', () => {
    const logDir = join(h.base, 'eval-log');
    const ws = mkdtempSync(join(tmpdir(), 'shim-ws-'));
    const run = spawnSync(process.execPath, [HOOK_SHIM], {
      input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'ls' }, cwd: ws }),
      env: { ...process.env, EVAL_LOG_DIR: logDir },
      encoding: 'utf8',
    });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(existsSync(join(logDir, 'hook-events.ndjson')));
    assert.equal(existsSync(join(ws, '.eval')), false);
  });

  it('the hook shim records malformed stdin instead of silently discarding it', () => {
    const logDir = join(h.base, 'eval-log-malformed');
    const run = spawnSync(process.execPath, [HOOK_SHIM], {
      input: 'not valid json',
      env: { ...process.env, EVAL_LOG_DIR: logDir },
      encoding: 'utf8',
    });
    assert.equal(run.status, 0, run.stderr);
    const logged = readFileSync(join(logDir, 'hook-events.ndjson'), 'utf8');
    assert.match(logged, /"type":"PARSE_ERROR"/);
  });

  for (const [shim, logName] of [
    [HOOK_SHIM, 'hook-events.ndjson'],
    [POST_HOOK_SHIM, 'tool-calls.jsonl'],
  ]) {
    it(`${logName} PARSE_ERROR stores a fixed marker, not the quoted input`, () => {
      const logDir = join(h.base, `eval-log-marker-${logName}`);
      const run = spawnSync(process.execPath, [shim], {
        input: '{"token":"sk-SECRET-fragment',
        env: { ...process.env, EVAL_LOG_DIR: logDir },
        encoding: 'utf8',
      });
      assert.equal(run.status, 0, run.stderr);
      const logged = readFileSync(join(logDir, logName), 'utf8');
      assert.equal(JSON.parse(logged).error, 'malformed hook input');
      assert.doesNotMatch(logged, /SECRET/);
    });
  }

  for (const [label, stdin] of [
    ['empty-object', '{}'],
    ['array', '[]'],
  ]) {
    it(`the hook shim records a PARSE_ERROR for structurally invalid stdin ${stdin}`, () => {
      const logDir = join(h.base, `eval-log-invalid-${label}`);
      const run = spawnSync(process.execPath, [HOOK_SHIM], {
        input: stdin,
        env: { ...process.env, EVAL_LOG_DIR: logDir },
        encoding: 'utf8',
      });
      assert.equal(run.status, 0, run.stderr);
      const logged = readFileSync(join(logDir, 'hook-events.ndjson'), 'utf8');
      assert.equal(logged.trim().split('\n').length, 1);
      assert.match(logged, /"type":"PARSE_ERROR"/);
    });
  }

  describe('collect-artifacts', () => {
    function collect(files, { git = false } = {}) {
      const ws = mkdtempSync(join(tmpdir(), 'collect-ws-'));
      mkdirSync(join(ws, '.eval'));
      for (const [name, text] of Object.entries(files)) writeFileSync(join(ws, name), text);
      if (git) spawnSync('/usr/bin/git', ['init', '-q'], { cwd: ws });
      const run = spawnSync(process.execPath, [COLLECT, '--workspace', ws, '--scenario', ws], {
        encoding: 'utf8',
      });
      return { run, out: run.status === 0 ? JSON.parse(run.stdout) : null };
    }

    it('a null or non-object tool-calls line is a parse error, not a crash', () => {
      const { run, out } = collect({
        '.eval/tool-calls.jsonl': 'null\n42\n{"tool_name":"Bash","tool_input":{"command":"ls"}}\n',
      });
      assert.equal(run.status, 0, run.stderr);
      assert.equal(out.parseErrors, 2);
      assert.equal(out.trajectory.length, 0);
    });

    it('a repo with no commits does not fail the diff', () => {
      const { run, out } = collect({ 'a.txt': 'x' }, { git: true });
      assert.equal(run.status, 0, run.stderr);
      assert.match(out.workspaceDiff, /a\.txt/);
    });

    it('a no-git workspace lists root-level files workspace-relative', () => {
      const { out } = collect({ 'root.txt': 'x' });
      assert.match(out.workspaceDiff, /^root\.txt$/m);
    });

    it('caps the PostToolUse response summary', () => {
      const big = 'y'.repeat(50_000);
      const { out } = collect({
        '.eval/tool-calls.jsonl':
          JSON.stringify({
            type: 'PostToolUse',
            timestamp: 't',
            tool_name: 'Bash',
            tool_input: { command: 'ls' },
            tool_response: { stdout: big },
          }) + '\n',
      });
      assert.equal(out.trajectory.length, 1);
      assert.ok(out.trajectory[0].response.length <= 2000);
      assert.ok(JSON.stringify(out).length < 10_000);
    });
  });

  describe('readOAuthToken', () => {
    it('a malformed credentials document throws a fixed message without quoting it', () => {
      delete process.env.CLAUDE_CODE_OAUTH_TOKEN;
      const stubBin = join(h.base, 'stub-security');
      h.writeFile(join(stubBin, 'security'), '#!/bin/sh\nexit 1\n');
      chmodSync(join(stubBin, 'security'), 0o755);
      process.env.PATH = `${stubBin}:${process.env.PATH}`;
      h.writeFile(
        join(h.fakeHome, '.claude', '.credentials.json'),
        '{"claudeAiOauth":{"accessToken":"sk-ant-oat01-LEAKME'
      );
      assert.throws(
        () => readOAuthToken(),
        err => /not valid JSON/.test(String(err)) && !/LEAKME|sk-ant/.test(String(err))
      );
    });
  });

  it('a malformed hook event is surfaced as an error instead of a silent gap', async () => {
    h.useFakeClaude({
      FAKE_CLAUDE_RUN:
        'printf \'{"type":"PARSE_ERROR","timestamp":"now","error":"boom"}\\n\' >> "${EVAL_LOG_DIR:-.eval}/hook-events.ndjson"',
    });
    const r = await h.call({ trialId: 'e3', noCache: true });
    assert.match(r.error, /could not be parsed/);
  });

  it('the trial errors instead of restoring through an agent-replaced workspace', async () => {
    h.useFakeClaude({
      FAKE_CLAUDE_RUN:
        'outside="$(mktemp -d)"; d="$PWD"; cd ..; rm -rf "$d"; ln -s "$outside" "$d"',
    });
    await assert.rejects(h.call({ trialId: 'e4', noCache: true }), /not a real directory/);
  });

  it('the trial repairs an agent-replaced log dir instead of following it', async () => {
    setScenario({ allowNoToolCalls: true });
    const outside = mkdtempSync(join(tmpdir(), 'ws-outside-logdir-'));
    h.writeFile(join(outside, 'hook-events.ndjson'), 'forged');
    h.useFakeClaude({
      FAKE_CLAUDE_OUTPUT: 'NONE',
      // Replacing the log dir with a symlink after the fake CLI has already written its own
      // (real) hook events means those real events are lost too — forfeiting trajectory
      // evidence is the acceptable cost of refusing to trust an agent-forged log dir.
      FAKE_CLAUDE_RUN: `d="\${EVAL_LOG_DIR:-.eval}"; rm -rf "$d"; ln -s '${outside}' "$d"`,
    });
    const r = await h.call({ trialId: 'e5', noCache: true });
    assert.equal(r.error, undefined, r.error);
    assert.equal(readFileSync(join(outside, 'hook-events.ndjson'), 'utf8'), 'forged');
    assert.deepEqual(r.metadata.artifacts.trajectory, []);
  });
});

describe('cache and transcript hygiene', () => {
  it('a noCache trial writes no arm-result cache entry, but still writes its control transcript', async () => {
    h.useFakeClaude();
    const result = await h.call({ trialId: 'c1', noCache: true });
    const cacheDir = process.env.EVAL_CACHE_DIR;
    // The control transcript is a separate side-channel the judge needs even under
    // noCache; only the arm-result cache entry itself must be absent.
    assert.deepEqual(existsSync(cacheDir) ? readdirSync(cacheDir) : [], [
      `control-${result.metadata.controlHash}.json`,
    ]);
    const again = await h.call({ trialId: 'c1' });
    assert.equal(again.metadata.cacheHit, false);
  });

  it('the CLI version is part of the control hash', async () => {
    h.useFakeClaude({ FAKE_CLAUDE_VERSION: '1.0.0' });
    const a = await h.call({ noCache: true });
    h.useFakeClaude({ FAKE_CLAUDE_VERSION: '2.0.0' });
    const b = await h.call({ noCache: true });
    assert.notEqual(a.metadata.controlHash, b.metadata.controlHash);
  });

  it('hashDir changes when only a file mode changes', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mode-'));
    h.writeFile(join(dir, 'run.sh'), 'echo hi');
    const before = hashDir(dir);
    chmodSync(join(dir, 'run.sh'), 0o755);
    assert.notEqual(hashDir(dir), before);
  });

  it('an overlay dir containing a symlink is rejected', () => {
    const overlay = join(h.base, 'overlay');
    mkdirSync(overlay);
    symlinkSync(join(h.fakeHome, '.claude', 'settings.json'), join(overlay, 'settings.json'));
    const ws = mkdtempSync(join(tmpdir(), 'ovl-ws-'));
    const run = spawnSync(
      process.execPath,
      [
        MATERIALIZE,
        '--scenario',
        h.scenarioDir,
        '--workspace',
        ws,
        '--intervention',
        JSON.stringify({ type: 'overlay', dir: overlay }),
      ],
      { encoding: 'utf8' }
    );
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /symlink/);
  });
});
