# Comprueba los tipos de entrada de cada paso al ejecutarlo

> La política de búsqueda de talleres produce intención de lectura. La de actualización de la etiqueta del taller produce intención de escritura. Un id en blanco falla antes de elegir una herramienta. La palabra change dentro de unchanged no coincide con el límite de palabra de un verbo de mutación.

**Tipo:** Construcción
**Etapa:** 1 de 4
**Tiempo:** Unas 2 horas

## Alcance práctico

Un tipo de TypeScript no valida un archivo JSON. Exige un id y un mensaje no vacíos, recorta ambos y rechaza los mensajes de más de 10000 caracteres. Después usa los verbos explícitos de mutación update, delete, change y cancel como línea base didáctica de intención. Mantén visibles los límites del clasificador.

```figure
pj-typed-workflow-agent-with-mastra-1
```

## Resuelve el ejemplo

La política de búsqueda de talleres produce intención de lectura. La de actualización de la etiqueta del taller produce intención de escritura. Un id en blanco falla antes de elegir una herramienta. La palabra change dentro de unchanged no coincide con el límite de palabra de un verbo de mutación.

Anota los campos devueltos y el número esperado de efectos secundarios antes de programar. Conserva una segunda entrada que deba fallar para que el ejemplo correcto no pueda convertirse en una respuesta fija.

## Define el contrato

Implementa `parseTicket(raw), classify(raw) in main.ts` en tu espacio de trabajo de aprendizaje. Conserva los nombres exportados y sigue usando las etapas anteriores en lugar de duplicar sus políticas.

La herramienta seleccionada determina el requisito de aprobación posterior. Una lista de palabras no puede autorizar acciones del mundo real ni inferir con fiabilidad toda intención en lenguaje natural. La salida es una clasificación tipada con el ticket original validado, la intención y el tema.

## Pistas

Escribe una tabla de frases que exponga falsos positivos y falsos negativos. Prueba los tipos de entrada en tiempo de ejecución por separado del comportamiento de clasificación. Node elimina las anotaciones de TypeScript; no ejecuta por ti un comprobador de tipos estático.

## Comprueba tu trabajo

```bash
python3 scripts/project_test.py typed-workflow-agent-with-mastra --init my-typed-workflow-agent-with-mastra
python3 scripts/project_test.py typed-workflow-agent-with-mastra --stage 1 --path my-typed-workflow-agent-with-mastra --strict
```

Inicializa una vez. Las pruebas acumulativas importan tu espacio de trabajo y conservan tu código anterior. Una ejecución de la solución de referencia verifica la implementación didáctica y nunca otorga un certificado de aprendiz. Las comprobaciones opcionales del SDK requieren las dependencias y comandos del README del proyecto.

## Examina el resultado

¿Qué validación corresponde al límite de transporte y qué decisión corresponde a una comprobación de capacidades de la herramienta?

El proyecto completado produce una revisión del flujo de trabajo en HTML/JSON de borrador y una ejecución real de Mastra almacenada en SQLite con un documento de aprobación vinculado al plan.

```bash
cd projects/typed-workflow-agent-with-mastra/solution
node --experimental-strip-types cli.ts --ticket fixtures/ticket.json --out workflow-output
```

Sustituye el caso de prueba por una entrada pequeña de tu propio flujo de trabajo. Mantén juntos los resultados esperados y la evidencia observada, y conserva después un conjunto aparte de casos para evaluación. Las pruebas de solicitud al proveedor establecen la serialización y el flujo de control; no establecen la calidad del modelo.

## Referencia principal

[Documentación oficial de la API](https://mastra.ai/docs/workflows/suspend-and-resume). La implementación, las decisiones de política y los ejemplos son originales.
