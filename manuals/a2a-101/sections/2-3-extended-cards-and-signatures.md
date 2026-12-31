# Cards extendidas y firmas

> `GetExtendedAgentCard` devuelve una card más completa a quien llama autenticado, y `signatures` permite a cualquier llamante comprobar que una card es la que firmó su publicador.

El planner tiene un token bearer y lee la card pública de `deployer`. Esa card lleva una firma, y su flag `extendedAgentCard` dice que un llamante autenticado ve más.

Al terminar esta sección puedes obtener una card extendida, y firmar y verificar una card como prescribe la spec.

## GetExtendedAgentCard

**Card extendida:** la card más completa que un agente devuelve a un llamante autenticado mediante `GetExtendedAgentCard`. Lleva más detalles o skills que la card pública {{spec §3.1.11}}.

La llamada necesita credenciales. El cliente debe autenticar la petición con uno de los esquemas que la card pública declara en `AgentCard.securitySchemes` y `AgentCard.security` {{spec §3.1.11}}. Esa regla todavía nombra `security`, que 1.0 reemplazó con `securityRequirements` {{proto AgentCard}} ([conflicto D6](#s-ref-sources)). [PR #2046](https://github.com/a2aproject/A2A/pull/2046) arregló la muestra de §8.5 en main, y la prosa de §3.1.11 todavía dice `security`.

El apéndice A.2.2 llama al flag 0.3 `supportsExtendedAgentCard`, y la guía de migración dice `supportsAuthenticatedExtendedCard` {{spec §A.2.2}} {{docs whats-new-v1}} ([conflicto D40](#s-ref-sources)). Le da al flag nuevo el campo 5, y el proto usa el 4 {{spec §1.4}} {{proto AgentCapabilities}} ([conflicto D7](#s-ref-sources)).

[La figura](#fig-extended-card) muestra a `deployer` rechazando la llamada sin token, y luego devolviendo la card pública más una segunda skill, sin `signatures`.

```figure
id: fig-extended-card
kind: sequence
title: ganarse la card extendida
claim: La misma llamada `GetExtendedAgentCard` falla con HTTP 401 antes de que corra ningún método A2A, y devuelve una card con otra skill cuando hay token.
caption: El tiempo corre hacia abajo. Los pasos 1 y 2 provienen de las agent cards capturadas. Los pasos 3 y 4 son el intercambio 1 de la captura de card extendida, y los pasos 6 y 7 son el intercambio 2. El token viene del equipo de plataforma, fuera de A2A.
```

```listing
title: GetExtendedAgentCard con un token, y la skill que añade
source: capture/out/18-extended-card.http
lang: http
note: Intercambio 2, recortado al token y a la segunda skill. El resto de la card equivale a la card pública, sin sus signatures.
---
### 2 · GetExtendedAgentCard: with a token
…
Authorization: Bearer dpl_test_7c1e4b
…
HTTP/1.1 200 OK
…
      {
        "id": "rollback",
        "name": "Roll back a deploy",
        "description": "Return staging to the previous build. Shown only to authenticated callers.",
        "tags": [
          "deploy",
          "rollback"
        ]
      }
```

Un cliente debería usar la card extendida en lugar de su card pública en caché. Eso vale por el resto de la sesión autenticada, o hasta que cambie la `version` de la card {{spec §3.1.11}}. Dicha card no debería guardar información sensible que un atacante pueda usar tras una filtración {{spec §13.3}}. Un flag declarado sin card detrás responde `ExtendedAgentCardNotConfiguredError`, `-32007` {{spec §3.3.4}} {{spec §5.4}}.

Los SDK oficiales dejan la revisión de credenciales al host. La tabla dice quién recibe la card cuando el host no añade nada.

| SDK | Quién recibe la card extendida sin una revisión del host |
|---|---|
| Python 1.2.2 | Cualquier llamante. El hook `extended_card_modifier` recibe el contexto de la llamada y puede variar la card {{sdk src/a2a/server/request_handlers/default_request_handler_v2.py}}. |
| Go v2.6.0 | Cualquier llamante. Un `CallInterceptor` o el productor de la card pueden rechazar la llamada {{sdk-go a2asrv/handler.go at v2.6.0}}. |
| Java v1.4.0.Final | Cualquier llamante en los handlers del core, por diseño. Los servidores de referencia de Quarkus marcan la ruta `@Authenticated` {{sdk-java SECURITY.md at v1.4.0.Final}} {{sdk-java reference/jsonrpc/src/main/java/org/a2aproject/sdk/server/apps/quarkus/A2AServerRoutes.java at v1.4.0.Final}}. |
| JS v1.3.0 | Un usuario autenticado cuando la card es un objeto estático, y cualquiera más recibe la card pública sin error. Una función provider lo decide por sí misma {{sdk-js src/server/request_handler/default_request_handler.ts at v1.3.0}}. |
| .NET v1.0.0-preview2 | Nadie por defecto, porque el método lanza `ExtendedAgentCardNotConfiguredError`. Una aplicación lo sobrescribe y añade su propia revisión {{sdk-dotnet src/A2A/Server/A2AServer.cs at v1.0.0-preview2}}. |
| Rust a2a-server-lf-v0.5.1 | Cualquier llamante. Un resolver ve los headers de la petición y puede variar la card {{sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1}}. |

## Firmar una card

**Firma de card:** una entrada opcional en `signatures` que guarda una JSON Web Signature, según la define la RFC 7515, sobre la card {{spec §8.4}}.

Cada entrada guarda un header `protected` en base64url y una `signature` {{proto AgentCardSignature}}, y un verificador reconstruye los bytes firmados desde la card recibida bajo tres reglas {{spec §8.4.1}}:

1. **Presencia del campo.** Un campo marcado `REQUIRED` debe estar siempre presente, aunque su valor sea el default {{spec §8.4.1}}. Un campo con la keyword `optional` se queda cuando se fijó, y cualquier otro campo en su valor default se descarta.
2. **RFC 8785.** El JSON Canonicalization Scheme ordena las keys de los objetos, fija una forma para cada valor, y quita los espacios {{spec §8.4.1}}.
3. **Sin firmas.** El campo `signatures` debe quedar fuera del contenido firmado, porque una firma no puede cubrirse a sí misma {{spec §8.4.1}}.

El header protegido guarda `alg`, `typ` y `kid` {{spec §8.4.2}}, y la línea de `typ` dice SHOULD bajo un encabezado MUST ([conflicto D20](#s-ref-sources)). Un `jku` opcional apunta a un JSON Web Key Set con la clave pública {{spec §8.4.2}}.

Para firmar, une el header en base64url y el payload canónico con un punto. Luego firma esa entrada con la clave que nombra `kid` {{spec §8.4.2}}.

```listing
title: la card de deployer, canónica, firmada y verificada
source: capture/out/17-signed-card.txt
lang: text
note: El payload y la entrada de firma están recortados dentro de sus líneas. El paso 2 imprime el header con espacios, y los bytes codificados no tienen ninguno.
---
# 1. canonical payload (RFC 8785): the card without signatures, keys sorted, no spaces
{"capabilities":{"extendedAgentCard":true,"streaming":true},…"version":"1.4.1"}

# 2. protected header, decoded
{"alg": "HS256", "typ": "JOSE", "kid": "deployer-key-1"}

# 3. JWS signing input: BASE64URL(header) '.' BASE64URL(payload)
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpPU0UiLCJraWQiOiJkZXBsb3llci1rZXktMSJ9.eyJjYXBhYmlsaXRpZXMiOnsi…

# 4. the signature entry published in the card
{
  "protected": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpPU0UiLCJraWQiOiJkZXBsb3llci1rZXktMSJ9",
  "signature": "yPk834ji_dOVmxElhzV3yTYBT9NVp8Bx1j5K0LQmOww"
}

# 5. verify the published card: True
# 6. verify after changing the description to name production: False
```

El kit firma con `HS256`, como lista [el README del kit](manuals/a2a-101/capture/README.md). Las cards reales usan `ES256` o `RS256` {{spec §8.4.2}}, porque un verificador HMAC guarda la clave de firma.

## Verificar una card

La verificación tiene seis pasos MUST {{spec §8.4.3}}. Toman una firma, obtienen la clave pública por `kid` y `jku` o desde un almacén confiable, y la comparan contra el payload reconstruido.

Aplica la regla 1 cuando reconstruyas. Los pasos de firma y de verificación dicen ambos quitar las propiedades que tienen valores default {{spec §8.4.2}} {{spec §8.4.3}} ([conflicto D21](#s-ref-sources), abierto como [issue #2249](https://github.com/a2aproject/A2A/issues/2249)).

La revisión del kit pasa en la card publicada y falla en una copia cuya descripción nombra producción. Los bytes canónicos cambian. [La figura](#fig-card-signature) muestra ambas revisiones.

```figure
id: fig-card-signature
kind: flow
title: firmar y verificar la card de deployer
claim: La firma cubre los bytes RFC 8785 de la card sin `signatures`, y una edición a la descripción cambia esos bytes y la verificación falla.
caption: Lee la mitad superior de izquierda a derecha y hacia abajo, luego la mitad inferior de izquierda a derecha. Los pasos 5 y 6 son las últimas dos líneas de la captura de la card firmada. Los valores se acortan a 8 caracteres.
```

Un cliente debería verificar al menos una firma antes de confiar en una Agent Card {{spec §8.4.3}}, y nunca con una clave expirada o revocada. Dale a tu verificador una lista explícita de algoritmos permitidos, como hace el SDK de referencia, para prevenir la confusión de algoritmos {{sdk src/a2a/utils/signing.py}}. [Security requirements](#s-security-requirements) cubre el spoofing de card.

```takeaways
- Envía una credencial declarada con `GetExtendedAgentCard`, y pon una revisión de autenticación delante en tu servidor.
- Firma los bytes RFC 8785 de la card sin `signatures`, con `ES256` o `RS256` y una clave pública publicada.
- Verifica al menos una firma, con una lista explícita de algoritmos permitidos, antes de confiar en una card.
```

Sources: spec §1.4, §3.1.11, §3.3.4, §5.4, §8.4, §8.4.1, §8.4.2, §8.4.3, §13.3, §A.2.2 (research/sources/specification.md); proto AgentCard, AgentCapabilities, AgentCardSignature (research/sources/a2a.proto); docs/whats-new-v1.md at v1.0.1; sdk src/a2a/server/request_handlers/default_request_handler_v2.py, src/a2a/utils/signing.py; sdk-go a2asrv/handler.go at v2.6.0; sdk-java SECURITY.md, reference/jsonrpc/src/main/java/org/a2aproject/sdk/server/apps/quarkus/A2AServerRoutes.java at v1.4.0.Final; sdk-js src/server/request_handler/default_request_handler.ts at v1.3.0; sdk-dotnet src/A2A/Server/A2AServer.cs at v1.0.0-preview2; sdk-rust a2a-server/src/handler.rs at a2a-server-lf-v0.5.1; capture/README.md, capture/run.py; capture/out/01-agent-cards.http, 17-signed-card.txt, 18-extended-card.http
