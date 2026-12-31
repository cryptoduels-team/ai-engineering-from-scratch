# Part

> Cada pieza de contenido en A2A es un `Part` que guarda exactamente uno de `text`, `raw`, `url` o `data`, y su `mediaType` dice cómo leerlo.

Tu planner le pide a `code-reviewer` que revise un diff. La petición lleva una instrucción y el diff como archivo. La respuesta lleva hallazgos que el código del planner va a parsear. A2A transporta las tres en una sola forma de contenedor, el part, y etiqueta cada una con un media type.

Al terminar esta sección puedes construir los cuatro tipos de part y predecir si un agente los aceptará.

## Un contenedor, cuatro contenidos

**Part:** la unidad mínima de contenido en un mensaje o un artifact {{spec §2.2}}. En el proto, `Part` declara su contenido como un `oneof` con cuatro miembros {{proto Part}}:

- `text` guarda una cadena.
- `raw` guarda los bytes de un archivo. En JSON, los bytes son una cadena base64 {{proto Part}}.
- `url` guarda una URL que apunta al contenido del archivo {{proto Part}}.
- `data` guarda cualquier valor estructurado como JSON: un objeto, un array, una cadena, un número, un booleano o null {{proto Part}}.

Al lado del contenido están tres campos opcionales, `mediaType`, `filename` y `metadata`, y `mediaType` funciona para todo tipo de part {{proto Part}}. La petición de revisión del kit envía dos tipos en un mensaje:

```listing
title: un mensaje, dos tipos de part
source: capture/out/06-input-required.http
lang: json
note: El array parts del primer mensaje del planner a code-reviewer. El valor base64 de raw está recortado tras 36 de sus 236 caracteres.
---
      "parts": [
        {
          "text": "Review this diff of payments-api."
        },
        {
          "raw": "LS0tIGEvcGF5bWVudHMvcmVmdW5kcy5weQor…",
          "filename": "refunds.diff",
          "mediaType": "text/x-diff"
        }
      ]
```

Base64 cuesta tamaño: el diff de 175 bytes de `payments/refunds.py` se convierte en 236 caracteres en el cuerpo JSON. Un part `url` mantiene el mensaje pequeño y deja la descarga, con su riesgo, al receptor.

## Sin kind, sin anidamiento

En la versión 0.3, un part nombraba su tipo en un campo `kind` y envolvía un archivo en un objeto `file` anidado. La versión 1.0 eliminó ambas cosas. El campo `kind` ya no es parte del protocolo, y quien envía no debería escribirlo {{spec §A.2.1}}.

Un part de archivo es plano: `raw` o `url` va junto a `filename` y `mediaType`. La muestra de part de archivo de la propia especificación tiene esa forma pero no es JSON válido {{spec §6.7}} ([conflicto D24](#s-ref-sources)). Copia formas de part del proto, nunca de las muestras.

Lee un part comprobando qué miembro de contenido está presente, y nunca envíes dos de ellos. El SDK de referencia rechaza un part con dos miembros como parámetros inválidos, `-32602`, antes de que corra código de agente {{sdk src/a2a/server/routes/jsonrpc_dispatcher.py}}. Ignora un `kind` suelto, como pide la especificación: una implementación debería ignorar los campos que no reconoce {{spec §5.7}}.

```figure
id: fig-four-parts
kind: structure
title: cuatro tipos de part del kit
claim: Las capturas del kit usan los cuatro tipos de part, y solo falla el part `image/png`, porque `code-reviewer` no acepta ese media type.
caption: La fila superior es la forma de todo part. Cada fila de abajo es un part capturado, en el orden en que las capturas los enviaron. Su miembro de contenido está a la izquierda, su media type en verde, y quien lo envía debajo. El artifact review.json guarda un part de texto para una persona y un part de datos para código. From capture/out/06-input-required.http and capture/out/11-errors.http.
```

## Quién declara media types

Los media types se declaran en cuatro lugares, y los modes de una skill sobrescriben los defaults de la card {{proto AgentSkill}}:

| Campo | Vive en | Lo fija | `code-reviewer` en el kit |
|---|---|---|---|
| `defaultInputModes` | la agent card | el agente | `text/plain`, `text/x-diff` |
| `defaultOutputModes` | la agent card | el agente | `text/plain`, `application/json` |
| `inputModes`, `outputModes` | cada skill de la card | el agente | `review-diff` toma `text/x-diff` y `text/plain` |
| `acceptedOutputModes` | `configuration` de un envío | el cliente | no se envía en ninguna parte del kit |
| `mediaType` | cada part | quien envía el part | `text/x-diff` en `refunds.diff` |

El único campo del cliente es `acceptedOutputModes`, y la regla sobre el agente es un SHOULD. El agente debería usar el campo para dar forma a su salida {{proto SendMessageConfiguration}}. El request handler del SDK nunca lee el campo {{sdk src/a2a/server/request_handlers/default_request_handler_v2.py}}, así que revisa el `mediaType` de cada part que recibas.

## Cuando el media type no cuadra

**ContentTypeNotSupportedError:** el agente o la skill llamada no soporta un media type que den los parts del mensaje o que implique un artifact {{spec §3.3.2}}. Su código JSON-RPC es `-32005` {{spec §5.4}}, y [errores](#s-errors) da sus otras formas.

En el kit, el planner envía a `code-reviewer` una captura de pantalla como un part `url` etiquetado `image/png`. El agente rechaza antes de crear una tarea:

```listing
title: un media type que el agente no acepta
source: capture/out/11-errors.http
lang: json
note: Intercambio 5, recortado al part que se envió y al error que volvió dentro de una respuesta HTTP 200.
---
      "parts": [
        {
          "url": "https://example.com/screenshot.png",
          "mediaType": "image/png"
        }
      ]
…
  "error": {
    "code": -32005,
    "message": "Content type not supported",
    "data": [
      {
        "@type": "type.googleapis.com/google.rpc.ErrorInfo",
        "reason": "CONTENT_TYPE_NOT_SUPPORTED",
        "domain": "a2a-protocol.org",
        "metadata": {
          "mediaType": "image/png"
        }
```

Los servidores revisan de forma distinta, porque la especificación no le da ningún tipo default a un part sin etiqueta. El SDK revisa solo cuando el servidor activa la revisión, y entonces salta todo part sin `mediaType` {{sdk src/a2a/utils/input_mode_validator.py}}. El kit le da a un part así un tipo default y lo revisa contra los `defaultInputModes` de la card. Es lo que lista [el README del kit](manuals/a2a-101/capture/README.md). El mismo part sin etiqueta puede pasar un servidor y fallar en el otro.

Las reglas de seguridad piden a los agentes rechazar media types que no esperan {{spec §13.4}}. Un part `url` debe revisarse contra server-side request forgery {{spec §14.1.1}}, como explica [requisitos de seguridad](#s-security-requirements).

```takeaways
- Lee un part por el miembro de contenido que guarda, y nunca envíes dos miembros ni un campo `kind`.
- Fija `mediaType` en cada part, usando solo media types que la card o la skill listen.
- Pon el contenido que va a parsear código en un part `data`.
- Trata `-32005` como una afirmación sobre el contenido: cambia el part o escoge otro agente.
```

Sources: spec §2.2, §3.3.2, §5.4, §5.7, §6.7, §13.4, §14.1.1, §A.2.1 (research/sources/specification.md); proto Part, AgentCard, AgentSkill, SendMessageConfiguration (research/sources/a2a.proto); sdk src/a2a/server/routes/jsonrpc_dispatcher.py, src/a2a/server/request_handlers/default_request_handler_v2.py, src/a2a/utils/input_mode_validator.py at a2a-python 1.2.2; capture/out/01-agent-cards.http, 06-input-required.http, 11-errors.http; capture/a2a_ref.py, capture/README.md