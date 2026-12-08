# sbx diagnose y el límite de la microVM

> El agente corre como un contenedor dentro de un kernel de guest sobre el hypervisor del host, con un Docker Engine privado, y nada de lo que hace llega al daemon del host.

Iniciaste `sbx run claude` sobre un repositorio, y el agente está ejecutando `docker build` dentro. En el host, `docker ps` no muestra nada nuevo, y quieres saber a dónde fueron esas imágenes y qué más puede alcanzar el agente. `sbx diagnose` es el primer comando que se ejecuta, porque nombra cada capa entre el agente y tu máquina.

Al terminar esta sección puedes leer `sbx diagnose`, nombrar las cinco capas entre el agente y el host, y nombrar las puertas que las cruzan.

## Qué comprueba sbx diagnose

**sbx diagnose:** una comprobación de solo lectura de la instalación, la plataforma, el almacenamiento y la conexión al daemon, con `--output json|github-issue` y `--upload` {{help-sbx sbx diagnose}}. En el Mac de la captura ejecutó 13 comprobaciones, y todas pasaron:

```listing
title: los grupos Platform y Connection de sbx diagnose
source: capture/out/02-diagnose.txt
lang: text
note: Los grupos Installation y Storage se cortan. El kit de captura enmascara los tamaños de bytes y bloques como <n>.
---
  Platform
  ✓ Virtualization — supported
      kern.hv_support is 1
  ✓ mkfs.erofs — found
      /opt/homebrew/Caskroom/sbx/0.47.0/Sbx.app/Contents/libexec/mkfs.erofs, default block size <n> bytes, guest kernel page size <n> bytes
…
  Connection
  ✓ Version match — v0.47.0
  ✓ Socket — responsive
  ✓ SSH client config — not configured
  ✓ Authentication — authenticated
…
  13 passed
```

`kern.hv_support is 1` es la flag de macOS para la virtualización por hardware. El guest corre sobre el hypervisor del host: Hypervisor.framework en macOS, Windows Hypervisor Platform en Windows y KVM en Linux ([el conflicto C3](#s-ref-sources-and-the-conflicts-register)). La línea de `mkfs.erofs` nombra el formato del sistema de archivos raíz del guest y su tamaño de página, que `getconf PAGESIZE` dentro reporta como `16384` ([el conflicto C45](#s-ref-sources-and-the-conflicts-register)). La última línea es la comprobación del inicio de sesión. `sbx` corre sin Docker Desktop, y aun así se niega a crear una sandbox sin una cuenta de Docker ([el conflicto C15](#s-ref-sources-and-the-conflicts-register)).

El FAQ da dos razones: una sandbox pertenece a una persona real, y se autentica contra la infraestructura de Docker {{docs-sbx FAQ}}. También lista los hosts de egreso del propio producto, empezando por `login.docker.com`.

## Cinco capas, del kernel hacia arriba

Dentro de `m101-demo`, la captura ejecutó `uname`, `id`, `docker version` y `mount`:

```listing
title: el guest visto desde dentro de m101-demo
source: capture/out/04-guest.txt
lang: text
note: El bloque de os-release, el bloque del cliente Docker, la salida de df y /etc/hosts se cortan.
---
Linux m101-demo 7.0.14 #1 SMP PREEMPT Mon Sep 21 06:45:23 UTC 2026 aarch64 GNU/Linux
…
PRETTY_NAME="Ubuntu 26.04.1 LTS"
…
uid=1000(agent) gid=1000(agent) groups=1000(agent),27(sudo),1001(docker)
16384
…
Server: Docker Engine - Community
 Engine:
  Version:          29.8.1
…
 containerd:
  Version:          v2.3.5
…
bind-<id> on /etc/resolv.conf type virtiofs (ro,relatime)
host on $CAPTURE/fixtures/repo type virtiofs (rw,nosuid,nodev,relatime)
```

Las docs nombran cinco capas de aislamiento: hypervisor, red, Docker Engine, workspace y credencial {{docs-sbx Isolation layers}}. El listing muestra cuatro de ellas desde dentro. El kernel del guest es `7.0.14` en `aarch64` con páginas de 16 KiB, sobre Ubuntu 26.04.1. Un build que asuma páginas de 4 KiB falla aquí, como reportó un Docker Captain el 2026-05-26 {{blog 2026-05-26 B16}}. El agente es el usuario `agent`, uid 1000, en los grupos `sudo` y `docker`, y las docs colocan el control en otro lugar:

```rule
label: dónde está el límite
source: docs-sbx Isolation layers
---
The agent runs as a non-root user with sudo rights inside the VM. The hypervisor boundary isolates the agent. Privilege separation inside the VM does not.
```

Docker Engine 29.8.1 y containerd v2.3.5 en el listing pertenecen a la VM, y lo mismo vale para cada imagen que compila el agente. Las docs afirman la consecuencia: el agente no puede alcanzar al daemon de Docker de tu host {{docs-sbx Docker Engine isolation}}.

El lado del host tampoco tiene API de Docker para la sandbox. Kevin Wittek dijo el 2026-04-23 que la API de Moby no se ofrece desde el host {{talk 2026-04-23 T06}}. Los clientes REST que la esperan no funcionan contra una sandbox, y `sbx exec` es la vía de entrada, como muestra [sbx exec, cp y ports](#s-sbx-exec-cp-and-ports).

**VMM:** el monitor de máquinas virtuales que inicia el guest. Docker escribió el suyo propio y dijo en Hacker News el 2026-08-10 que no es Firecracker ([el conflicto C4](#s-ref-sources-and-the-conflicts-register)). La afirmación de que se construye sobre libkrun queda sin verificar. Los nombres que expone el producto son pocos. `sandboxd` es el daemon, cuyo socket imprime `sbx daemon status`. `containerd` corre dentro del guest, EROFS aparece en la línea de diagnose, virtiofs en la tabla de mounts, y `nerdbox` en los assets de la versión.

## Las puertas a través del límite

Kevin Wittek nombró cuatro puntos de entrada a una sandbox el 2026-09-04: bind mounts, red, inyección de secretos y MCP {{talk 2026-09-04 T02}}. La captura muestra cada uno como una línea en el guest. El workspace es `host on $CAPTURE/fixtures/repo type virtiofs (rw,...)`, un mount en la misma ruta que en el host. `/etc/resolv.conf` es un segundo bind virtiofs de solo lectura desde el host, así que el resolver es el del host. La puerta de red es `HTTPS_PROXY=http://gateway.docker.internal:3128` en el entorno ([la captura](manuals/docker-sandboxes-101/capture/out/04-env.txt)). La puerta de secretos es `ANTHROPIC_API_KEY=proxy-managed`, un centinela.

La puerta MCP es `MCP_GATEWAY_URL=http://mcp-gateway.docker.internal/mcp`. Una quinta línea, `SSH_AUTH_SOCK=/run/ssh-agent.sock` con `SSH_AUTH_SOCK_GATEWAY=gateway.docker.internal:3129`, es el agente SSH reenviado, una puerta que la charla no nombró. Las docs activan ese reenvío por defecto {{docs-sbx Credential isolation}}, y [los secretos](#s-sbx-secret-set-import-and-set-custom) regresa a él. [La figura](#fig-3-1) apila las capas y dibuja las puertas.

La VM tiene límites propios. `--memory` toma su valor por defecto del 50% de la memoria del host, acotado a 512 MiB–32 GiB {{help-sbx sbx create}}. `--cpus 0` significa todas las CPUs del host, máximo 16 en Linux arm64 {{help-sbx sbx create}}. `m101-policy` recibió `cpu 10` y `memory 32 GiB` en el Mac de la captura ([la captura](manuals/docker-sandboxes-101/capture/out/09-create.txt)).

```figure
id: fig-3-1
kind: layers
title: las capas de m101-demo y sus puertas
claim: El agente se sienta sobre un Docker Engine privado dentro de un kernel de guest, y cinco puertas cruzan la línea del hypervisor: mount, red, secretos, MCP y agente SSH.
caption: Lee desde la fila del host hacia abajo. La línea discontinua es el hypervisor, y cada caja debajo de ella vive en la VM. Cada puerta a la derecha nombra la línea del guest que la abre. De capture/out/04-guest.txt y 04-env.txt.
```

```takeaways
- Ejecuta `sbx diagnose` primero y lee las líneas de Virtualization, mkfs.erofs y Authentication.
- Trata el límite de la VM como el control: el agente tiene sudo y un Docker Engine privado dentro.
- Espera páginas de 16 KiB y un almacén de imágenes separado, así que los builds de dentro nunca aparecen en el host.
- Nombra las puertas antes de abrir una sandbox: mount, red, secretos, MCP y agente SSH.
```

Sources: help-sbx sbx diagnose, sbx create, sbx daemon start (research/sources/help-sbx.md); docs-sbx Security model, Isolation layers, Default security posture, Architecture, FAQ (research/sources/docs-sandboxes.md); research/conflicts-register.md rows C3, C4, C15, C45; talk T02 (2026-09-04), T06 (2026-04-23), blog B16 (2026-05-26), HN01 (2026-08-10) from research/plan.md; capture/out/02-diagnose.txt, 02-diagnose.json, 02-daemon-status.txt, 04-guest.txt, 04-env.txt, 09-create.txt