# Exporta un panel de clasificación de mensajes que se pueda auditar

> Escribe archivos HTML, JSON y de borrador portables a partir de los mismos registros de revisión.

**Tipo:** Construcción  
**Lenguaje:** Python  
**Etapa:** 4 de 4  
**Tiempo:** Unas 2 horas

## Qué vas a construir

La exportación es el producto final útil. Cualquiera debe poder inspeccionar la entrada, la categoría, el motivo y la frase coincidente exacta sin ejecutar Python. Ordena las entradas por prioridad y luego por id de mensaje para que las exportaciones repetidas sean fáciles de comparar. Conserva el informe JSON como frontera de integración para otra aplicación.

```figure
pj-inbox-triage-desk-4
```

## Recorre un ejemplo

El fixture de evento de reparación incluido tiene un mensaje de acción, una respuesta informativa y una nota poco clara. Se convierte en dos hilos y tres entradas de cola. Al abrir index.html se ve cada cuerpo completo y un borrador sin enviar descargable; triage.json conserva la pertenencia al hilo y los desplazamientos de la evidencia.

Antes de escribir código, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Guarda el resultado esperado junto a tu implementación para distinguir un cambio de contrato de un error.

## Implementa el contrato

- `export_desk(messages, out: Path, rules=None) -> dict`

Escribe index.html y triage.json además de un .eml con nombre derivado de un resumen por cada mensaje único. Nunca uses un asunto o un remitente directamente como nombre de archivo. Escapa todo el texto de los mensajes y los asuntos en HTML. Incluye una versión de esquema, el método de la regla y el estado de revisión requerida. Una entrada vacía sigue exportando una mesa vacía válida.

Mantén funcionando las etapas anteriores. Implementa estas funciones en tu espacio de trabajo del aprendiz y deja la solución de referencia cerrada mientras trabajas el ejemplo.

## Pistas y casos de fallo

Usa una sola estructura de informe para el renderizado JSON y HTML para evitar totales divergentes. Pon una cadena con forma de HTML en un asunto de prueba y comprueba que se escapa. Verifica que el archivo del borrador existe en lugar de probar solo el enlace que se muestra.

## Ejecuta la etapa

Inicializa una sola vez desde la raíz del repositorio y después ejecuta las pruebas acumuladas:

```bash
python3 scripts/project_test.py inbox-triage-desk --init my-inbox-triage-desk
python3 scripts/project_test.py inbox-triage-desk --stage 4 --path my-inbox-triage-desk
```

El esqueleto lanza de forma intencionada un error de implementación. Una inicialización posterior conserva tu código en lugar de reemplazarlo. Un resultado aprobado exige que se ejecute cada prueba seleccionada; una prueba omitida no demuestra que la etapa esté completa.

## Comprueba tu razonamiento

¿Qué sobrevive si mueves el directorio de salida a otra computadora? ¿Qué acuerdo adicional necesitaría un consumidor antes de depender de tu formato JSON?

## Integra el resultado en el artefacto final

Una mesa de revisión HTML, triage.json y borradores .eml sin enviar y descargables. El clasificador por defecto usa reglas de frases explícitas, no un LLM. Procesa una carpeta de mensajes exportados y nunca se conecta a tu buzón ni envía respuestas. Las fechas, la urgencia y las acciones prometidas no se infieren.

Cuando termines el proyecto, prueba tus propias entradas:

```bash
cd my-inbox-triage-desk
python3 main.py --input ./fixtures --out ./inbox-output
```

Importa triage.json en un tablero local o añade un archivo de decisiones revisadas indexado por id de mensaje. Mantén las ediciones separadas de la evidencia original.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/email.parser.html). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas propias del proyecto se indican arriba.
