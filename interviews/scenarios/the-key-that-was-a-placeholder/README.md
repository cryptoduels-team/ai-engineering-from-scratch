---
id: the-key-that-was-a-placeholder
title: The key in the log was a placeholder
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [sandbox, secrets, proxy, placeholder, credential-isolation]
minutes: 20
lessons: []
manuals: [docker-sandboxes-101#s-sbx-secret-set-import-and-set-custom, docker-sandboxes-101#s-sbx-policy-log-and-the-proxy, docker-sandboxes-101#s-kit-tck-diagnose-and-the-claims-this-manual-checked]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0
  model: none; shell commands inside the sandbox
  hardware: un Mac con el runtime de microVM
source:
  - manuals/docker-sandboxes-101/capture/out/10-env-sentinel.txt
  - manuals/docker-sandboxes-101/capture/out/10-placeholder.txt
  - manuals/docker-sandboxes-101/capture/out/10-swap-curl.txt
  - manuals/docker-sandboxes-101/capture/out/10-receiver.log
  - manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md
  - manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md
  - manuals/docker-sandboxes-101/sections/7-4-kit-tck-diagnose-and-the-claims-this-manual-checked.md
---

## Situación

Un security reviewer lee el transcript de una sesión de agent sandboxed. Se le pidió al agent que debuggeara un request fallido, así que corrió `env` e imprimió su environment en el log que el equipo comparte. Una línea lee `M101_RECV_KEY=sbx-cs-<rand>`, donde el capture enmascara la parte random. El reviewer archiva un ticket: el agent sostiene una credential en texto plano, el valor se sienta en un log compartido, rótalo ahora.

El platform engineer discrepa y dice que el valor no es un secret. Nadie puede mostrar por qué. Obtienes las líneas impresas, el record del secret en el store, cuatro requests enviados desde dentro del mismo sandbox, y el log guardado por el receiver del host al que esos requests llegaron.

## Evidencia

- [las dos líneas custom del environment dentro de m101-secret](evidence/what-the-agent-printed.txt)
- [un custom secret con un placeholder prefix escogido](evidence/how-a-placeholder-is-set.txt)
- [el record de M101_RECV_KEY en sbx secret ls](evidence/the-stored-record.txt)
- [cuatro requests desde el sandbox que llevan el placeholder](evidence/four-requests-from-inside.txt)
- [los tres requests como los vio el receiver en el host](evidence/what-the-receiver-logged.txt)

## Preguntas

1. ¿El valor impreso es la credential? ¿Qué en el record del store lo zanja?
2. Los primeros tres solicitudes devolvieron 204. ¿Qué recibió el receiver en cada cabecera, y qué dice eso sobre dónde pasa el swap?
3. El cuarto request no recibió respuesta y el código 000. ¿Por qué, y qué te dice eso sobre un placeholder enviado a un host al que no está bound?
4. ¿Qué fila del ledger de claims del manual confirma esta evidencia, y qué claim sobre el proxy queda unchecked?
5. ¿En qué debería convertirse el ticket?

## Recorrido

1. **Lee las dos líneas impresas.** `M101_RECV_KEY` sostiene `sbx-cs-<rand>`, y la otra línea custom sostiene la palabra `proxy-managed`. El manual nombra tres formatos de sentinel en esta release: `proxy-managed` para las claves del proveedor, un valor en forma de token para el host de git, y `sbx-cs-<rand>` para secrets custom. El valor impreso tiene la forma custom.
2. **Lee cómo se hace y se guarda un placeholder.** `set-custom` guarda un placeholder para un host target y un nombre de env, y con `--placeholder 'sk-{rand}'` el valor guardado es `sk-<rand>`. El record de `secret ls` para `M101_RECV_KEY` tiene dos campos que importan: `placeholder` es `sbx-cs-<rand>`, y `secret` está enmascarado como `m101-d**************0000`. El environment dentro del sandbox sostiene el primer campo. El segundo nunca salió del store.
3. **Sigue el placeholder a un host bound.** Desde adentro, tres solicitudes a `host.docker.internal:18080` devolvieron 204: uno con la variable dentro de `Bearer`, uno con el placeholder tipeado como literal, y uno con el valor pelón y sin scheme. El receiver registró `Bearer m101-dummy-receiver-0000` para los primeros dos, el mismo valor en `X-Demo`, y el valor pelón como todo el encabezado `Authorization` para el tercero. El valor real aparece solo del lado del host, donde sea que estuviera el placeholder. Así que el swap es una substring replacement en el forward proxy, y pasa para un host al que el secret está bound.
4. **Síguelo a otro nombre.** El cuarto request fue a `gateway.docker.internal:18080`. Ese nombre está en `NO_PROXY`, así que curl se saltó el forward proxy y abrió una conexión directa. El transparent proxy lo bloqueó: una respuesta vacía, el código 000 y exit 52. Nada fue swapped. Un placeholder enviado a cualquier otro lugar se queda como placeholder.
5. **Coloca el resultado en el ledger.** La tabla de claims del manual marca "credential values never enter the VM" como confirmado por estos dos archivos, y el encabezado swap para un host bound como confirmado en ambos lados. Marca TLS interception como no comprobado, porque no se leyó ninguna cadena de certificado, y la pregunta de datos saliendo a través de un host permitido como disputada, sin capture. Di exactamente eso.

## Resolución

El valor en el log es el placeholder de un custom secret, no la credential. La credential se queda en el store del host. El forward proxy la pone en solicitudes a los dos hosts bound solo, y el log del receiver muestra que ahí es donde el valor real existe primero. Una solicitud a cualquier otro nombre lleva el placeholder o es bloqueado. El ticket se cierra como no leak, con dos notas: el placeholder le dice a un lector que existe un secret bound para esos hosts, y el sandbox podía alcanzar `localhost:18080` solo porque una regla de política lo permitió, así que el receiver era un host que el operador escogió.

Dos chequeos van al runbook. Para un leak sospechado desde un sandbox, compara el valor impreso con el campo `placeholder` de `sbx secret ls --json` antes de que se rote nada. Para un custom secret nuevo, bindealo a hosts exactos y envía una solicitud a un receiver que controles, para que el swap se pruebe una vez, como hizo el capture.

## Desvíos

- "Rota la key y purga el log." Nada en el log es la clave. Una rotación cuesta un cambio en el host y en el receiver y no arregla nada, y el próximo transcript muestra el mismo placeholder.
- "El agent leyó el host keychain." El guest no tiene path al store. El swap pasa en el proxy en el host, después de que la solicitud sale de la VM.
- "Pasa la key real con -e para que el agent pueda llamar la API él mismo." Una variable simple no es un secret, y el sentinel existe para que el valor nunca entre en la VM. El store y el binding son el path soportado.
- "El proxy toca solo el header Authorization, así que un valor en otro header es seguro." El receiver muestra el valor en X-Demo también. Un custom secret es reemplazado donde sea que el placeholder aparezca en una solicitud a un host bound, así que bindealo a hosts exactos.

## Generaliza

Un secret mostrado por un proceso dentro de una boundary es un secret solo si los mismos bytes funcionan fuera de la boundary. Antes de llamar un leak, encuentra dónde se guarda el valor, compara los bytes impresos con el placeholder guardado, y envía los bytes impresos a un receiver que controles desde un destino intencional y desde uno no intencional. Luego escribe lo que el test probó y lo que no, con los nombres de los archivos.

## Enseñado en

[La página de secret del manual](../../../manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md) registra el placeholder, el swap y el receiver, [la página del proxy](../../../manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md) explica los dos paths de proxy, y [el ledger de claims](../../../manuals/docker-sandboxes-101/sections/7-4-kit-tck-diagnose-and-the-claims-this-manual-checked.md) dice qué claim confirman estos archivos.