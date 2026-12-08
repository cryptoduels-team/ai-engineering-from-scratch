# Tu primer actor y kubectl ate proxy

> `kubectl ate proxy` es una herramienta para tu propia máquina: tunela a través del Kubernetes API server, así que falla cuando ese servidor está caído mientras el tráfico de los actores continúa.

La instalación terminó, y quieres ver a un actor responder. El quickstart te da dos comandos y un `curl`. Funcionan. Luego metes el mismo comando de proxy en un script de prueba. El control plane del cluster se reinicia, y cada petición expira mientras los actores están bien.

Al terminar esta sección puedes crear un actor, alcanzarlo a través de `kubectl ate proxy`, y suspenderlo. También puedes decir por qué el proxy no debe llevar tráfico real, y qué necesita un cliente real en su lugar.

## Crea el actor

El demo del contador creó un atespace llamado `ate-demo-counter` y un template llamado `counter` en él. Crea un actor desde ese template:

```bash
kubectl ate create actor my-counter-1 -a ate-demo-counter --template counter
```

El comando imprime el actor nuevo. En nuestro run el estado era `ACTOR_STATE_SUSPENDED`, el pod worker era `<none>`, y la versión era 1. [La sección 2.2](#s-kubectl-ate) muestra esa salida.

Un actor nuevo no usa ningún worker. No se inició nada. La llamada de create escribió una fila en Postgres y apuntó al actor hacia el golden snapshot de su template. En una de nuestras pruebas creamos 131 actores sobre un pool de tres workers antes de que ninguno corriera.

## Inicia el proxy

Inicia el proxy en un terminal propio. Se queda en primer plano:

```bash
kubectl ate proxy actor my-counter-1 -a ate-demo-counter
```

```listing
title: el proxy después de iniciar
source: capture/lab/B-lifecycle/01-proxy.log
lang: text
---
Proxying 127.0.0.1:8000 -> ate-demo-counter/my-counter-1:80
```

Sin un argumento de puerto, el proxy reenvía el puerto local 8000 al puerto 80 del actor. Para elegir los puertos, agrega pares en la forma `local:remote`, como `8080:80` {{docs}}. El proxy escucha solo en `127.0.0.1`, salvo que pases `--address` {{code}}.

**Proxy:** `kubectl ate proxy actor` es un listener local que reenvía TCP a un actor a través de `atenet-router`. Hace tres cosas por ti. Abre un port-forward al router. Obtiene un certificado de cliente para la identidad `atenet-client`. Nombra el actor destino al router.

La instalación debe permitir esa identidad. Por eso el comando de instalación en [la sección 2.1](#s-install-with-ate-setup) pasa `--ingress-allowed-spiffe-ids` con el nombre `atenet-client`. Sin esa flag, el router no deja pasar ningún cliente, y el proxy no puede alcanzar ningún actor {{docs}}.

## Envía peticiones

En un segundo terminal, envía una petición:

```bash
curl -X POST http://localhost:8000/
```

Envíala unas cuantas veces. Esta es nuestra grabación de las primeras tres peticiones:

```listing
title: las tres primeras peticiones
source: capture/lab/B-lifecycle/10-trace.tsv
lang: text
note: Tres líneas de la traza. Las columnas son el tiempo, el evento, el estado, los segundos, y el cuerpo.
---
2026-11-12T10:14:21.837Z	call-1	200	0.358379	preserved memory count: 1 | preserved file counter: 1 | preserved rootfs counter: 1
2026-11-12T10:14:21.944Z	call-2	200	0.090770	preserved memory count: 2 | preserved file counter: 2 | preserved rootfs counter: 2
2026-11-12T10:14:22.030Z	call-3	200	0.066903	preserved memory count: 3 | preserved file counter: 3 | preserved rootfs counter: 3
```

El demo del contador guarda tres conteos: uno en memoria, uno en un archivo, y uno en el sistema de archivos raíz. Los tres suben juntos aquí. Importan después, cuando un snapshot conserva menos que la memoria. [La sección 3.4](#s-snapshot-fidelity-and-where-a-snapshot-lives) los usa.

La primera petición restauró al actor. Ahora sostiene un worker:

```listing
title: el worker que ejecuta my-counter-1
source: capture/lab/B-lifecycle/13-workers.txt
lang: text
note: La línea de advertencia está recortada.
---
NAME                                   POOL      STATE                 ACTORS   CPU(MILLICORES)   MEMORY        POD                                         AGE
ec15263e-4c0f-45eb-adc1-53f5f60c2331   counter   WORKER_STATE_ACTIVE   1/1000   1000/1000         512Mi/960Mi   ate-demo-counter/counter-7cc7dcd596-ffxwt   74s
```

Lee la columna `CPU(MILLICORES)`. Este solo actor toma los 1000 millicores de su worker. El límite de actores 1000 en la columna `ACTORS` no es el límite que aprieta. Lo es la CPU. Así que el pool de demo de tres workers ejecuta tres actores contador al mismo tiempo, y un cuarto debe esperar. [La sección 4.5](#s-sizing-a-pool) dimensiona un pool desde estas columnas.

## Suspéndelo tú mismo

Deja de enviar peticiones y observa al actor. Se queda en `ACTOR_STATE_RUNNING`. Substrate no lo suspende.

**Medimos** esto en un guest de servidor x86 con 24 vCPU y 47 GB, en un solo run. Durante 900 s no enviamos ninguna petición y leímos el estado cada 15 s. Las 60 muestras fueron `ACTOR_STATE_RUNNING`. La siguiente petición tomó 0.080 s y devolvió count 6.

Para liberar el worker, suspende el actor:

```bash
kubectl ate suspend actor my-counter-1 -a ate-demo-counter
```

**Medimos** el suspend en el mismo guest, una vez. El comando devolvió en 0.40 s, y el estado era `ACTOR_STATE_SUSPENDED`. La siguiente petición a través del proxy tomó 0.36 s y devolvió el siguiente conteo, así que la memoria volvió.

Este suspend por defecto es asíncrono. El snapshot nuevo está en el nodo y aún no está en el object store. [La sección 3.3](#s-suspendactor-and-resumeactor) explica los dos modos, y [la sección 3.5](#s-crashed-and-revertactor) muestra qué pierdes cuando la copia del nodo desaparece.

## El proxy depende del Kubernetes API server

El proxy alcanza al router a través de un port-forward de Kubernetes. Cada byte pasa por kube-apiserver. Un cliente dentro del cluster no necesita ese salto. [La Figura 2.3](#fig-2-3) pone los dos caminos uno junto al otro.

```figure
id: fig-2-3
kind: comparison
title: dos caminos a un actor mientras kube-apiserver está caído
claim: Con kube-apiserver caído durante 86 s el proxy no sirvió ninguna petición, y un pod que llamaba al router sirvió todas.
caption: La columna A es kubectl ate proxy en la máquina del operador. La columna B es un pod en el cluster con un certificado de cliente. Ambos enviaron una petición cada segundo al mismo actor en ejecución. De capture/lab/summary/dependency-loss-x86.json.
```

**Medimos** ambos caminos en un guest de servidor x86 con 16 vCPU y 23 GB, en un solo run con una petición cada segundo. Quitamos kube-apiserver durante 86 s. A través del proxy, 0 de 81 peticiones en ese tiempo fueron servidas, y cada una chocó con el límite de 9 s del cliente. Desde el pod, 86 de 86 fueron servidas. El proxy siguió fallando durante 21 s después de que kube-apiserver estuvo listo de nuevo.

```listing
title: la caída de kube-apiserver en nuestro análisis
source: capture/lab/E-dependency-loss/20-analysis.txt
lang: text
note: El bloque de la tercera caída. Los conteos empiezan 10 s antes de la caída y terminan 90 s después.
---
== T3 kube-apiserver: down at +0 s, restore action at +86 s, dependency ready at +91 s
  proxy/running (VM, kubectl ate proxy)
     codes from -10 s: 200x9 000x105 200x59
     first failure at +0 s, last failure at +112 s (= +26 s from restore action, +21 s from dependency ready); failed 105 of 173
     failure latency p50 9.00 s max 9.00 s
     105x code=000 body=''
  incluster/running (pod, mTLS to router)
     codes from -10 s: 200x186
     no failures
```

Así que no juzgues la salud de Substrate con el proxy, y no pongas el proxy entre un producto y sus actores. El proxy te habla de tu camino al cluster. Un pod que llama al router te habla de Substrate.

## Qué necesita un cliente real

Un cliente real es un pod. Necesita tres cosas, y el pod que usamos para la prueba muestra todas.

```listing
title: el pod que llamaba al router
source: capture/lab/E-dependency-loss/prober.yaml
lang: yaml
note: El contenedor y los volume mounts están recortados.
---
kind: Pod
…
metadata: {name: e-prober, namespace: ate-system, labels: {app: e-prober}}
…
  serviceAccountName: atenet-client
…
      - podCertificate: {credentialBundlePath: credential-bundle.pem, keyType: ECDSAP256, signerName: podidentity.podcert.ate.dev/identity}
…
      - clusterTrustBundle: {labelSelector: {matchLabels: {podcert.ate.dev/canarying: live}}, path: trust-bundle.pem, signerName: servicedns.podcert.ate.dev/identity}
```

1. **Una identidad permitida.** El pod corre como la ServiceAccount `atenet-client` en `ate-system`. Esa es la identidad en `--ingress-allowed-spiffe-ids`. La instalación no crea esta ServiceAccount, así que la creamos nosotros.
2. **Un certificado de cliente.** El volumen `podCertificate` le pide a Kubernetes un certificado con esa identidad. El volumen `clusterTrustBundle` sostiene la CA que verifica el router.
3. **El header destino.** Cada petición nombra su actor en el header `ate-target-actor`, como el atespace, una barra, y el nombre del actor.

La petición de ese pod era este comando:

```bash
curl --cacert /run/ca/trust-bundle.pem \
  --cert /run/id/credential-bundle.pem --key /run/id/credential-bundle.pem \
  -X POST -H 'ate-target-actor: lab-e/e-run' \
  https://atenet-router.ate-system.svc:443/
```

Cualquier cliente listado puede alcanzar cualquier actor a través del router {{docs}}. La lista de permitidos dice quién puede entrar. No dice qué actor puede llamar cada cliente. [La sección 5.1](#s-client-authentication) y [la sección 6.1](#s-the-router-and-ingress) cubren la identidad y el router.

```takeaways
- Crea actores con libertad, porque un actor nuevo no usa ningún worker.
- Lee la columna de CPU de kubectl ate get workers para ver cuántos actores puede ejecutar un worker.
- Suspende un actor tú mismo cuando su trabajo termine.
- Usa kubectl ate proxy solo en tu propia máquina.
- Prueba la salud de Substrate desde un pod que llame a atenet-router con un certificado de cliente.
```

Sources: capture/lab/summary/failures-x86.json, capture/lab/summary/dependency-loss-x86.json, capture/lab/A-quickstart/50-create-actor.log, capture/lab/B-lifecycle/01-proxy.log, capture/lab/B-lifecycle/10-trace.tsv, capture/lab/B-lifecycle/13-workers.txt, capture/lab/B-lifecycle/20-trace-ops.tsv, capture/lab/E-dependency-loss/20-analysis.txt, capture/lab/E-dependency-loss/10-timeline.tsv, capture/lab/E-dependency-loss/12-probe-proxy.tsv, capture/lab/E-dependency-loss/12-probe-incluster.tsv, capture/lab/E-dependency-loss/prober.yaml, capture/lab/E-dependency-loss/loop.sh, capture/lab/E-dependency-loss/00-setup.log, capture/lab/_scripts/b1-lifecycle-idle.sh; docs/reference/kubectl-ate.md, docs/reference/api-guide.md, cmd/ate-setup/commands.md, and cmd/kubectl-ate/internal/cmd/proxy.go at v1.0.0.