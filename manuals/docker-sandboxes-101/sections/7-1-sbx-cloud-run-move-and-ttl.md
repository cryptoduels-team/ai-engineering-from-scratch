# sbx --cloud run, sbx move y sbx ttl

> Una sandbox en la nube es la misma microVM en la infraestructura de cómputo de Docker, facturada por segundo en cinco formas, con un techo de TTL de 24 horas y sus propios secretos y políticas.

El agente en `m101-demo` va a mitad de un build largo, tu laptop se guarda en un bolso, y la sandbox se detiene con ella. `sbx move m101-demo --to cloud` captura su sistema de archivos y lo reinicia en la infraestructura de cómputo de Docker, donde un reloj lo termina y la tapa no. El proceso del build no se mueve con él, así que el agente ejecuta el build otra vez. Al terminar esta sección puedes iniciar una sandbox en la nube, mover una en cualquier dirección y fijar el reloj que la termina.

Esta edición no registró ningún run en la nube, porque una sandbox en la nube cuesta dinero y ese run no fue aprobado. Cada hecho de abajo viene del help text y la documentación.

## La flag --cloud y lo que esconde

**Sandbox en la nube:** una sandbox que `sbx` crea a través de la API de Cloud Sandboxes en lugar del `sandboxd` local, seleccionada con la flag global `--cloud` {{help-sbx sbx}}.

```listing
title: los verbos que responden a --cloud
source: research/sources/help-sbx-cloud.md
lang: text
note: La salida de sbx --cloud --help del 2026-10-08, cortada a dos grupos. Ausentes: daemon, prune, settings y skills. Solo aquí: attach, ttl y volume.
---
Sandbox Commands:
  attach      Attach to a cloud sandbox, starting it first if it is stopped
  cp          Copy files or directories between a sandbox and the host
  create      Create a sandbox for an agent
  exec        Execute a command inside a sandbox
  ls          List sandboxes
  move        Move a sandbox between local and cloud
  ports       Manage sandbox port publishing
  rm          Remove one or more sandboxes
  run         Run an agent in a sandbox
  stop        Stop one or more sandboxes without removing them
  ttl         Inspect or extend a cloud sandbox's TTL
…
  volume      Manage persistent volumes (cloud-only)
```

El árbol de nube descarta `daemon`, `prune`, `settings` y `skills`, y `rm --all` se rechaza con `--cloud` {{help-sbx sbx rm}} ([el conflicto C47](#s-ref-sources-and-the-conflicts-register)). Sandboxes, plantillas, secretos, volúmenes y política de red viven en un almacén de nube separado {{docs-sbx Compare local and cloud sandboxes}}.

Necesitas `sbx` 0.45.1 o posterior y un plan pay-as-you-go en una cuenta Personal o Pro. La página de docs dice 0.45.0 y el blog de lanzamiento dice 0.45.1 ([el conflicto C36](#s-ref-sources-and-the-conflicts-register)), y no se mencionan cuentas Team ni Business ([el conflicto C103](#s-ref-sources-and-the-conflicts-register)). `sbx --cloud diagnose` comprueba el inicio de sesión, la API de nube y el acceso a la cuenta sin un daemon local {{docs-sbx Use cloud sandboxes}}. Docker Offload, un daemon remoto para Docker Desktop, es otro producto sin vía de sandbox ([los conflictos C98 y C99](#s-ref-sources-and-the-conflicts-register)).

## Formas, precios y cuotas

Sin `--cpus` y `--memory`, una sandbox en la nube recibe 2 CPUs y 4 GiB {{help-sbx sbx create}}. El par debe nombrar una de cinco formas facturables {{help-sbx sbx template load}}. Los precios vienen del blog de lanzamiento del 2026-09-24, y el árbol de docs no imprime ninguno ([el conflicto C101](#s-ref-sources-and-the-conflicts-register)).

| Forma | vCPU | Memoria | Precio por hora, blog del 2026-09-24 |
|---|---|---|---|
| `micro` | 1 | 2048 MiB | $0.07 |
| `small`, la por defecto | 2 | 4096 MiB | $0.14 |
| `medium` | 4 | 8192 MiB | $0.28 |
| `large` | 8 | 16384 MiB | $0.56 |
| `xl` | 16 | 32768 MiB | $1.12 |

El blog mide el cómputo por segundo, y las docs confirman la mitad de eso: una sandbox detenida no se factura por cómputo {{docs-sbx Use cloud sandboxes}}. El crédito de $250 del mismo blog es promocional. Una cuenta empieza con 10 sandboxes concurrentes, 50 sandboxes guardadas, 100 volúmenes, 100 secretos y 3 imágenes en preparación {{docs-sbx-api Account quotas}}.

## sbx --cloud run y attach

`sbx --cloud run claude --name cloud-project` crea la sandbox y se adjunta a su agente, o reinicia la sandbox con ese nombre cuando existe {{help-sbx sbx run}}. `Ctrl-\` se desconecta, y `sbx --cloud attach cloud-project` vuelve a unirse a la sesión {{help-sbx sbx attach}}. `sbx --cloud ports cloud-project --publish 8080` devuelve una URL HTTPS pública, así que el servicio detrás de ella necesita su propia autenticación {{docs-sbx Use cloud sandboxes}}. Los secretos vienen de `sbx --cloud secret set anthropic`, y las reglas de `sbx --cloud policy init`, que se puede volver a ejecutar {{help-sbx sbx policy init}}. Las reglas de métodos HTTP, `--protocol` y los perfiles de gobernanza se rechazan en la nube {{docs-sbx Manage cloud network policy}}.

## sbx ttl y --on-timeout

**TTL:** el tiempo que vive una sandbox en la nube antes de su acción de timeout, una hora por defecto y como máximo 24 horas desde la creación {{help-sbx sbx ttl}}.

`sbx --cloud ttl +2h cloud-project` extiende la expiración bajo ese techo y nunca la acorta {{help-sbx sbx ttl}}. `--on-timeout` elige `stop`, `restart` o `delete` {{help-sbx sbx create}}. Omítela, y el servidor detiene una sandbox que puede reanudar y borra el resto. `restart` necesita un `--ttl` de al menos una hora, y una sandbox con volumen debe usar `delete` {{docs-sbx Use cloud sandboxes}}. Desde v0.47.0 una sandbox detenida reporta `stopped`, y su reloj se reinicia al reanudarla {{rel-sbx v0.47.0}}. Un volumen es un snapshot tomado cuando la sandbox sale, y la última sandbox en salir lo sobrescribe {{help-sbx sbx volume}}.

## sbx move

```figure
id: fig-7-1
kind: flow
title: lo que sbx move lleva a la nube
claim: sbx move copia el sistema de archivos de la sandbox como una sola imagen y nada más, así que secretos, mounts, reglas locales y procesos se quedan atrás mientras el destino inicia un reloj TTL.
caption: Lee de izquierda a derecha por arriba, y luego hacia abajo. Las cajas verdes viajan dentro de la imagen, las cajas grises discontinuas se quedan en el host, y la caja amber es el reloj del destino. De research/sources/help-sbx.md (sbx move) y docs-sandboxes.md (Move a sandbox), porque no se registró ningún run en la nube.
```

`sbx move m101-demo --to cloud` captura el sistema de archivos como una imagen de plantilla, la sube, y crea una sandbox con un id nuevo, nombrada `moved-m101-demo` más un sufijo {{help-sbx sbx move}}. Las reglas de red del kit y el entorno local viajan dentro de la imagen. El bind mount del host, los secretos en el almacén, las reglas locales de política, los bindings de puertos del host y los procesos en marcha se quedan atrás {{help-sbx sbx move}}. Los archivos de credencial escritos por un inicio de sesión interactivo son archivos ordinarios, así que viajan salvo que los borres primero {{docs-sbx Move a sandbox}}.

Las reglas de métodos HTTP preguntan antes del move, porque la nube no puede aplicarlas, y `--force` responde el prompt y conserva la advertencia. El destino expira después del defecto de una hora del servidor salvo que `--ttl` y `--on-timeout` digan lo contrario. Mover a local puede preparar hasta 32 GiB en el directorio temporal del host {{help-sbx sbx move}}. Las docs también advierten que `docker exec` dentro de una sandbox en la nube puede leer el sistema de archivos de la VM en lugar del del contenedor ([el conflicto C104](#s-ref-sources-and-the-conflicts-register)). Esta edición no lo confirmó.

```takeaways
- Define `--ttl` y `--on-timeout stop` en cada create o move de nube que guarde trabajo que quieras de vuelta.
- Configura `sbx --cloud secret` y `sbx --cloud policy` antes del primer run en la nube, porque los almacenes locales no aplican.
- Trata un puerto de nube publicado como un endpoint público y despublícalo cuando termine la demo.
- Borra los archivos de credencial dentro de la sandbox antes de `sbx move` o `template save`, porque los snapshots los copian.
```

Sources: help-sbx sbx, sbx create, sbx run, sbx attach, sbx rm, sbx move, sbx ttl, sbx volume, sbx policy init, sbx template load (research/sources/help-sbx.md); research/sources/help-sbx-cloud.md; docs-sbx Cloud sandboxes, Authenticate cloud agents, Compare local and cloud sandboxes, Move a sandbox, Manage cloud network policy, Use cloud sandboxes (research/sources/docs-sandboxes.md); docs-sbx-api Compute sizes and limits, Account quotas (research/sources/docs-sandboxes-api.md); rel-sbx v0.45.0, v0.45.1, v0.47.0 (research/sources/sbx-releases.md); blog 2026-09-24 and research/conflicts-register.md rows C36, C47, C98, C99, C101, C103, C104; capture/out/01-help-sbx.txt