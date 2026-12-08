# Mensajes y content blocks

> Toda entrada y salida del modelo es una lista de cuatro tipos de mensaje, y `content_blocks` lee el contenido de cualquier proveedor como los mismos bloques tipados.

Cambias un agente de un proveedor a otro, y el código que leía el texto de reasoning del modelo se rompe. Un proveedor lo pone en un bloque `thinking` y el otro en un bloque `reasoning`. Ambos siguen siendo el `content` de un `AIMessage`, en dos formas.

Al terminar esta sección puedes construir cada tipo de mensaje y leer una llamada a herramienta desde un `AIMessage`. También puedes leer contenido a través de bloques estándar que se mantienen iguales entre proveedores.

## Los cuatro tipos de mensaje

**Mensaje:** una entrada en la conversación, con un tipo, un `content` y un `id` opcional.

`SystemMessage` contiene instrucciones, `HumanMessage` contiene el turno del usuario, `AIMessage` contiene la salida del modelo y `ToolMessage` contiene un resultado de herramienta. Esta es una conversación en su forma de dict:

```listing
title: una conversación como objetos de mensaje
source: capture/out/02-messages.txt
lang: json
note: La primera sección del archivo. El SystemMessage está cortado.
---
  {
    "type": "HumanMessage",
    "content": "What is 2 + 3?"
  },
  {
    "type": "AIMessage",
    "content": "",
    "tool_calls": [
      {
        "name": "add",
        "args": {
          "a": 2,
          "b": 3
        },
        "id": "call_1",
        "type": "tool_call"
      }
    ]
  },
  {
    "type": "ToolMessage",
    "content": "5",
    "name": "add",
    "tool_call_id": "call_1",
    "status": "success"
  },
  {
    "type": "AIMessage",
    "content": "The sum is 5.",
    "usage_metadata": {
      "input_tokens": 12,
      "output_tokens": 6,
      "total_tokens": 18
    }
  }
```

**Llamada a herramienta:** una entrada en `AIMessage.tool_calls` con un `name`, `args` parseados y un `id`. El `ToolMessage` que la responde trae el mismo id en `tool_call_id`.

El `AIMessage` que pide una herramienta tiene `content` vacío. Su petición está en `tool_calls`, ya parseada desde el texto JSON del proveedor. `usage_metadata` contiene los conteos de tokens cuando el proveedor los reporta. [La figura](#fig-3-3) muestra dónde está cada campo.

```figure
id: fig-3-3
kind: structure
title: los campos de un AIMessage y su ToolMessage
claim: Una llamada a herramienta vive en AIMessage.tool_calls, no en content, y el ToolMessage que la responde repite su id en tool_call_id.
caption: La tarjeta de la izquierda es el AIMessage que pide add, y la tarjeta de derecha es el ToolMessage que la responde. La línea une los dos campos que contienen call_1. De capture/out/02-messages.txt y capture/out/06-agent-run.txt.
```

También puedes pasar dicts y tuplas simples. `create_agent` y cada chat model convierten `{"role": "user", "content": "hi"}` en un `HumanMessage`, y `("assistant", "hello")` en un `AIMessage`:

```listing
title: dicts y tuplas después de convert_to_messages
source: capture/out/02-messages.txt
lang: json
---
  {
    "type": "HumanMessage",
    "content": "hi"
  },
  {
    "type": "AIMessage",
    "content": "hello"
  },
  {
    "type": "SystemMessage",
    "content": "be brief"
  }
```

## Content blocks

**Content block:** una parte tipada de un mensaje, un dict con un `type` como `text`, `reasoning`, `image`, `file` o `tool_call`.

La documentación dice que cada mensaje tiene una propiedad `content_blocks`, que parsea `content` en bloques tipados estándar cuando la lees {{docs oss/python/langchain/messages}}. La misma página dice que los content blocks agregan a `content` y no lo reemplazan {{docs oss/python/langchain/messages}}. Así que `content` conserva la forma del proveedor, y `content_blocks` te da la forma estándar.

El kit construye un `AIMessage` con contenido en la forma de Anthropic: un bloque `thinking` con una firma, luego un bloque de texto. `content_blocks` lo lee como bloques estándar:

```listing
title: contenido de proveedor leído como bloques estándar
source: capture/out/02-messages.txt
lang: json
---
  {
    "type": "reasoning",
    "reasoning": "Add the numbers.",
    "extras": {
      "signature": "sig"
    }
  },
  {
    "type": "text",
    "text": "The sum is 5."
  }
]

.text -> 'The sum is 5.'
```

El bloque `thinking` se convirtió en `reasoning`, y el campo del proveedor que no tiene nombre estándar fue a `extras`. `.text` une los bloques de texto en un solo string. Es una propiedad en el pin. El código que llama `.text()` sigue funcionando, y avisa.

En un `AIMessage` con llamadas a herramienta y contenido vacío, `content_blocks` tiene un bloque `tool_call` por cada llamada. Así que un solo bucle sobre `content_blocks` lee texto, reasoning y llamadas a herramienta en su orden.

## Entrada multimodal

Un `HumanMessage` puede contener una lista de bloques estándar en `content`. El kit envía un bloque de texto, una imagen por URL y un PDF como base64:

```listing
title: un mensaje human multimodal
source: capture/out/02-messages.txt
lang: json
note: La lista de content del mensaje.
---
      {
        "type": "text",
        "text": "Describe this image."
      },
      {
        "type": "image",
        "url": "https://example.com/cat.png"
      },
      {
        "type": "file",
        "base64": "JVBERi0=",
        "mime_type": "application/pdf"
      }
```

Cada paquete de proveedor convierte estos bloques a su propio formato de request. El perfil del modelo dice qué entradas acepta un modelo, como `image_inputs` y `pdf_inputs`. [La sección 3.2](#s-init-chat-model-and-model-profiles) muestra un perfil.

## Chunks

**Chunk:** una parte de un mensaje que un modelo transmite, como `AIMessageChunk`. Los chunks se suman con `+` en un solo mensaje.

Las llamadas a herramienta también se transmite en partes. Cada `tool_call_chunk` contiene un pedazo de los argumentos como texto. Cuando los chunks se suman, las partes se unen, y la llamada parseada aparece en `tool_calls`:

```listing
title: chunks de llamada a herramienta después de sumarse
source: capture/out/02-messages.txt
lang: json
---
{
  "tool_call_chunks": [
    {
      "name": "add",
      "args": "{\"a\": 2, \"b\": 3}",
      "id": "call_1",
      "index": 0,
      "type": "tool_call_chunk"
    }
  ],
  "tool_calls": [
    {
      "name": "add",
      "args": {
        "a": 2,
        "b": 3
      },
      "id": "call_1",
      "type": "tool_call"
    }
  ]
}
```

`langchain-core` 1.7.0 cambió cómo un stream reporta los argumentos de una llamada a herramienta a medida que llegan. La Parte 5 muestra los stream events del pin.

## Recorte

`trim_messages` conserva los últimos mensajes que caben en un presupuesto de tokens. Con `max_tokens=3` y un contador que cuenta uno por mensaje, conservó el mensaje de sistema y los dos últimos mensajes. Con `start_on="human"` conservó solo el mensaje de sistema, porque ningún slice conservado empezaba en un mensaje human:

```listing
title: trim_messages con start_on human
source: capture/out/02-messages.txt
lang: json
---
the same with start_on='human':
[
  {
    "type": "SystemMessage",
    "content": "You are terse."
  }
]
```

El primer resultado empieza con un `ToolMessage` cuyo `AIMessage` fue cortado. La mayoría de los proveedores rechaza un resultado de herramienta sin su llamada. Así que recorta en un límite de turno, y prueba lo que tu recorte devuelve.

```takeaways
- Lee las llamadas a herramienta desde AIMessage.tool_calls, no desde content.
- Lee el contenido a través de content_blocks cuando el código deba funcionar con más de un proveedor.
- Mantén cada ToolMessage con el AIMessage cuya llamada a herramienta responde.
- Usa .text como propiedad, sin paréntesis.
- Comprueba el perfil del modelo antes de enviar una imagen o un archivo.
```

Sources: capture/out/02-messages.txt, capture/out/06-agent-run.txt; docs.langchain.com at docs commit 04d4d4a (oss/python/langchain/messages, oss/python/releases/changelog); libs/core/langchain_core/messages at langchain==1.5.0.