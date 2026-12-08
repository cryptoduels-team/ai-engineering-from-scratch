# agentgateway con Substrate

> agentgateway puede ser el dataplane de Substrate, el de la distribución de kagent, o un gateway detrás de una regla de egress, y solo el tercero elige modelos y herramientas.

Un compañero te dice que todo el tráfico de agentes pasa por agentgateway, así que puedes limitar qué modelos llama un agente. La primera mitad es cierta en algunos clusters. La segunda mitad depende de dónde está agentgateway en la ruta. Puede estar en tres lugares, y cada lugar decide cosas diferentes.

Al terminar esta sección puedes nombrar el lugar que tiene agentgateway en un cluster. También puedes decir qué puede expresar la política de egress de Substrate, y cuándo necesitas un segundo gateway detrás de ella.

```figure
id: fig-7-2
kind: flow
title: tres lugares para agentgateway
claim: En los lugares A y B agentgateway aplica la política de Substrate, y solo en el lugar C lee tráfico de modelos y herramientas.
caption: Cada fila es una ruta de petición, leída de izquierda a derecha. Las cajas índigo son el dataplane de Substrate. La línea en negrita bajo una fila dice qué decide agentgateway en ese lugar. La caja punteada es un gateway que despliegas tú. De capture/lab/G-dataplane, capture/lab/K-kagent, capture/lab/summary/network-x86.json, y el código de agentgateway en v1.7.0.
```

| Lugar | Quién lo instala | Qué decide | Qué ejecutamos |
|---|---|---|---|
| A. El dataplane de Substrate | tú, con un flag de `ate-setup` | identidad de ingress, la política de egress, inyección de credenciales | la comparación completa con Envoy |
| B. El dataplane en la distribución de kagent | el instalador de kagent | lo mismo que A | 98 turnos de kagent a través de él |
| C. Un gateway de modelo o MCP detrás de egress | tú, como tu propia carga de trabajo | modelos, herramientas, presupuestos | un gateway de modelo con dos modelos mock, por TLS, en ambos dataplanes |

## Lugar A: el dataplane de Substrate

Substrate tiene dos proxies en cada ruta de petición: `atenet-router` para ingress y `atenet-egress` para egress. El binario proxy en ambos es Envoy por defecto. Pasa `--atenet-dataplane=agentgateway` a `ate-setup`, y ambos ejecutan agentgateway {{code}}.

Cambiamos un cluster en ejecución de Envoy a agentgateway con ese flag. El comando tomó 32 s y terminó con código de salida 0. No necesitábamos un cluster nuevo.

**Medimos** ambos dataplanes en un guest de servidor x86 con 16 vCPU y 23 GB, una muestra de cada uno en reposo. El router y el gateway de egress usaron unos 38 MB en 2 contenedores con agentgateway. Usaron unos 91 MB en 5 contenedores con Envoy.

Nuestro veredicto corto tiene cuatro partes.

- **Más ligero.** Dos contenedores hacen el trabajo de cinco, con menos de la mitad de la memoria inactiva.
- **Los clientes de ingress se autentican.** Un cliente sin certificado recibió la TLS alert `certificate required`. Un cliente con una identidad permitida recibió 200.
- **La llave privada de la CA de interceptación está en el contenedor del dataplane.** Con Envoy, solo un sidecar guarda esa llave.
- **El gateway de egress registra en nivel debug.** Imprime los headers de cada petición. Una credencial inyectada nunca apareció en el log. Sí apareció un header personalizado que el actor mismo fijó, en texto claro.

Elige agentgateway cuando la memoria de cada nodo te importe. Antes de producción, baja el nivel de log, y decide si aceptas la llave en el contenedor proxy. [La elección de dataplane](#s-the-dataplane-choice) tiene la comparación completa, fila por fila.

El nivel de log es una variable en el Deployment de egress, y el instalador lo fija a `debug`.

```bash
kubectl -n ate-system set env deploy/atenet-egress RUST_LOG=info
```

**Medimos** 100 peticiones desde un actor en cada nivel, en un segundo guest de servidor x86 (16 vCPU, 23 GB), en un run. Cada petición tenía un header personalizado y un header `Authorization` con valores de prueba. En `debug` el gateway escribió 4,380 líneas y 1,590,006 bytes, y 200 líneas llevaban el valor del header personalizado. En `info` escribió 100 líneas y 46,300 bytes, y ninguna línea llevaba un valor de header. En `warn` no escribió nada. Las 300 peticiones devolvieron 200.

El cambio no dura. Después de la siguiente corrida de `ate-setup deploy ate-system`, el Deployment tuvo `RUST_LOG=debug` de nuevo. Fíjalo después de cada corrida del instalador, o en la herramienta que aplica tus manifests.

## Lugar B: el dataplane dentro de la distribución de kagent

kagent instala su propia distribución de Substrate, como muestra [kagent 1.0 en Substrate](#s-kagent-on-substrate). En esa distribución agentgateway fue el único dataplane que vimos. Nuestro cluster ejecutó agentgateway v1.7.0 en `atenet-router` y en `atenet-egress` {{run}}. Los valores que el instalador de kagent pasa a los charts de Substrate no nombran ningún dataplane {{kagent}}. Los charts en sí no están en el repositorio de kagent, así que no pudimos revisarlos para ver una opción Envoy.

Un costo de este dataplane es específico de las credenciales. El gateway, agentgateway v1.7.0, guarda cada credencial obtenida por 300 segundos. Así que un Secret rotado puede tardar hasta 5 minutos en llegar a las peticiones {{agentgateway}}. Con Envoy y el provider incluido, la siguiente petición recibe el nuevo valor.

**Medimos** esto en el lugar A, en un segundo guest de servidor x86 (16 vCPU, 23 GB), con tres cambios de un Secret en cada dataplane. En agentgateway el upstream vio el nuevo valor después de 280.5, 200.9, y 100.6 s. En Envoy tomó 1.0, 1.0, y 1.6 s. Ninguna petición falló en ninguno de los dos. El código es el mismo en el lugar B, así que planea esos mismos 5 minutos allí. [Inyección de credenciales](#s-credential-injection) tiene el run.

Vimos los mismos dos costos que en el lugar A. El gateway de egress corría con `RUST_LOG=debug`, y 3,376 de sus 4,199 líneas de log en 3 minutos eran líneas debug. La llave privada de la CA estaba montada en su contenedor.

También vimos la misma autenticación de ingress. Un pod simple sin certificado no podía llegar a un actor.

```listing
title: el router de la distribución de kagent rechaza un pod sin certificado
source: capture/lab/K-kagent/parallel/ingress-probe.txt
lang: text
note: La sonda corrió desde un pod en el namespace default. Tres líneas más de este namespace están recortadas.
---
from namespace default:
http://atenet-router.ate-system.svc:80/ code=000 curl_exit=7 Failed to connect to atenet-router.ate-system.svc port 80 after 3 ms: Could not connect to server
http://atenet-router.ate-system.svc:8081/ code=000 curl_exit=7 Failed to connect to atenet-router.ate-system.svc port 8081 after 2 ms: Could not connect to server
https://atenet-router.ate-system.svc:443/ code=000 curl_exit=56 OpenSSL SSL_read: OpenSSL/3.3.2: error:0A00045C:SSL routines::tlsv13 alert certificate required, errno 0
https://atenet-router.ate-system.svc:8444/ code=000 curl_exit=56 OpenSSL SSL_read: OpenSSL/3.3.2: error:0A00045C:SSL routines::tlsv13 alert certificate required, errno 0
…
```

Los puertos 80 y 8081 rechazaron la conexión. Los puertos 443 y 8444 pidieron un certificado de cliente. El actor Session se quedó en `ACTOR_STATE_SUSPENDED` a través de la sonda.

kagent mismo no tiene configuración de agentgateway. kagent escribe una política de egress para cada actor en la API de Substrate, y el dataplane aplica esa política. Así que el lugar B le da a kagent la misma política que el lugar A te da a ti, y no más.

## Lugar C: un gateway que llaman los actores

Leerás que una política puede decir qué modelos, herramientas, u otros agentes puede llamar un actor. En v1.0.0, la política de egress de Substrate no tiene campo para ninguno de ellos. Esta tabla es toda la política.

| La política de egress puede | La política de egress no puede |
|---|---|
| permitir un nombre de host, exacto o con una label wildcard | permitir o denegar un nombre de modelo |
| permitir un puerto en ese host | permitir o denegar una herramienta de un servidor MCP |
| elegir `http`, `https` con interceptación, o `tlsPassthrough` | fijar un presupuesto de tokens o un rate limit |
| reemplazar un header de petición con un valor de Secret o un Actor JWT | inspeccionar un prompt o una respuesta |

La configuración del gateway de egress muestra el mismo límite. Cada ruta tiene una política, `substrateEgress`, y un tipo de backend, `dynamic`. Un backend dynamic es el host que pidió el actor. El archivo no tiene backend de modelo ni ruta MCP.

```listing
title: la política de petición del gateway de egress agentgateway
source: capture/lab/G-dataplane/agentgateway/10-atenet-egress-agentgateway-substrate-config.yaml
lang: yaml
note: Los listeners arriba de esta ruta y los ajustes del credential provider abajo de ella están recortados.
---
…
        - backends:
          - dynamic: {}
            policies:
              backendTLS:
                root: /etc/ssl/certs/ca-certificates.crt
          policies:
            substrateEgress: &egressPolicy
…
```

agentgateway como producto puede hacer el resto. Su modo model gateway enruta peticiones a providers de modelo y aplica presupuestos, balanceo de carga, y failover. Su modo MCP gateway federiza herramientas desde servidores MCP {{agentgateway}}. Ningún modo está configurado en el dataplane de Substrate, ni en el lugar A ni en el lugar B.

Para usar esos modos, despliega un segundo agentgateway como tu propia carga de trabajo y ponlo detrás del gateway de egress:

1. Ejecuta agentgateway como model gateway o MCP gateway en el cluster.
2. Escribe una regla de egress que permita solo el host y el puerto de ese gateway.
3. Agrega un efecto `replaceHeaders` con un [Actor JWT](#s-actor-jwts) a esa regla, para que el gateway sepa qué actor llama.
4. Haz que el gateway verifique ese token contra el issuer de Substrate, y escribe ahí las reglas de modelo y herramienta.

El actor no puede entonces llegar directamente a ningún host de modelo, y el segundo gateway decide qué puede llamar cada actor.

### Lo que ejecutamos

Ejecutamos los primeros dos pasos de este diseño, con un gateway de modelo y sin modelo real. El gateway era agentgateway v1.7.0 como un Deployment normal en su propio namespace. Dos backends mock con una API compatible con OpenAI hacían de dos providers, y cada uno registraba lo que recibía. El gateway servía TLS con un certificado de una CA privada que hicimos con `openssl`.

```listing
title: la configuración del gateway de modelo
source: capture/lab/Q-network/i-model-gateway/gw-tls.yaml
lang: yaml
note: El archivo completo. Las dos variables de key llevan valores de prueba que inventamos.
---
config: {}
llm:
  port: 8443
  tls:
    cert: /tls/tls.crt
    key: /tls/tls.key
  models:
  - name: fast
    provider: openAI
    params:
      model: small-1
      hostOverride: mock-a.model-gw.svc.cluster.local:80
      apiKey: $KEY_A
  - name: smart
    provider: openAI
    params:
      model: big-1
      hostOverride: mock-b.model-gw.svc.cluster.local:80
      apiKey: $KEY_B
```

El actor tenía una regla `https` para el host del gateway. La regla reemplazaba el header `X-Lab` con el valor de un Kubernetes Secret. El actor envió un placeholder en ese header y en `Authorization`, y pidió el modelo `fast`.

```listing
title: una petición del actor a través de egress al gateway de modelo
source: capture/lab/Q-network/i-model-gateway/20-results-agentgateway-private-ca-trusted.txt
lang: console
note: Una petición en el dataplane agentgateway, y la respuesta para un nombre de modelo que el gateway no conoce. Las peticiones entre medias están recortadas. Todos los valores son valores de prueba que inventamos.
---
$ curl -sS -m 15 --cacert /run/ate/egress-trust-bundle/trust-bundle.pem -w '\ncode=%{http_code} t=%{time_total} verify=%{ssl_verify_result}\n' -H 'content-type: application/json' -H 'Authorization: Bearer placeholder-from-actor' -H 'X-Lab: placeholder-from-actor' -d '{"model":"fast","messages":[{"role":"user","content":"hi"}]}' https://modelgw.model-gw.svc.cluster.local/v1/chat/completions
exit=0
{"model":"small-1","usage":{"prompt_tokens":1,"completion_tokens":1,"total_tokens":2},"choices":[{"message":{"content":"served_by=backend-a model=small-1 authorization=Bearer provider-key-for-backend-a x_lab=lab-gw-client-credential-1794488723","role":"assistant"},"index":0,"finish_reason":"stop"}],"id":"chatcmpl-lab","object":"chat.completion","created":1794488852}
code=200 t=0.744791 verify=0
…
{"error":{"message":"Model not found","type":"invalid_request_error","code":"model_not_found"}}
code=404
```

**Medimos** esta ruta en un segundo guest de servidor x86 (16 vCPU, 23 GB), una vez en cada dataplane. El backend `mock-a` recibió el modelo `small-1`, la key de provider del gateway, y el valor del Secret en `X-Lab`. Con `"model":"smart"`, el backend `mock-b` recibió `big-1` y la segunda key de provider. El placeholder del actor no llegó a ningún backend, en 0 líneas de log. Una petición por `"model":"other"` devolvió 404 con `model_not_found` desde el gateway de modelo.

Así que el gateway de modelo selecciona el modelo, y la política de egress no. Dos keys están en la ruta, y el actor envía ninguna. Nuestro backend mock imprimió ambas en su respuesta, así que el actor las leyó ahí. Un backend real no debe devolver una credencial.

El gateway de egress inyecta el header que identifica al llamador. El gateway de modelo reemplaza `Authorization` con su propia key de provider. Una credencial para el gateway de modelo mismo debe viajar por tanto en otro header. La autenticación de clientes en el gateway de modelo, con un Actor JWT, está planeada para la próxima edición.

**La CA privada falló al inicio.** Con la instalación por defecto, la petición a través de la regla `https` devolvió 503 en ambos dataplanes. El gateway de egress verifica el certificado upstream contra las raíces del sistema de su propio contenedor, y no conocía nuestra CA. [La interceptación TLS](#s-tls-interception) tiene los dos textos de error y el parche que lo arregló. El parche se pierde cuando el instalador corre de nuevo.

**Medimos** la latencia en el mismo guest (16 vCPU, 23 GB), como medianas de n=30 o n=10. La petición tenía 60 bytes, y la respuesta tenía unos 250 bytes.

| Ruta | Una conexión nueva por cada petición | Una conexión reusada |
|---|---|---|
| Un pod simple a un backend mock, sin egress | 4.2 a 4.4 ms | no medido |
| Un pod simple a través del gateway de modelo TLS | 14.7 a 14.9 ms | no medido |
| El actor a través de egress a un backend mock, regla `http` | 22.8 a 27.5 ms | 9.2 ms en agentgateway, 4.4 ms en Envoy |
| El actor a través de egress, regla `https`, al gateway de modelo TLS | 618 y 690 ms en agentgateway, 614 ms en Envoy | 10.0 ms en agentgateway, 11.9 ms en Envoy |

La última fila es la que hay que diseñar. Cada conexión nueva bajo una regla `https` costó unos 0.6 s en ambos dataplanes. Casi todo fue el handshake TLS con el endpoint de interceptación: 606 de 618 ms en agentgateway, y 600 de 614 ms en Envoy. Sobre una conexión reusada la misma petición tomó 10 a 12 ms. Un agente que abre una conexión HTTPS nueva por cada llamada de modelo paga 0.6 s cada vez. Mantén un cliente con pool de conexiones por la vida del actor.

Un segundo cluster ejecutó pruebas de nodo en el mismo guest al mismo tiempo, así que lee una diferencia de unos pocos milisegundos como ruido. Aún no encontramos adónde va la 0.6 s dentro del handshake. Esa búsqueda, un host de modelo real, una respuesta en streaming, y un gateway MCP están planeados para la próxima edición.

Tres límites del gateway de egress aplican a este diseño, y una sección prueba cada uno:

- El gateway reemplaza un header solo cuando la petición ya tiene ese header. Una petición sin header `authorization` pasó sin cambio. [Inyección de credenciales](#s-credential-injection) tiene ese run.
- Un upgrade de WebSocket devolvió 403, así que el gateway detrás de egress debe usar peticiones HTTP simples o respuestas HTTP en streaming. [EgressPolicy y default deny](#s-egresspolicy-and-default-deny) tiene ese run.
- Una regla removida no cierra una respuesta que está en streaming ni una conexión pass-through. Una conexión HTTP reusada se rechaza en su siguiente petición. [La elección de dataplane](#s-the-dataplane-choice) tiene esos runs.

```takeaways
- Encuentra el lugar de agentgateway en tu cluster antes de prometer una política.
- Usa la política de egress para hosts, puertos, modo TLS, y un header de credencial.
- Despliega un segundo gateway detrás de una regla de egress para seleccionar modelos y herramientas.
- Fija `RUST_LOG=info` en `atenet-egress` antes de producción, y de nuevo tras cada corrida del instalador.
- Reusa una conexión HTTPS para llamadas de modelo, porque cada conexión interceptada nueva costó 0.6 s.
- Agrega tu CA privada al archivo de raíces del contenedor de egress antes de llamar a un gateway privado.
- Lee la sección 6.6 antes de cambiar el dataplane de un cluster en ejecución.
```

Sources: capture/lab/G-dataplane/01-switch-in-place/11-timing.txt, capture/lab/G-dataplane/agentgateway/13-crictl-stats-atenet.txt, capture/lab/G-dataplane/envoy/13-crictl-stats-atenet.txt, capture/lab/G-dataplane/agentgateway/ingress-auth/10-results.txt, capture/lab/G-dataplane/agentgateway/04-volumes-atenet-egress.json, capture/lab/G-dataplane/agentgateway/10-atenet-egress-agentgateway-substrate-config.yaml, capture/lab/F-egress/agentgateway/20-results.txt, capture/lab/F-egress/agentgateway/50-custom-header.txt, capture/lab/F-egress/envoy/20-results.txt, capture/lab/K-kagent/inventory/images.tsv, capture/lab/K-kagent/inventory/deploy-atenet-egress.yaml, capture/lab/K-kagent/parallel/ingress-probe.txt, capture/lab/K-kagent/session1/egress-policy-actor.yaml, capture/lab/K-kagent/session1/mock.log, capture/lab/Q-network/i-model-gateway/gw-tls.yaml, capture/lab/Q-network/i-model-gateway/Pgw.yaml, capture/lab/Q-network/i-model-gateway/20-results-agentgateway-private-ca-trusted.txt, capture/lab/Q-network/i-model-gateway/20-results-envoy-private-ca-trusted.txt, capture/lab/Q-network/i-model-gateway/23-mock-a-received-agentgateway-private-ca-trusted.log, capture/lab/Q-network/i-model-gateway/24-marker-counts-agentgateway-private-ca-trusted.txt, capture/lab/Q-network/i-model-gateway/31-latency-agentgateway-private-ca-trusted.tsv, capture/lab/Q-network/i-model-gateway/31-latency-envoy-private-ca-trusted.tsv, capture/lab/Q-network/i-model-gateway/51-connection-cost-agentgateway.tsv, capture/lab/Q-network/i-model-gateway/51-connection-cost-envoy-private-ca-trusted.tsv, capture/lab/Q-network/j-log-level/10-volume.tsv, capture/lab/Q-network/00-dataplane-switch-to-agentgateway/17-after-rerun-rust-log-and-roots.json, capture/lab/Q-network/l-credential-rotation/agentgateway/20-rotations.tsv, capture/lab/Q-network/l-credential-rotation/envoy/20-rotations.tsv, capture/lab/summary/network-x86.json, capture/lab/summary/rotation-x86.json; Agent Substrate v1.0.0 source: cmd/atenet/internal/router/config.go, cmd/ate-setup/commands.md, manifests/ate-install/agentgateway; agentgateway v1.7.0 source: README.md, crates/agentgateway/src/http/substrate (README.md, egress.rs); kagent v1.0.0 Substrate distribution charts.