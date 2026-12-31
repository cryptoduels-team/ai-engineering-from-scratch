# Agrupa referencias y explica la cola

> Usa las referencias de los mensajes para los hilos y frases explícitas para la clasificación.

**Tipo:** Construcción  
**Lenguaje:** Python  
**Etapa:** 2 de 4  
**Tiempo:** Unas 2 horas

## Qué vas a construir

Un asunto no es una clave de hilo fiable. Dos remitentes sin relación pueden usar el mismo asunto, y un hilo puede cambiar de asunto. Crea conexiones solo cuando un id de References o In-Reply-To existe en el conjunto importado. Los mensajes conectados forman un hilo aunque cambie el orden de entrada.

```figure
pj-inbox-triage-desk-2
```

## Recorre un ejemplo

Tres mensajes a, b que referencia a y c que referencia b pertenecen a un mismo hilo. Un cuarto mensaje con el mismo asunto y sin referencia queda separado. Para la clasificación, Please confirm coincide con action y For your information coincide con information. Un cuerpo que contiene ambas es uncertain, porque elegir una única regla ganadora ocultaría el conflicto.

Antes de escribir código, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Guarda el resultado esperado junto a tu implementación para distinguir un cambio de contrato de un error.

## Implementa el contrato

- `group_threads(messages: list[dict]) -> list[dict]`
- `triage(message: dict, rules: dict | None = None) -> dict`

Devuelve ids de hilo estables y los mensajes ordenados por id. Los duplicados idénticos se colapsan; los registros en conflicto con el mismo id lanzan ValueError. Las categorías de regla son action e information; las categorías sin coincidencia o en conflicto pasan a uncertain. Cada coincidencia contiene category, quote, start y end, con text[start:end] igual a quote. Las prioridades son action=0, uncertain=1, information=2.

Mantén funcionando las etapas anteriores. Implementa estas funciones en tu espacio de trabajo del aprendiz y deja la solución de referencia cerrada mientras trabajas el ejemplo.

## Pistas y casos de fallo

Representa las conexiones de hilo de forma independiente del orden de presentación. Comprueba los límites de frase para que please no coincida con displeased. Encuentra los rangos en el cuerpo original con coincidencia sin distinguir mayúsculas en lugar de buscar en una cadena plegada cuyos desplazamientos podrían cambiar.

## Ejecuta la etapa

Inicializa una sola vez desde la raíz del repositorio y después ejecuta las pruebas acumuladas:

```bash
python3 scripts/project_test.py inbox-triage-desk --init my-inbox-triage-desk
python3 scripts/project_test.py inbox-triage-desk --stage 2 --path my-inbox-triage-desk
```

El esqueleto lanza de forma intencionada un error de implementación. Una inicialización posterior conserva tu código en lugar de reemplazarlo. Un resultado aprobado exige que se ejecute cada prueba seleccionada; una prueba omitida no demuestra que la etapa esté completa.

## Comprueba tu razonamiento

¿Una frase que coincide demuestra que una solicitud es urgente o legítima? ¿Por qué los elementos uncertain deben aparecer antes que los informativos?

## Integra el resultado en el artefacto final

Una mesa de revisión HTML, triage.json y borradores .eml sin enviar y descargables. El clasificador por defecto usa reglas de frases explícitas, no un LLM. Procesa una carpeta de mensajes exportados y nunca se conecta a tu buzón ni envía respuestas. Las fechas, la urgencia y las acciones prometidas no se infieren.

Cuando termines el proyecto, prueba tus propias entradas:

```bash
cd my-inbox-triage-desk
python3 main.py --input ./fixtures --out ./inbox-output
```

Añade preferencias de remitente mantenidas por el usuario como una señal de ordenación explícita y separada. Mantén visible la frase coincidente y el método de la regla.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/email.parser.html). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas propias del proyecto se indican arriba.
