# Separa las decisiones de enrutamiento y autorización

> invoice refund elige billing y puede usar read_invoice. invoice login empata billing y access, así que escala. Una ruta de billing que pide read_account se rechaza aunque esa herramienta sea válida para otro especialista.

**Tipo:** Construcción
**Etapa:** 2 de 4
**Tiempo:** Unas 2 horas

## Alcance práctico

Cuenta las palabras de dominio distintas para billing, access y platform. Elige una ruta solo cuando un dominio tiene la única puntuación positiva. Los temas desconocidos y los empates van a revisión humana. Después contrasta el especialista seleccionado con una lista de capacidades de lectura permitidas. Una etiqueta de dominio nunca concede acceso a todas las herramientas.

```figure
pj-support-agent-with-google-adk-2
```

## Resuelve el ejemplo

invoice refund elige billing y puede usar read_invoice. invoice login empata billing y access, así que escala. Una ruta de billing que pide read_account se rechaza aunque esa herramienta sea válida para otro especialista.

Escribe los campos devueltos y el número esperado de efectos secundarios antes de programar. Guarda una segunda entrada que deba fallar para que el ejemplo correcto no se convierta en una respuesta fija.

## Define el contrato

Implementa `route(text), authorize(specialist, tool) in routing.py` en tu espacio de trabajo del aprendiz. Conserva los nombres exportados y sigue usando las etapas anteriores en lugar de duplicar sus políticas.

El enrutador es una línea base transparente de palabras clave, no un modelo semántico. La comprobación de capacidades es determinista e independiente de la confianza de la clasificación. El flujo de trabajo compuesto la llama antes de seleccionar la evidencia de soporte o de construir un grafo de agentes.

El starter suministra estas entradas de política originales. Mantenlas separadas del algoritmo de puntuación para que un cambio posterior de política no obligue a reescribir el clasificador.

| Especialista | Palabras distintas en minúsculas | Capacidad permitida |
| --- | --- | --- |
| billing | invoice, refund, payment | read_invoice |
| access | password, login, account | read_account |
| platform | outage, latency, error | read_status |

`route` devuelve el nombre de un especialista o `human`. `authorize` devuelve un booleano; un especialista o una capacidad desconocidos devuelven false. Compara tokens de palabra completa, de modo que `payment` coincide pero `repayment` no.

## Pistas

Usa un conjunto de palabras para que repetir invoice veinte veces no domine la puntuación. Prueba nombres de herramienta desconocidos y human como especialista. Mantén los empates explícitos en lugar de elegir por orden alfabético.

## Comprueba tu trabajo

```bash
python3 scripts/project_test.py support-agent-with-google-adk --init my-support-agent-with-google-adk
python3 scripts/project_test.py support-agent-with-google-adk --stage 2 --path my-support-agent-with-google-adk --strict
```

Inicializa una sola vez. Las pruebas acumulativas importan tu espacio de trabajo y conservan tu código anterior. Una ejecución de la solución de referencia verifica la implementación didáctica y nunca concede un certificado al aprendiz. Las comprobaciones opcionales del SDK requieren las dependencias y los comandos del README del proyecto.

## Examina el resultado

¿Por qué usar un modelo para etiquetar una solicitud dejaría igualmente necesaria esta función de autorización? ¿Qué evidencia necesitarías antes de añadir una capacidad de escritura?

El proyecto completo produce una página HTML de revisión y support.json con el ticket censurado, la capacidad seleccionada, la guía de origen, la respuesta o la escalada y el historial de estado.

```bash
cd projects/support-agent-with-google-adk/solution
python3 main.py --ticket fixtures/ticket.json --out support-output
```

Sustituye la fixture por una entrada pequeña de tu propio flujo de trabajo. Conserva juntos los resultados esperados y la evidencia observada, y reserva después un conjunto aparte de casos para evaluar. Las pruebas de peticiones al proveedor establecen la serialización y el flujo de control; no establecen la calidad del modelo.

## Referencia principal

[Documentación oficial de la API](https://google.github.io/adk-docs/). La implementación, las decisiones de política y los ejemplos son originales.
