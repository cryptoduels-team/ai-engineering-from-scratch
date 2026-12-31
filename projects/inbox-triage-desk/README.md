# Mesa de triaje de bandeja de entrada

Convierte correo exportado en una cola de revisión respaldada por evidencia y borradores de respuesta sin enviar.

Construyes una mesa de revisión HTML, triage.json y borradores .eml descargables sin enviar. Entradas: un directorio de mensajes .eml exportados. Solo se clasifican los cuerpos en texto plano; los mensajes solo HTML permanecen visibles para revisión manual.

## Antes de empezar

Python 3.10 o posterior. El núcleo requerido usa la biblioteca estándar y se ejecuta sin conexión. Python incluye análisis MIME, generación estructurada de correo y exportación de documentos portables en su biblioteca estándar.

- Lee y escribe diccionarios y listas en Python.
- Entiende una función que devuelve un valor o lanza ValueError.
- Sabe que las cabeceras de correo y un cuerpo MIME son estructuras de datos distintas.

## Constrúyelo

```bash
python3 scripts/project_test.py inbox-triage-desk --init my-inbox-triage-desk
python3 scripts/project_test.py inbox-triage-desk --stage 1 --path my-inbox-triage-desk
python3 scripts/project_test.py inbox-triage-desk --all --solution --strict
```

El primer comando crea un espacio de trabajo incompleto a propósito. Las etapas posteriores extienden el mismo archivo fuente; sus pruebas incluyen entradas reservadas nuevas. Las aprobaciones de la solución de referencia verifican los ejemplos y no otorgan un certificado de aprendiz.

## Úsalo

```bash
cd projects/inbox-triage-desk/solution
python3 main.py --input ./fixtures --out ./inbox-output
```

Abre localmente el index.html resultante. Copia el HTML y el JSON a tu propio flujo de trabajo, o importa las funciones nombradas desde main. La demostración incluida ejecuta la misma implementación sobre fixtures originales:

```bash
python3 demo.py
```

## Etapas

1. [Lee MIME sin perder la identidad del mensaje](stages/01-parse-messages/docs/en.md)
2. [Agrupa referencias y explica la cola](stages/02-group-and-triage/docs/en.md)
3. [Crea un borrador sin enviar con una cita de origen](stages/03-draft-for-review/docs/en.md)
4. [Exporta una mesa de bandeja auditable](stages/04-export-the-desk/docs/en.md)

## Qué establece el resultado

El clasificador predeterminado usa reglas de frases explícitas, no un LLM. Maneja una carpeta de mensajes exportados y nunca se conecta a tu buzón ni envía respuestas. Las fechas, la urgencia y las acciones prometidas no se infieren.

Opcional: añade --provider-url http://127.0.0.1:1234/v1/chat/completions --model YOUR_MODEL. Un endpoint de chat compatible con OpenAI recibe los cuerpos de los mensajes solo cuando se selecciona explícitamente. INBOX_MODEL_API_KEY suministra la autenticación si hace falta. Los proveedores remotos requieren HTTPS; HTTP se acepta solo para localhost y direcciones IP de loopback explícitas. Se rechazan las credenciales en la URL y las redirecciones. Las propuestas deben contener una cita exacta de origen y quedan en model-proposals.json para revisión; no sobrescriben las decisiones por reglas.

Las pruebas de proveedor usan respuestas controladas o HTTP de loopback. Verifican los contratos de solicitud y respuesta, no la calidad de un modelo ni la disponibilidad de un servicio en vivo. Ninguna conexión de cuenta, mensaje saliente, tarea recurrente ni despliegue en la nube se configura en este proyecto.

## Hazlo tuyo

Sustituye los fixtures creados para este proyecto por una exportación pequeña de tu flujo de trabajo y escribe el resultado esperado antes de ejecutarlo. Conserva un segundo conjunto de ejemplos para la evaluación. Una demostración útil de antes y después debe mostrar la entrada, la evidencia intermedia inspeccionable y la salida portable; no debe sustituir un resultado medido por una afirmación de popularidad.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/email.parser.html). Todo el código del proyecto, la prosa de la lección y los fixtures son originales.
