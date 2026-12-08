# sbx exec, sbx cp y sbx ports

> Tres verbos llegan dentro de una sandbox: `exec` ejecuta un comando e inicia una sandbox detenida, `cp` mueve archivos a través del límite, y `ports` usa `tcp4` salvo que le indiques lo contrario.

Un servidor dentro de `m101-demo` escucha en el puerto 8080. Desde el host quieres abrirlo, copiar un archivo dentro y leer un resultado afuera. `docker exec`, `docker cp` y `docker run -p` hacen esos trabajos para un contenedor, y `sbx` tiene los mismos tres verbos con una regla cambiada en cada uno. Al terminar esta sección puedes ejecutar un comando como cualquier usuario, copiar un archivo en cualquier dirección y publicar un puerto que `localhost` alcanza.

## sbx exec

**exec:** `sbx exec [flags] SANDBOX COMMAND [ARG...]` ejecuta un comando dentro de la sandbox, e inicia primero una sandbox detenida {{help-sbx sbx exec}}. Las flags siguen a `docker exec`, pero el exec detached con `-d` o `--detach` no está soportado {{help-sbx sbx exec}}, así que `-d` aparece en la ayuda solo para decir eso. El plugin de 2025 ejecutaba `docker sandbox exec -d` en detached, que [el conflicto C31](#s-ref-sources-and-the-conflicts-register) registra. Con `--cloud`, `sbx exec` rechaza las flags `-d`, `--user` y `--privileged` en lugar de ignorarlas {{help-sbx sbx exec}}.

El comando corre como el usuario `agent`, uid 1000, con los grupos `sudo` y `docker`, en el directorio del workspace. `-u root` lo ejecuta como root, que la ayuda muestra para `apt-get update` y la captura usa para crear `/opt/marker-from-demo`. `-w` fija otro directorio de trabajo, `-e KEY=VALUE` y `--env-file FILE` fijan variables para ese solo comando, y `-it` abre un shell.

Dentro, una sandbox conoce su propio nombre. Desde v0.39.0 una sandbox da su propia identidad en las variables de entorno `SANDBOX_NAME` y `SANDBOX_ID` {{rel-sbx v0.39.0}}, y `SANDBOX_VM_ID` queda como una copia obsoleta del nombre. `WORKSPACE_DIR` nombra el mount, y `HOME` es `/home/agent`.

```listing
title: la identidad de m101-demo desde dentro
source: capture/out/04-env.txt
lang: text
note: Cortado a las variables de identidad y workspace. Las variables de proxy y credenciales pertenecen a la Parte 3.
---
$ sbx exec m101-demo sh -c 'env | sort'
…
HOME=/home/agent
…
PWD=$CAPTURE/fixtures/repo
…
SANDBOX_ID=<uuid>
SANDBOX_NAME=m101-demo
SANDBOX_VM_ID=m101-demo
…
WORKSPACE_DIR=$CAPTURE/fixtures/repo
…
[exit 0]
```

## sbx cp

**cp:** `sbx cp SRC DST`, donde un lado es una ruta de sandbox escrita como `SANDBOX:PATH` y el otro lado es una ruta del host {{help-sbx sbx cp}}. Una copia de una sandbox a otra no está soportada {{help-sbx sbx cp}}. El `sbx cp m101-demo:/tmp/out.txt m101-demo-2:/tmp/x` de la captura sale con 1 y ese mensaje, así que enruta esa copia a través del host. Una copia de directorio coloca el directorio mismo en el destino. Cuando el destino es un directorio existente, la fuente entra en él, y `-L` sigue los enlaces simbólicos de la fuente. La ruta de sandbox es una ruta de contenedor, así que `/tmp/in.txt` en la captura queda fuera del mount del workspace y se elimina con la sandbox.

La única regla con historial de seguridad es la copia hacia afuera. La release v0.38.0, publicada el 2026-08-06, corrigió una falla que dejaba que una copia hacia afuera con `sbx cp` escapara su destino. La falla es CVE-2026-17106 {{rel-sbx v0.38.0}}.

```listing
title: una copia hacia dentro, una hacia afuera y una copia rechazada
source: capture/out/06-cp.txt
lang: text
note: No se corta nada.
---
$ sbx cp $CAPTURE/work/in.txt m101-demo:/tmp/in.txt
[exit 0]

$ sbx exec m101-demo sh -c 'cat /tmp/in.txt; printf out > /tmp/out.txt'
in
[exit 0]

$ sbx cp m101-demo:/tmp/out.txt $CAPTURE/work/out.txt
[exit 0]

$ cat $CAPTURE/work/out.txt
out
[exit 0]

$ sbx cp m101-demo:/tmp/out.txt m101-demo-2:/tmp/x
error: copying between sandboxes is not supported
  try: sbx cp --help
[exit 1]
```

## sbx ports

**ports:** `sbx ports SANDBOX` lista los puertos publicados, `--publish SPEC` agrega uno y `--unpublish SPEC` elimina uno. El spec es `[[HOST_IP:]HOST_PORT:]SANDBOX_PORT[/PROTOCOL]`, y sin un HOST_PORT el daemon elige un puerto libre {{help-sbx sbx ports}}. Publicar inicia una sandbox detenida antes de crear el binding del host {{help-sbx sbx ports}}, igual que `exec`.

La regla que hay que aprender es la familia de direcciones. Sin un PROTOCOL, publicar usa `tcp4` {{help-sbx sbx ports}}, así que el binding del host es `127.0.0.1` solo. Para unir las dos familias, publica `tcp` explícitamente {{help-sbx sbx ports}}. Esto cambió en v0.42.0: un puerto publicado ya no escucha en `::1` a menos que nombres el protocolo {{rel-sbx v0.42.0}}. El plugin de 2025 unía ambos loopbacks, como [el conflicto C39](#s-ref-sources-and-the-conflicts-register) registra.

| `PROTOCOL` | Binding del host cuando se omite `HOST_IP` |
|---|---|
| ninguno | `127.0.0.1` como `tcp4`, o `tcp6` en `::1` cuando `HOST_IP` es una dirección IPv6 |
| `tcp`, `udp` | `127.0.0.1` y `::1`, o `127.0.0.1` solo cuando la sandbox es solo IPv4 |
| `tcp4`, `udp4` | `127.0.0.1` |
| `tcp6`, `udp6` | `::1` |

La captura publica `18081:8080`, obtiene `127.0.0.1:18081 -> 8080/tcp4`, y `curl` responde `200` en `127.0.0.1` y falla con exit 7 en `::1`.

```listing
title: un binding tcp4 y su listamiento
source: capture/out/05-ports.txt
lang: text
note: No se corta nada.
---
$ sbx ports m101-demo --publish 18081:8080
Published 127.0.0.1:18081 -> 8080/tcp4
[exit 0]

$ sbx ports m101-demo
HOST IP     HOST PORT   SANDBOX PORT   PROTOCOL
127.0.0.1   18081       8080           tcp4
[exit 0]
```

```listing
title: solo responde el loopback IPv4
source: capture/out/05-ports-curl.txt
lang: text
note: No se corta nada. El tiempo de conexión se enmascara como <n>.
---
$ curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:18081/README.md
200
[exit 0]

$ curl -sS -o /dev/null -w '%{http_code}\n' 'http://[::1]:18081/README.md'
curl: (7) Failed to connect to ::1 port 18081 after <n> ms: Couldn't connect to server
000
[exit 7]
```

`--publish 8080/tcp` luego une las dos familias, cada una en un puerto efímero del host, y `sbx ports --json` lista cada binding como `host_ip`, `host_port`, `sandbox_port` y `protocol`.

```listing
title: un binding dual-stack junto al tcp4
source: capture/out/05-ports-tcp.txt
lang: text
note: Cortado al publish y al último registro del listamiento JSON. Los puertos efímeros se enmascaran como <port>.
---
$ sbx ports m101-demo --publish 8080/tcp
Published 127.0.0.1:<port> -> 8080/tcp
Published [::1]:<port> -> 8080/tcp
[exit 0]

$ sbx ports m101-demo --json
…
  {
    "host_ip": "::1",
    "host_port": "<port>",
    "sandbox_port": 8080,
    "protocol": "tcp"
  }
]
[exit 0]
```

Unpublish sin protocolo elimina el mapeo en ambos casos: publicado con el mismo default, o publicado como `tcp` dual-stack {{help-sbx sbx ports}}. La captura termina con `sbx ports m101-demo --json` imprimiendo `[]`. `-p` en `sbx run` aplica solo en la creación, así que cambia los puertos después con `sbx ports`. `sbx ls` imprime los bindings en su columna `PORTS`, como `127.0.0.1:18081->8080/tcp4` en la captura. En el cloud un puerto publicado recibe una URL pública y UDP se rechaza, como muestra [sbx --cloud](#s-sbx-cloud-run-move-and-ttl).

```takeaways
- Ejecuta `sbx exec -u root` para instalar paquetes, y espera que una sandbox detenida arranque.
- Escribe el lado de la sandbox en `sbx cp` como `SANDBOX:PATH`, y pasa por el host entre dos sandboxes.
- Publica `PORT/tcp` cuando un cliente se conecta a `::1`, y lee `sbx ports --json` para ver qué está unido.
```

Sources: help-sbx sbx exec, sbx cp, sbx ports, sbx run (research/sources/help-sbx.md); rel-sbx v0.38.0, v0.39.0, v0.42.0 (research/sources/sbx-releases.md); docs-sbx usage (research/sources/docs-sandboxes.md); conflicts C31, C39 (research/conflicts-register.md); capture/out/04-env.txt, 04-guest.txt, 04-workspace.txt, 05-ports.txt, 05-ports.json, 05-ports-curl.txt, 05-ports-ls.txt, 05-ports-tcp.txt, 05-ports-unpublish.txt, 06-cp.txt, 07-template-save.txt