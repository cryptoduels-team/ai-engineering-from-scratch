# Mapear los supuestos y resolver primero el más riesgoso

> Una hoja de ruta oculta la incertidumbre dentro de las funcionalidades. Un mapa de supuestos expone lo que debe ser verdadero antes de que esas funcionalidades merezcan existir.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14, lección 48
**Tiempo:** ~65 minutos

## Objetivos de aprendizaje

- Convertir el trabajo propuesto en supuestos explícitos.
- Puntuar el impacto, la incertidumbre y la irreversibilidad por separado.
- Elegir el siguiente experimento por riesgo, no por entusiasmo.
- Reemplazar los supuestos probados por evidencia y decisiones.

## Toda construcción contiene apuestas

Una herramienta de incidentes puede depender de que todo lo siguiente sea verdadero:

- el contexto de la alerta contiene información suficiente para identificar un servicio;
- los ingenieros confían en una recomendación que no derivaron ellos mismos;
- el tiempo de respuesta deseado tiene importancia operativa;
- se puede acceder a los datos requeridos sin una autorización insegura;
- el flujo de trabajo ocurre con la frecuencia suficiente para justificar el mantenimiento.

Estas no son tareas de implementación. Son condiciones para que la construcción sea valiosa, utilizable, factible y segura.

## Clases de supuestos

| Clase | Pregunta |
|---|---|
| Valor | ¿Importará el resultado lo suficiente? |
| Usabilidad | ¿Puede el usuario entenderlo y actuar en consecuencia? |
| Factibilidad | ¿Puede el sistema producirlo con los datos y las restricciones disponibles? |
| Viabilidad | ¿Puede la organización sostener el costo, la propiedad y la operación? |
| Seguridad | ¿Puede fallar sin consecuencias inaceptables? |

Escribe los supuestos como enunciados falsables. «La funcionalidad es útil» no puede probarse. «Ocho de cada diez ingenieros de guardia identifican el servicio correcto más rápido con el resultado de solo lectura» sí puede.

## El riesgo no es un solo número

El laboratorio usa tres dimensiones de uno a cinco:

- **Impacto:** el daño si el supuesto es falso.
- **Incertidumbre:** la debilidad de la evidencia actual.
- **Irreversibilidad:** el costo de aprender después de comprometerse.

La puntuación del ejemplo multiplica impacto e incertidumbre y luego suma irreversibilidad. La fórmula no es universal. Su propósito es obligar al equipo a declarar por qué una incógnita debe resolverse antes que otra.

```mermaid
flowchart LR
  A[Supuestos] --> S[Valorar el riesgo]
  S --> H[Mayor riesgo pendiente]
  H --> X[Experimento concluyente de menor costo]
  X --> E{Evidencia}
  E -->|Respalda| B[Desarrollo acotado]
  E -->|Refuta| R[Replantear o detenerse]
```

## Diseñar un experimento, no un ritual de confirmación

Una prueba útil tiene:

- una afirmación que podría ser falsa;
- una población o una muestra realista;
- un resultado observable;
- un umbral decidido antes del resultado;
- una decisión posterior para los casos de éxito, fallo y evidencia ambigua.

Evita las pruebas que solo demuestran que el equipo puede construir la idea.

## La reversibilidad cambia el orden

Las decisiones irreversibles de alta consecuencia necesitan evidencia más temprana. Una reproducción de solo lectura puede preceder a una integración en producción. Un adaptador temporal puede preceder a una migración de datos. Una recomendación aprobada por humanos puede preceder a la acción automática.

La forma de la construcción debe seguir la forma de la incertidumbre.

## Constrúyelo

El laboratorio clasifica los supuestos, distingue las afirmaciones probadas de las abiertas, selecciona el riesgo abierto más alto y escribe `outputs/assumption-map.json`.

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Cambia la evidencia del supuesto de mayor riesgo y observa cómo cambia el siguiente experimento.

## Ejercicios

1. Escribe cinco supuestos para una funcionalidad que quieras construir.
2. Añade un supuesto de seguridad que tu lista de funcionalidades omitió.
3. Define un umbral que te llevaría a detener la construcción.
4. Reemplaza un experimento grande por una prueba decisiva más barata.
5. Compara la clasificación de riesgos con la prioridad de la hoja de ruta y explica la discrepancia.

## Lecturas adicionales

- [Barry Boehm, A Spiral Model of Software Development and Enhancement](https://dl.acm.org/doi/10.1145/12944.12948), para un ciclo de desarrollo guiado por el riesgo que resuelve la incertidumbre antes de un compromiso más profundo.
- [Dardenne, van Lamsweerde y Fickas, Goal-Directed Requirements Acquisition](https://doi.org/10.1016/0167-6423(93)90021-G), para refinar objetivos mientras se exponen obstáculos y restricciones.

## Lo que conservas

Conserva `outputs/assumption-map.json`. La siguiente lección lo usa para elegir la porción más pequeña capaz de producir evidencia decisiva.