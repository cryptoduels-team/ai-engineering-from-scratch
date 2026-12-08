# La interceptación TLS y el trust bundle

> Una regla `https` hace que el gateway termine la sesión TLS con un certificado propio, así que el actor debe confiar en el bundle proyectado, y `tlsPassthrough` deja TLS intacto.

Tu agente llama a una API por HTTPS, y la política permite el host. La llamada falla con un error de certificado que no puedes reproducir desde tu laptop. El host está bien. El actor habló con `atenet-egress`, que respondió con un certificado de una CA privada, y el cliente dentro del actor no confía en esa CA.

Al terminar esta sección puedes elegir entre una regla `https` y una regla `tlsPassthrough` para un host. También puedes darle a un actor el trust bundle, y decir dónde vive la llave privada de la CA en cada dataplane.

## Dos tipos de regla, dos certificados

Los dos tipos de regla permiten TLS a un host. Difieren en quién sostiene la sesión.

Con una regla `https`, el gateway termina la sesión TLS del actor. Presenta un certificado que creó para el nombre pedido, lee cada petición, y aplica la política a cada una. Después abre su propia sesión TLS al host real y verifica ese host contra raíces públicas {{code}}.

Con una regla `tlsPassthrough`, el gateway lee solo el nombre del servidor en el handshake. Si una regla lista ese nombre y puerto, el gateway reenvía los bytes y nunca los descifra {{code}}.

Permitimos `example.com` con `https` y `example.org` con `tlsPassthrough`, e imprimimos el certificado que el actor recibió de cada uno.

```listing
title: el certificado de una regla https, dataplane Envoy
source: capture/lab/F-egress/envoy/20-results.txt
lang: text
note: Salida de openssl en el actor para example.com. El issuer es la CA de interceptación del cluster.
---
issuer=CN=U7ICLCR3N66DBMBSAQNS5JHTHI
subject=
notBefore=Nov 12 10:48:04 2026 GMT
notAfter=Nov 12 11:08:04 2026 GMT
X509v3 Subject Alternative Name: critical
DNS:example.com
```

```listing
title: el certificado de una regla tlsPassthrough
source: capture/lab/F-egress/envoy/20-results.txt
lang: text
note: Salida de openssl en el actor para example.org. Este es el certificado público del sitio.
---
issuer=C=US, O=SSL Corporation, CN=Cloudflare TLS Issuing ECC CA 3
subject=CN=example.org
notBefore=Sep 26 22:05:05 2026 GMT
notAfter=Dec 25 22:13:27 2026 GMT
```

```figure
id: fig-6-4
kind: comparison
title: quién sostiene la sesión TLS
claim: Con una regla https el actor sostiene una sesión con atenet-egress, y con una regla tlsPassthrough sostiene una sesión con el host real.
caption: Lee cada columna desde el actor hasta el host. Los nombres del issuer son los que openssl imprimió en el actor. De capture/lab/F-egress/envoy/20-results.txt y capture/lab/F-egress/agentgateway/40-supplement.txt.
```

| Pregunta | regla `https` | regla `tlsPassthrough` |
|---|---|---|
| Certificado que ve el actor | lo emite el gateway | el certificado real del host |
| Confianza que necesita el actor | el bundle proyectado | su almacén normal de raíces |
| Cuándo se comprueba la política | en cada petición | una vez, en el handshake |
| Inyección de credenciales | sí | no |
| El gateway puede leer la petición | sí, headers y cuerpo | no |
| Un cliente que fija el certificado del servidor | falla | funciona |

Nuestra regla: usa `https` para cada host que necesite una credencial, y para cada host donde quieras una decisión por cada petición. Usa `tlsPassthrough` para un cliente que fija certificados o trae su propio certificado de cliente. Conoce lo que sacrificas con él. El gateway decide una vez, y la conexión luego lleva lo que el actor envíe.

## Dale al actor el trust bundle

Sin el bundle, un cliente dentro del actor rechaza el certificado emitido. Con el bundle, la misma petición funciona.

```listing
title: un host https con el almacén por defecto y con el bundle, dataplane Envoy
source: capture/lab/F-egress/envoy/40-supplement.txt
lang: console
note: Dos comandos curl en el actor y sus resultados. El texto de ayuda que curl imprime después del error está recortado.
---
$ curl -sS -m 15 -o /dev/null -w 'code=%{http_code} verify=%{ssl_verify_result}\n' https://example.com/
exit=60
code=000 verify=20
…
stderr: curl: (60) SSL certificate problem: unable to get local issuer certificate
…
$ curl -sS -m 15 -o /dev/null -w 'code=%{http_code} verify=%{ssl_verify_result} http=%{http_version}\n' --cacert /run/ate/egress-trust-bundle/trust-bundle.pem https://example.com/
exit=0
code=200 verify=0 http=2
```

**Trust bundle:** un archivo que Substrate proyecta dentro del actor, con la CA de interceptación del cluster y un conjunto de raíces públicas. Lo pides en el ActorTemplate con un volumen `systemInfo`.

```listing
title: el volumen que proyecta el bundle
source: capture/lab/F-egress/envoy/shell-template.yaml
lang: yaml
note: El bloque volumes del ActorTemplate que usaron nuestros actores de prueba. El contenedor monta system-info en /run/ate.
---
volumes:
- name: system-info
  systemInfo:
    dataSources:
    - trustBundle:
        names:
        - egress-mitm.ate.dev
        - system-roots.ate.dev
        path: egress-trust-bundle/trust-bundle.pem
```

El primer nombre es la CA de interceptación. El segundo es el conjunto de raíces públicas, así que un archivo sirve a los hosts interceptados y a los hosts de pass-through. Nuestro bundle tenía 149 certificados en 222,672 bytes.

La mayoría de los clientes no leen esa ruta por sí solos. Poner `SSL_CERT_FILE` en esa ruta bastó para curl en nuestro run. Otros runtimes leen otras variables, como `REQUESTS_CA_BUNDLE` para requests de Python y `NODE_EXTRA_CA_CERTS` para Node.js {{docs}}. Ponlas en el `env` del template, no en el prompt del agente.

No copies el bundle dentro de la imagen del contenedor. La CA puede rotar, y el archivo proyectado sigue la rotación. Una copia en una imagen no {{docs}}.

## El certificado hoja difiere entre los dataplanes

Ambos dataplanes firman con la misma CA. Los certificados que emiten no se parecen.

| Campo del certificado emitido | dataplane Envoy | dataplane agentgateway |
|---|---|---|
| Sujeto | vacío | `CN=example.com` |
| Nombre alternativo del sujeto | `DNS:example.com`, marcado critical | `DNS:example.com` |
| Válido desde | 5 minutos antes de la petición | 1 enero 1975 |
| Válido hasta | 20 minutos después del inicio | 1 enero 4096 |
| Cadena que envía el gateway | solo la hoja | la hoja y la CA |
| Error de curl sin el bundle | `unable to get local issuer certificate` | `self-signed certificate in certificate chain` |

En Envoy un proceso aparte emite cada hoja con el flag `--leaf-cert-ttl=15m`, y fecha el inicio 5 minutos hacia el pasado. En agentgateway la hoja es válida por 2,121 años.

Para el cliente, ambos funcionan. Para ti, la diferencia cambia dos cosas. Primero, el texto de error por un bundle faltante difiere, así que busca ambas cadenas cuando depures. Segundo, no escribas una prueba que verifique un campo de la hoja. Un cambio de dataplane cambia cada fila de esa tabla.

Preferimos la vida corta de la hoja de Envoy. Una hoja que permanece válida por siglos deja a la CA como el único control. Si la llave de la CA se expone, rotar la CA es la única forma de detener un certificado falsificado.

## Dónde vive la llave privada de la CA

La CA de interceptación es el Secret `egress-mitm-ca-pool` en el namespace `ate-system`. Quien guarde su llave privada puede presentar un certificado confiable de cualquier host a cada actor que confíe en el bundle. Así que el lugar donde se monta esa llave importa más que cualquier campo de la hoja.

En el dataplane de Envoy, el pod `atenet-egress` tiene tres contenedores. La llave se monta en uno de ellos, `sdsmint`, que sirve un Unix socket y ningún puerto de red. Envoy le pide certificados por un Unix socket. El proceso que analiza el tráfico de los actores nunca guarda la llave.

```listing
title: el contenedor que guarda la llave, dataplane Envoy
source: capture/lab/G-dataplane/envoy/03-containers-atenet-egress.tsv
lang: text
note: El comando del contenedor sdsmint. La imagen y las otras columnas están recortadas.
---
sdsmint --uds-path=/var/run/sdsmint/sdsmint.sock --ca-pool-path=/run/ca-state/mitm-pool.json --leaf-cert-ttl=15m --log-level=info …
```

En el dataplane de agentgateway, el pod tiene un contenedor, y ese contenedor monta la llave.

```listing
title: la llave en la configuración de agentgateway
source: capture/lab/G-dataplane/agentgateway/10-atenet-egress-agentgateway-substrate-config.yaml
lang: yaml
note: Cuatro líneas del listener que intercepta TLS. El volumen egress-mitm viene del Secret egress-mitm-ca-pool.
---
tls:
  mode: dynamicCa
  cert: /run/egress-mitm/tls.crt
  key: /run/egress-mitm/tls.key
```

El mismo proceso acepta conexiones de cada actor, analiza sus peticiones, y guarda la llave de firma. En nuestra instalación ese contenedor tampoco tenía `securityContext`. El contenedor `envoy` suelta todas las capabilities y corre como un usuario que no es root.

No conocemos un ataque que lea la llave a través de agentgateway. Nuestro punto es el tamaño de la pérdida si uno aparece. En Envoy un bug de divulgación de memoria en el proxy expone tráfico. En agentgateway la misma clase de bug expone la CA. En cualquier dataplane, limita quién puede leer Secrets en `ate-system`, porque el Secret es el mismo.

## Qué certificados upstream confía el gateway

La interceptación tiene una segunda conexión TLS, del gateway al host real. El actor confía en el gateway por el bundle. El gateway debe confiar en el host por sí mismo. En ambos dataplanes lee las raíces de un archivo en su propio contenedor, `/etc/ssl/certs/ca-certificates.crt`. La configuración de agentgateway nombra ese archivo como `backendTLS.root`, y la configuración de Envoy lo nombra como `trusted_ca`. Substrate v1.0.0 no tiene flag ni ajuste documentado para una CA upstream más.

Así que un host con un certificado de una CA privada falla bajo una regla `https`. Levantamos un gateway en el cluster con ese certificado, y un actor lo llamó por una regla `https`.

**Medimos** esto una vez en cada dataplane, en un segundo guest de servidor x86 (16 vCPU, 23 GB), con 30 peticiones cada uno. Con la instalación por defecto, 0 de 30 peticiones tuvo éxito en cualquiera de los dos. En agentgateway el actor recibió 503 con el body `upstream connection failed`, y el gateway registró `invalid peer certificate: UnknownIssuer`. En Envoy el actor recibió 503 con `upstream connect error or disconnect/reset before headers. reset reason: remote connection failure`. El log de Envoy tenía `CERTIFICATE_VERIFY_FAILED`.

El arreglo que funcionó es un montaje sobre el archivo de raíces. Pusimos las raíces públicas y nuestra CA en un ConfigMap, 122 certificados en total, y lo montamos en el contenedor proxy de `atenet-egress`.

```listing
title: el parche que agrega una CA privada al gateway de egress
source: capture/lab/Q-network/i-model-gateway/43-trust-patch.json
lang: json
note: El parche JSON completo para el Deployment atenet-egress. El contenedor 0 es el contenedor proxy en ambos dataplanes.
---
[
  {"op": "add", "path": "/spec/template/spec/volumes/-", "value": {"name": "extra-roots", "configMap": {"name": "egress-extra-roots"}}},
  {"op": "add", "path": "/spec/template/spec/containers/0/volumeMounts/-", "value": {"name": "extra-roots", "mountPath": "/etc/ssl/certs/ca-certificates.crt", "subPath": "ca-certificates.crt"}}
]
```

Con el parche, las mismas peticiones devolvieron 200 en ambos dataplanes, 30 de 30. El parche está fuera del instalador, y no dura. Después de una corrida posterior de `ate-setup deploy ate-system`, el contenedor proxy no tenía ese montaje. Aplica el parche de nuevo después de cada corrida del instalador, y prueba una petición al host privado cada vez.

El actor nunca ve la CA privada. Ve una hoja para el nombre del host que emitió la CA de interceptación, y verifica esa hoja con el bundle proyectado.

## Cuánto cuesta una conexión interceptada nueva

**Medimos** el mismo host privado en el mismo guest (16 vCPU, 23 GB), con una petición de 60 bytes. Con una conexión nueva por cada petición, la mediana fue 618 ms en agentgateway y 614 ms en Envoy, con n=10 cada uno. El handshake TLS con el endpoint de interceptación tomó 606 y 600 ms de eso. Sobre una conexión reusada, la mediana fue 10.0 y 11.9 ms, con n=30 cada uno. Una regla `http` a un host del cluster costó 23 a 28 ms por conexión nueva.

Así que la interceptación es barata por cada petición y costosa por cada conexión, unos 0.6 s en ambos dataplanes. Un cliente que abre una conexión HTTPS por cada llamada la paga cada vez. Mantén las conexiones abiertas, o usa un cliente con pool. No encontramos qué paso dentro del handshake toma el tiempo. [agentgateway con Substrate](#s-agentgateway) tiene la tabla completa.

```takeaways
- Usa una regla `https` para un host que necesite una credencial o una comprobación por cada petición.
- Usa una regla `tlsPassthrough` para un cliente que fija certificados, y acepta una comprobación por cada conexión.
- Agrega el volumen de trust bundle `systemInfo` a cada ActorTemplate que tenga una regla `https`.
- Pon `SSL_CERT_FILE` y la variable de tu runtime en la ruta del bundle dentro del template.
- Nunca copies el bundle dentro de una imagen.
- Cuenta la ubicación de la llave de la CA cuando elijas un dataplane.
- Monta tu CA privada en el archivo de raíces de `atenet-egress`, y de nuevo tras cada corrida del instalador.
- Reusa conexiones HTTPS bajo una regla `https`, porque cada nueva costó unos 0.6 s.
```

Sources: capture/lab/F-egress/envoy/20-results.txt, capture/lab/F-egress/envoy/40-supplement.txt, capture/lab/F-egress/agentgateway/20-results.txt, capture/lab/F-egress/agentgateway/40-supplement.txt, capture/lab/F-egress/envoy/shell-template.yaml, capture/lab/F-egress/envoy/05-template.yaml, capture/lab/G-dataplane/envoy/03-containers-atenet-egress.tsv, capture/lab/G-dataplane/envoy/04-volumes-atenet-egress.json, capture/lab/G-dataplane/envoy/05-sec-res-atenet-egress.json, capture/lab/G-dataplane/agentgateway/03-containers-atenet-egress.tsv, capture/lab/G-dataplane/agentgateway/04-volumes-atenet-egress.json, capture/lab/G-dataplane/agentgateway/05-sec-res-atenet-egress.json, capture/lab/G-dataplane/agentgateway/10-atenet-egress-agentgateway-substrate-config.yaml, capture/lab/G-dataplane/envoy/10-atenet-egress.yaml, capture/lab/Q-network/i-model-gateway/40-egress-agentgateway-config.yaml, capture/lab/Q-network/i-model-gateway/41-egress-503-line.log, capture/lab/Q-network/i-model-gateway/44-envoy-egress-503.excerpt.log, capture/lab/Q-network/i-model-gateway/20-results-agentgateway.txt, capture/lab/Q-network/i-model-gateway/20-results-envoy.txt, capture/lab/Q-network/i-model-gateway/31-latency-agentgateway.tsv, capture/lab/Q-network/i-model-gateway/31-latency-envoy.tsv, capture/lab/Q-network/i-model-gateway/43-trust-patch.json, capture/lab/Q-network/i-model-gateway/43-trust-patch.log, capture/lab/Q-network/i-model-gateway/45-trust-patch-envoy.log, capture/lab/Q-network/i-model-gateway/31-latency-agentgateway-private-ca-trusted.tsv, capture/lab/Q-network/i-model-gateway/31-latency-envoy-private-ca-trusted.tsv, capture/lab/Q-network/i-model-gateway/51-connection-cost-agentgateway.tsv, capture/lab/Q-network/i-model-gateway/51-connection-cost-envoy-private-ca-trusted.tsv, capture/lab/Q-network/00-dataplane-switch-to-agentgateway/17-after-rerun-rust-log-and-roots.json, capture/lab/Q-network/00-dataplane-switch-to-envoy/15-egress-mounts-after-switch.json, capture/lab/summary/network-x86.json, manifests/ate-install/atenet-egress.yaml, manifests/ate-install/components/agentgateway-egress/kustomization.yaml, api/ateapi/v1/ateapi.proto, docs/guides/egress-trust-bundle.md and docs/guides/network-egress.md at v1.0.0.