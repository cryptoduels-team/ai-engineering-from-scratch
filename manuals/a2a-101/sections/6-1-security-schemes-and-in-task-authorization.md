# Esquemas de seguridad y autorización dentro de la tarea

> La card declara qué credenciales acepta un agente, HTTP las revisa en cada petición, y una tarea en curso aun puede detenerse para pedir una aprobación.

La última delegación del planner va a `deployer`, el único agente del kit que custodia su endpoint. Una petición sin token recibe HTTP 401 antes de que corra ningún método A2A. Una petición con el token inicia un deploy que se detiene de nuevo, en `TASK_STATE_AUTH_REQUIRED`, hasta que un operador lo apruebe.

[La figura](#fig-credential-path) sigue esa credencial desde la card hasta la aprobación. Al terminar esta sección puedes leer los campos de seguridad de una card, enviar lo que pidan, y acotar tareas a su dueño.

```figure
id: fig-credential-path
kind: flow
title: una credencial, de la card a una aprobación dentro de la tarea
claim: La card nombra el esquema, HTTP rechaza una petición sin el token antes de que A2A corra, y una tarea en curso aun puede detenerse por una aprobación.
caption: Lee de arriba abajo, en cinco pasos. Desde el paso 2, la caja izquierda es lo que envía el planner y la caja derecha es lo que responde deployer. Las cajas grises están fuera de A2A. El id de tarea se acorta a 8 caracteres. From capture/out/01-agent-cards.http, 18-extended-card.http, and 07-auth-required.http.
```

## Lo que declara la card

Solo la card del deployer lleva campos de seguridad, así que `test-runner` y `code-reviewer` aceptan cualquier llamante.

```listing
title: los campos de seguridad en la card del deployer
source: capture/out/01-agent-cards.http
lang: json
note: Recortado de la card del deployer. Los dos campos quedan entre capabilities y defaultInputModes.
---
  "securitySchemes": {
    "bearer": {
      "httpAuthSecurityScheme": {
        "description": "A token issued by the platform team.",
        "scheme": "Bearer"
      }
    }
  },
  "securityRequirements": [
    {
      "schemes": {
        "bearer": {
          "list": []
        }
      }
    }
  ],
```

**Esquema de seguridad:** una entrada en el mapa `securitySchemes` de la card. La clave, aquí `bearer`, es un nombre que escoge el agente. El valor guarda exactamente uno de cinco variante: `apiKeySecurityScheme`, `httpAuthSecurityScheme`, `oauth2SecurityScheme`, `openIdConnectSecurityScheme`, o `mtlsSecurityScheme` {{proto SecurityScheme}}.

**Requisito de seguridad:** una entrada en `securityRequirements`. Su mapa `schemes` nombra esquemas de `securitySchemes`, y cada nombre mapea a "los scopes requeridos" {{proto SecurityRequirement}} en un `StringList` cuyo único campo es `list`. El deployer nombra `bearer` con un `list` vacío, así que el token solo basta.

La card de muestra de §8.5 todavía dice `security` donde el proto dice `securityRequirements` {{spec §8.5}} ([conflicto D6](#s-ref-sources)). La guía de migración llama eliminados a los flujos implícito y password {{docs whats-new-v1}}, mientras que el proto conserva ambos como deprecated {{proto OAuthFlows}} ([conflicto D11](#s-ref-sources)), así que no ofrezcas ninguno.

## Cómo viajan las credenciales

El cliente obtiene la credencial fuera de A2A y la envía en los headers o metadata del transporte en cada petición A2A {{spec §7.3}}. Ese header lleva un secreto, así que un despliegue a producción debe cifrar su tráfico: HTTPS para los bindings HTTP, y TLS para gRPC {{spec §7.1}}. La especificación recomienda TLS 1.3 o posterior {{spec §7.1}}, y la guía enterprise TLS 1.2 o posterior {{docs enterprise-ready}} ([conflicto D18](#s-ref-sources)).

Sin él, `deployer` responde HTTP 401 con un desafío `WWW-Authenticate` antes de que corra ningún método A2A, como muestra [cards extendidas y firmas](#s-extended-cards-and-signatures).

```rule
label: cada petición, revisada contra la card
source: spec §7.4
---
El servidor debe autenticar cada petición entrante con las credenciales que recibe y los requisitos de autenticación que declara.
```

## Alcance de autorización: una tarea que no puedes ver no existe

Cada implementación decide su propia lógica de autorización {{spec §7.5}}. La especificación fija cómo se ve una negativa: un servidor no debe revelar que existe un recurso cuando el cliente no tiene acceso a él {{spec §3.3.2}}. Así que la tarea de otro llamante recibe el mismo `TaskNotFoundError` que una tarea que nunca existió. La misma sección lista un caso para un error de autorización: el acceso a una tarea que creó otro usuario {{spec §3.3.2}}. Ese error confirmaría que la tarea existe ([conflicto D36](#s-ref-sources)). Responde con el error not-found.

La revisión corre primero: las revisiones de autorización deben ocurrir antes de cualquier consulta a base de datos u operación que podría filtrar información {{spec §13.1}}. `ListTasks` debe acotar sus resultados al llamante incluso cuando la petición no trae filtro {{spec §13.1}}. Los SDK discrepan sobre quién es el dueño:

| Implementación | Alcance del dueño | Tarea de otro llamante |
|---|---|---|
| Kit | ninguno, y el deployer necesita un bearer token compartido | devuelta |
| a2a-python 1.2.2 | almacenes de tareas claveados por el `user_name` del contexto de llamada, y todo llamante sin autenticar tiene el nombre vacío {{sdk src/a2a/server/owner_resolver.py}} {{sdk src/a2a/auth/user.py}} | `TaskNotFoundError` |
| a2a-js 1.3.0 | tenant y dueño en cada almacén, con `unknown` para un llamante anónimo {{sdk-js src/server/owner_resolver.ts at v1.3.0}} | `TaskNotFoundError` |
| a2a-java 1.4.0.Final | una interfaz `TaskAuthorizationProvider` sin implementación en la versión, y sin una toda operación de tarea falla cerrado {{sdk-java server-common/src/main/java/org/a2aproject/sdk/server/auth/TaskAuthorizationProvider.java at v1.4.0.Final}} | `TaskNotFoundError` |
| a2a-go 2.6.0 | el almacén en memoria registra el nombre de usuario de la llamada, y un nombre vacío hace que `ListTasks` falle con `ErrUnauthenticated` {{sdk-go a2asrv/taskstore/inmemory.go at v2.6.0}} | `ErrTaskNotFound` una vez fijado un nombre |
| a2a-dotnet 1.0.0-preview2 | ninguno, porque el almacén y el handler no llevan principal {{sdk-dotnet src/A2A/Server/ITaskStore.cs at v1.0.0-preview2}} | devuelta |
| a2a-rs a2a-server-lf-v0.5.1 | ninguno en los almacenes, y un `RequestAuthorizer` opt-in solo ve los headers y el id de tarea {{sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1}} | devuelta |

Sin un middleware de autenticación que rellene el usuario, toda tarea es visible para todo llamante.

## Autorización dentro de la tarea

**Autorización dentro de la tarea:** la petición de permiso de un agente a mitad de una tarea, mediante `TASK_STATE_AUTH_REQUIRED` {{spec §7.6}}, que [estados interrumpidos](#s-input-required-and-auth-required) sigue frame por frame. El `POST /approve/<task id>` del kit no revisa credenciales, así que quien descubra el id de tarea puede aprobar. Un canal de aprobación real autentica al operador y registra quién aprobó.

Un cliente que es a su vez un agente puede pasar la petición por una cadena de tareas en `TASK_STATE_AUTH_REQUIRED` {{spec §7.6.2}}. Una credencial in-band pasa entonces por cada agente de la cadena {{spec §7.6.3}}. Así que lígala al agente que la pidió, y solo ese agente puede usarla {{spec §7.6.3}}.

[PR #2081](https://github.com/a2aproject/A2A/pull/2081) añadió §7.6.4 a main el 2026-07-30, después de v1.0.1, y aún ninguna versión lo lleva. Dice que un agente no debe tratar el movimiento a `TASK_STATE_AUTH_REQUIRED` por su cuenta como permiso para ninguna operación {{spec-main §7.6.4}}. Una credencial obtenida allí no autoriza mensajes posteriores salvo que la implementación, el emisor, o una extensión lo digan {{spec-main §7.6.4}}. El kit clavea cada aprobación por id de tarea, así que una aprobación reanuda un deploy, y su revisión de bearer corre en cada petición posterior.

```takeaways
- Envía la credencial que nombra `securityRequirements` en un header HTTP en cada petición.
- Responde `TaskNotFoundError` por toda tarea que el llamante no pueda ver.
- Enruta cada aprobación en `TASK_STATE_AUTH_REQUIRED` por un canal que autentique al operador.
- Trata una aprobación como cubriendo una tarea, y revisa la autorización de nuevo en cada mensaje posterior.
```

Sources: spec §3.3.2, §7.1, §7.3, §7.4, §7.5, §7.6, §7.6.2, §7.6.3, §8.5, §13.1 (research/sources/specification.md); spec-main §7.6.4 (research/sources/specification-main.md, main 679ab3a, unreleased); proto SecurityScheme, SecurityRequirement, StringList, OAuthFlows (research/sources/a2a.proto); docs/topics/enterprise-ready.md and docs/whats-new-v1.md at v1.0.1; sdk src/a2a/server/owner_resolver.py, src/a2a/auth/user.py, src/a2a/server/tasks/inmemory_task_store.py at a2a-python 1.2.2; sdk-js src/server/owner_resolver.ts at v1.3.0; sdk-java server-common/src/main/java/org/a2aproject/sdk/server/auth/TaskAuthorizationProvider.java at v1.4.0.Final; sdk-go a2asrv/taskstore/inmemory.go at v2.6.0; sdk-dotnet src/A2A/Server/ITaskStore.cs at v1.0.0-preview2; sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1; a2aproject/A2A PR #2081 (unreleased, on main); capture/out/01-agent-cards.http, 07-auth-required.http, 18-extended-card.http; capture/planner.py, capture/a2a_ref.py, capture/README.md