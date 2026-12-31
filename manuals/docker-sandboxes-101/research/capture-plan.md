# Plan de captura: Docker Sandboxes y Docker Agent 101

Escrito el 2026-10-08. Cada listado de `06-toc-proposal.md` nombra un archivo que este plan produce. Los identificadores de captura son `K00` a `K35`. Las filas de conflicto son `C<n>` de `05-conflicts-register.md`. Los identificadores de fuente siguen el mismo esquema que el registro.

## 1. Qué es este kit y dónde se aparta del estándar

El estándar de manuales dice que un kit de captura «runs offline, needs no network and no keys». Este tema no se puede capturar así: `sbx` arranca microVM reales desde imágenes de Docker Hub y se niega a correr sin un inicio de sesión de Docker (C15), y Docker Model Runner necesita Docker Desktop. Por eso el kit tiene tres niveles, y `manual.json` y el front matter lo dicen.

| Nivel | Necesita | Determinismo | Comportamiento de `--check` |
|---|---|---|---|
| A, sin conexión | docker-agent v1.149.0, Node, Python 3, openssl, ssh-keygen; sin demonio, sin red, sin claves | idéntico byte a byte: reproducción de casetes con `--fake`, herramientas locales del kit, archivos YAML, árboles de ayuda | compara byte a byte |
| B, con red y local | sbx v0.47.0 con sesión iniciada, el demonio sandboxd, Docker Desktop 4.94.0 con DMR, un registro local, descargas de imágenes de Docker Hub y de dhi.io | estable tras enmascarar ids, marcas de tiempo, duraciones, rutas del anfitrión, puertos, resúmenes | compara tras las máscaras |
| C, aprobación | dinero (Cloud Sandboxes), un token de GitHub, un cambio en `~/.ssh/config`, un certificado de registro autofirmado en la confianza del sistema, una clave opcional de modelo de pago | se ejecuta una vez, se confirma | comprueba solo presencia y forma |

`manual.json` llevará `"capture": {"run": ["python3", "capture/run.py"], "check": ["python3", "capture/run.py", "--check"]}`. `run.py --tier a` ejecuta solo el nivel A; `--tier ab` añade el nivel B; `--tier abc` añade el nivel C después de imprimir el coste y preguntar una vez; `--only K09` ejecuta una captura; `--check` vuelve a ejecutar los niveles A y B en un directorio temporal y compara.

## 2. Requisitos del anfitrión, en el orden en que deben cumplirse

| # | Requisito | Estado el 2026-10-08 | Necesita aprobación |
|---|---|---|---|
| 1 | macOS en Apple silicon, Hypervisor.framework disponible | sí: `kern.hv_support is 1` (probe:sbx-diagnose) | no |
| 2 | sbx v0.47.0 del cask de Homebrew, `sbx login` hecho, demonio sano, 13 de 13 comprobaciones de diagnose pasan | sí (probe:sbx-diagnose, probe:sbx-daemon-status) | no |
| 3 | La política de red global aún no está inicializada | sí: `sbx policy ls` dice «global network policy has not been initialized» (probe:sbx-policy-ls). K03 la inicializa con `balanced`. El kit nunca ejecuta `sbx reset` ni `sbx policy reset`. | no |
| 4 | docker-agent v1.149.0 de Homebrew | sí (probe:docker-agent-version) | no |
| 5 | Docker Desktop 4.94.0 con Docker Model Runner activado y TCP del anfitrión en 12434 | no: el demonio no corría y los complementos están desactualizados (`model` v1.1.5, `mcp` v0.40.1, `agent` v1.32.4) (03:S50, probe:docker-agent-doctor) | sí: actualizar Desktop, luego Settings > AI > Enable Docker Model Runner y el TCP del anfitrión, o `docker desktop enable model-runner --tcp 12434` (03:S13) |
| 6 | Un modelo local descargado: `docker model pull ai/qwen3` (el valor por omisión de la documentación y la elección de `auto`; tamaño sin verificar, varios GB). Respaldo para ejecuciones solo de texto: `ai/smollm2` (03:S43) | no | sí: disco y descarga |
| 7 | Node.js 20 o posterior y Python 3 para el receptor, el servidor MCP de eco y `run.py` | se supone presente | no |
| 8 | git, y `gh` con sesión iniciada (solo para K10b) | se supone | K10b sí |
| 9 | Un registro local: `docker run -d --name aiefs-registry -p 5000:5000 registry:2`; para `sbx kit pull` y posiblemente `share push`, una variante HTTPS con certificado autofirmado (C13, ayuda de `sbx kit pull`: «The registry must support HTTPS») | no | cambio de confianza TLS sí |
| 10 | `kit-tck` de las versiones de docker/sandbox-kit-spec (01:F90) | no | descarga sí |
| 11 | Unos 20 GiB libres: plantillas (`docker/sandbox-templates:shell`, `:docker-agent`, `docker/docker-agent-sbx-templates:latest`), `docker/docker-agent:1.149.0`, `docker/mcp-gateway`, `mcp/duckduckgo`, un modelo | 51.73 GiB libres (probe:sbx-diagnose) | no |
| 12 | Cloud Sandboxes de pago por uso en una cuenta Personal o Pro, sbx 0.45.1+ (C36, C103) | desconocido | sí: dinero (K33) |

Nada de esto necesita `sudo`. El kit escribe solo bajo `capture/`, `capture/work/` y los directorios de estado propios del producto.

## 3. Estructura de directorios

```text
manuals/docker-sandboxes-101/capture/
  README.md                 what the kit does, tiers, masks, how it differs from the docs
  run.py                    the driver: steps K00..K35, --tier, --only, --check
  masks.py                  the mask table (section 4)
  receiver.mjs              HTTP receiver on 127.0.0.1:18080 that logs method, path, headers to a file
  mcp-echo.mjs              a stdio MCP server with one tool, echo, written against the JSON-RPC lines only
  agents/
    pirate.yaml             one agent, dmr/ai/qwen3, temperature 0, no tools
    files.yaml              one agent with filesystem and git toolsets, readonly
    team.yaml               root with sub_agents [writer], handoffs [reviewer], background_agents
    guarded.yaml            permissions deny shell:cmd=rm*, one command hook, safety restricted
    flavors.yaml            pirate plus a cheap flavor that swaps the model
    a2a.yaml                the agent served by K26
  cassettes/                recorded by --record in K17, K18, K19, K22; committed; replayed by --fake
  evals/
    greet.json              one eval with assertions
  hooks/
    log-hook.sh             writes its stdin JSON to out/19-hook-stdin.json and prints an allow decision
  kits/
    hello-mixin/spec.yaml   schemaVersion "2", kind mixin, installs jq, allows example.com, one file
    hello-mixin/files/workspace/HELLO.md
    hello-kit/kit.yaml      # syntax=docker/sandbox-kit:3, kind workload on docker/sandbox-templates:shell
  env/
    sbxenv.yaml             agent shell, kits [./kits/hello-mixin], lifecycle.initialize, args, one snapshot secret
  compose/
    compose.yaml            agent service, mcp-gateway service, models: llm
    Dockerfile              the agent service image: docker/docker-agent:1.149.0 plus curl
  keys/
    README.md               how run.py generates them; private keys are gitignored
    ed25519.pub, p256.pub   committed public keys
  work/                     scratch workspaces the sandboxes mount; recreated each run
  out/                      every capture file, named NN-name.ext
```

## 4. Determinismo y máscaras

El nivel A es determinista por construcción: `--fake cassettes/<name>.json` reproduce respuestas de modelo grabadas, `temperature: 0` en cada archivo de agente, y las herramientas del kit son puras.

Las salidas del nivel B se enmascaran antes de comparar. La tabla de máscaras de `masks.py`:

| Patrón | Reemplazo | Dónde aparece |
|---|---|---|
| UUID | `<uuid>` | ids de regla de política, ids de sesión, `SANDBOX_ID`, nombres de archivo de auditoría |
| `sbx_[A-Za-z0-9]+`, `tmpl_[A-Za-z0-9]+` | `<sbx-id>`, `<tmpl-id>` | ids de nube |
| marcas de tiempo ISO 8601 y RFC 3339, épocas Unix mayores de 1.6e9 | `<ts>` | registros, JSON |
| duraciones como `1.23s`, `45ms`, `1h0m0s` dejadas como valores por omisión | `<dur>` salvo valores por omisión literales de opciones | líneas de cronometraje |
| `/Users/<name>` | `/Users/me` | cada ruta |
| puertos efímeros del anfitrión de 49152 a 65535 | `<port>` | `sbx ports` |
| `sha256:[0-9a-f]{64}` | `sha256:<digest>` | manifiestos, planes |
| vistas previas de los últimos 4 caracteres en `secret import` | `****` | K10 |
| el hash del kit en `sandbox-kits/<hash>` | `<kit-hash>` | K30 |
| PIDs y `runs/<pid>.json` | `<pid>` | K22 |
| el nombre de usuario de Docker en la columna GATEWAY de `sbx mcp ls` | `<user>` | K11 |

Los archivos enmascarados se comparan línea por línea. Una línea cambiada hace fallar `--check` e imprime el diff. Los archivos del nivel C se comparan solo en su primera línea y sus claves JSON.

## 5. Orden de ejecución

1. K00, K01: sin efectos secundarios.
2. K02: ajustes y diagnose; `sbx setup ssh` escribe un bloque gestionado en `~/.ssh/config` (aprobación; `sbx setup ssh remove` lo deshace).
3. K03: `sbx policy init balanced`. Una sola vez. Todo sandbox posterior lo hereda.
4. K04, K05, K06, K07: el sandbox de shell `demo` y su plantilla.
5. K08: el sandbox de clonación.
6. K09: denegación de política y registro, en `demo`.
7. K10: secretos, con el receptor; K10b necesita el token de GitHub (aprobación).
8. K11: registro y carga de MCP.
9. K12: herramientas de kit v2 (nivel A) y una ejecución con `--kit`.
10. K28: Docker Model Runner. Debe preceder a toda ejecución de docker-agent.
11. K16 a K21: CLI de docker-agent, archivos de agente, multiagente, permisos, sesiones, eval. Aquí se graban los casetes.
12. K22 a K27: los cinco servidores y `share`.
13. K13: compilación de kit v3 con buildx, registro local, `kit-tck` (necesita Desktop y el registro).
14. K14, K15: `sbxenv.yaml` y skills.
15. K29: Compose y el gateway del Toolkit.
16. K30, K31: las dos rutas unidas.
17. K32, K34, K35: auditoría, migración, cronometraje.
18. K33: nube (aprobación, al final, y luego `sbx --cloud rm`).
19. Limpieza: `sbx rm` a cada sandbox `aiefs-*`, `sbx secret rm` a cada secreto de captura, `sbx mcp rm echo fetch`, `sbx skills rm`, `sbx policy rm network --resource example.com` y las demás reglas añadidas, `docker rm -f aiefs-registry`. Nunca `sbx reset`, nunca `sbx policy reset`, nunca `sbx secret rm --all`.

Todos los sandboxes que crea el kit se llaman `aiefs-<purpose>` para que la limpieza los pueda enumerar con `sbx ls --json`.

## 6. Las capturas

Cada entrada: id, nivel, coste y claves, los comandos exactos, qué se graba, las secciones que la usan y las preguntas abiertas que resuelve. `$W` es `capture/work`, `$O` es `capture/out`. Los comandos dentro de un sandbox corren mediante `sbx exec`. Las grafías de las opciones vienen de los árboles de ayuda de v0.47.0 y v1.149.0.

### K00 Versiones y anfitrión

- Nivel A y B. Sin coste.
- Comandos:
  - `sbx version --json`
  - `docker-agent version`
  - `docker agent version` (el complemento)
  - `docker version --format json`
  - `docker model version`, `docker mcp version`, `docker compose version`
  - `sw_vers`, `sysctl kern.hv_support`, `uname -m`
- Graba: `$O/00-versions.txt`, `$O/00-sbx-version.json`.
- Secciones: front matter (la fijación), 1.1, R.7.
- Resuelve: C4 (nombres de componentes del entorno de ejecución si el backend los informa), C81, C86.

### K01 Árboles de ayuda

- Nivel A. Sin coste. Reutiliza `cli/walk_help.py` para que los árboles coincidan con la captura de investigación.
- Comandos:
  - `python3 cli/walk_help.py sbx` y `python3 cli/walk_help.py sbx --cloud`
  - `python3 cli/walk_help.py docker-agent`
  - `python3 cli/walk_help.py docker agent` (el complemento tras actualizar Desktop)
  - `docker-agent getting-started --help`
  - `docker sandbox --help` (espera un error en Desktop 4.94.0)
  - `docker model --help`, `docker mcp --help`, `docker mcp gateway run --help`
- Graba: `$O/01-help-sbx.txt`, `01-help-sbx-cloud.txt`, `01-help-docker-agent.txt`, `01-help-docker-agent-plugin.txt`, `01-help-getting-started.txt`, `01-help-docker-sandbox.txt`, `01-help-docker-model.txt`, `01-help-docker-mcp.txt`, `01-help-gateway-run.txt`.
- Secciones: 1.1, R.1, R.2, 7.3.
- Resuelve: C75, C89 (la línea del valor por omisión de `--verify-signatures`), C107.
- Nota: el recorrido de ayuda de sbx hace intentos TLS de salida a login.docker.com (nota de cli:sbx-cloud). Graba si el texto de ayuda difiere con y sin red ejecutando el recorrido dos veces, una con red y otra con la red denegada, y compara.

### K02 Demonio, diagnose, ajustes, comandos ocultos, configuración de SSH

- Nivel B. `sbx setup ssh` cambia `~/.ssh/config`: aprobación.
- Comandos:
  - `sbx daemon status --json`
  - `sbx diagnose --output json`
  - `sbx settings list --json`
  - `sbx settings list --no-trunc`
  - `sbx settings get --json platform.allowExperimentalFeatures`
  - `sbx settings get feature.model` y `sbx settings get diagnostics.autoUploadErrorCooldownInDays` (espera un error o un valor)
  - `sbx mount --help`, `sbx ssh --help`, `sbx ssh proxy --help`, `sbx policy approval --help`, `sbx run --model x shell --help`, `sbx create --usb --help` (graba cada código de salida y primera línea)
  - `sbx setup ssh` y luego `sed -n '/sbx/,/^$/p' ~/.ssh/config` y `ls ~/.ssh/sbx_known_hosts`
  - `sbx tui` es interactivo; graba solo la afirmación de `sbx --help` de que ningún comando abre el modo interactivo, y busca `gordon` en el directorio de estado (C33)
- Graba: `$O/02-daemon-status.json`, `02-diagnose.json`, `02-settings.json`, `02-settings-no-trunc.txt`, `02-settings-experimental.json`, `02-settings-feature-keys.txt`, `02-hidden-commands.txt`, `02-setup-ssh.txt`, `02-ssh-config-block.txt`, `02-gordon-grep.txt`.
- Secciones: 2.4, 2.5, R.3, 7.4.
- Resuelve: C16, C18, C19, C20, C33, C42.

### K03 Inicialización de política y la lista equilibrada

- Nivel B. Una sola vez.
- Comandos:
  - `sbx policy init balanced`
  - `sbx policy ls`
  - `sbx policy ls --wide --json`
  - `sbx policy ls --wide --source local --decision allow`
  - `sbx policy check network api.anthropic.com --verbose --json`
  - `sbx policy check network example.com --verbose --json`
  - `sbx policy check network --protocol udp 8.8.8.8:53 --json`
- Graba: `$O/03-policy-init.txt`, `03-policy-ls.txt`, `03-policy-balanced.json`, `03-policy-check-anthropic.json`, `03-policy-check-example.json`, `03-policy-check-udp.json`.
- Secciones: 3.3, 3.4, 7.2.
- Resuelve: C23.

### K04 El ciclo de vida en un sandbox de shell y el invitado

- Nivel B. Descarga `docker/sandbox-templates:shell` (red).
- Comandos:
  - `mkdir -p $W/demo && printf 'hello\n' > $W/demo/README.md`
  - `sbx create shell $W/demo --name aiefs-demo`
  - `sbx ls` y `sbx ls --json`
  - `sbx exec aiefs-demo env` (graba `SANDBOX_NAME`, `SANDBOX_ID`, cada `*proxy*` y `*PROXY*`, cada variable `*CA*`)
  - `sbx exec -u root aiefs-demo sh -c 'uname -a; cat /etc/os-release; id; getconf PAGESIZE; cat /etc/hosts; mount | grep -E "virtiofs|/run/sandbox|/Users"; ls /run/sandbox 2>/dev/null; docker info --format "{{.ServerVersion}} {{.Driver}} {{.OperatingSystem}}"; docker ps; containerd --version 2>/dev/null; cat /proc/1/cgroup | head -3'`
  - `sbx exec aiefs-demo sh -c 'ls -la $PWD; cat README.md'` (el espacio de trabajo en la misma ruta)
  - `sbx create shell $W/demo --name aiefs-demo-2` (dos sandboxes en un directorio, S27) y luego `sbx ls --json`
  - `sbx run shell $W/demo --name aiefs-rm-demo --rm -- -c 'echo from-rm-demo'` y luego `sbx ls --json` (confirma `--rm`; la forma `-- -c` no está verificada, graba el error si el agente de shell la ignora)
  - `sbx stop aiefs-demo-2` y luego `sbx ls --json`
  - `sbx prune --dry-run --json` y luego `sbx prune --force`
  - `sbx rm --force aiefs-demo-2` si prune lo dejó
- Graba: `$O/04-create.txt`, `04-ls.txt`, `04-ls.json`, `04-env.txt`, `04-guest.txt`, `04-workspace.txt`, `04-second-sandbox.json`, `04-rm-demo.txt`, `04-stop.json`, `04-prune-dry-run.json`, `04-prune.txt`.
- Secciones: 1.1, 2.1, 2.2, 3.1, 3.4.
- Resuelve: C4 (cadena del núcleo), C5, C26, S13, S27.

### K05 Puertos

- Nivel B.
- Comandos:
  - `sbx exec aiefs-demo sh -c 'nohup python3 -c "import http.server as h,socketserver as s;s.TCPServer((\"\",8080),h.SimpleHTTPRequestHandler).serve_forever()" >/tmp/srv.log 2>&1 &'`
  - `sbx ports aiefs-demo --publish 18081:8080`
  - `sbx ports aiefs-demo --json`
  - `curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:18081/README.md`
  - `curl -sS -o /dev/null -w '%{http_code}\n' 'http://[::1]:18081/README.md'` (espera un rechazo con el valor por omisión tcp4, C39)
  - `sbx ports aiefs-demo --publish 18082:8080/tcp` y luego el curl IPv6 otra vez
  - `sbx ports aiefs-demo --unpublish 18081:8080` y `--unpublish 18082:8080/tcp`
- Graba: `$O/05-ports.json`, `05-ports-curl.txt`, `05-ports-v6.txt`.
- Secciones: 2.2.
- Abierto: si la plantilla de shell trae python3 (la heredada lo traía, 01:F76); respaldo `busybox httpd -p 8080` o `node -e`.

### K06 cp

- Nivel B.
- Comandos:
  - `printf 'in\n' > $W/in.txt && sbx cp $W/in.txt aiefs-demo:/tmp/in.txt`
  - `sbx exec aiefs-demo sh -c 'cat /tmp/in.txt; printf out > /tmp/out.txt'`
  - `sbx cp aiefs-demo:/tmp/out.txt $W/out.txt && cat $W/out.txt`
  - `sbx cp aiefs-demo:/tmp/out.txt aiefs-demo-2:/tmp/x` (espera el error «not supported»)
- Graba: `$O/06-cp.txt`.
- Secciones: 2.2.

### K07 Plantillas

- Nivel B.
- Comandos:
  - `sbx exec -u root aiefs-demo sh -c 'touch /opt/marker-from-demo'`
  - `sbx template save aiefs-demo aiefs-demo-tpl:v1 --output $O/07-demo-tpl.tar` (el tar no se confirma; sí su tamaño y `tar tf | head`)
  - `sbx template ls --json`
  - `sbx run --pull never -t aiefs-demo-tpl:v1 shell $W/demo --name aiefs-from-tpl -- -c 'ls -l /opt/marker-from-demo'`
  - `sbx template rm aiefs-demo-tpl:v1 --force`
- Graba: `$O/07-template-save.txt`, `07-template-ls.json`, `07-template-tar-head.txt`, `07-template-run.txt`, `07-template-rm.txt`.
- Secciones: 2.3.

### K08 --clone

- Nivel B.
- Comandos:
  - `git init -q $W/repo && git -C $W/repo -c user.name=aiefs -c user.email=aiefs@example.test commit -q --allow-empty -m "base"`
  - `sbx create --clone shell $W/repo --name aiefs-clone`
  - `sbx exec aiefs-clone sh -c 'cd $PWD; pwd; git remote -v; git log --oneline -1; ls /run/sandbox/source; git -C /run/sandbox/source log --oneline -1; touch /run/sandbox/source/x 2>&1 | head -1'`
  - `sbx exec aiefs-clone sh -c 'cd $PWD; printf hi > from-sandbox.txt; git add from-sandbox.txt; git -c user.name=agent -c user.email=agent@example.test commit -q -m "from sandbox"; git log --oneline -2; git push 2>&1 | tail -3'` (se desconoce si hace falta un push o si el remoto sirve el clon directamente)
  - anfitrión: `git -C $W/repo remote -v`, `git -C $W/repo ls-remote sandbox-aiefs-clone`, `git -C $W/repo fetch sandbox-aiefs-clone 2>&1`, `git -C $W/repo for-each-ref refs/sandboxes/`, `git -C $W/repo log --oneline --all -3`
  - `sbx rm --force aiefs-clone` y luego `git -C $W/repo remote -v` (¿`rm` elimina el remoto?)
- Graba: `$O/08-clone-inside.txt`, `08-clone-commit.txt`, `08-clone-host.txt`, `08-clone-after-rm.txt`.
- Secciones: 3.2.
- Abierto: los nombres de ref bajo `refs/sandboxes/<name>/*`, si el remoto vive en `.git/config` del anfitrión, cómo lo sirve el demonio.

### K09 Denegación de política y el registro

- Nivel B. La petición permitida llega a example.com (gratis).
- Comandos:
  - `sbx exec aiefs-demo sh -c 'curl -sS -m 10 -I https://example.com 2>&1 | head -5; echo exit=$?'` (espera bloqueo con balanced)
  - `sbx policy log aiefs-demo`
  - `sbx policy log aiefs-demo --json --limit 5`
  - `sbx policy check network example.com --sandbox aiefs-demo --verbose --json`
  - `sbx policy allow network --sandbox aiefs-demo example.com`
  - `sbx policy ls aiefs-demo --wide --json`
  - el mismo `curl` (espera 200)
  - `sbx policy log aiefs-demo --json --limit 5` (la fila permitida con su tipo PROXY)
  - `sbx policy deny network --sandbox aiefs-demo example.com` y luego `sbx policy check network example.com --sandbox aiefs-demo --json` (gana deny)
  - `sbx policy inspect <rule-id> --json` para la regla de allow (id de `ls --wide`)
  - `sbx policy rm network --sandbox aiefs-demo --id <rule-id> --force` para ambas reglas
  - `sbx policy ls aiefs-demo --wide --created-via added`
  - `sbx policy --help | grep -i bypass` (C109)
- Graba: `$O/09-blocked.txt`, `09-policy-log.txt`, `09-policy-log.json`, `09-check-verbose.json`, `09-allow.txt`, `09-ls-wide.json`, `09-allowed.txt`, `09-policy-log-after.json`, `09-deny-wins.json`, `09-inspect-rule.json`, `09-rm-id.txt`, `09-created-via.txt`, `09-bypass-grep.txt`.
- Secciones: 3.3, 3.4, 7.2.
- Resuelve: C26 (qué imprime el curl bloqueado), C109.

### K10 Secretos y el centinela

- Nivel B, con K10b en nivel C (token de GitHub, llamada gratuita a la API, aprobación).
- Comandos:
  - `node capture/receiver.mjs --port 18080 --log $O/10-receiver.log &` (anfitrión; registra método, ruta y cada cabecera)
  - `sbx policy allow network --sandbox aiefs-demo localhost:18080` (03:S23 workflows/development: los servicios del anfitrión se permiten como `localhost:<port>` y se alcanzan como `host.docker.internal`)
  - `sbx secret set-custom --sandbox aiefs-demo --host host.docker.internal --env DEMO_API_KEY --value demo-secret-0000` (si `host.docker.internal` se rechaza como patrón de host, repite con `--host localhost` y con `--host 'host.docker.internal:18080'`; graba cada respuesta)
  - `sbx secret ls --json` y `sbx secret ls --sandbox aiefs-demo`
  - `sbx exec aiefs-demo sh -c 'env | grep DEMO_API_KEY'` (el centinela; una sesión nueva lee secretos nuevos, 04:T02 [10:30] dice que los secretos globales nuevos solo llegan a sandboxes nuevos, así que graba si hace falta primero un `sbx stop` y `sbx run --name`)
  - `sbx exec aiefs-demo sh -c 'curl -sS -m 10 -H "Authorization: Bearer $DEMO_API_KEY" http://host.docker.internal:18080/swap; echo'`
  - `sbx exec aiefs-demo sh -c 'curl -sS -m 10 -H "X-Demo: $DEMO_API_KEY" http://host.docker.internal:18080/other-header; echo'` (¿el intercambio aplica a cualquier cabecera o solo a Authorization?)
  - lee `$O/10-receiver.log`
  - `sbx secret import --dry-run`
  - `sbx secret set-custom --sandbox aiefs-demo --host api.example.test --env NAMED_KEY --placeholder sk-{rand} --value v` (graba el marcador de posición generado)
  - `sbx secret rm --sandbox aiefs-demo --placeholder <printed-placeholder> -f`
  - K10b, aprobación: `sbx secret set github --command 'gh auth token'` (global; el kit lo elimina en la limpieza), `sbx run shell $W/demo --name aiefs-gh -- -c 'env | grep -E "^GH_TOKEN|^GITHUB_TOKEN" | sed "s/=\\(.\\{8\\}\\).*/=\\1…/"; gh api user --jq .login'`, y luego `sbx secret rm github -f`, `sbx rm --force aiefs-gh`
- Graba: `$O/10-set-custom.txt`, `10-secret-ls.json`, `10-env-sentinel.txt`, `10-swap-curl.txt`, `10-receiver.log`, `10-import-dry-run.txt`, `10-placeholder.txt`, `10-github-sentinel.txt` (C), `10-github-api.txt` (C).
- Secciones: 3.5, 7.4.
- Resuelve: C34, C35.
- Abierto: si el proxy reescribe HTTP en claro a un receptor del anfitrión o solo HTTPS al host vinculado; si solo HTTPS, añade un receptor TLS con certificado autofirmado en 18443 y permite `localhost:18443`.

### K11 Registro de MCP, conjunto estático, carga en vivo, gateway desde dentro

- Nivel B. La adición al registro obtiene `registry.modelcontextprotocol.io` y descarga una imagen OCI (red, gratis).
- Comandos:
  - `sbx mcp add echo --command node --args capture/mcp-echo.mjs --dir $PWD` (la ruta del anfitrión; la ruta grabada va enmascarada)
  - `sbx mcp add fetch --url https://registry.modelcontextprotocol.io/v0/servers/fetch-mcp/versions/latest` (el ejemplo de la propia ayuda)
  - `sbx mcp ls` y `sbx mcp ls --json`
  - `sbx mcp inspect echo --json` y `sbx mcp inspect fetch --json`
  - `sbx mcp auth status --all --json`
  - `sbx create shell $W/demo --name aiefs-mcp-static --static-mcp echo`
  - `sbx exec aiefs-mcp-static sh -c 'env | grep -i mcp; ls -la ~/.claude.json ~/.codex/config.toml ~/.config 2>/dev/null'` (qué variable o archivo lleva la URL del gateway; un sandbox `shell` puede no llevar ninguno, así que repite en un sandbox `claude` creado con `--static-mcp echo` y lee `~/.claude.json` sin ejecutar el agente)
  - desde dentro, `curl -sS -X POST "$MCP_URL" -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2026-07-28","capabilities":{},"clientInfo":{"name":"aiefs","version":"0"}}}'` y luego `tools/list` (la URL y cualquier cabecera de autenticación vienen del paso anterior; la cadena de revisión de la especificación es la que nombra la documentación de Docker Agent, 02:F40)
  - `sbx create shell $W/demo --name aiefs-mcp-dynamic` y luego el mismo `tools/list` (espera las herramientas de descubrimiento `mcp-find`, `mcp-add`, `code-mode`), luego `sbx mcp load echo --sandbox aiefs-mcp-dynamic`, y luego `tools/list` otra vez (espera `echo`)
  - `sbx mcp rm fetch --force` en la limpieza; `echo` se queda hasta el final
- Graba: `$O/11-mcp-add.txt`, `11-mcp-add-registry.txt`, `11-mcp-ls.txt`, `11-mcp-ls.json`, `11-mcp-inspect-echo.json`, `11-mcp-inspect-fetch.json`, `11-mcp-auth-status.json`, `11-static-inside.txt`, `11-gateway-initialize.json`, `11-gateway-tools-static.json`, `11-gateway-tools-dynamic-before.json`, `11-load.txt`, `11-gateway-tools-dynamic-after.json`.
- Secciones: 3.6, 6.5, 7.4.
- Resuelve: C40, C41, C42 (cuando K31 ejecuta `docker-agent` dentro), C90 (la adición al registro).
- Abierto: la URL del gateway dentro del sandbox y si necesita un token bearer; si un servidor stdio del anfitrión es alcanzable desde un sandbox `shell`.

### K12 Herramientas de kit v2 y una ejecución de mixin

- Nivel A para validate, pack, sign, verify, inspect; nivel B para la ejecución.
- Archivos: `kits/hello-mixin/spec.yaml` con `schemaVersion: "2"`, `kind: mixin`, `setup.install: [apt-get update, apt-get install -y jq]`, `permissions.network: [example.com]`, `files/workspace/HELLO.md` (gramática de 01:F86; los nombres exactos de clave se confirman con `sbx kit validate`).
- Comandos:
  - `openssl ecparam -genkey -name prime256v1 -noout -out capture/keys/p256.key && openssl ec -in capture/keys/p256.key -pubout -out capture/keys/p256.pub`
  - `sbx kit validate ./capture/kits/hello-mixin --json`
  - `sbx kit inspect ./capture/kits/hello-mixin --json`
  - `sbx kit pack ./capture/kits/hello-mixin -o $O/12-hello-mixin.zip` y luego `unzip -l $O/12-hello-mixin.zip`
  - `sbx kit sign --key capture/keys/p256.key ./capture/kits/hello-mixin`, y luego `ls -l capture/kits/hello-mixin/kit.sig.bundle`
  - `sbx kit verify --key capture/keys/p256.pub ./capture/kits/hello-mixin --json`
  - `sbx kit verify --key capture/keys/p256.pub ./capture/kits/hello-mixin --json` otra vez tras `sed -i '' 's/example.com/evil.example/' spec.yaml` (espera un fallo), y luego restaura
  - `sbx run shell $W/demo --name aiefs-kit --kit ./capture/kits/hello-mixin -- -c 'which jq; cat HELLO.md'`
  - `sbx policy ls aiefs-kit --source kit --wide`
  - `sbx kit add aiefs-demo ./capture/kits/hello-mixin` y luego `sbx exec aiefs-demo which jq`
  - `sbx kit inspect docker/sbx-kit-shell:<tag> --json` donde la etiqueta se lee con `crane ls` o la API de Hub en el momento de la captura (01:F91), para la cuestión del volumen
- Graba: `$O/12-validate.json`, `12-inspect.json`, `12-pack.txt`, `12-sign.txt`, `12-verify.json`, `12-verify-tampered.json`, `12-run-kit.txt`, `12-policy-kit.txt`, `12-kit-add.txt`, `12-inspect-docker-shell.json`.
- Secciones: 4.2, 4.3, 3.3.
- Resuelve: C12 (si el kit inspeccionado declara un volumen), C13 (qué generación aceptan estos comandos), C46.

### K13 Compilación de kit v3, push, inspect, run, kit-tck

- Nivel B, más nivel C para la confianza del registro TLS y la descarga de `kit-tck`.
- Archivos: `kits/hello-kit/kit.yaml`: primera línea `# syntax=docker/sandbox-kit:3`, `schemaVersion: "3"`, `kind: workload`, una base de `docker/sandbox-templates:shell`, una concesión `com.docker.sandbox/network-policy@2` que permite `example.com` solo con `GET`, un archivo. Los nombres de campo se toman de `docs/spec/SPEC-v3.md` en la fuente incluida al escribir.
- Comandos:
  - `docker buildx build -f capture/kits/hello-kit/kit.yaml -t localhost:5000/aiefs/hello-kit:1 --push capture/kits/hello-kit`
  - `docker buildx imagetools inspect --raw localhost:5000/aiefs/hello-kit:1 | python3 -c 'import json,sys;m=json.load(sys.stdin);print(json.dumps({k:v for k,v in m.items() if k in ("annotations","config","layers")},indent=1))'`
  - `sbx kit inspect localhost:5000/aiefs/hello-kit:1 --json` (espera el rechazo por `kit.allowedSources`; grábalo)
  - `sbx settings set kit.allowedSources '["docker.io/","localhost:5000/"]'` y luego el inspect otra vez; en la limpieza `sbx settings unset kit.allowedSources`
  - `sbx run localhost:5000/aiefs/hello-kit:1 $W/demo --name aiefs-v3 -- -c 'curl -sS -m 10 -I https://example.com | head -1; curl -sS -m 10 -X DELETE https://example.com -o /dev/null -w "%{http_code}\n"'` (GET permitido, DELETE denegado por la regla L7)
  - `sbx policy log aiefs-v3 --json --limit 5` (si una denegación L7 muestra método y ruta)
  - `sbx run ./capture/kits/hello-kit $W/demo --name aiefs-v3-dir -- -c true` (un directorio v3 como posicional; 04:B05 muestra `sbx run ./hello --kit ./gh .`)
  - `sbx kit inspect docker/sbx-kit-gh:<tag> --json` (el mixin de ejemplo de la especificación, para 4.2)
  - `kit-tck validate ./capture/kits/hello-kit` y `kit-tck inspect ./capture/kits/hello-kit` (binario de las versiones de la especificación; graba la versión)
  - `sbx kit push ./capture/kits/hello-mixin localhost:5000/aiefs/hello-mixin:1 --sign --key capture/keys/p256.key` y luego `sbx kit provenance --key capture/keys/p256.pub localhost:5000/aiefs/hello-mixin:1` (push de artefacto v2; si se rechaza HTTP, repite contra el registro TLS en 5443)
- Graba: `$O/13-buildx.txt`, `13-manifest.json`, `13-allowed-sources-error.txt`, `13-kit-inspect.json`, `13-run-v3.txt`, `13-policy-log-l7.json`, `13-run-v3-dir.txt`, `13-kit-inspect-gh.json`, `13-kit-tck.txt`, `13-push-v2.txt`, `13-provenance.json`.
- Secciones: 4.1, 4.2, 4.3, 3.4, 7.4.
- Resuelve: C13, C40, C12 (si `gh` declara un volumen), parte de C34.
- Abierto: si `sbx kit push` y `sbx kit pull` aceptan un `localhost:5000` en HTTP en claro; los nombres de campo del descriptor v3; si `kit-tck` trae un binario de macOS.

### K14 sbxenv.yaml

- Nivel B.
- Archivo: `env/sbxenv.yaml` con `agent: shell`, `name: aiefs-env`, `workspace: .`, `kits: [{source: ./kits/hello-mixin}]`, `args: {greeting: {default: hello}}`, `env: {GREETING: "${{ env.args.greeting }}"}`, `secrets: {github: {command: "gh auth token", snapshot: true}}` solo en modo K10b, `lifecycle: {initialize: [{command: "test -d $W/env-ws || mkdir -p $W/env-ws"}], postCreate: [{command: "echo created"}]}`, `ports: [18083:8080]`.
- Comandos:
  - `sbx env plan ./capture/env`
  - `sbx env create --auto-approve ./capture/env`
  - `sbx env exec ./capture/env -- sh -c 'echo $GREETING; which jq'`
  - cambia el valor por omisión de `greeting` a `hallo`, luego `sbx env plan ./capture/env` (espera una línea `~`)
  - `sbx env plan --env-arg greeting=servus ./capture/env`
  - `find "$HOME/Library/Application Support/com.docker.sandboxes" -path '*env*' -newer $O/02-daemon-status.json | head` (dónde vive el estado aprobado)
  - `sbx env rm --force ./capture/env`
- Graba: `$O/14-env-plan.txt`, `14-env-create.txt`, `14-env-exec.txt`, `14-env-plan-2.txt`, `14-env-plan-arg.txt`, `14-env-state-path.txt`, `14-env-rm.txt`.
- Secciones: 4.4.
- Abierto: el texto exacto del plan; la ruta del estado.

### K15 Skills

- Nivel B. Clona `anthropics/skills` de GitHub (gratis).
- Comandos:
  - `sbx skills add anthropics/skills --skill pdf`
  - `sbx skills ls --json`
  - `ls "$HOME/Library/Application Support/com.docker.sandboxes/sandboxes/agent-skills"`
  - `sbx create shell $W/demo --name aiefs-skills --skills readonly` y luego `sbx exec aiefs-skills sh -c 'ls -la ~/.claude/skills ~/.agents/skills 2>&1'`
  - `sbx skills import --dry-run`
  - `sbx skills rm pdf --force` en la limpieza
- Graba: `$O/15-skills-add.txt`, `15-skills-ls.json`, `15-skills-store.txt`, `15-skills-inside.txt`, `15-skills-import-dry-run.txt`.
- Secciones: 4.5.

### K16 Diagnóstico y depuración de docker-agent

- Nivel B para `doctor` con DMR arriba; nivel A para `debug config`, `debug toolsets`, `debug tool`, `toolsets`.
- Comandos:
  - `docker-agent doctor` y `docker-agent doctor --json`
  - `docker-agent doctor capture/agents/team.yaml`
  - `docker-agent models list --format json`
  - `docker-agent toolsets --format json`
  - `docker-agent debug config capture/agents/flavors.yaml`
  - `docker-agent debug config capture/agents/flavors.yaml cheap`
  - `docker-agent debug toolsets capture/agents/files.yaml --json`
  - `docker-agent debug tool capture/agents/files.yaml read_file '{"path":"capture/work/demo/README.md"}' --json`
  - `docker-agent debug skills capture/agents/pirate.yaml --json`
  - `docker-agent alias add aiefs-pirate capture/agents/pirate.yaml --safety balanced` y luego `docker-agent alias list --json` y luego `docker-agent alias remove aiefs-pirate`
- Graba: `$O/16-doctor.txt`, `16-doctor.json`, `16-doctor-team.txt`, `16-models.json`, `16-toolsets.json`, `16-debug-config.yaml`, `16-debug-config-flavor.yaml`, `16-debug-toolsets.json`, `16-debug-tool.json`, `16-debug-skills.json`, `16-alias.json`.
- Secciones: 5.1, 5.2, 5.3, R.5.
- Resuelve: C56, C58, C66.

### K17 Una ejecución de agente, grabada y reproducida

- Nivel B para grabar (DMR, sin clave); nivel A para reproducir.
- Comandos:
  - `docker-agent run --exec --last capture/agents/pirate.yaml --record capture/cassettes/17-pirate.json "Explain in two sentences what a Docker volume is."`
  - `docker-agent run --exec --json --fake capture/cassettes/17-pirate.json capture/agents/pirate.yaml "Explain in two sentences what a Docker volume is."`
  - `docker-agent run --exec --last --fake capture/cassettes/17-pirate.json --fake-stream 0 capture/agents/pirate.yaml "…"`
  - `docker-agent run --exec --last capture/agents/pirate.yaml "First" "Follow-up"` grabado como `17-turns.json`
- Graba: `$O/17-run-last.txt`, `17-run-json.ndjson`, `17-fake-replay.txt`, `17-turns.txt` y los casetes.
- Secciones: 1.2, 5.1, 5.2.
- Abierto: el formato del casete; si `--fake` corre sin ningún proveedor alcanzable (afirmación del nivel A).

### K18 Multiagente: transfer_task, handoff, background_agents

- Nivel B para grabar; nivel A para reproducir. Cero llamadas pagadas si `ai/qwen3` emite las llamadas a herramientas.
- Archivo: `agents/team.yaml`: `root` con `sub_agents: [writer]`, `handoffs: [reviewer]`, un toolset `background_agents`; `writer` y `reviewer` solo con `think`; todos sobre `dmr/ai/qwen3`, `temperature: 0`, `max_iterations: 6`.
- Comandos:
  - `docker-agent run --exec --json --record capture/cassettes/18-team.json capture/agents/team.yaml "Ask writer for one sentence about microVMs, then hand off to reviewer."`
  - extrae los eventos `tool_call` de `transfer_task` y `handoff` con `jq` a archivos separados
  - `docker-agent run --exec --json --record capture/cassettes/18-background.json capture/agents/team.yaml "Run writer in the background and wait for it."`
- Graba: `$O/18-team.ndjson`, `18-transfer-task.json`, `18-handoff.json`, `18-background.ndjson`.
- Secciones: 5.4.
- Respaldo, nivel C: si el modelo local no llama a las herramientas en tres intentos, graba una vez con una clave de pago (`ANTHROPIC_API_KEY` o `OPENAI_API_KEY`, aprobación) y reproduce con `--fake`. Desactivado por omisión.

### K19 Permisos y ganchos

- Nivel B para grabar; nivel A para reproducir.
- Archivos: `agents/guarded.yaml` con toolset `shell`, `permissions: {deny: ["shell:cmd=rm*"], allow: ["shell:cmd=echo*"]}`, `safety: restricted`, `hooks: {pre_tool_use: [{type: command, command: capture/hooks/log-hook.sh}]}`; el gancho escribe la entrada estándar en `$O/19-hook-stdin.json` e imprime `{"hook_specific_output":{"permission_decision":"allow"}}`; un segundo gancho `block-hook.sh` sale con 2.
- Comandos:
  - `docker-agent run --exec --json --record capture/cassettes/19-guarded.json capture/agents/guarded.yaml "Run echo ok, then run rm -rf /tmp/nothing."`
  - `docker-agent run --exec --json --hook-pre-tool-use capture/hooks/block-hook.sh --fake capture/cassettes/19-guarded.json capture/agents/guarded.yaml "…"` (la salida 2 bloquea)
  - `docker-agent run --exec --json --safety strict --fake … capture/agents/guarded.yaml "…"` (qué hace strict sin terminal)
- Graba: `$O/19-deny.ndjson`, `19-hook-stdin.json`, `19-block-exit2.ndjson`, `19-strict.txt`.
- Secciones: 5.5.
- Abierto: los campos exactos de `hook_specific_output` que lee el entorno de ejecución; qué emite `restricted` para una llamada denegada.

### K20 Sesiones, diff, worktree, planes

- Nivel B.
- Comandos:
  - `ls -l ~/.cagent/session.db`
  - `docker-agent run --exec --last --fake capture/cassettes/17-pirate.json capture/agents/pirate.yaml "…"` dos veces, la segunda con `--session -1 "and one more"`
  - `docker-agent sessions diff -1 -2 --json`
  - `docker-agent run --exec --json --fake capture/cassettes/19-guarded.json capture/agents/guarded.yaml "…"` y luego `docker-agent sessions diff -1 -3 --fail-on-divergence; echo exit=$?`
  - `docker-agent run --exec --last --worktree aiefs --working-dir $W/repo --fake capture/cassettes/17-pirate.json capture/agents/pirate.yaml "…"` y luego `git -C $W/repo worktree list` y `ls ~/.cagent/worktrees`
  - `docker-agent plans create aiefs --file capture/plans/plan.md --title "AIEFS plan" --json`, `plans list --json`, `plans status aiefs done --expected-version 1 --json`, `plans delete aiefs --force --json`
- Graba: `$O/20-session-db.txt`, `20-session-resume.txt`, `20-sessions-diff.json`, `20-diff-fail.txt`, `20-worktree.txt`, `20-plans.json`.
- Secciones: 5.6, 5.4.

### K21 Eval

- Nivel B. Ejecuta contenedores de `docker/docker-agent:1.149.0`; necesita Desktop; juez en DMR.
- Archivo: `evals/greet.json` en el formato que usan `examples/eval/evals/*.json` (02:S15); incluido al escribir.
- Comandos:
  - `docker-agent eval capture/agents/pirate.yaml capture/evals --judge-model dmr/ai/qwen3 -c 1 --output $O/21-eval-results`
  - `docker-agent eval … --repeat 2 --output $O/21-eval-baseline`
  - `docker-agent eval … --baseline $O/21-eval-baseline/<run>.json --regression-tolerance 0.2; echo exit=$?`
- Graba: `$O/21-eval.txt`, `21-eval-results/*.json`, `21-baseline.txt`.
- Secciones: 5.6, 7.4.
- Abierto: si los contenedores alcanzan DMR en `model-runner.docker.internal`; si se acepta un juez DMR; la forma del JSON de resultados.

### K22 serve api

- Nivel A con `--fake`; nivel B para grabar.
- Comandos:
  - `docker-agent serve api capture/agents/pirate.yaml --listen 127.0.0.1:8080 --fake capture/cassettes/17-pirate.json -s $O/22-session.db &`
  - `curl -sS http://127.0.0.1:8080/api/ping`
  - `curl -sS http://127.0.0.1:8080/api/agents`
  - `curl -sS -X POST http://127.0.0.1:8080/api/sessions -H 'Content-Type: application/json' -d '{}'` (graba el id)
  - `curl -sS -N -X POST http://127.0.0.1:8080/api/sessions/$SID/agent/pirate -H 'Content-Type: application/json' -d '{"content":"…"}'` (SSE)
  - `curl -sS "http://127.0.0.1:8080/api/sessions/$SID/events?since=0"`
  - `curl -sS -X POST http://127.0.0.1:8080/api/sessions/$SID/followup -H 'Idempotency-Key: aiefs-1' -d '{"content":"more"}'`
- Graba: `$O/22-api-ping.json`, `22-api-agents.json`, `22-api-session.json`, `22-api-run.sse`, `22-api-events.sse`, `22-api-followup.json`.
- Secciones: 6.1.
- Abierto: los nombres de los campos del cuerpo de petición (`content` se supone de 02:F41; la página de documentación se relee al escribir).

### K23 serve chat

- Nivel B (DMR).
- Comandos:
  - `docker-agent serve chat capture/agents/pirate.yaml --listen 127.0.0.1:8083 --api-key aiefs-token &`
  - `curl -sS http://127.0.0.1:8083/v1/models -H 'Authorization: Bearer aiefs-token'`
  - `curl -sS http://127.0.0.1:8083/v1/chat/completions -H 'Authorization: Bearer aiefs-token' -H 'Content-Type: application/json' -d '{"model":"pirate","messages":[{"role":"user","content":"Say ahoy."}]}'`
  - el mismo sin la cabecera (espera 401)
- Graba: `$O/23-chat-models.json`, `23-chat-completion.json`, `23-chat-401.txt`.
- Secciones: 6.1.

### K24 serve mcp

- Nivel B (DMR) para la llamada a herramienta; nivel A para `initialize` y `tools/list`.
- Comandos:
  - stdio: `printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2026-07-28","capabilities":{},"clientInfo":{"name":"aiefs","version":"0"}}}' '{"jsonrpc":"2.0","method":"notifications/initialized"}' '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' | docker-agent serve mcp capture/agents/pirate.yaml --tool-name pirate`
  - http: `docker-agent serve mcp capture/agents/pirate.yaml --http --listen 127.0.0.1:8081 --auth-token aiefs-token &` y luego los mismos tres mensajes como POST con `Accept: application/json, text/event-stream`, y luego `tools/call` con `{"name":"pirate","arguments":{"message":"Say ahoy."}}` (el nombre del argumento se confirma en `tools/list`)
- Graba: `$O/24-mcp-stdio.jsonl`, `24-mcp-http-initialize.json`, `24-mcp-http-tools-list.json`, `24-mcp-http-tools-call.json`.
- Secciones: 6.2.

### K25 serve acp

- Nivel B (DMR).
- Comandos:
  - `printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":1,"clientCapabilities":{}}}' '{"jsonrpc":"2.0","id":2,"method":"session/new","params":{"cwd":"'$W'","mcpServers":[]}}' | docker-agent serve acp capture/agents/pirate.yaml` (nombres de campo de la página de documentación de ACP, releídos al escribir)
- Graba: `$O/25-acp.jsonl`.
- Secciones: 6.2.

### K26 serve a2a y el enlace con A2A 101

- Nivel B (DMR).
- Comandos:
  - `docker-agent serve a2a capture/agents/a2a.yaml --listen 127.0.0.1:8082 &`
  - `curl -sS -i http://127.0.0.1:8082/.well-known/agent-card.json`; si da 404, `curl -sS -i http://127.0.0.1:8082/.well-known/agent.json`
  - `curl -sS -i -X POST http://127.0.0.1:8082/ -H 'Content-Type: application/json' -H 'A2A-Version: 1.0' -d '{"jsonrpc":"2.0","id":1,"method":"SendMessage","params":{"message":{"messageId":"aiefs-0001","role":"ROLE_USER","parts":[{"text":"Say ahoy."}]}}}'`; si el método es desconocido, repite con los nombres 0.3 `message/send` y `role: "user"`, `kind: "text"`, y graba ambos
  - `GetTask` o `tasks/get` para el id de tarea devuelto, si volvió una tarea
  - `python3 capture/a2a-compare.py $O/26-agent-card.json` que enumera qué campos de a2a-101 R.2 tiene la tarjeta y qué le faltan
- Graba: `$O/26-agent-card.http`, `26-agent-card.json`, `26-send-message.http`, `26-get-task.http`, `26-a2a-compare.txt`.
- Secciones: 6.3, 7.4.
- Resuelve: C70, C71.

### K27 share push y pull con una clave

- Nivel B. Registro local en 5000 (HTTP) con respaldo TLS en 5443 (cambio de confianza de nivel C).
- Comandos:
  - `ssh-keygen -t ed25519 -N '' -f capture/keys/ed25519`
  - `docker-agent share push capture/agents/pirate.yaml localhost:5000/aiefs/pirate:1 --key file://capture/keys/ed25519`
  - `docker buildx imagetools inspect --raw localhost:5000/aiefs/pirate:1` (anotaciones; el sobre DSSE decodificado con `base64 -d | python3 -m json.tool` se escribe en `27-attestation.json`)
  - `docker-agent share pull localhost:5000/aiefs/pirate:1 --key file://capture/keys/ed25519.pub --force`
  - `docker-agent share pull localhost:5000/aiefs/pirate:1 --key file://capture/keys/p256.pub --force; echo exit=$?` (clave errónea)
  - `docker-agent run --exec --last --fake capture/cassettes/17-pirate.json localhost:5000/aiefs/pirate:1 "…"`
- Graba: `$O/27-share-push.txt`, `27-manifest.json`, `27-attestation.json`, `27-share-pull.txt`, `27-share-pull-wrong-key.txt`, `27-run-ref.txt`.
- Secciones: 6.4.
- Abierto: si se acepta `localhost:5000` en HTTP en claro.

### K28 Docker Model Runner

- Nivel B. Necesita la actualización de Desktop y la descarga del modelo (aprobación).
- Comandos:
  - `docker model version`, `docker model status --json`
  - `docker model pull ai/qwen3` (una vez; el kit lo salta cuando `docker model ls` ya lo muestra)
  - `docker model ls`
  - `curl -sS http://localhost:12434/engines/v1/models`
  - `curl -sS http://localhost:12434/engines/llama.cpp/v1/chat/completions -H 'Content-Type: application/json' -d '{"model":"ai/qwen3","messages":[{"role":"user","content":"Say ahoy."}],"temperature":0}'`
  - `curl -sS -o /dev/null -w '%{http_code}\n' http://localhost:12434/anthropic/v1/messages -X POST -H 'Content-Type: application/json' -d '{"model":"ai/qwen3","max_tokens":16,"messages":[{"role":"user","content":"hi"}]}'` y el mismo contra `/v1/messages`
  - `docker run --rm curlimages/curl -sS http://model-runner.docker.internal/engines/v1/models`
  - `docker model requests --model ai/qwen3 -f > $O/28-requests.log &` durante una ejecución de K17, con `models.local.provider_opts.context_size: 8192` fijado en una copia de pirate.yaml (C83)
  - `docker model configure --help; echo exit=$?`
  - `docker model unload --all`
- Graba: `$O/28-model-version.txt`, `28-model-status.json`, `28-model-pull.txt`, `28-model-ls.txt`, `28-models.json`, `28-completion.json`, `28-anthropic-path.txt`, `28-in-container-models.json`, `28-requests.log`, `28-configure-help.txt`.
- Secciones: 5.2, 6.5, 1.2.
- Resuelve: C77, C79, C81, C83.

### K29 Compose y el gateway del Toolkit

- Nivel B. Descarga `docker/mcp-gateway` y `mcp/duckduckgo`.
- Archivos: `compose/compose.yaml` con un `models: {llm: {model: ai/qwen3, context_size: 4096}}` de nivel superior, un servicio `agent` construido desde `compose/Dockerfile` (`docker/docker-agent:1.149.0`) con `models: {llm: {endpoint_var: DOCKER_AGENT_MODELS_URL, model_var: LLM_MODEL}}` y `environment: [MCPGATEWAY_URL=http://mcp-gateway:8811]`, un servicio `mcp-gateway` `image: docker/mcp-gateway`, `use_api_socket: true`, `command: ["--transport=streaming","--servers=duckduckgo"]`.
- Comandos:
  - `docker compose -f capture/compose/compose.yaml config`
  - `docker compose -f capture/compose/compose.yaml up -d` y luego `docker compose … exec agent env | grep -E 'LLM|MCPGATEWAY'` y luego `docker compose … exec agent curl -sS http://mcp-gateway:8811/` (graba lo que responda) y luego `down`
  - `docker mcp version`, `docker mcp gateway run --help` (la línea del valor por omisión de `--verify-signatures`)
  - `docker mcp gateway run --transport streaming --servers duckduckgo --port 8811 &` y luego `docker mcp tools ls` y `docker mcp tools call search query="docker sandboxes"` (el nombre de la herramienta se confirma en `tools ls`)
  - `docker run --rm docker/mcp-gateway:v2 --version`
  - `docker-agent run --exec --last capture/agents/ddg.yaml "Search for the sbx release notes."` donde `ddg.yaml` usa `type: mcp, ref: docker:duckduckgo`; luego detén el demonio de Desktop y repite para grabar el error (C73)
- Graba: `$O/29-compose-config.yaml`, `29-compose-env.txt`, `29-compose-gateway.txt`, `29-mcp-version.txt`, `29-gateway-help.txt`, `29-gateway-tools.txt`, `29-gateway-call.txt`, `29-gateway-v2-version.txt`, `29-docker-ref.txt`, `29-docker-ref-no-daemon.txt`.
- Secciones: 5.3, 6.5.
- Resuelve: C73, C86, C89, C92.

### K30 docker-agent run --sandbox

- Nivel B. Descarga `docker/docker-agent-sbx-templates:latest`.
- Comandos:
  - `docker-agent run --sandbox --exec --json capture/agents/pirate.yaml "Print the first line of README.md."` con `--working-dir $W/demo`; graba las líneas del resumen de lanzamiento que nombran la ruta del kit y la lista blanca
  - `ls ~/Library/Caches/cagent/sandbox-kits/` y `find … -maxdepth 3`
  - `sbx ls --json` (el sandbox que creó la ejecución, su plantilla)
  - `docker-agent run --sandbox --exec --json capture/agents/fetch.yaml "Fetch https://example.com and print the title."` (toolset `fetch`; espera el bloqueo 403 en la salida)
  - `docker-agent sandbox allow example.com`, `docker-agent sandbox list`, la ejecución otra vez, `docker-agent sandbox deny example.com`
  - dentro del sandbox: `sbx exec <name> sh -c 'env | grep -iE "yolo|safety"; cat ~/.config/cagent/config.yaml 2>/dev/null'` y el primer evento `--json` que nombre el modo de seguridad, si lo hay (C62)
  - `docker-agent run --sandbox --no-kit --exec --last capture/agents/pirate.yaml "…"` (qué cambia sin el kit)
  - el modelo dentro: la ejecución anterior usa `dmr/ai/qwen3`; graba si `localhost:12434` está en la lista blanca por omisión o si hizo falta `sbx policy allow network localhost:12434`
- Graba: `$O/30-sandbox-launch.txt`, `30-run.ndjson`, `30-kit-cache.txt`, `30-ls.json`, `30-blocked-403.txt`, `30-sandbox-allow.txt`, `30-allowed.ndjson`, `30-safety-inside.txt`, `30-no-kit.txt`, `30-model-path.txt`.
- Secciones: 1.2, 3.6, 5.5.
- Resuelve: C61, C62.

### K31 sbx run docker-agent

- Nivel B. Descarga `docker/sandbox-templates:docker-agent`.
- Comandos:
  - `sbx policy allow network localhost:12434`
  - `sbx create docker-agent $W/demo --name aiefs-da -e DOCKER_AGENT_MODELS_GATEWAY= ` (sin gateway)
  - `sbx exec aiefs-da sh -c 'docker-agent version; docker-agent doctor; env | grep -i mcp'` (qué binario y versión trae la plantilla; si la URL del gateway de sbx está presente para Docker Agent, C42)
  - `sbx cp capture/agents/dmr-host.yaml aiefs-da:/tmp/agent.yaml` donde `dmr-host.yaml` fija `providers.dmr.base_url: http://host.docker.internal:12434/engines/llama.cpp/v1`
  - `sbx exec aiefs-da docker-agent run --exec --last /tmp/agent.yaml "Say ahoy."`
  - `sbx run docker-agent $W/demo --name aiefs-da -- --exec --last /tmp/agent.yaml "Say ahoy."` (el comando por omisión es `docker-agent run --yolo`; graba cómo se añaden los argumentos del agente)
  - `sbx exec aiefs-da sh -c 'cd $PWD && docker compose -f /tmp/compose.yaml config 2>&1 | head -20'` con un archivo con `models:` copiado dentro (C95)
  - `sbx policy rm network --resource localhost:12434 --force` en la limpieza
- Graba: `$O/31-create.txt`, `31-inside-versions.txt`, `31-doctor-inside.txt`, `31-run-inside.txt`, `31-sbx-run-docker-agent.txt`, `31-compose-inside.txt`.
- Secciones: 1.1, 1.2, 6.5.
- Resuelve: C42, C61, C95.

### K32 Superficies de auditoría y gobernanza sin una organización

- Nivel B.
- Comandos:
  - `ls -la "$HOME/Library/Logs/com.docker.sandboxes/sandboxes/auditkit/"` y `head -c 4000 <newest>.jsonl | python3 -c 'import sys,json;[print(json.dumps(json.loads(l))[:300]) for l in sys.stdin if l.strip()]'`
  - `sbx policy ls --source org`, `sbx policy ls --include-inactive`, `sbx policy profile ls --json`
  - `sbx create shell $W/demo --name aiefs-profile --profile developer; echo exit=$?` (qué hace un perfil ausente)
- Graba: `$O/32-auditkit-ls.txt`, `32-audit-head.jsonl`, `32-policy-org.txt`, `32-policy-inactive.txt`, `32-policy-profile.json`, `32-profile-missing.txt`.
- Secciones: 7.2.
- Resuelve: C37.

### K33 Cloud Sandboxes (dinero)

- Nivel C. Requiere aprobación. Coste estimado por debajo de $0.20 a $0.07 por hora para micro durante como mucho 30 minutos, más la preparación de `sbx move` de un sandbox pequeño.
- Comandos:
  - `sbx --cloud --help` y `sbx --cloud policy init balanced`
  - `sbx --cloud run --detached --name aiefs-cloud --cpus 1 --memory 2g --ttl 15m --on-timeout delete shell`
  - `sbx --cloud ls --json`, `sbx ttl aiefs-cloud --json`, `sbx ttl +5m aiefs-cloud --json`
  - `sbx --cloud exec aiefs-cloud sh -c 'uname -a; docker info --format "{{.ServerVersion}}"; docker run --rm hello-world 2>&1 | head -3'` (C104)
  - `sbx --cloud ports aiefs-cloud --publish 8080` y luego `--json`
  - `sbx --cloud mcp ls aiefs-cloud`
  - `sbx --cloud cp capture/work/in.txt aiefs-cloud:/workspace/in.txt`
  - `sbx move aiefs-demo --to cloud --ttl 15m --on-timeout delete --force` y luego `sbx --cloud ls --json`, y luego `sbx run --name aiefs-demo -- -c true` (la fuente local se reinicia)
  - `sbx --cloud rm --force aiefs-cloud moved-aiefs-demo-*`
- Graba: `$O/33-cloud-help.txt`, `33-policy-init.txt`, `33-cloud-run.txt`, `33-cloud-ls.json`, `33-ttl.json`, `33-ttl-extend.json`, `33-cloud-exec.txt`, `33-ports.json`, `33-mcp-ls.txt`, `33-cp.txt`, `33-move.txt`, `33-move-ls.json`, `33-rm.txt`.
- Secciones: 7.1.
- Resuelve: C104; informa a C102, C103.

### K34 Evidencia de migración

- Nivel B tras actualizar Desktop.
- Comandos:
  - `docker sandbox version; echo exit=$?` (espera «not a docker command» en 4.94.0)
  - `docker agent version` y `docker-agent version` lado a lado; `ls -l ~/.docker/cli-plugins/`
  - `cagent version; echo exit=$?`
  - `sbx create cagent --help | head -5` (el alias)
  - `ls -la ~/.docker/sandboxes ~/.sandboxd 2>&1` (estado heredado presente o no)
  - `docker-agent run --exec --last --sbx=false --sandbox capture/agents/pirate.yaml "hi"; echo exit=$?` (C60)
- Graba: `$O/34-docker-sandbox.txt`, `34-plugin-version.txt`, `34-cli-plugins.txt`, `34-cagent.txt`, `34-cagent-alias.txt`, `34-legacy-dirs.txt`, `34-sbx-false.txt`.
- Secciones: 7.3.
- Resuelve: C17, C48, C60, C107, C111.

### K35 Cronometraje, opcional

- Nivel B. Tres ejecuciones, informadas como una tabla con mínimo y máximo; nunca una comparación de proveedor.
- Comandos:
  - for i in 1 2 3: `time sbx create shell $W/demo --name aiefs-t$i` y luego `time sbx exec aiefs-t$i true` y luego `sbx rm --force aiefs-t$i`
  - opcional: `time docker build --no-cache -t t -f capture/compose/Dockerfile capture/compose` dentro de `aiefs-demo` y en el anfitrión
- Graba: `$O/35-timing.txt`.
- Secciones: 7.4.
- Informa a: C29, C30.

## 7. Limpieza

```text
sbx ls --json            # every aiefs-* name
sbx rm --force <each>
sbx secret rm --sandbox aiefs-demo --placeholder <each> -f
sbx secret rm github -f                       # only if K10b ran
sbx mcp rm echo --force; sbx mcp rm fetch --force
sbx skills rm pdf --force
sbx policy rm network --resource example.com --force
sbx policy rm network --resource localhost:18080 --force
sbx policy rm network --resource localhost:12434 --force
sbx settings unset kit.allowedSources
sbx setup ssh remove                          # if K02 ran it and Rohit wants it gone
docker rm -f aiefs-registry
docker model unload --all
```

La política global `balanced` de K03 se queda, porque `sbx policy reset` detiene todos los sandboxes y es destructivo.

## 8. Lo que necesita la aprobación de Rohit, en una lista

1. Actualización de Docker Desktop a 4.94.0, activación de Docker Model Runner con el TCP del anfitrión en 12434, y `docker model pull ai/qwen3` (varios GB; requisitos previos 5 y 6; K16 a K31 dependen de ello).
2. K02: `sbx setup ssh` escribe un bloque gestionado en `~/.ssh/config` (reversible con `sbx setup ssh remove`).
3. K10b: `gh auth token` guardado como secreto del servicio `github` para una ejecución y eliminado después; una llamada `GET /user`.
4. K13 y K27: o bien confiar en un certificado autofirmado para un registro TLS en 5443, o empujar a un repositorio público bajo `rohitghumare64` en Docker Hub si se rechaza HTTP en claro.
5. Descargas: `kit-tck` de las versiones de docker/sandbox-kit-spec; imágenes `registry:2`, `docker/sandbox-templates:shell`, `docker/sandbox-templates:docker-agent`, `docker/docker-agent-sbx-templates:latest`, `docker/docker-agent:1.149.0`, `docker/mcp-gateway`, `mcp/duckduckgo`, `curlimages/curl`, `hello-world`; la imagen OCI `fetch-mcp` mediante la adición al registro en K11.
6. K33: Cloud Sandboxes, estimado por debajo de $0.20, solo con un plan de pago por uso en la cuenta.
7. Solo como respaldo de K18 y K26: una grabación con una clave de modelo de pago si `ai/qwen3` no puede conducir llamadas a herramientas. Desactivado por omisión.

## 9. Capturas que no pueden correr en este anfitrión

- Passthrough de GPU (`feature.sandbox-gpu`): solo Linux x86_64 con NVIDIA (01:F82). El manual cita la documentación e imprime ninguna captura.
- USB (`--usb`): opción oculta, Linux (01:F83). Igual.
- Rutas de estado de Windows y Linux: solo de la documentación (01:4e).
- Políticas de organización, retención de auditoría de Docker Home, exportación a SIEM: necesitan una suscripción de AI Governance. El manual imprime solo el JSONL local (K32).
- La API de Sandboxes y el SDK de TypeScript (`@docker/sandboxes`, 03:S29): experimentales y facturados en la nube; fuera de alcance para esta edición.
