/* ============================================================================
   Linux & DevOps Studio — Core Simulation & Analysis Engines
   Zero-dependency, 100% offline client-side engines for all 8 labs.
   ============================================================================ */
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
     1. LINUX, DOCKER, KUBECTL & SYSTEMD SANDBOX CLI
     -------------------------------------------------------------------------- */
  function shortHex(seed) {
    let h = 2166136261 ^ seed;
    const str = String(seed) + ':' + Math.random().toString(36).slice(2);
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0).toString(16).padStart(8, '0') + 'a4f9c2').slice(0, 12);
  }

  function createSandbox() {
    let seq = 100;
    const nextId = () => shortHex(++seq);

    const state = {
      user: 'devops',
      host: 'prod-node-01',
      cwd: '/home/devops',
      env: {
        USER: 'devops',
        HOME: '/home/devops',
        SHELL: '/bin/bash',
        PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
        NODE_ENV: 'production',
        KUBECONFIG: '/home/devops/.kube/config',
        EDITOR: 'vim',
        TERM: 'xterm-256color',
      },
      images: [
        { repo: 'nginx', tag: '1.27-alpine', id: 'f4a19d8c210e', size: '43.2MB', created: '2 weeks ago' },
        { repo: 'node', tag: '20-alpine', id: 'c81e542a7b11', size: '131MB', created: '3 weeks ago' },
        { repo: 'postgres', tag: '16-alpine', id: '9d02bc4f1180', size: '248MB', created: '1 month ago' },
        { repo: 'redis', tag: '7.4-alpine', id: '5be29018fd42', size: '41.4MB', created: '10 days ago' },
      ],
      containers: [
        {
          id: 'a1b2c3d4e5f6', name: 'edge-proxy', image: 'nginx:1.27-alpine', status: 'Up 4 days',
          running: true, ports: '0.0.0.0:80->80/tcp, 443->443/tcp', created: '4 days ago',
          logs: [
            '[info] nginx/1.27.3 started with 4 worker processes',
            '10.0.1.14 - "GET /health HTTP/1.1" 200 15 "kube-probe/1.31"',
            '172.16.0.8 - "GET /api/users HTTP/1.1" 200 842 "Mozilla/5.0"',
            '172.16.0.8 - "GET /static/app.js HTTP/1.1" 304 0 "Mozilla/5.0"',
          ],
        },
        {
          id: '7f8e9d0c1b2a', name: 'orders-api', image: 'node:20-alpine', status: 'Up 2 days',
          running: true, ports: '0.0.0.0:3000->3000/tcp', created: '2 days ago',
          logs: [
            '{"ts":"2026-04-12T08:00:01Z","level":"info","msg":"listening on :3000"}',
            '{"ts":"2026-04-12T08:04:19Z","level":"info","msg":"connected to postgres://db:5432/orders"}',
            '{"ts":"2026-04-12T08:11:44Z","level":"warn","msg":"cache miss key=sku:4821"}',
          ],
        },
        {
          id: '33cc44dd55ee', name: 'cache-old', image: 'redis:7.4-alpine', status: 'Exited (0) 3 hours ago',
          running: false, ports: '', created: '1 week ago',
          logs: [
            '1:M 12 Apr 2026 05:10:00.120 * Ready to accept connections tcp',
            '1:signal-handler Received SIGTERM scheduling shutdown...',
            '1:M 12 Apr 2026 05:12:18.004 # Redis is now ready to exit, bye bye...',
          ],
        },
      ],
      nodes: [
        { name: 'k8s-node-1', status: 'Ready', roles: 'control-plane', age: '42d', version: 'v1.31.4', ip: '10.0.1.10' },
        { name: 'k8s-node-2', status: 'Ready', roles: 'worker', age: '42d', version: 'v1.31.4', ip: '10.0.1.11' },
        { name: 'k8s-node-3', status: 'Ready', roles: 'worker', age: '42d', version: 'v1.31.4', ip: '10.0.1.12' },
      ],
      deployments: [
        { name: 'web-api', ready: 3, replicas: 3, image: 'ghcr.io/acme/web-api:1.4.2', age: '14d', selector: 'app=web-api' },
        { name: 'worker', ready: 2, replicas: 2, image: 'ghcr.io/acme/worker:2.1.0', age: '9d', selector: 'app=worker' },
      ],
      services: [
        { name: 'kubernetes', type: 'ClusterIP', clusterIP: '10.96.0.1', externalIP: '<none>', ports: '443/TCP', age: '42d' },
        { name: 'web-api-svc', type: 'LoadBalancer', clusterIP: '10.96.42.18', externalIP: '203.0.113.24', ports: '80:31080/TCP', age: '14d' },
        { name: 'redis-svc', type: 'ClusterIP', clusterIP: '10.96.88.5', externalIP: '<none>', ports: '6379/TCP', age: '21d' },
      ],
      pods: [],
      systemd: {
        nginx: { active: 'active', sub: 'running', pid: 1042, mem: '24.6M', enabled: 'enabled', desc: 'A high performance web server and reverse proxy' },
        docker: { active: 'active', sub: 'running', pid: 814, mem: '112.4M', enabled: 'enabled', desc: 'Docker Application Container Engine' },
        kubelet: { active: 'active', sub: 'running', pid: 951, mem: '84.1M', enabled: 'enabled', desc: 'Kubernetes Node Agent' },
        postgresql: { active: 'active', sub: 'running', pid: 1320, mem: '198.2M', enabled: 'enabled', desc: 'PostgreSQL 16 Database Server' },
        ssh: { active: 'active', sub: 'running', pid: 690, mem: '8.3M', enabled: 'enabled', desc: 'OpenBSD Secure Shell server' },
        prometheus: { active: 'inactive', sub: 'dead', pid: 0, mem: '0B', enabled: 'disabled', desc: 'Prometheus Time-Series Monitoring Server' },
      },
      files: {
        '/etc/nginx/nginx.conf': {
          mode: '0644', owner: 'root', group: 'root',
          content: `user  nginx;
worker_processes  auto;

events {
    worker_connections  1024;
}

http {
    include       /etc/nginx/mime.types;
    sendfile      on;
    gzip          on;

    upstream api_backend {
        server 10.0.1.11:3000 max_fails=2 fail_timeout=10s;
        server 10.0.1.12:3000 max_fails=2 fail_timeout=10s;
    }

    server {
        listen 443 ssl http2;
        server_name app.acme.internal;

        location = /health { return 200 "ok\\n"; }
        location ^~ /static/ { root /var/www; expires 30d; }
        location /api/ { proxy_pass http://api_backend; }
    }
}`,
        },
        '/etc/os-release': {
          mode: '0644', owner: 'root', group: 'root',
          content: `PRETTY_NAME="Ubuntu 24.04.2 LTS"
NAME="Ubuntu"
VERSION_ID="24.04"
ID=ubuntu
HOME_URL="https://www.ubuntu.com/"`,
        },
        'deploy.sh': {
          mode: '0644', owner: 'devops', group: 'devops',
          content: `#!/usr/bin/env bash
set -euo pipefail
kubectl rollout restart deploy/web-api
kubectl rollout status deploy/web-api --timeout=120s`,
        },
        'app.env': {
          mode: '0600', owner: 'devops', group: 'devops',
          content: `PORT=3000
LOG_LEVEL=info
REDIS_URL=redis://redis-svc:6379`,
        },
        'README.md': {
          mode: '0644', owner: 'devops', group: 'devops',
          content: `# Workstation Notes
Run 'help' for Docker, kubectl, systemctl, and Linux inspection commands.`,
        },
      },
    };

    function syncPodsForDeployment(dep) {
      const existing = state.pods.filter(p => p.deploy === dep.name);
      const workers = state.nodes.filter(n => n.roles === 'worker' && n.status === 'Ready');
      const targetNodes = workers.length ? workers : state.nodes;
      if (existing.length < dep.replicas) {
        const toAdd = dep.replicas - existing.length;
        for (let i = 0; i < toAdd; i++) {
          const idx = existing.length + i;
          const hash = shortHex(seq++).slice(0, 5);
          const node = targetNodes[idx % targetNodes.length];
          state.pods.push({
            name: `${dep.name}-${shortHex(seq + 7).slice(0, 8)}-${hash}`,
            deploy: dep.name,
            ready: '1/1',
            status: 'Running',
            restarts: 0,
            age: idx === existing.length && existing.length > 0 ? '4s' : dep.age,
            ip: `10.244.${(idx % 3) + 1}.${10 + (seq % 200)}`,
            node: node.name,
            image: dep.image,
          });
        }
      } else if (existing.length > dep.replicas) {
        let remove = existing.length - dep.replicas;
        state.pods = state.pods.filter(p => {
          if (p.deploy === dep.name && remove > 0) { remove--; return false; }
          return true;
        });
      }
      dep.ready = state.pods.filter(p => p.deploy === dep.name && p.status === 'Running').length;
    }

    state.deployments.forEach(syncPodsForDeployment);

    function tokenize(line) {
      const tokens = [];
      const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
      let m;
      while ((m = re.exec(line)) !== null) {
        tokens.push(m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]);
      }
      return tokens;
    }

    function pad(str, len) {
      const s = String(str);
      return s.length >= len ? s + ' ' : s + ' '.repeat(len - s.length);
    }

    function modeToSym(modeStr) {
      const oct = parseInt(modeStr, 8) & 0o777;
      return '-' +
        ((oct & 0o400) ? 'r' : '-') + ((oct & 0o200) ? 'w' : '-') + ((oct & 0o100) ? 'x' : '-') +
        ((oct & 0o040) ? 'r' : '-') + ((oct & 0o020) ? 'w' : '-') + ((oct & 0o010) ? 'x' : '-') +
        ((oct & 0o004) ? 'r' : '-') + ((oct & 0o002) ? 'w' : '-') + ((oct & 0o001) ? 'x' : '-');
    }

    function findContainer(ref) {
      return state.containers.find(c => c.name === ref || c.id === ref || c.id.startsWith(ref));
    }

    function exec(rawLine) {
      const line = rawLine.trim();
      if (!line) return { out: '', kind: 'plain' };
      const tokens = tokenize(line);
      const cmd = tokens[0];
      const args = tokens.slice(1);

      if (cmd === 'clear') return { clear: true, out: '' };
      if (cmd === 'pwd') return { out: state.cwd, kind: 'plain' };
      if (cmd === 'whoami') return { out: state.user, kind: 'plain' };
      if (cmd === 'uname') {
        return { out: args.includes('-a') ? 'Linux prod-node-01 6.8.0-52-generic #53-Ubuntu SMP PREEMPT_DYNAMIC x86_64 GNU/Linux' : 'Linux', kind: 'plain' };
      }
      if (cmd === 'env') {
        return { out: Object.entries(state.env).map(([k, v]) => `${k}=${v}`).join('\n'), kind: 'plain' };
      }
      if (cmd === 'help') {
        return {
          kind: 'info',
          out: [
            'Available Commands:',
            '  Docker     : docker ps [-a] | docker images | docker pull <img>',
            '               docker run [-d] [-p host:cont] [--name n] <img>',
            '               docker stop|start|rm <id|name> | docker logs <name>',
            '               docker exec <name> <cmd...>',
            '  Kubernetes : kubectl get pods|svc|deploy|nodes [-o wide]',
            '               kubectl describe pod <name> | kubectl logs <pod>',
            '               kubectl scale deploy/<n> --replicas=<k>',
            '               kubectl delete pod <name> | kubectl rollout restart deploy/<n>',
            '  System     : systemctl status|start|stop|restart|reload <svc>',
            '               journalctl -u <svc> [-n k]',
            '               df -h | free -h | ps aux | ss -tulpn | env | uname -a',
            '  Files      : ls [-la] | cat <file> | chmod <mode> <file> | clear',
          ].join('\n'),
        };
      }
      if (cmd === 'ls') {
        const showLong = args.some(a => a.startsWith('-') && a.includes('l'));
        const local = Object.entries(state.files).filter(([k]) => !k.startsWith('/'));
        if (showLong) {
          return {
            out: local.map(([name, f]) => `${modeToSym(f.mode)} 1 ${pad(f.owner, 7)} ${pad(f.group, 7)} ${pad(f.content.length, 5)} Apr 12 08:15 ${name}`).join('\n'),
            kind: 'plain',
          };
        }
        return { out: local.map(([n]) => n).join('  '), kind: 'plain' };
      }
      if (cmd === 'cat') {
        const target = args[0];
        if (!target) return { out: 'cat: missing file operand', kind: 'err' };
        const file = state.files[target];
        if (!file) return { out: `cat: ${target}: No such file or directory`, kind: 'err' };
        return { out: file.content, kind: 'plain' };
      }
      if (cmd === 'chmod') {
        if (args.length < 2) return { out: 'usage: chmod <octal|symbolic> <file>', kind: 'err' };
        const mode = args[0];
        const target = args[1];
        const file = state.files[target];
        if (!file) return { out: `chmod: cannot access '${target}': No such file or directory`, kind: 'err' };
        let oct = parseInt(file.mode, 8);
        if (/^[0-7]{3,4}$/.test(mode)) {
          oct = parseInt(mode, 8) & 0o777;
        } else if (mode === '+x' || mode === 'u+x' || mode === 'a+x') {
          oct |= mode === 'u+x' ? 0o100 : 0o111;
        } else if (mode === '-x' || mode === 'a-x') {
          oct &= ~0o111;
        } else if (mode === 'go-rwx') {
          oct &= 0o700;
        } else if (mode === '+r') {
          oct |= 0o444;
        } else {
          return { out: `chmod: invalid mode: '${mode}' (try 0755, 0600, +x, -x, go-rwx)`, kind: 'err' };
        }
        file.mode = '0' + oct.toString(8).padStart(3, '0');
        return { out: `Updated ${target} → ${file.mode} (${modeToSym(file.mode)})`, kind: 'ok' };
      }
      if (cmd === 'df') {
        return {
          out: [
            'Filesystem      Size  Used Avail Use% Mounted on',
            '/dev/nvme0n1p2   80G   31G   45G  41% /',
            '/dev/nvme1n1    200G   74G  116G  39% /var/lib/docker',
            'tmpfs           7.8G   12M  7.8G   1% /run',
            'overlay          80G   31G   45G  41% /var/lib/docker/overlay2',
          ].join('\n'),
          kind: 'plain',
        };
      }
      if (cmd === 'free') {
        return {
          out: [
            '               total        used        free      shared  buff/cache   available',
            'Mem:            15Gi       5.4Gi       3.8Gi       248Mi       6.4Gi       9.8Gi',
            'Swap:          2.0Gi        64Mi       1.9Gi',
          ].join('\n'),
          kind: 'plain',
        };
      }
      if (cmd === 'ps') {
        const rows = [
          'USER       PID %CPU %MEM    VSZ   RSS STAT START   COMMAND',
          'root         1  0.0  0.1 169212 13420 Ss   Apr08   /sbin/init',
          'root       690  0.0  0.0  15428  8512 Ss   Apr08   sshd: /usr/sbin/sshd -D',
          'root       814  1.2  0.7 1942100 115092 Ssl Apr08  /usr/bin/dockerd -H fd://',
          'root       951  2.4  0.5 1824412 86120 Ssl Apr08   /usr/bin/kubelet --config=/var/lib/kubelet/config.yaml',
          'www-data  1042  0.3  0.2  58140 25190 S    Apr08   nginx: worker process',
          'postgres  1320  1.8  1.3 418920 202956 Ss  Apr08   postgres: 16/main',
          ...state.containers.filter(c => c.running).map((c, i) => `1000     ${2100 + i * 17}  0.6  0.4 420100 61200 Ssl  Apr10   containerd-shim ${c.name} (${c.image})`),
        ];
        return { out: rows.join('\n'), kind: 'plain' };
      }
      if (cmd === 'ss') {
        const rows = [
          'Netid State  Local Address:Port   Peer Address:Port Process',
          'tcp   LISTEN 0.0.0.0:22           0.0.0.0:*         users:(("sshd",pid=690,fd=3))',
          'tcp   LISTEN 0.0.0.0:80           0.0.0.0:*         users:(("nginx",pid=1042,fd=6))',
          'tcp   LISTEN 0.0.0.0:443          0.0.0.0:*         users:(("nginx",pid=1042,fd=7))',
          'tcp   LISTEN 127.0.0.1:5432       0.0.0.0:*         users:(("postgres",pid=1320,fd=5))',
          'tcp   LISTEN 127.0.0.1:10250      0.0.0.0:*         users:(("kubelet",pid=951,fd=12))',
          ...state.containers.filter(c => c.running && c.ports).map((c, i) => {
            const m = c.ports.match(/:(\d+)->/);
            return `tcp   LISTEN 0.0.0.0:${pad(m ? m[1] : '8080', 12)} 0.0.0.0:*         users:(("docker-proxy",pid=${2400 + i},fd=4))`;
          }),
        ];
        return { out: rows.join('\n'), kind: 'plain' };
      }
      if (cmd === 'systemctl') {
        const action = args[0];
        const svcRaw = args[1] || '';
        const svc = svcRaw.replace(/\.service$/, '');
        if (action === 'list-units') {
          return {
            out: [
              'UNIT                  LOAD   ACTIVE   SUB     DESCRIPTION',
              ...Object.entries(state.systemd).map(([k, v]) => `${pad(k + '.service', 21)} loaded ${pad(v.active, 8)} ${pad(v.sub, 7)} ${v.desc}`),
            ].join('\n'),
            kind: 'plain',
          };
        }
        if (!svc || !state.systemd[svc]) {
          return { out: svc ? `Unit ${svc}.service could not be found. (Try: nginx, docker, kubelet, postgresql, ssh, prometheus)` : 'usage: systemctl status|start|stop|restart|reload <service>', kind: 'err' };
        }
        const unit = state.systemd[svc];
        if (action === 'start') {
          unit.active = 'active'; unit.sub = 'running'; unit.pid = 3100 + Math.floor(Math.random() * 800); unit.mem = '38.4M';
          return { out: `Started ${svc}.service (PID ${unit.pid})`, kind: 'ok' };
        }
        if (action === 'stop') {
          unit.active = 'inactive'; unit.sub = 'dead'; unit.pid = 0; unit.mem = '0B';
          return { out: `Stopped ${svc}.service`, kind: 'warn' };
        }
        if (action === 'restart') {
          unit.active = 'active'; unit.sub = 'running'; unit.pid = 3100 + Math.floor(Math.random() * 800); if (unit.mem === '0B') unit.mem = '38.4M';
          return { out: `Restarted ${svc}.service (new PID ${unit.pid})`, kind: 'ok' };
        }
        if (action === 'reload') {
          if (unit.active !== 'active') return { out: `${svc}.service is not active, cannot reload.`, kind: 'err' };
          return { out: `Reloaded ${svc}.service configuration (SIGHUP, zero downtime).`, kind: 'ok' };
        }
        if (action === 'status') {
          return {
            kind: unit.active === 'active' ? 'ok' : 'warn',
            out: [
              `● ${svc}.service - ${unit.desc}`,
              `     Loaded: loaded (/lib/systemd/system/${svc}.service; ${unit.enabled})`,
              `     Active: ${unit.active} (${unit.sub}) since Apr 12 08:00:01 UTC`,
              `   Main PID: ${unit.pid || 'none'}`,
              `     Memory: ${unit.mem}`,
            ].join('\n'),
          };
        }
        return { out: `Unknown systemctl action '${action}'`, kind: 'err' };
      }
      if (cmd === 'journalctl') {
        const uIdx = args.indexOf('-u');
        const svc = uIdx >= 0 ? (args[uIdx + 1] || 'nginx').replace(/\.service$/, '') : 'nginx';
        const unit = state.systemd[svc];
        if (!unit) return { out: `-- No entries for unit ${svc}.service --`, kind: 'warn' };
        return {
          kind: 'plain',
          out: [
            `Apr 12 08:01:02 prod-node-01 systemd[1]: Starting ${svc}.service...`,
            `Apr 12 08:01:03 prod-node-01 ${svc}[${unit.pid || 1001}]: initialized runtime config`,
            `Apr 12 08:01:03 prod-node-01 systemd[1]: ${unit.active === 'active' ? 'Started' : 'Stopped'} ${svc}.service.`,
          ].join('\n'),
        };
      }
      if (cmd === 'docker') {
        const sub = args[0];
        const rest = args.slice(1);
        if (sub === 'ps') {
          const all = rest.includes('-a') || rest.includes('--all');
          const list = state.containers.filter(c => all || c.running);
          const rows = ['CONTAINER ID   IMAGE               STATUS                    PORTS                               NAMES'];
          list.forEach(c => rows.push(`${pad(c.id, 14)} ${pad(c.image, 19)} ${pad(c.status, 25)} ${pad(c.ports || '-', 35)} ${c.name}`));
          return { out: rows.join('\n'), kind: 'plain' };
        }
        if (sub === 'images') {
          const rows = ['REPOSITORY          TAG           IMAGE ID       CREATED        SIZE'];
          state.images.forEach(im => rows.push(`${pad(im.repo, 19)} ${pad(im.tag, 13)} ${pad(im.id, 14)} ${pad(im.created, 14)} ${im.size}`));
          return { out: rows.join('\n'), kind: 'plain' };
        }
        if (sub === 'pull') {
          const ref = rest[0];
          if (!ref) return { out: 'docker pull requires an image name (e.g. docker pull alpine:3.20)', kind: 'err' };
          const [repo, tag = 'latest'] = ref.split(':');
          if (!state.images.some(im => im.repo === repo && im.tag === tag)) {
            state.images.unshift({ repo, tag, id: nextId(), size: (18 + Math.floor(Math.random() * 140)) + 'MB', created: 'just now' });
          }
          return {
            kind: 'ok',
            out: `${tag}: Pulling from library/${repo}\nDigest: sha256:${shortHex(seq++)}${shortHex(seq++)}\nStatus: Downloaded newer image for ${repo}:${tag}`,
          };
        }
        if (sub === 'run') {
          let name = '';
          let ports = '';
          let detached = false;
          let img = '';
          for (let i = 0; i < rest.length; i++) {
            const a = rest[i];
            if (a === '-d' || a === '--detach') detached = true;
            else if (a === '-p' || a === '--publish') { ports = rest[++i] || ''; }
            else if (a === '--name') { name = rest[++i] || ''; }
            else if (a.startsWith('--name=')) { name = a.slice(7); }
            else if (a === '-e' || a === '--env') { i++; }
            else if (!a.startsWith('-') && !img) { img = a; }
          }
          if (!img) return { out: 'docker run: missing image name (e.g. docker run -d -p 8080:80 --name web nginx:1.27-alpine)', kind: 'err' };
          if (!img.includes(':')) img += ':latest';
          const finalName = name || `${img.split(':')[0].replace(/\//g, '-')}-${Math.floor(Math.random() * 90 + 10)}`;
          if (state.containers.some(c => c.name === finalName)) {
            return { out: `docker: Conflict. The container name "/${finalName}" is already in use.`, kind: 'err' };
          }
          const [repo, tag] = img.split(':');
          if (!state.images.some(im => im.repo === repo && im.tag === tag)) {
            state.images.unshift({ repo, tag, id: nextId(), size: '64.0MB', created: 'just now' });
          }
          const id = nextId();
          const portFmt = ports ? ports.split(':').length === 2 ? `0.0.0.0:${ports.split(':')[0]}->${ports.split(':')[1]}/tcp` : ports : '';
          state.containers.unshift({
            id, name: finalName, image: img, status: 'Up 1 second', running: true, ports: portFmt, created: 'just now',
            logs: [`[container ${finalName}] booted from ${img}`, `[info] ready to serve requests${portFmt ? ' on ' + portFmt : ''}`],
          });
          return { out: detached ? id : `${id}\n[attached] ${finalName} started from ${img}`, kind: 'ok' };
        }
        if (sub === 'stop') {
          const c = findContainer(rest[0] || '');
          if (!c) return { out: `Error: No such container: ${rest[0] || ''}`, kind: 'err' };
          c.running = false; c.status = 'Exited (143) just now'; c.logs.push('[signal] Received SIGTERM (143), stopped gracefully.');
          return { out: c.name, kind: 'warn' };
        }
        if (sub === 'start') {
          const c = findContainer(rest[0] || '');
          if (!c) return { out: `Error: No such container: ${rest[0] || ''}`, kind: 'err' };
          c.running = true; c.status = 'Up 1 second'; c.logs.push('[info] Container started.');
          return { out: c.name, kind: 'ok' };
        }
        if (sub === 'rm') {
          const force = rest.includes('-f') || rest.includes('--force');
          const ref = rest.find(a => !a.startsWith('-'));
          const c = findContainer(ref || '');
          if (!c) return { out: `Error: No such container: ${ref || ''}`, kind: 'err' };
          if (c.running && !force) return { out: `Error: You cannot remove a running container ${c.name}. Stop it first or use -f.`, kind: 'err' };
          state.containers = state.containers.filter(x => x.id !== c.id);
          return { out: c.name, kind: 'ok' };
        }
        if (sub === 'logs') {
          const ref = rest.find(a => !a.startsWith('-') && isNaN(a));
          const c = findContainer(ref || '');
          if (!c) return { out: `Error: No such container: ${ref || ''}`, kind: 'err' };
          return { out: c.logs.join('\n'), kind: 'plain' };
        }
        if (sub === 'exec') {
          const clean = rest.filter(a => a !== '-it' && a !== '-i' && a !== '-t');
          const c = findContainer(clean[0] || '');
          if (!c) return { out: `Error: No such container: ${clean[0] || ''}`, kind: 'err' };
          if (!c.running) return { out: `Error: Container ${c.name} is not running`, kind: 'err' };
          const inner = clean.slice(1).join(' ') || 'sh';
          if (inner.includes('uname')) return { out: 'Linux ' + c.id + ' 6.8.0-52-generic x86_64 Linux', kind: 'plain' };
          if (inner.includes('ls')) return { out: 'app.js  package.json  node_modules  healthcheck.js', kind: 'plain' };
          if (inner.includes('whoami')) return { out: c.image.includes('alpine') ? 'node (uid=1000)' : 'root (uid=0)', kind: 'plain' };
          return { out: `[exec in ${c.name}] $ ${inner}\nok`, kind: 'ok' };
        }
        return { out: `docker: '${sub || ''}' is not supported. Try: ps, images, pull, run, stop, start, rm, logs, exec`, kind: 'err' };
      }
      if (cmd === 'kubectl') {
        const sub = args[0];
        const rest = args.slice(1);
        if (sub === 'get') {
          const res = (rest[0] || '').toLowerCase();
          const wide = rest.includes('wide');
          if (res === 'pods' || res === 'pod' || res === 'po') {
            const hdr = wide
              ? 'NAME                           READY   STATUS    RESTARTS   AGE   IP             NODE'
              : 'NAME                           READY   STATUS    RESTARTS   AGE';
            const rows = [hdr, ...state.pods.map(p => wide
              ? `${pad(p.name, 30)} ${pad(p.ready, 7)} ${pad(p.status, 9)} ${pad(p.restarts, 10)} ${pad(p.age, 5)} ${pad(p.ip, 14)} ${p.node}`
              : `${pad(p.name, 30)} ${pad(p.ready, 7)} ${pad(p.status, 9)} ${pad(p.restarts, 10)} ${p.age}`)];
            return { out: rows.join('\n'), kind: 'plain' };
          }
          if (res === 'svc' || res === 'services' || res === 'service') {
            const rows = ['NAME           TYPE           CLUSTER-IP     EXTERNAL-IP    PORT(S)         AGE'];
            state.services.forEach(s => rows.push(`${pad(s.name, 14)} ${pad(s.type, 14)} ${pad(s.clusterIP, 14)} ${pad(s.externalIP, 14)} ${pad(s.ports, 15)} ${s.age}`));
            return { out: rows.join('\n'), kind: 'plain' };
          }
          if (res === 'deploy' || res === 'deployments' || res === 'deployment') {
            const rows = ['NAME       READY   UP-TO-DATE   AVAILABLE   AGE   IMAGE'];
            state.deployments.forEach(d => rows.push(`${pad(d.name, 10)} ${pad(d.ready + '/' + d.replicas, 7)} ${pad(d.replicas, 12)} ${pad(d.ready, 11)} ${pad(d.age, 5)} ${d.image}`));
            return { out: rows.join('\n'), kind: 'plain' };
          }
          if (res === 'nodes' || res === 'node' || res === 'no') {
            const rows = ['NAME         STATUS   ROLES           AGE   VERSION   INTERNAL-IP'];
            state.nodes.forEach(n => rows.push(`${pad(n.name, 12)} ${pad(n.status, 8)} ${pad(n.roles, 15)} ${pad(n.age, 5)} ${pad(n.version, 9)} ${n.ip}`));
            return { out: rows.join('\n'), kind: 'plain' };
          }
          return { out: `error: unsupported resource '${res}'. Try: pods, svc, deploy, nodes`, kind: 'err' };
        }
        if (sub === 'describe') {
          const kind = rest[0];
          const name = rest[1] || '';
          if (kind === 'pod' || kind === 'po') {
            const p = state.pods.find(x => x.name === name || x.name.startsWith(name));
            if (!p) return { out: `Error from server (NotFound): pods "${name}" not found`, kind: 'err' };
            return {
              kind: 'plain',
              out: [
                `Name:         ${p.name}`,
                `Namespace:    default`,
                `Node:         ${p.node}`,
                `Status:       ${p.status}`,
                `IP:           ${p.ip}`,
                `Image:        ${p.image}`,
                `Readiness:    http-get http://:8080/health delay=5s period=10s`,
                `Events:`,
                `  Normal  Scheduled  ${p.age}  default-scheduler  Assigned to ${p.node}`,
                `  Normal  Pulled     ${p.age}  kubelet            Container image already present`,
                `  Normal  Started    ${p.age}  kubelet            Started container app`,
              ].join('\n'),
            };
          }
          return { out: `usage: kubectl describe pod <name>`, kind: 'err' };
        }
        if (sub === 'logs') {
          const p = state.pods.find(x => x.name === rest[0] || x.name.startsWith(rest[0] || '___'));
          if (!p) return { out: `Error from server (NotFound): pods "${rest[0] || ''}" not found`, kind: 'err' };
          return { out: `[${p.name}] listening on :8080\n[${p.name}] readiness probe 200 OK`, kind: 'plain' };
        }
        if (sub === 'scale') {
          const joined = rest.join(' ');
          const mRep = joined.match(/--replicas[=\s]+(\d+)/);
          let depName = '';
          const slashTok = rest.find(t => t.startsWith('deploy/') || t.startsWith('deployment/'));
          if (slashTok) depName = slashTok.split('/')[1];
          else if (rest[0] === 'deploy' || rest[0] === 'deployment') depName = rest[1] || '';
          const dep = state.deployments.find(d => d.name === depName);
          if (!dep || !mRep) return { out: 'usage: kubectl scale deploy/<web-api|worker> --replicas=<0-10>', kind: 'err' };
          const k = Math.max(0, Math.min(10, parseInt(mRep[1], 10)));
          dep.replicas = k;
          syncPodsForDeployment(dep);
          return { out: `deployment.apps/${dep.name} scaled to ${k} replicas`, kind: 'ok' };
        }
        if (sub === 'delete' && (rest[0] === 'pod' || rest[0] === 'po')) {
          const p = state.pods.find(x => x.name === rest[1] || x.name.startsWith(rest[1] || '___'));
          if (!p) return { out: `Error from server (NotFound): pods "${rest[1] || ''}" not found`, kind: 'err' };
          state.pods = state.pods.filter(x => x.name !== p.name);
          const dep = state.deployments.find(d => d.name === p.deploy);
          let note = '';
          if (dep) {
            syncPodsForDeployment(dep);
            note = `\n[controller-manager] recreated replacement pod to maintain replicas=${dep.replicas}`;
          }
          return { out: `pod "${p.name}" deleted${note}`, kind: 'warn' };
        }
        if (sub === 'rollout' && rest[0] === 'restart') {
          const depName = (rest[1] || '').split('/')[1] || rest[1];
          const dep = state.deployments.find(d => d.name === depName);
          if (!dep) return { out: `error: deployment "${depName}" not found`, kind: 'err' };
          state.pods = state.pods.filter(p => p.deploy !== dep.name);
          syncPodsForDeployment(dep);
          return { out: `deployment.apps/${dep.name} restarted (rolling replacement complete)`, kind: 'ok' };
        }
        return { out: `kubectl: unsupported subcommand '${sub || ''}'. Try: get, describe, scale, delete pod, rollout restart, logs`, kind: 'err' };
      }
      return { out: `bash: ${cmd}: command not found (type 'help' for available commands)`, kind: 'err' };
    }

    function autocomplete(prefix) {
      const staticCmds = [
        'help', 'clear', 'ls -la', 'pwd', 'whoami', 'uname -a', 'env', 'df -h', 'free -h', 'ps aux', 'ss -tulpn',
        'cat /etc/nginx/nginx.conf', 'cat /etc/os-release', 'chmod 0755 deploy.sh',
        'docker ps', 'docker ps -a', 'docker images', 'docker pull ', 'docker run -d -p 8080:80 --name web nginx:1.27-alpine',
        'docker stop ', 'docker start ', 'docker rm ', 'docker logs ', 'docker exec ',
        'kubectl get pods', 'kubectl get pods -o wide', 'kubectl get svc', 'kubectl get deploy', 'kubectl get nodes',
        'kubectl describe pod ', 'kubectl scale deploy/web-api --replicas=5', 'kubectl delete pod ', 'kubectl rollout restart deploy/web-api',
        'systemctl status nginx', 'systemctl restart nginx', 'systemctl list-units', 'journalctl -u nginx',
      ];
      const dynamic = [
        ...state.containers.map(c => `docker logs ${c.name}`),
        ...state.containers.map(c => `docker stop ${c.name}`),
        ...state.pods.map(p => `kubectl describe pod ${p.name}`),
      ];
      const all = Array.from(new Set([...staticCmds, ...dynamic]));
      return all.filter(c => c.startsWith(prefix));
    }

    return { state, exec, autocomplete };
  }

  /* --------------------------------------------------------------------------
     2. DOCKERFILE BUILDER, LAYER CACHE ANALYZER & BEST-PRACTICE LINTER
     -------------------------------------------------------------------------- */
  const DOCKER_PRESETS = {
    'node-naive': {
      label: 'Node.js (Naive)',
      defaultChange: 'src/app.js',
      dockerfile: `FROM node:latest
WORKDIR /app
COPY . .
RUN npm install
RUN apt-get update
RUN apt-get install -y curl vim
ENV API_SECRET=dev_secret_123
EXPOSE 3000
CMD ["node", "src/app.js"]`,
    },
    'node-opt': {
      label: 'Node.js (Multi-Stage)',
      defaultChange: 'src/app.js',
      dockerfile: `# Stage 1: Build dependencies
FROM node:20.18-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src

# Stage 2: Minimal hardened runtime
FROM node:20.18-alpine AS runtime
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --from=builder --chown=app:app /app/node_modules ./node_modules
COPY --from=builder --chown=app:app /app/src ./src
COPY --chown=app:app package.json ./
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "src/app.js"]`,
    },
    'python-fastapi': {
      label: 'Python FastAPI',
      defaultChange: 'src/app.js',
      dockerfile: `FROM python:3.12-slim AS base
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
RUN useradd --create-home appuser
COPY --chown=appuser:appuser app ./app
USER appuser
EXPOSE 8000
HEALTHCHECK --interval=30s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health')"
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]`,
    },
    'go-distroless': {
      label: 'Go (Distroless)',
      defaultChange: 'src/app.js',
      dockerfile: `FROM golang:1.23-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /out/server ./cmd/server

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=builder /out/server /server
USER nonroot:nonroot
EXPOSE 8080
ENTRYPOINT ["/server"]`,
    },
  };

  function estimateBaseMB(imageRef) {
    const r = imageRef.toLowerCase();
    if (r.includes('scratch')) return 0;
    if (r.includes('distroless/static')) return 2.4;
    if (r.includes('distroless')) return 22;
    if (r.includes('alpine')) {
      if (r.includes('golang')) return 248;
      if (r.includes('node')) return 128;
      if (r.includes('python')) return 56;
      return 7.8;
    }
    if (r.includes('slim')) return 132;
    if (r.includes('golang')) return 820;
    if (r.includes('node')) return 990;
    if (r.includes('python')) return 960;
    return 180;
  }

  function analyzeDockerfile(source, changedFile = 'none') {
    const rawLines = source.split(/\r?\n/);
    const stages = [];
    let currentStage = null;
    const layers = [];
    const lint = [];
    let stageIdx = -1;
    let cacheBrokenInStage = false;
    let copiedAllBeforeInstall = false;
    let sawInstall = false;
    let sawCopyAll = false;
    let hasHealthcheck = false;
    let finalStageHasUser = false;
    let finalStageUser = 'root';
    let hasExpose = false;
    let aptInstallCount = 0;

    rawLines.forEach((raw, idx) => {
      const trimmed = raw.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const m = trimmed.match(/^([A-Za-z]+)\s+(.*)$/);
      if (!m) return;
      const instr = m[1].toUpperCase();
      const rest = m[2].trim();

      if (instr === 'FROM') {
        stageIdx++;
        cacheBrokenInStage = false;
        copiedAllBeforeInstall = false;
        sawInstall = false;
        sawCopyAll = false;
        const asMatch = rest.match(/\s+AS\s+(\S+)/i);
        const baseImg = rest.replace(/\s+AS\s+\S+/i, '').trim();
        const baseMB = estimateBaseMB(baseImg);
        currentStage = { index: stageIdx, name: asMatch ? asMatch[1] : `stage-${stageIdx}`, base: baseImg, sizeMB: baseMB, user: 'root' };
        stages.push(currentStage);
        finalStageHasUser = false;
        finalStageUser = 'root';
        if (baseImg.endsWith(':latest') || (!baseImg.includes(':') && !baseImg.includes('@sha256') && baseImg !== 'scratch')) {
          lint.push({ sev: 'warn', rule: 'PIN_BASE_TAG', line: idx + 1, msg: `Unpinned base image "${baseImg}" — pin an explicit version (e.g. node:20.18-alpine) or digest for reproducible builds.` });
        }
        layers.push({ line: idx + 1, instr, text: trimmed, stage: currentStage.name, deltaMB: baseMB, cache: changedFile === 'dockerfile' ? 'MISS' : 'HIT', reason: changedFile === 'dockerfile' ? 'Dockerfile edited' : 'Base image unchanged' });
        return;
      }

      if (!currentStage) return;

      let invalidHere = false;
      let reason = 'Layer cache reused';
      let deltaMB = 0;

      if (instr === 'COPY' || instr === 'ADD') {
        const srcPart = rest.replace(/--\S+=\S+\s*/g, '').split(/\s+/)[0] || '';
        const isAll = srcPart === '.' || srcPart === './' || srcPart === '*';
        const isDep = /(package.*\.json|requirements\.txt|go\.mod|go\.sum|poetry\.lock|Gemfile)/i.test(rest);
        const isSrc = /\b(src|app|cmd|internal)\b/i.test(rest) || isAll;

        if (isAll && !sawInstall) { sawCopyAll = true; }
        if (changedFile === 'package.json' && (isDep || isAll)) { invalidHere = true; reason = 'Dependency manifest modified'; }
        else if (changedFile === 'src/app.js' && (isSrc || (isAll && !isDep))) { invalidHere = true; reason = 'Application source modified'; }
        else if (changedFile === 'dockerfile') { invalidHere = true; reason = 'Dockerfile edited'; }

        if (rest.includes('--from=')) deltaMB = /node_modules/i.test(rest) ? 62 : 12;
        else if (isDep) deltaMB = 0.4;
        else if (isAll) deltaMB = 18;
        else deltaMB = 4.5;

        if (instr === 'ADD' && !/^https?:\/\//.test(srcPart) && !/\.(tar|tgz|gz|bz2|xz)$/.test(srcPart)) {
          lint.push({ sev: 'warn', rule: 'PREFER_COPY', line: idx + 1, msg: 'Prefer COPY over ADD for plain local files (ADD auto-extracts archives unexpectedly).' });
        }
      } else if (instr === 'RUN') {
        if (/npm\s+(ci|install)|pip\s+install|go\s+mod\s+download/i.test(rest)) {
          sawInstall = true;
          deltaMB = /npm/i.test(rest) ? 145 : /pip/i.test(rest) ? 88 : 54;
          if (sawCopyAll) copiedAllBeforeInstall = true;
        } else if (/apt-get\s+install/i.test(rest)) {
          aptInstallCount++;
          deltaMB = 68;
          if (!/rm\s+-rf\s+\/var\/lib\/apt\/lists/i.test(rest)) {
            lint.push({ sev: 'warn', rule: 'APT_CLEANUP', line: idx + 1, msg: 'Clean apt caches in the same RUN layer (&& rm -rf /var/lib/apt/lists/*) to avoid bloated images.' });
          }
          if (!/--no-install-recommends/i.test(rest)) {
            lint.push({ sev: 'info', rule: 'APT_NO_RECOMMENDS', line: idx + 1, msg: 'Add --no-install-recommends to apt-get install to reduce image size & attack surface.' });
          }
        } else if (/go\s+build/i.test(rest)) {
          deltaMB = 14;
        } else {
          deltaMB = 1.2;
        }
        if (changedFile === 'dockerfile') { invalidHere = true; reason = 'Dockerfile edited'; }
      } else if (instr === 'ENV') {
        if (/(SECRET|PASSWORD|TOKEN|API_KEY|PRIVATE_KEY)\s*=/i.test(rest)) {
          lint.push({ sev: 'err', rule: 'SECRET_IN_ENV', line: idx + 1, msg: 'Hardcoded secret detected in ENV — image layers are readable by anyone. Inject at runtime via Secrets.' });
        }
      } else if (instr === 'USER') {
        currentStage.user = rest;
        finalStageHasUser = rest !== 'root' && rest !== '0';
        finalStageUser = rest;
      } else if (instr === 'HEALTHCHECK') {
        hasHealthcheck = true;
      } else if (instr === 'EXPOSE') {
        hasExpose = true;
      }

      if (invalidHere && !cacheBrokenInStage) {
        cacheBrokenInStage = true;
      } else if (cacheBrokenInStage) {
        reason = 'Invalidated by upstream layer';
      }

      const status = cacheBrokenInStage ? 'MISS' : 'HIT';
      currentStage.sizeMB += deltaMB;
      layers.push({ line: idx + 1, instr, text: trimmed, stage: currentStage.name, deltaMB, cache: status, reason });
    });

    if (copiedAllBeforeInstall) {
      lint.push({ sev: 'err', rule: 'CACHE_ORDER', line: null, msg: 'COPY . . appears before dependency install — editing ANY source file invalidates the expensive install layer.' });
    }
    if (!finalStageHasUser) {
      lint.push({ sev: 'err', rule: 'ROOT_USER', line: null, msg: `Final stage runs as "${finalStageUser}" (root). Create and switch to a non-root USER to reduce container escape risk.` });
    }
    if (stages.length === 1 && /node:|golang:/i.test(stages[0].base) && !/alpine/i.test(stages[0].base)) {
      lint.push({ sev: 'warn', rule: 'MULTI_STAGE', line: null, msg: 'Single-stage full SDK image detected — use a multi-stage build (e.g. Alpine or Distroless) to drop image size by 80–95%.' });
    }
    if (!hasHealthcheck && !stages[stages.length - 1]?.base.includes('distroless')) {
      lint.push({ sev: 'info', rule: 'NO_HEALTHCHECK', line: null, msg: 'No HEALTHCHECK instruction defined — Docker/Compose cannot detect hung processes automatically.' });
    }
    if (!hasExpose) {
      lint.push({ sev: 'info', rule: 'NO_EXPOSE', line: null, msg: 'Consider adding EXPOSE <port> to document the listening port for operators.' });
    }
    if (aptInstallCount > 1) {
      lint.push({ sev: 'info', rule: 'CHAIN_RUN', line: null, msg: 'Multiple apt RUN layers found — chain commands with && to minimize layer count.' });
    }

    const finalStage = stages[stages.length - 1] || { sizeMB: 0, base: 'none', name: 'stage-0' };
    const hitCount = layers.filter(l => l.cache === 'HIT').length;
    const missCount = layers.length - hitCount;
    const penalty = lint.reduce((acc, f) => acc + (f.sev === 'err' ? 22 : f.sev === 'warn' ? 10 : 3), 0);
    const score = Math.max(0, 100 - penalty);

    return {
      stages,
      layers,
      lint,
      finalSizeMB: Math.round(finalStage.sizeMB * 10) / 10,
      multiStage: stages.length > 1,
      hitCount,
      missCount,
      score,
      finalUser: finalStageUser,
      rebuildEstSec: Math.round((missCount * 1.4 + layers.filter(l => l.cache === 'MISS' && /npm|pip|apt|go\s+mod/i.test(l.text)).length * 24) * 10) / 10,
    };
  }

  /* --------------------------------------------------------------------------
     3. KUBERNETES CLUSTER SIMULATOR & YAML VALIDATOR
     -------------------------------------------------------------------------- */
  const K8S_YAML_PRESETS = {
    broken: {
      label: 'Flawed Deployment (Issues)',
      yaml: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: payments-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: payments
  template:
    metadata:
      labels:
        app: payment-service
    spec:
      containers:
        - name: api
          image: acme/payments:latest
          ports:
            - containerPort: 8080`,
    },
    prod: {
      label: 'Production-Ready Deployment',
      yaml: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: payments-api
  namespace: prod
spec:
  replicas: 3
  selector:
    matchLabels:
      app: payments-api
  template:
    metadata:
      labels:
        app: payments-api
    spec:
      containers:
        - name: api
          image: ghcr.io/acme/payments:2.4.1
          ports:
            - containerPort: 8080
          resources:
            requests:
              cpu: 200m
              memory: 256Mi
            limits:
              cpu: 500m
              memory: 512Mi
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 8080
          livenessProbe:
            httpGet:
              path: /health/live
              port: 8080`,
    },
  };

  function createK8sCluster() {
    const cluster = {
      replicas: 4,
      version: 'v1.4.2',
      targetVersion: 'v1.4.2',
      rollingStep: 0,
      nodes: [
        { id: 'node-1', name: 'worker-1', zone: 'az-a', healthy: true, cpuCap: 4, memCap: 8 },
        { id: 'node-2', name: 'worker-2', zone: 'az-b', healthy: true, cpuCap: 4, memCap: 8 },
        { id: 'node-3', name: 'worker-3', zone: 'az-c', healthy: true, cpuCap: 4, memCap: 8 },
      ],
      pods: [],
      events: ['Cluster initialized: 3 healthy worker nodes, Deployment web-api@v1.4.2 (4 replicas).'],
    };

    function reconcile(newCount) {
      const healthyNodes = cluster.nodes.filter(n => n.healthy);
      const count = typeof newCount === 'number' ? newCount : cluster.replicas;
      const oldPods = cluster.pods.filter(p => p.version === cluster.version);
      const pods = [];
      for (let i = 0; i < count; i++) {
        const ver = i < cluster.rollingStep ? cluster.targetVersion : cluster.version;
        const node = healthyNodes.length ? healthyNodes[i % healthyNodes.length] : null;
        pods.push({
          id: `web-${ver.replace(/\./g, '')}-${i + 1}`,
          version: ver,
          nodeId: node ? node.id : null,
          status: node ? 'Running' : 'Pending',
        });
      }
      cluster.pods = pods;
      return oldPods.length;
    }

    cluster.setReplicas = (n) => {
      cluster.replicas = Math.max(1, Math.min(9, n));
      if (cluster.rollingStep > cluster.replicas) cluster.rollingStep = cluster.replicas;
      reconcile();
      cluster.events.unshift(`Scaled Deployment web-api → ${cluster.replicas} replicas.`);
      cluster.events = cluster.events.slice(0, 6);
    };

    cluster.toggleNode = (nodeId) => {
      const node = cluster.nodes.find(n => n.id === nodeId);
      if (!node) return;
      node.healthy = !node.healthy;
      reconcile();
      cluster.events.unshift(node.healthy
        ? `${node.name} recovered (Ready) — Scheduler rebalancing pods.`
        : `${node.name} marked NotReady — Evicting & rescheduling pods to healthy nodes.`);
      cluster.events = cluster.events.slice(0, 6);
    };

    cluster.startRollingUpdate = () => {
      if (cluster.version === cluster.targetVersion) {
        cluster.targetVersion = cluster.version === 'v1.4.2' ? 'v1.5.0' : 'v1.4.2';
      }
      cluster.rollingStep = 0;
      cluster.events.unshift(`Started RollingUpdate: ${cluster.version} → ${cluster.targetVersion} (maxSurge=1, maxUnavailable=0).`);
      cluster.events = cluster.events.slice(0, 6);
    };

    cluster.stepRollingUpdate = () => {
      if (cluster.version === cluster.targetVersion) cluster.startRollingUpdate();
      if (cluster.rollingStep < cluster.replicas) {
        cluster.rollingStep++;
        reconcile();
        cluster.events.unshift(`RollingUpdate progress: ${cluster.rollingStep}/${cluster.replicas} pods on ${cluster.targetVersion}.`);
      }
      if (cluster.rollingStep >= cluster.replicas) {
        cluster.version = cluster.targetVersion;
        cluster.rollingStep = 0;
        reconcile();
        cluster.events.unshift(`RollingUpdate complete! All ${cluster.replicas} pods running ${cluster.version}.`);
      }
      cluster.events = cluster.events.slice(0, 6);
    };

    reconcile();
    return cluster;
  }

  function validateK8sYaml(yamlText) {
    const issues = [];
    const text = String(yamlText || '');
    const lines = text.split(/\r?\n/);

    // Check top-level apiVersion, kind, metadata.name
    const apiMatch = text.match(/^apiVersion:\s*(.+)$/m);
    const kindMatch = text.match(/^kind:\s*(.+)$/m);
    const metaBlock = text.match(/^metadata:\s*\n((?:[ \t]+.+\n?)*)/m);
    const nameMatch = metaBlock ? metaBlock[1].match(/name:\s*(\S+)/) : null;

    if (!apiMatch || !apiMatch[1].trim()) issues.push({ sev: 'err', field: 'apiVersion', msg: 'Missing required top-level field: apiVersion (e.g. apps/v1).' });
    if (!kindMatch || !kindMatch[1].trim()) issues.push({ sev: 'err', field: 'kind', msg: 'Missing required top-level field: kind (e.g. Deployment, Service).' });
    if (!nameMatch || !nameMatch[1].trim()) issues.push({ sev: 'err', field: 'metadata.name', msg: 'Missing required field: metadata.name.' });

    const kind = kindMatch ? kindMatch[1].trim() : '';

    // Check selector.matchLabels vs template.metadata.labels for Deployment/StatefulSet
    if (/^(Deployment|StatefulSet|DaemonSet|ReplicaSet)$/i.test(kind)) {
      const selBlock = text.match(/matchLabels:\s*\n((?:[ \t]{6,}.+\n?)*)/);
      const tmplIdx = text.search(/^\s*template:\s*$/m);
      const tmplSlice = tmplIdx >= 0 ? text.slice(tmplIdx) : '';
      const containersIdx = tmplSlice.search(/^\s*containers:\s*$/m);
      const tmplMeta = containersIdx >= 0 ? tmplSlice.slice(0, containersIdx) : tmplSlice;
      const lblBlock = tmplMeta.match(/labels:\s*\n((?:[ \t]{6,}.+\n?)*)/);

      const parsePairs = (blk) => {
        const map = {};
        if (!blk) return map;
        blk.split(/\r?\n/).forEach(l => {
          const kv = l.trim().match(/^([\w.\-\/]+):\s*['"]?([^'"\s#]+)['"]?/);
          if (kv) map[kv[1]] = kv[2];
        });
        return map;
      };

      const sel = parsePairs(selBlock ? selBlock[1] : '');
      const lbl = parsePairs(lblBlock ? lblBlock[1] : '');
      if (!Object.keys(sel).length) {
        issues.push({ sev: 'err', field: 'spec.selector.matchLabels', msg: 'Missing spec.selector.matchLabels.' });
      } else {
        Object.entries(sel).forEach(([k, v]) => {
          if (lbl[k] !== v) {
            issues.push({ sev: 'err', field: 'selector/labels', msg: `Selector mismatch: matchLabels "${k}: ${v}" does not match template.metadata.labels "${k}: ${lbl[k] || '<missing>'}". API server rejects this manifest.` });
          }
        });
      }
    }

    // Check images
    const imgMatches = [...text.matchAll(/image:\s*['"]?([^\s'"#]+)['"]?/g)];
    if (/^(Deployment|StatefulSet|Pod)$/i.test(kind) && imgMatches.length === 0) {
      issues.push({ sev: 'err', field: 'spec.containers[].image', msg: 'No container image defined.' });
    }
    imgMatches.forEach(m => {
      const img = m[1];
      if (img.endsWith(':latest') || (!img.includes(':') && !img.includes('@sha256'))) {
        issues.push({ sev: 'warn', field: 'image', msg: `Mutable image tag "${img}" — pin an immutable version tag or @sha256 digest.` });
      }
    });

    // Check resource limits & requests
    if (/^(Deployment|StatefulSet|Pod)$/i.test(kind)) {
      if (!/limits:\s*/.test(text)) issues.push({ sev: 'warn', field: 'resources.limits', msg: 'Missing container resources.limits (CPU/memory). Runaway pods can starve or OOM the entire node.' });
      if (!/requests:\s*/.test(text)) issues.push({ sev: 'info', field: 'resources.requests', msg: 'Missing resources.requests — kube-scheduler cannot place pods accurately.' });
      if (!/readinessProbe:\s*/.test(text)) issues.push({ sev: 'warn', field: 'readinessProbe', msg: 'Missing readinessProbe — Kubernetes will route live traffic before the app finishes warming up.' });
      if (!/livenessProbe:\s*/.test(text)) issues.push({ sev: 'info', field: 'livenessProbe', msg: 'Missing livenessProbe — deadlocked containers will not restart automatically.' });
    }

    if (/privileged:\s*true/i.test(text)) {
      issues.push({ sev: 'err', field: 'securityContext.privileged', msg: 'privileged: true grants near-root host access — disable unless strictly required.' });
    }

    // Basic indentation sanity check
    lines.forEach((l, i) => {
      if (/^\t/.test(l)) issues.push({ sev: 'err', field: `line ${i + 1}`, msg: 'Tabs are invalid for YAML indentation — use spaces.' });
    });

    const errors = issues.filter(i => i.sev === 'err').length;
    const warnings = issues.filter(i => i.sev === 'warn').length;
    return {
      valid: errors === 0,
      errors,
      warnings,
      kind: kind || 'Unknown',
      name: nameMatch ? nameMatch[1] : 'unnamed',
      issues,
    };
  }

  /* --------------------------------------------------------------------------
     4. CI/CD PIPELINE DAG & DEPLOYMENT STRATEGIES
     -------------------------------------------------------------------------- */
  const PIPELINE_PRESETS = {
    github: {
      label: 'GitHub Actions',
      file: '.github/workflows/deploy.yml',
      stages: [
        { id: 'checkout', name: 'Checkout', baseSec: 8, cacheSave: 0, group: 0 },
        { id: 'lint', name: 'Lint & Format', baseSec: 18, cacheSave: 6, group: 1 },
        { id: 'test', name: 'Unit Tests', baseSec: 46, cacheSave: 18, group: 1 },
        { id: 'build', name: 'Build Image', baseSec: 72, cacheSave: 44, group: 2 },
        { id: 'scan', name: 'Security Scan', baseSec: 28, cacheSave: 10, group: 3 },
        { id: 'staging', name: 'Deploy Staging', baseSec: 34, cacheSave: 0, group: 4 },
        { id: 'prod', name: 'Deploy Prod', baseSec: 38, cacheSave: 0, group: 5 },
      ],
    },
    gitlab: {
      label: 'GitLab CI',
      file: '.gitlab-ci.yml',
      stages: [
        { id: 'checkout', name: 'Clone Repo', baseSec: 10, cacheSave: 0, group: 0 },
        { id: 'lint', name: 'SAST & Lint', baseSec: 26, cacheSave: 8, group: 1 },
        { id: 'test', name: 'Jest + Coverage', baseSec: 54, cacheSave: 22, group: 1 },
        { id: 'build', name: 'Kaniko Build', baseSec: 88, cacheSave: 52, group: 2 },
        { id: 'scan', name: 'Trivy CVE Scan', baseSec: 30, cacheSave: 12, group: 3 },
        { id: 'staging', name: 'Review / Stage', baseSec: 40, cacheSave: 0, group: 4 },
        { id: 'prod', name: 'Manual Prod', baseSec: 42, cacheSave: 0, group: 5 },
      ],
    },
  };

  function simulatePipeline(presetKey, opts = {}) {
    const preset = PIPELINE_PRESETS[presetKey] || PIPELINE_PRESETS.github;
    const useCache = !!opts.cache;
    const useParallel = !!opts.parallel;
    const failAt = opts.failAt || 'none';

    let failed = false;
    let sequentialSec = 0;
    const stages = preset.stages.map(st => {
      const dur = Math.max(4, st.baseSec - (useCache ? st.cacheSave : 0));
      sequentialSec += dur;
      let status = 'passed';
      if (failed) {
        status = 'skipped';
      } else if (st.id === failAt) {
        status = 'failed';
        failed = true;
      }
      return { ...st, durationSec: dur, status };
    });

    // Wall clock lead time: group 1 (Lint & Test) runs in parallel if enabled
    let wallSec = 0;
    const groups = {};
    stages.forEach(s => {
      if (!groups[s.group]) groups[s.group] = [];
      groups[s.group].push(s);
    });
    Object.keys(groups).sort().forEach(gk => {
      const grp = groups[gk];
      const active = grp.filter(s => s.status !== 'skipped');
      if (!active.length) return;
      wallSec += useParallel ? Math.max(...active.map(s => s.durationSec)) : active.reduce((a, b) => a + b.durationSec, 0);
    });

    const baselineSeq = preset.stages.reduce((a, s) => a + s.baseSec, 0);
    return {
      label: preset.label,
      file: preset.file,
      stages,
      wallSec,
      sequentialSec,
      baselineSeq,
      savedSec: Math.max(0, baselineSeq - wallSec),
      failedStage: failed ? failAt : null,
      status: failed ? 'FAILED' : 'PASSED',
    };
  }

  const DEPLOY_STRATEGIES = {
    recreate: {
      name: 'Recreate',
      downtime: 'YES (30s–5m)',
      rollback: 'Slow (re-pull v1)',
      cost: '1× Compute',
      risk: 'High',
      summary: 'Terminates all v1 instances before booting v2. Simplest strategy, zero version skew, but causes a full outage window.',
      steps: [
        { label: '1. Drain v1', v1: 100, v2: 0, note: 'All v1 pods terminating — brief 503 outage.' },
        { label: '2. Outage Gap', v1: 0, v2: 0, note: 'Zero live capacity while v2 images start.' },
        { label: '3. v2 Ready', v1: 0, v2: 100, note: 'All traffic served by v2.' },
      ],
    },
    rolling: {
      name: 'Rolling Update',
      downtime: 'Zero',
      rollback: 'Fast (rollout undo)',
      cost: '1.25× Peak',
      risk: 'Medium',
      summary: 'Replaces pods incrementally using maxSurge & maxUnavailable. Both v1 & v2 coexist briefly — DB/API changes must be backward-compatible.',
      steps: [
        { label: '1. Start 25%', v1: 75, v2: 25, note: 'First surge pod v2 passes readinessProbe.' },
        { label: '2. Halfway', v1: 50, v2: 50, note: 'Half fleet upgraded; monitor error rates.' },
        { label: '3. Complete', v1: 0, v2: 100, note: 'Old ReplicaSet scaled to 0 (kept for rollback).' },
      ],
    },
    bluegreen: {
      name: 'Blue / Green',
      downtime: 'Zero',
      rollback: 'Instant (<1s LB flip)',
      cost: '2× Peak Compute',
      risk: 'Low',
      summary: 'Spins up an identical Green (v2) fleet alongside live Blue (v1), runs smoke tests, then cuts over LB atomically.',
      steps: [
        { label: '1. Warm Green', v1: 100, v2: 0, note: 'Green fleet booted & smoke-tested on private URL.' },
        { label: '2. Cutover LB', v1: 0, v2: 100, note: 'Load balancer flips 100% traffic to Green instantaneously.' },
        { label: '3. Decommission', v1: 0, v2: 100, note: 'Keep Blue warm for instant rollback window, then delete.' },
      ],
    },
    canary: {
      name: 'Canary (10→50→100%)',
      downtime: 'Zero',
      rollback: 'Instant (drop weight)',
      cost: '1.1× Peak',
      risk: 'Very Low',
      summary: 'Routes a small percentage of real traffic to v2 first, validates SLO metrics (errors, p99 latency), then widens progressively.',
      steps: [
        { label: '1. Canary 10%', v1: 90, v2: 10, note: 'Verify error rate & p99 latency on 10% slice.' },
        { label: '2. Ramp 50%', v1: 50, v2: 50, note: 'SLO green — expand traffic to 50%.' },
        { label: '3. Full 100%', v1: 0, v2: 100, note: 'Canary promoted to full production fleet.' },
      ],
    },
  };

  /* --------------------------------------------------------------------------
     5. LINUX PERMISSIONS (chmod), SPECIAL BITS & BITWISE umask
     -------------------------------------------------------------------------- */
  const Permissions = {
    octalToBits(octStr) {
      const clean = String(octStr).replace(/[^0-7]/g, '').slice(-4) || '0644';
      const val = parseInt(clean, 8) & 0o7777;
      return {
        suid: !!(val & 0o4000),
        sgid: !!(val & 0o2000),
        sticky: !!(val & 0o1000),
        ur: !!(val & 0o400), uw: !!(val & 0o200), ux: !!(val & 0o100),
        gr: !!(val & 0o040), gw: !!(val & 0o020), gx: !!(val & 0o010),
        or: !!(val & 0o004), ow: !!(val & 0o002), ox: !!(val & 0o001),
      };
    },
    bitsToValue(b) {
      return (
        (b.suid ? 0o4000 : 0) | (b.sgid ? 0o2000 : 0) | (b.sticky ? 0o1000 : 0) |
        (b.ur ? 0o400 : 0) | (b.uw ? 0o200 : 0) | (b.ux ? 0o100 : 0) |
        (b.gr ? 0o040 : 0) | (b.gw ? 0o020 : 0) | (b.gx ? 0o010 : 0) |
        (b.or ? 0o004 : 0) | (b.ow ? 0o002 : 0) | (b.ox ? 0o001 : 0)
      );
    },
    bitsToOctal(b) {
      return Permissions.bitsToValue(b).toString(8).padStart(4, '0');
    },
    bitsToSymbolic(b, isDir = false) {
      const uxChar = b.suid ? (b.ux ? 's' : 'S') : (b.ux ? 'x' : '-');
      const gxChar = b.sgid ? (b.gx ? 's' : 'S') : (b.gx ? 'x' : '-');
      const oxChar = b.sticky ? (b.ox ? 't' : 'T') : (b.ox ? 'x' : '-');
      return (isDir ? 'd' : '-') +
        (b.ur ? 'r' : '-') + (b.uw ? 'w' : '-') + uxChar +
        (b.gr ? 'r' : '-') + (b.gw ? 'w' : '-') + gxChar +
        (b.or ? 'r' : '-') + (b.ow ? 'w' : '-') + oxChar;
    },
    analyze(b, isDir = false) {
      const val = Permissions.bitsToValue(b);
      const oct = val.toString(8).padStart(4, '0');
      const notes = [];
      if (b.ow && b.or && b.ox) notes.push({ sev: 'err', msg: 'World-writable & executable (o+rwx): ANY local user can overwrite or hijack this file.' });
      else if (b.ow && !b.sticky) notes.push({ sev: 'warn', msg: 'World-writable (o+w) without Sticky Bit — any user can modify contents or delete entries.' });
      if (b.suid) notes.push({ sev: 'warn', msg: 'SUID (4000) enabled: executes with the file owner\'s privileges (e.g. root). Audit rigorously to prevent privilege escalation!' });
      if (b.sgid) notes.push({ sev: 'info', msg: isDir ? 'SGID (2000) on directory: new files automatically inherit the directory\'s group.' : 'SGID (2000): executes with the file group\'s privileges.' });
      if (b.sticky) notes.push({ sev: 'ok', msg: 'Sticky Bit (1000): inside shared dirs like /tmp, only the file owner or root can delete/rename files.' });
      if ((val & 0o777) === 0o600) notes.push({ sev: 'ok', msg: '0600 is the required baseline for SSH private keys (~/.ssh/id_ed25519) and secret env files.' });
      if ((val & 0o777) === 0o755) notes.push({ sev: 'ok', msg: '0755 is standard for executables, scripts, and web-accessible directories.' });
      if ((val & 0o777) === 0o644) notes.push({ sev: 'ok', msg: '0644 is standard for configs and public static files.' });
      return { octal: oct, symbolic: Permissions.bitsToSymbolic(b, isDir), notes };
    },
    // TRUE bitwise umask calculation: base & ~umask
    calcUmask(umaskStr) {
      const clean = String(umaskStr).replace(/[^0-7]/g, '').padStart(4, '0').slice(-4);
      const u = parseInt(clean, 8) & 0o777;
      const fileMode = 0o666 & (~u & 0o777);
      const dirMode = 0o777 & (~u & 0o777);
      const fileOct = fileMode.toString(8).padStart(3, '0');
      const dirOct = dirMode.toString(8).padStart(3, '0');
      return {
        umask: clean,
        umaskVal: u,
        fileMode,
        dirMode,
        fileOct,
        dirOct,
        fileSym: Permissions.bitsToSymbolic(Permissions.octalToBits('0' + fileOct), false),
        dirSym: Permissions.bitsToSymbolic(Permissions.octalToBits('0' + dirOct), true),
        fileBin: fileMode.toString(2).padStart(9, '0'),
        dirBin: dirMode.toString(2).padStart(9, '0'),
        maskBin: u.toString(2).padStart(9, '0'),
      };
    },
  };

  /* --------------------------------------------------------------------------
     6. CRON EXPRESSION PARSER & EXACT NEXT-RUN SIMULATOR
     -------------------------------------------------------------------------- */
  const MONTHS = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
  const DOWS = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };
  const DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MON_NAMES = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function parseField(raw, min, max, nameMap, isDow = false) {
    const str = String(raw).toUpperCase().trim();
    if (!str) throw new Error('Empty cron field');
    const isWildcard = str === '*';
    const set = new Set();

    const mapTok = (tok) => {
      if (nameMap && nameMap[tok] !== undefined) return nameMap[tok];
      if (!/^\d+$/.test(tok)) throw new Error(`Invalid token "${tok}"`);
      let v = parseInt(tok, 10);
      if (isDow && v === 7) v = 0;
      if (v < min || v > max) throw new Error(`Value ${v} out of range (${min}-${max})`);
      return v;
    };

    str.split(',').forEach(part => {
      const [rangePart, stepPart] = part.split('/');
      const step = stepPart !== undefined ? parseInt(stepPart, 10) : 1;
      if (isNaN(step) || step <= 0) throw new Error(`Invalid step "${stepPart}"`);

      let start, end;
      if (rangePart === '*') {
        start = min; end = max;
      } else if (rangePart.includes('-')) {
        const [a, b] = rangePart.split('-');
        start = mapTok(a); end = mapTok(b);
        if (start > end) throw new Error(`Invalid range "${rangePart}"`);
      } else {
        start = mapTok(rangePart);
        end = stepPart !== undefined ? max : start;
      }
      for (let v = start; v <= end; v += step) set.add(isDow && v === 7 ? 0 : v);
    });
    return { raw: str, isWildcard, values: Array.from(set).sort((a, b) => a - b), set };
  }

  const Cron = {
    PRESETS: [
      { label: 'Every 5 min', expr: '*/5 * * * *' },
      { label: 'Every 15 min', expr: '*/15 * * * *' },
      { label: 'Weekdays 9 AM', expr: '0 9 * * 1-5' },
      { label: 'Midnight daily', expr: '0 0 * * *' },
      { label: '1st of month', expr: '0 6 1 * *' },
      { label: 'Sunday 2:30 AM', expr: '30 2 * * 0' },
      { label: 'Business hrs', expr: '0 9-17 * * 1-5' },
    ],
    parseCron(expr) {
      const parts = String(expr || '').trim().split(/\s+/);
      if (parts.length !== 5) throw new Error(`Expected 5 fields (min hour dom mon dow), got ${parts.length}.`);
      return {
        raw: parts.join(' '),
        min: parseField(parts[0], 0, 59, null),
        hour: parseField(parts[1], 0, 23, null),
        dom: parseField(parts[2], 1, 31, null),
        mon: parseField(parts[3], 1, 12, MONTHS),
        dow: parseField(parts[4], 0, 6, DOWS, true),
      };
    },
    describeCron(expr) {
      const c = Cron.parseCron(expr);
      const timePart = (() => {
        if (c.min.raw.startsWith('*/') && c.hour.isWildcard) return `Every ${c.min.raw.slice(2)} minutes`;
        if (c.min.isWildcard && c.hour.isWildcard) return 'Every minute';
        if (c.min.values.length === 1 && c.hour.values.length === 1) {
          return `At ${String(c.hour.values[0]).padStart(2, '0')}:${String(c.min.values[0]).padStart(2, '0')}`;
        }
        if (c.min.values.length === 1 && c.hour.raw.includes('-')) {
          return `At minute :${String(c.min.values[0]).padStart(2, '0')} past hour ${c.hour.raw}`;
        }
        return `At minute [${c.min.raw}] of hour [${c.hour.raw}]`;
      })();

      const bits = [timePart];
      if (!c.dom.isWildcard) bits.push(`on day ${c.dom.raw} of the month`);
      if (!c.mon.isWildcard) bits.push(`in ${c.mon.values.map(m => MON_NAMES[m]).join(', ')}`);
      if (!c.dow.isWildcard) {
        if (c.dow.raw === '1-5') bits.push('Mon–Fri');
        else if (c.dow.raw === '0,6' || c.dow.raw === '6,0') bits.push('Sat & Sun');
        else bits.push(`on ${c.dow.values.map(d => DOW_NAMES[d]).join(', ')}`);
      }
      if (!c.dom.isWildcard && !c.dow.isWildcard) {
        bits.push('(Vixie OR rule: matches DOM or DOW)');
      }
      return bits.join(' ');
    },
    nextCronRuns(expr, count = 8, fromDate = new Date()) {
      const c = Cron.parseCron(expr);
      const d = new Date(fromDate.getTime());
      d.setSeconds(0, 0);
      d.setMinutes(d.getMinutes() + 1);

      const results = [];
      let safety = 0;
      const MAX_ITER = 366 * 24 * 60; // up to 1 year minute-by-minute max, jumped by month/day/hour for speed
      while (results.length < count && safety++ < MAX_ITER) {
        if (!c.mon.set.has(d.getMonth() + 1)) {
          d.setMonth(d.getMonth() + 1, 1);
          d.setHours(0, 0, 0, 0);
          continue;
        }
        const domMatch = c.dom.set.has(d.getDate());
        const dowMatch = c.dow.set.has(d.getDay());
        const dayOk = (!c.dom.isWildcard && !c.dow.isWildcard)
          ? (domMatch || dowMatch)
          : (domMatch && dowMatch);
        if (!dayOk) {
          d.setDate(d.getDate() + 1);
          d.setHours(0, 0, 0, 0);
          continue;
        }
        if (!c.hour.set.has(d.getHours())) {
          d.setHours(d.getHours() + 1, 0, 0, 0);
          continue;
        }
        if (!c.min.set.has(d.getMinutes())) {
          d.setMinutes(d.getMinutes() + 1, 0, 0);
          continue;
        }
        results.push(new Date(d.getTime()));
        d.setMinutes(d.getMinutes() + 1, 0, 0);
      }
      return results;
    },
  };

  /* --------------------------------------------------------------------------
     7. NGINX REVERSE PROXY, LOCATION PRECEDENCE & NETWORKING LAB
     -------------------------------------------------------------------------- */
  const Nginx = {
    RULES: [
      { id: 'exact-health', modifier: '=', pattern: '/health', target: 'inline 200 "ok"', note: 'Exact match (=) stops Nginx search immediately.' },
      { id: 'prefix-static', modifier: '^~', pattern: '/static/', target: '/var/www/static (disk)', note: 'Modifier ^~ skips regex checks when this is longest prefix.' },
      { id: 'regex-assets', modifier: '~*', pattern: '\\.(js|css|png|svg)$', target: 'asset_cache_pool', note: 'Case-insensitive regex (~*) matched in config order.' },
      { id: 'prefix-api', modifier: '', pattern: '/api/', target: 'upstream api_backend', note: 'Longest plain prefix match proxies to healthy backends.' },
      { id: 'prefix-admin', modifier: '', pattern: '/admin', target: 'upstream admin_vpn_only', note: 'IP-allowlist restricted prefix (returns 403 publicly).' },
      { id: 'prefix-root', modifier: '', pattern: '/', target: 'spa_index (/index.html)', note: 'Fallback catch-all prefix location.' },
    ],
    matchLocation(path) {
      const cleanPath = path.split('?')[0] || '/';
      // 1. Exact match '='
      const exact = Nginx.RULES.find(r => r.modifier === '=' && cleanPath === r.pattern);
      if (exact) return { rule: exact, step: 1, reason: 'Exact match (=) — highest precedence' };

      // 2. Longest prefix match across '' and '^~'
      let longest = null;
      Nginx.RULES.filter(r => r.modifier === '' || r.modifier === '^~').forEach(r => {
        if (cleanPath.startsWith(r.pattern)) {
          if (!longest || r.pattern.length > longest.pattern.length) longest = r;
        }
      });
      if (longest && longest.modifier === '^~') {
        return { rule: longest, step: 2, reason: 'Longest prefix with ^~ — regex evaluation skipped' };
      }

      // 3. Regex locations ('~' or '~*') in file order
      for (const r of Nginx.RULES.filter(x => x.modifier === '~' || x.modifier === '~*')) {
        const re = new RegExp(r.pattern, r.modifier === '~*' ? 'i' : '');
        if (re.test(cleanPath)) return { rule: r, step: 3, reason: `Regex (${r.modifier}) matched in config order` };
      }

      // 4. Fallback longest plain prefix
      return { rule: longest || Nginx.RULES[Nginx.RULES.length - 1], step: 4, reason: 'Longest plain prefix match (no regex matched)' };
    },
    simulateRequest(opts) {
      const path = opts.path || '/api/users';
      const scheme = opts.scheme || 'https';
      const httpsRedirect = opts.httpsRedirect !== false;
      const rateLimit = !!opts.rateLimit;
      const gzip = opts.gzip !== false;
      const cors = opts.cors !== false;
      const api1Up = opts.api1Up !== false;
      const api2Up = opts.api2Up !== false;
      const reqCount = opts.reqCount || 1;

      const trace = [
        { stage: 'DNS', detail: 'app.acme.internal → 203.0.113.24 (TTL 60s)', ms: 4 },
      ];
      const headers = { Server: 'nginx/1.27.3' };

      if (scheme === 'http' && httpsRedirect) {
        headers.Location = `https://app.acme.internal${path}`;
        trace.push({ stage: 'Nginx :80', detail: 'return 301 https://$host$request_uri', ms: 1 });
        return { status: 301, statusText: 'Moved Permanently', matched: null, upstream: 'none', headers, trace, totalMs: 5 };
      }
      if (scheme === 'https') {
        trace.push({ stage: 'TLS 1.3', detail: 'ECDHE-X25519 + AES-256-GCM (1-RTT)', ms: 12 });
        headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
      }

      if (rateLimit && reqCount > 1) {
        headers['X-RateLimit-Limit'] = '10/s';
        headers['X-RateLimit-Remaining'] = '0';
        headers['Retry-After'] = '1';
        trace.push({ stage: 'limit_req', detail: 'Burst quota exceeded → 429 Too Many Requests', ms: 1 });
        return { status: 429, statusText: 'Too Many Requests', matched: Nginx.matchLocation(path), upstream: 'blocked', headers, trace, totalMs: 17 };
      }

      const matched = Nginx.matchLocation(path);
      trace.push({ stage: 'Location', detail: `Step ${matched.step}: location ${matched.rule.modifier} ${matched.rule.pattern}`.replace(/\s+/g, ' '), ms: 1 });

      if (gzip) headers['Content-Encoding'] = 'gzip';
      if (cors && path.startsWith('/api/')) {
        headers['Access-Control-Allow-Origin'] = 'https://app.acme.internal';
        headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
      }

      if (matched.rule.id === 'exact-health') {
        headers['Content-Type'] = 'text/plain';
        return { status: 200, statusText: 'OK', matched, upstream: 'nginx-inline', headers, trace, totalMs: trace.reduce((a, t) => a + t.ms, 0) };
      }
      if (matched.rule.id === 'prefix-admin') {
        trace.push({ stage: 'ACL', detail: 'deny all (client IP not in 10.0.0.0/8 VPN CIDR)', ms: 1 });
        return { status: 403, statusText: 'Forbidden', matched, upstream: 'blocked', headers, trace, totalMs: trace.reduce((a, t) => a + t.ms, 0) };
      }
      if (matched.rule.id === 'prefix-static' || matched.rule.id === 'regex-assets') {
        headers['Cache-Control'] = 'public, max-age=2592000, immutable';
        trace.push({ stage: 'Disk/Cache', detail: 'Served directly via sendfile (no app hop)', ms: 2 });
        return { status: 200, statusText: 'OK', matched, upstream: matched.rule.target, headers, trace, totalMs: trace.reduce((a, t) => a + t.ms, 0) };
      }
      if (matched.rule.id === 'prefix-api') {
        const pool = [];
        if (api1Up) pool.push('10.0.1.11:3000 (api-1)');
        if (api2Up) pool.push('10.0.1.12:3000 (api-2)');
        if (!pool.length) {
          trace.push({ stage: 'Upstream', detail: 'No live upstreams in api_backend!', ms: 3 });
          return { status: 503, statusText: 'Service Unavailable', matched, upstream: 'none healthy', headers, trace, totalMs: trace.reduce((a, t) => a + t.ms, 0) };
        }
        const chosen = pool[Math.abs(path.length + reqCount) % pool.length];
        headers['X-Upstream-Addr'] = chosen.split(' ')[0];
        headers['X-RateLimit-Remaining'] = rateLimit ? '9' : 'unlimited';
        trace.push({ stage: 'Upstream', detail: `proxy_pass → ${chosen}`, ms: 19 });
        return { status: 200, statusText: 'OK', matched, upstream: chosen, headers, trace, totalMs: trace.reduce((a, t) => a + t.ms, 0) };
      }

      headers['Content-Type'] = 'text/html; charset=utf-8';
      trace.push({ stage: 'SPA Root', detail: 'try_files $uri /index.html', ms: 3 });
      return { status: 200, statusText: 'OK', matched, upstream: 'local-spa', headers, trace, totalMs: trace.reduce((a, t) => a + t.ms, 0) };
    },
  };

  /* --------------------------------------------------------------------------
     8. SRE: SLO, ERROR BUDGET, MULTI-WINDOW BURN RATE & POSTMORTEM
     -------------------------------------------------------------------------- */
  function fmtDuration(minutes) {
    if (minutes >= 60) {
      const h = Math.floor(minutes / 60);
      const m = Math.round((minutes - h * 60) * 10) / 10;
      return `${h}h ${m}m`;
    }
    if (minutes >= 1) return `${Math.round(minutes * 100) / 100}m`;
    return `${Math.round(minutes * 60 * 10) / 10}s`;
  }

  const SRE = {
    calcSLO(targetPct, windowDays = 30, totalRequests = 10000000) {
      const slo = Number(targetPct);
      const days = Number(windowDays);
      const totalMin = days * 24 * 60;
      const errBudgetPct = Math.max(0, Math.round((100 - slo) * 1e6) / 1e6);
      const allowedDownMin = totalMin * (errBudgetPct / 100);
      const allowedFailedReqs = Math.floor(Number(totalRequests) * (errBudgetPct / 100) + 1e-9);
      return {
        targetPct: slo,
        windowDays: days,
        errorBudgetPct: Math.round(errBudgetPct * 100000) / 100000,
        allowedDownMin: Math.round(allowedDownMin * 1000) / 1000,
        allowedDownHuman: fmtDuration(allowedDownMin),
        allowedFailedReqs,
        dailyDownSec: Math.round((allowedDownMin * 60) / days * 100) / 100,
      };
    },
    calcBurnRate(targetPct, windowDays, observedErrRatePct) {
      const errBudgetPct = Math.max(1e-9, 100 - Number(targetPct));
      const burn = Number(observedErrRatePct) / errBudgetPct;
      const windowHours = Number(windowDays) * 24;
      const exhaustHours = burn > 0 ? windowHours / burn : Infinity;
      let severity = 'healthy';
      let action = 'No alert — error budget regenerating normally.';
      if (burn >= 14.4) {
        severity = 'page-fast';
        action = 'PAGE IMMEDIATELY (Fast Burn ≥ 14.4×): 2% of 30d budget gone in 1h!';
      } else if (burn >= 6) {
        severity = 'page-slow';
        action = 'PAGE ON-CALL (Slow Burn ≥ 6×): 5% of 30d budget gone in 6h.';
      } else if (burn >= 3) {
        severity = 'ticket';
        action = 'CREATE TICKET (Elevated Burn ≥ 3×): Investigate before budget depletes.';
      } else if (burn >= 1) {
        severity = 'warn';
        action = 'WATCH (≥ 1×): Spending error budget faster than target window.';
      }
      return {
        burnRate: Math.round(burn * 100) / 100,
        exhaustHours: isFinite(exhaustHours) ? Math.round(exhaustHours * 10) / 10 : null,
        exhaustHuman: isFinite(exhaustHours) ? fmtDuration(exhaustHours * 60) : 'Never',
        pctIn1h: Math.round((burn / windowHours) * 100 * 100) / 100,
        severity,
        action,
      };
    },
    calcAvailability(mtbfHours, mttrHours) {
      const mtbf = Math.max(0.01, Number(mtbfHours));
      const mttr = Math.max(0, Number(mttrHours));
      const avail = mtbf / (mtbf + mttr);
      const pct = avail * 100;
      const annualDownMin = 365 * 24 * 60 * (1 - avail);
      return {
        availabilityPct: Math.round(pct * 10000) / 10000,
        annualDownHuman: fmtDuration(annualDownMin),
        nines: avail >= 1 ? '∞' : (-Math.log10(1 - avail)).toFixed(2),
      };
    },
    buildPostmortem(d) {
      return `# Blameless Incident Postmortem — ${d.id || 'INC-2026-042'}

- **Service:** ${d.service || 'payments-api'}
- **Severity:** ${d.severity || 'SEV-2'}
- **Duration:** ${d.duration || '27 minutes'}
- **SLO Budget Consumed:** ${d.budgetPct || '62.5%'}
- **Status:** Mitigated & Follow-ups Tracked

## Summary
${d.summary || 'Elevated 5xx errors triggered a 14.4x multi-window burn-rate page after a database connection pool saturation event.'}

## Timeline (UTC)
- **T+00m:** Alert fired: FastBurnRate (>=14.4x over 1h & 5m windows).
- **T+04m:** On-call acknowledged, correlated latency spike to recent config deploy.
- **T+14m:** Rolled back Deployment via \`kubectl rollout undo deploy/${d.service || 'payments-api'}\`.
- **T+27m:** Error rate returned below 0.05%; incident closed.

## Root Cause (Systemic)
Missing connection pool cap & absent canary gate allowed burst traffic to exhaust Postgres \`max_connections\`.

## Action Items
- [ ] Add PgBouncer transaction pooling (Owner: Platform, Due: +7d)
- [ ] Enable 10% → 50% → 100% canary rollout gate on ${d.service || 'payments-api'} (Owner: SRE, Due: +14d)
- [ ] Document quick triage runbook in \`/runbooks/${d.service || 'payments-api'}.md\``;
    },
  };

  global.DevOpsEngines = {
    createSandbox,
    DOCKER_PRESETS,
    analyzeDockerfile,
    K8S_YAML_PRESETS,
    createK8sCluster,
    validateK8sYaml,
    PIPELINE_PRESETS,
    DEPLOY_STRATEGIES,
    simulatePipeline,
    Permissions,
    Cron,
    Nginx,
    SRE,
  };
})(window);
