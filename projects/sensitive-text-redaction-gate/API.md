# Contrato de API pública

Detecta patrones de correo ASCII, direcciones IPv4 válidas e identificadores literales explícitos. Fusiona intervalos solapados, reemplaza su unión sin exponer valores originales en los recibos y exporta JSONL redactado más un registro HTML inspeccionable.

## Detectar intervalos sensibles acotados

```text
detect(text, literals=()) -> list[dict]
```

Devuelve desplazamientos de caracteres Python start/end y kind EMAIL, IPV4 o LITERAL. El final es exclusivo. Los resultados se ordenan por start, end, kind. Nunca devuelve el texto coincidente. El detector valida las direcciones con puntos usando ipaddress en lugar de aceptar cualquier cadena de cuatro números. La coincidencia literal distingue mayúsculas y incluye coincidencias solapadas.

Un tipo de texto inválido, texto de más de un millón de caracteres, literales vacíos y más de cien literales lanzan ValueError. Más de 10,000 coincidencias en un registro también lanzan ValueError antes de devolver un resultado parcial. Comprueba el alfabeto completo permitido de prefijos de correo en el límite inicial para que las entradas solo de puntuación no disparen escaneos repetidos.

## Fusionar uniones de solapamiento completas

```text
merge_spans(spans, text_length) -> list[dict]
```

Valida cada intervalo y ordena una copia. Los intervalos que se intersecan se convierten en una sola unión con kinds únicos ordenados. Los intervalos adyacentes permanecen separados. No elimines una coincidencia pequeña anidada y expongas por accidente el resto de una mayor.

Rechaza desplazamientos booleanos, inicios negativos, intervalos vacíos, finales más allá de text_length y kinds no admitidos. Nunca muta los intervalos del llamador.

## Reemplazar intervalos sin filtrar valores fuente

```text
redact(text, literals=()) -> dict
```

Compone detect y merge_spans. Recorre de izquierda a derecha, añade el texto intacto y el marcador literal [REDACTED], luego añade el sufijo final. Devuelve text, spans y redacted_characters. Cada recibo tiene index, start, end y kinds. Los desplazamientos siempre se refieren a la cadena original.

No hashees valores privados cortos en recibos públicos: esos hashes aún pueden permitir adivinar por diccionario. No incluyas subcadenas fuente en excepciones ni recibos.

## Exportar registros redactados y evidencia acotada

```text
process(records, literals=()) -> dict; render_html(report) -> str
```

Acepta hasta diez mil registros con exactamente id y text. Los ID deben coincidir con [A-Za-z0-9_-]{1,64} y ser únicos. Devuelve schema_version=1, records, ledger, totals y scope. La CLI provista escribe JSONL y un recibo sin texto de entrada crudo. El HTML escapa el contenido redactado y permite a quien revisa expandir el registro de desplazamientos.

Rechaza metadatos extra en lugar de copiar silenciosamente un campo no escaneado a la salida. Un ID no sensible es una obligación del llamador; la validación de sintaxis no puede demostrar que un ID es público.

## Límites

Este es un redactor acotado basado en patrones, no un detector general de PII ni una garantía de anonimización. Reconoce sintaxis de correo ASCII, direcciones IPv4 válidas con puntos y cadenas literales sensibles a mayúsculas. Nombres, números de teléfono, IPv6, direcciones ofuscadas y secretos codificados pueden permanecer. Los ID deben ser no sensibles. Revisa el texto restante antes de compartirlo. El HTML contiene solo texto redactado y recibos de desplazamiento, nunca los valores originales ni el diccionario literal configurado.
