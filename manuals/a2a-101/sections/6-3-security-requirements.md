# Requisitos de seguridad

> Las secciones 13 y 14 listan qué debe y qué debería revisar un servidor y un cliente, y la mayoría de esas revisiones recaen sobre datos que envió otro agente.

El planner lee `review.json` de `code-reviewer` y los chunks de `test-log.txt` de `test-runner`, registra un webhook en `localhost:41250`, y envía un bearer token a `deployer`. Cada paso cruza una frontera entre dos partes, y ningún campo de A2A marca lo que la cruza como seguro. Las secciones 13 y 14 de la especificación dicen qué debe revisar cada lado en esas fronteras.

Al terminar esta sección puedes nombrar la regla que aplica en cada frontera, y decir si el kit y los SDK la cumplen. [La figura](#fig-trust-boundaries) mapea seis fronteras en el kit, con la revisión de cada una.

```figure
id: fig-trust-boundaries
kind: layers
title: fronteras de confianza en el kit, con una amenaza y una revisión en cada una
claim: Los datos cruzan seis fronteras en el sistema del kit, y cada una necesita su propia revisión, porque A2A no etiqueta como seguro nada de lo que lleva.
caption: Lee cada fila de izquierda a derecha: dónde cruzan los datos, qué puede salir mal, y la revisión que pide la especificación. Las filas aparecen en el orden en que las encuentra el planner. Las revisiones violetas pertenecen al planner y las azules al agente remoto. From capture/out/15-push.http, 06-input-required.http, 11-errors.http, and 17-signed-card.txt.
```

## Los requisitos, y quién los cumple

La tabla lista cada regla de §13 y §14 que liga a un servidor o a un cliente con un MUST o un SHOULD. La columna del kit dice dónde el kit cumple la regla o no. La columna de los SDK da la comparación de los seis SDK oficiales donde se hizo, con un enlace a la seccióndueña del detalle.

| Regla | El kit | Los SDK |
|---|---|---|
| Un servidor debe revisar la autorización en cada petición de operación A2A {{spec §13.1}} | ninguno por llamante: el deployer necesita un token compartido, y los otros dos agentes aceptan a cualquiera | ninguno incluye autenticación, y el acotado por dueño difiere, como tabela [esquemas de seguridad](#s-security-schemes-and-in-task-authorization) |
| `GetExtendedAgentCard` debe exigir autenticación {{spec §13.3}} | el deployer revisa su bearer token antes de cada método | ninguno en los handlers core, como tabela [cards extendidas](#s-extended-cards-and-signatures) |
| Un agente debe poner credenciales de autenticación en sus peticiones de webhook {{spec §13.2}} | `Authorization: Bearer hook_secret_91d2` en cada POST | cada SDK que hace push. a2a-go y a2a-rs envían solo los esquemas `Bearer` y `Basic` {{sdk-go a2asrv/push/sender.go at v2.6.0}} {{sdk-rust a2a-server/src/push/sender.rs at a2a-server-lf-v0.5.1}}, y a2a-dotnet no tiene sender {{sdk-dotnet src/A2A/Server/A2AServer.cs at v1.0.0-preview2}} |
| Un agente debería validar las URLs de webhook contra SSRF {{spec §13.2}} | acepta `http://localhost:41250/a2a-events`, porque todos los procesos corren en una máquina | a2a-go, a2a-rs, y a2a-java rechazan hosts privados por defecto {{sdk-java server-common/src/main/resources/META-INF/a2a-defaults.properties at v1.4.0.Final}}. a2a-python tiene un validador opt-in {{sdk src/a2a/utils/push_url_validator.py}}, y las notas registran ninguna revisión en a2a-js |
| Un agente debería fijar timeouts razonables en sus peticiones de webhook y debería reintentar {{spec §13.2}} | 10 s, y sin reintento | 5 s en a2a-js, 30 s en a2a-go y a2a-rs, el default del cliente HTTP en a2a-python y a2a-java, y ninguno reintenta |
| Un cliente debe revisar cada webhook con las credenciales que dio {{spec §13.2}} | el receptor del planner registra los headers y no revisa nada | sin comparar, y [notificaciones push](#s-push-notification-configs) lista los deberes del receptor |
| Un cliente debería usar un token único con un solo propósito para cada configuración de notificación push {{spec §13.2}} | un token por ejecución, y una lectura lo devuelve en claro | el SDK de referencia también devuelve las credenciales almacenadas en claro, como muestra [notificaciones push](#s-push-notification-configs) |
| Un agente debe validar cada parámetro de entrada antes de procesar una petición. Debería revisar los content types de archivo y rechazar media types que no espera {{spec §13.4}} | un campo que falte responde `-32602` con un detalle `BadRequest`, y `code-reviewer` rechaza un part `url` con `image/png` | la revisión de media type del SDK de referencia está apagada por defecto, como lista el README del kit |
| Una implementación debe sanitizar el contenido de usuarios contra ataques de inyección {{spec §14.1.1}} | el planner decide solo sobre campos de datos tipados | sin comparar |
| Las referencias a archivos en mensajes A2A deben validarse contra server-side request forgery (SSRF) {{spec §14.1.1}} | `code-reviewer` no trae ninguna URL | sin comparar |
| Los logs no deben guardar credenciales ni datos personales, salvo que sean necesarios y estén protegidos {{spec §13.4}} | los archivos de captura guardan `dpl_test_7c1e4b` y `hook_secret_91d2`, que son valores de prueba | sin comparar |
| Una implementación debería servir la Agent Card sobre HTTPS, y un cliente debería verificar firmas cuando la card las tenga {{spec §14.3}} | el planner trae cards por HTTP simple y no verifica nada, y `17-signed-card.txt` muestra la revisión | sin comparar, y [cards extendidas y firmas](#s-extended-cards-and-signatures) cubre la verificación |
| Un agente debería limitar la tasa de cada operación y debería registrar eventos de seguridad {{spec §13.4}} | ninguno | sin comparar |

Tres de esas reglas merecen más que una fila, porque los datos que custodian llegan en cada tarea.

## El texto son datos, aunque se lea como una orden

**Inyección de prompt:** texto que llega como dato y que un modelo del lado receptor sigue como instrucción. Ningún campo de un part dice hasta dónde confiar en su contenido {{proto Part}}, y `review.json` se construyó a partir de un diff que escribieron otras personas.

```rule
label: la entrada se revisa antes de leerse
source: spec §14.1.1
---
El servidor debe validar el contenido contra el schema del protocolo A2A antes de procesarlo.
```

El planner del kit decide desde parts de datos. Lee `failed` de `summary.json` y `severity` de cada hallazgo en `review.json`, e ignora el texto libre que está al lado. Su único uso de texto remoto es una prueba de substring sobre la pregunta del revisor. Un planner construido sobre un modelo lee mucha más. Así que actúa solo sobre campos tipados que hayas revisado. Mantén los efectos secundarios detrás de una aprobación que controle una persona o una política, como hace el deployer.

## Las URLs apuntan las peticiones del propio receptor

**Server-side request forgery (SSRF):** un servidor envía una petición a una dirección que escogió un llamante externo, como un servicio interno. Un part `url` la invita, y también una URL de webhook, que el agente llama por cada evento posterior de la tarea.

El `code-reviewer` del kit rechaza un part `url` con media type `image/png`, porque sus input modes no lo listan, y no trae nada. Para webhooks, la especificación pide a los agentes rechazar los rangos privados `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, y `192.168.0.0/16` {{spec §13.2}}.

También rechazan localhost y direcciones link-local {{spec §13.2}}. El kit acepta `http://localhost:41250/a2a-events` solo porque todos los procesos corren en una máquina. El validador del SDK de referencia rechaza hosts que resuelvan a direcciones loopback, privadas, link-local, reservadas, multicast, o no especificadas {{sdk src/a2a/utils/push_url_validator.py}}. Corre solo cuando el host lo activa. [Notificaciones push](#s-push-notification-configs) cubre las revisiones del receptor.

## Registros que sobreviven a la tarea

Una lectura de una configuración almacenada devuelve su secreto en claro:

```listing
title: la configuración leída de vuelta con su secreto en claro
source: capture/out/15-push.http
lang: json
note: La respuesta de ListTaskPushNotificationConfigs, recortada a una configuración.
---
    "configs": [
      {
        "id": "92c697ef-4abc-4e86-82ba-dc6bce4077af",
        "taskId": "d7d3dceb-7333-4676-90ce-36542116a45c",
        "url": "http://localhost:41250/a2a-events",
        "token": "planner-run-0006",
        "authentication": {
          "scheme": "Bearer",
          "credentials": "hook_secret_91d2"
```

Esas lecturas necesitan la revisión de acceso de la tarea misma {{spec §13.1}}, y [esquemas de seguridad](#s-security-schemes-and-in-task-authorization) cubre ese alcance. Los archivos de captura guardan `dpl_test_7c1e4b` y `hook_secret_91d2` en claro, lo cual es seguro solo porque son valores de prueba. El part `refunds.diff` se queda en el `history` de la tarea de revisión. La información sensible en el historial de tareas y artifacts debe protegerse como requieran las reglas de protección de datos {{spec §14.1.1}}. Fija un periodo de retención para todo ello, como recomienda §13.4 {{spec §13.4}}.

```takeaways
- Decide solo sobre campos tipados de parts de datos que hayas validado.
- Rechaza URLs de webhook y de archivo que resuelvan a direcciones loopback, privadas, o link-local.
- Revisa el valor de `Authorization` y el id de tarea en cada notificación.
- Mantén las credenciales fuera de los logs y fuera de registros que otros llamantes puedan leer.
```

Sources: spec §13.1, §13.2, §13.3, §13.4, §14.1.1, §14.3 (research/sources/specification.md); proto Part (research/sources/a2a.proto); sdk src/a2a/utils/push_url_validator.py at a2a-python 1.2.2; sdk-go a2asrv/push/sender.go at v2.6.0; sdk-rust a2a-server/src/push/sender.rs at a2a-server-lf-v0.5.1; sdk-java server-common/src/main/resources/META-INF/a2a-defaults.properties at v1.4.0.Final; sdk-dotnet src/A2A/Server/A2AServer.cs at v1.0.0-preview2; capture/out/06-input-required.http, 11-errors.http, 15-push.http, 17-signed-card.txt; capture/planner.py, capture/a2a_ref.py, capture/README.md