# Lee MIME sin perder la identidad del mensaje

> Analiza los mensajes exportados y conserva la evidencia exacta de su texto plano.

**Tipo:** Construcción  
**Lenguaje:** Python  
**Etapa:** 1 de 4  
**Tiempo:** Unas 2 horas

## Qué vas a construir

Un correo es un mensaje estructurado, no un cuerpo obtenido al partir por la primera línea en blanco. MIME puede contener varias alternativas, adjuntos y codificaciones de transferencia. Usa BytesParser con una política explícita y luego selecciona el cuerpo de texto plano. Conserva el remitente, el asunto, el id del mensaje, los ids de referencia y el estado del cuerpo junto al texto.

```figure
pj-inbox-triage-desk-1
```

## Recorre un ejemplo

Un mensaje con From: Ada <ada@example.invalid>, Message-ID: <a@example.invalid> y el cuerpo Please reserve a chair produce el remitente ada@example.invalid y el texto exacto del cuerpo. Una segunda alternativa HTML no debe reemplazar ese texto. Si falta Message-ID, un resumen de los bytes originales aporta una identidad local estable.

Antes de escribir código, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Guarda el resultado esperado junto a tu implementación para distinguir un cambio de contrato de un error.

## Implementa el contrato

- `parse_message(raw: bytes) -> dict`

Devuelve las claves id, sender, subject, text, references y body_status. Rechaza una entrada vacía, una entrada de más de 1,000,000 bytes y direcciones de remitente ausentes. Colapsa los espacios del asunto pero conserva los saltos de línea del cuerpo. Deduplica los ids de referencia. Un cuerpo solo con HTML queda como texto vacío con estado no-plain-body.

Mantén funcionando las etapas anteriores. Implementa estas funciones en tu espacio de trabajo del aprendiz y deja la solución de referencia cerrada mientras trabajas el ejemplo.

## Pistas y casos de fallo

Empieza con un mensaje simple y luego construye un multipart/alternative. Prefiere get_body del analizador antes que recorrer cada parte de texto: un archivo de texto adjunto no es el cuerpo del correo. Prueba los ids de reserva analizando los mismos bytes dos veces.

## Ejecuta la etapa

Inicializa una sola vez desde la raíz del repositorio y después ejecuta las pruebas acumuladas:

```bash
python3 scripts/project_test.py inbox-triage-desk --init my-inbox-triage-desk
python3 scripts/project_test.py inbox-triage-desk --stage 1 --path my-inbox-triage-desk
```

El esqueleto lanza de forma intencionada un error de implementación. Una inicialización posterior conserva tu código en lugar de reemplazarlo. Un resultado aprobado exige que se ejecute cada prueba seleccionada; una prueba omitida no demuestra que la etapa esté completa.

## Comprueba tu razonamiento

¿Por qué dos mensajes con el mismo asunto deben conservar identidades separadas? ¿Qué información se perdería si el HTML se convirtiera en silencio a texto plano?

## Integra el resultado en el artefacto final

Una mesa de revisión HTML, triage.json y borradores .eml sin enviar y descargables. El clasificador por defecto usa reglas de frases explícitas, no un LLM. Procesa una carpeta de mensajes exportados y nunca se conecta a tu buzón ni envía respuestas. Las fechas, la urgencia y las acciones prometidas no se infieren.

Cuando termines el proyecto, prueba tus propias entradas:

```bash
cd my-inbox-triage-desk
python3 main.py --input ./fixtures --out ./inbox-output
```

Añade un inventario local de adjuntos con nombres y tamaños. Mantén los adjuntos separados del texto que se usa para clasificar.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/email.parser.html). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas propias del proyecto se indican arriba.
