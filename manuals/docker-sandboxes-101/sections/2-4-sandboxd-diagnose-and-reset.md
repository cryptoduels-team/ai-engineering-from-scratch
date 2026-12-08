# sandboxd, sbx diagnose y sbx reset

> Un daemon posee todas las sandboxes, su socket y su log viven bajo un directorio de estado, y dos comandos comprueban ese daemon y lo borran.

`sbx ls` se queda colgado, o un comando falla con `ensure daemon: daemon exited unexpectedly`, y necesitas saber qué proceso responde, dónde escribe y cómo empezar de cero. Cada verbo de esta parte habla con un solo daemon del host, `sandboxd`, por un Unix socket. Al terminar esta sección puedes encontrar el socket y el log, leer las trece comprobaciones de `sbx diagnose`, y decir qué borra `sbx reset`.

## sandboxd

**sandboxd:** el daemon del host detrás de cada verbo `sbx` local, administrado con `sbx daemon start`, `stop`, `restart`, `status` y `log-level set`. Los comandos de configuraciones usan el daemon local para leer valores evaluados y manejar overrides, y lo inician cuando no está corriendo {{help-sbx sbx settings}}. Así que la primera prueba de `sbx settings list` imprimió `Starting sandboxd daemon...` antes de su tabla. `sbx daemon start -d` lo corre en segundo plano. `--policy allow-all`, `balanced` o `deny-all` inicializa la política de red global al mismo tiempo, que [sbx policy init](#s-sbx-policy-init-allow-deny-and-check-network) cubre. `sbx daemon log-level set TARGET LEVEL` cambia una categoría de log, `proxy`, `general` o `all`.

`sbx daemon status --json` nombra el socket y el log, ambos bajo `~/Library/Application Support/com.docker.sandboxes/sandboxes/sandboxd/` en el Mac de la grabación, donde `$HOME` es una máscara de la captura.

```listing
title: dónde escucha y escribe el daemon
source: capture/out/02-daemon-status.json
lang: json
note: No se corta nada.
---
{
  "status": "running",
  "socket": "$HOME/Library/Application Support/com.docker.sandboxes/sandboxes/sandboxd/sandboxd.sock",
  "logs": "$HOME/Library/Application Support/com.docker.sandboxes/sandboxes/sandboxd/daemon.log"
}
```

El log son líneas JSON con `time`, `level`, `msg`, `version`, y a menudo un `runtime`, el nombre de la sandbox, y [la sección del ciclo de vida](#s-sbx-run-create-stop-and-rm) lee dos de ellos. Desde v0.43.0 el daemon local comprueba el usuario del sistema operativo de cada conexión en Unix sockets y Windows named pipes {{rel-sbx v0.43.0}}. Desde v0.46.0 un segundo daemon sobre un directorio de estado en uso falla con un error y deja en paz al daemon en marcha {{docs-sbx release-notes}}.

## El directorio de estado

**Directorio de estado:** el árbol donde sandboxd guarda sandboxes, imágenes, políticas y su socket. En macOS es `~/Library/Application Support/com.docker.sandboxes/`, en Windows `%LOCALAPPDATA%\DockerSandboxes`, y en Linux el estado vive en tres directorios {{docs-sbx Removing all state}}: `~/.local/state/sandboxes/`, `~/.cache/sandboxes/` y `~/.config/sandboxes/`. La versión v0.29.0 agregó el override `SANDBOXES_STORAGE_ROOT` {{rel-sbx v0.29.0}}, y v0.31.0 movió el symlink del directorio de estado de `/tmp` a `~/.sbx/run/` {{rel-sbx v0.31.0}}. El daemon liga su socket de containerd bajo ese symlink. Las páginas de help de `sbx kit builder history`, capturadas en un shell que no podía ligar sockets, terminan en `failed to create unix socket on $HOME/.sbx/run/d/containerd/containerd.sock.ttrpc` {{help-sbx sbx kit builder history}}.

Dos árboles más importan. El primero es el almacén compartido de skills en `sandboxes/agent-skills` bajo el directorio de estado {{docs-sbx agent-skills}}. El segundo es el log de auditoría bajo `~/Library/Logs/com.docker.sandboxes/sandboxes/auditkit/`, donde cada archivo se nombra `audit-<utc-timestamp>-<process-uuid>-<seq>.jsonl` {{docs-sbx audit}}. El plugin de 2025 guardaba sus VMs en `~/.docker/sandboxes/vm/` y sus imágenes en `~/.docker/sandboxes/image-cache/`, que [la sección de migración](#s-from-docker-sandbox-and-cagent-to-sbx-and-docker-agent) mapea. [La figura](#fig-2-3) dibuja el árbol de macOS, y [la tabla de configuraciones](#s-ref-settings-keys-environment-variables-and-paths) lista cada ruta para los tres sistemas.

```figure
id: fig-2-3
kind: tree
title: el directorio de estado de sandboxd en macOS
claim: Todo lo que sandboxd posee en macOS vive bajo un directorio de Application Support, con el log de auditoría bajo Logs y un symlink en ~/.sbx/run.
caption: Lee de arriba hacia abajo. Las líneas sólidas son contención, la línea discontinua es el symlink, y la caja gris discontinua es el árbol del plugin de 2025, borrado por docker sandbox reset. De capture/out/02-daemon-status.json, research/sources/docs-sandboxes.md, help-sbx.md y sbx-releases.md.
```

## sbx diagnose

`sbx diagnose` ejecuta trece comprobaciones en cuatro grupos e imprime un pase, una advertencia o un fallo por cada una. Installation encuentra el binario, su versión, el daemon y un paquete de diagnóstico. Platform confirma `kern.hv_support is 1` y encuentra `mkfs.erofs` con su tamaño de bloque por defecto y el tamaño de página del kernel del guest. Storage comprueba el directorio de estado, sus permisos y el espacio libre. Connection comprueba la coincidencia de versión, el socket, la configuración del cliente SSH y el inicio de sesión.

La comprobación del tamaño de página existe porque v0.43.0 hizo que diagnose avisara cuando su tamaño de bloque por defecto es mayor que el tamaño de página del kernel de la sandbox {{rel-sbx v0.43.0}}. En el Mac de la grabación el tamaño de bloque es de 4096 bytes y el tamaño de página del guest es de 16384 bytes, lo que `getconf PAGESIZE` dentro de `m101-demo` confirma.

```listing
title: las dos comprobaciones de Platform y el resumen
source: capture/out/02-diagnose.json
lang: json
note: Cortado a las comprobaciones de Virtualization y mkfs.erofs y al resumen. Los conteos de bytes se enmascaran como <n>.
---
{
  "version": "1.0",
  "checks": [
    …
    {
      "name": "Virtualization",
      "status": "pass",
      "message": "supported",
      "detail": "kern.hv_support is 1",
      "hint": ""
    },
    {
      "name": "mkfs.erofs",
      "status": "pass",
      "message": "found",
      "detail": "/opt/homebrew/Caskroom/sbx/0.47.0/Sbx.app/Contents/libexec/mkfs.erofs, default block size <n> bytes, guest kernel page size <n> bytes",
      "hint": ""
    },
    …
  ],
  "summary": {
    "pass": 13,
    "warn": 0,
    "fail": 0,
    "skip": 0
  }
}
```

`--json` da un `version`, un array `checks` con `name`, `status`, `message`, `detail` y `hint`, y un `summary` con los conteos `pass`, `warn`, `fail` y `skip`. `-o github-issue` formatea el mismo reporte para un bug report, y `--upload` envía un paquete a soporte de Docker. `diagnostics.autoUpload` en [sbx settings list](#s-sbx-settings-list) es el consentimiento para las subidas automáticas.

## sbx reset

`sbx reset` devuelve la instalación a un estado recién instalado, y el help lista los pasos {{help-sbx sbx reset}}:

- detener las sandboxes en marcha, con un timeout de 30 s
- limpiar la caché de imágenes y los registries internos
- borrar todo el estado de las sandboxes y todas las políticas
- eliminar la configuración SSH administrada
- limpiar las sesiones y el historial del asistente Gordon {{help-sbx sbx reset}}
- borrar los secretos guardados, salvo con `--preserve-secrets`
- cerrar sesión, detener el daemon y eliminar los directorios de estado, caché y configuración

Las docs no le dan a Gordon ningún rol en una sandbox, así que este manual repite ese solo punto y no afirma nada más, como resuelve [el conflicto C33](#s-ref-sources-and-the-conflicts-register). Las docs usan el comando después de una actualización. Un `sbx` más nuevo puede mover la base de datos local a un esquema que los binarios antiguos no pueden leer {{docs-sbx sbx reset}}. Entonces `--preserve-secrets` conserva tus secretos a través de eso.

El último recurso es borrar el directorio de estado a mano después de `sbx reset`. Tus workspaces se quedan donde están. Las docs dicen que los archivos del workspace del host se quedan en tu host cuando se elimina una sandbox, y `sbx reset` lista solo los directorios de estado, caché y configuración. Los comandos que el help text nombra pero el árbol de help no lista, como `sbx mount`, se recogen en [sbx settings list](#s-sbx-settings-list).

```takeaways
- Ejecuta `sbx daemon status --json` primero, y abre el `daemon.log` que nombra.
- Lee `sbx diagnose --json` antes de abrir un issue, y adjunta la salida de `-o github-issue`.
- Ejecuta `sbx reset --preserve-secrets` después de una actualización de esquema, y espera que se vaya toda sandbox y toda política.
```

Sources: help-sbx sbx daemon, sbx daemon start, sbx daemon log-level set, sbx diagnose, sbx reset, sbx settings, sbx kit builder history (research/sources/help-sbx.md); rel-sbx v0.29.0, v0.31.0, v0.43.0 (research/sources/sbx-releases.md); docs-sbx release-notes, Removing all state, agent-skills, audit, usage (research/sources/docs-sandboxes.md); research/sources/probes/sbx-diagnose.txt, sbx-settings-list.txt; help-legacy-docker-sandbox.md (docker sandbox reset); conflict C33 (research/conflicts-register.md); capture/out/02-daemon-status.json, 02-daemon-status.txt, 02-diagnose.json, 02-diagnose.txt, 04-auto-stop.txt, 04-guest.txt