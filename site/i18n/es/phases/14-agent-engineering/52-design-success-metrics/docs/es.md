# Diseña métricas de éxito antes de que exista el resultado

> La medición debe responder a una decisión, no decorar un panel de control. Parte del objetivo, deriva preguntas y luego elige las métricas más pequeñas que las respondan.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14, lecciones 47 y 51
**Tiempo:** ~70 minutos

## Objetivos de aprendizaje

- Derivar preguntas y métricas a partir de un objetivo de resultado.
- Definir umbrales, ventanas, fuentes y direcciones antes de observar los resultados.
- Emparejar métricas de resultado con salvaguardas y contramétricas.
- Vincular la evidencia de evaluación a la decisión que la construcción debe sustentar.

## Objetivo, pregunta y métrica

Empieza con un objetivo:

> Reducir el tiempo para identificar el servicio afectado sin aumentar las acciones inseguras.

Deriva preguntas:

- ¿Con qué rapidez se identifica el servicio correcto?
- ¿Con qué frecuencia el servicio identificado es el correcto?
- ¿El diagnóstico permanece en modo de solo lectura?
- ¿El flujo de trabajo aumenta el descarte de alertas o la carga de trabajo del operador?

Luego elige métricas que operacionalicen esas preguntas.

```mermaid
flowchart LR
  G[Objetivo] --> Q1[Pregunta sobre el resultado]
  G --> Q2[Pregunta sobre el riesgo]
  Q1 --> M1[Métrica de resultado]
  Q2 --> M2[Métrica de protección]
  M1 --> D[Regla de decisión]
  M2 --> D
```

## Una métrica necesita un contrato

Cada métrica necesita:

| Campo | Ejemplo |
|---|---|
| Nombre | `median_identification_seconds` |
| Dirección | como máximo |
| Umbral | 120 |
| Ventana | diez repeticiones de incidentes |
| Fuente | registro de eventos de repetición |
| Población | ingenieros de guardia en la prueba piloto |
| Tipo | resultado o salvaguarda |

Sin fuente ni ventana, un número no puede reproducirse. Sin un umbral, no puede sustentar una decisión.

## Resultado, salvaguarda y contramétrica

- **Métrica de resultado:** ¿mejoró el estado deseado?
- **Salvaguarda:** ¿siguió siendo verdadera una restricción fija?
- **Contramétrica:** ¿la mejora local desplazó costo o daño a otra parte?

En un flujo de trabajo de incidentes, la velocidad no basta. La corrección, las escrituras en producción, la carga de trabajo del operador y las alertas omitidas protegen contra un resultado rápido pero inseguro.

## Evidencia offline y online

La repetición offline es útil para la repetibilidad y la cobertura de casos límite. Un piloto acotado es útil para el comportamiento real, la confianza y los efectos en el flujo de trabajo. Ninguno de los dos sustituye al otro.

Usa la evidencia más barata que pueda responder a la decisión actual. No expongas a usuarios reales solo porque la implementación esté lista.

## Decide antes de medir

Escribe los caminos de éxito, fallo y ambigüedad antes de ver los resultados. De lo contrario, el equipo moverá el umbral para proteger la construcción.

Ejemplo:

- éxito: tasa de servicio correcto de al menos 0.9 y tiempo mediano de como máximo 120 segundos;
- fallo: cualquier escritura en producción o tasa de acierto inferior a 0.75;
- ambigüedad: mejora pequeña con varianza amplia, que requiere un conjunto de repeticiones más grande.

## Constrúyelo

El laboratorio valida un plan de medición, evalúa umbrales inclusivos, registra los valores faltantes y escribe `outputs/measurement-report.json`.

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Elimina la métrica de salvaguarda y observa por qué el plan se vuelve inválido incluso cuando las métricas de resultado permanecen.

## Ejercicios

1. Deriva tres preguntas a partir de un objetivo de resultado.
2. Añade una contramétrica que detecte el costo desplazado a otro rol.
3. Define la fuente, la población y la ventana de cada métrica.
4. Escribe las decisiones de éxito, fallo y ambigüedad antes de generar valores.
5. Identifica una métrica fácil de recopilar pero que no pueda cambiar la decisión. Elimínala.

## Lecturas adicionales

- [Basili, Software Modeling and Measurement: The Goal/Question/Metric Paradigm](https://drum.lib.umd.edu/items/8119803a-362b-42ec-b6ce-2311713e7236), para derivar mediciones operacionales a partir de objetivos explícitos.
- [Basili, Caldiera y Rombach, The Goal Question Metric Approach](https://www.cs.toronto.edu/~sme/CSC444F/handouts/GQM-paper.pdf), para aplicar el método como un sistema de retroalimentación y mejora.

## Lo que conservas

Conserva `outputs/measurement-report.json`. Define la compuerta de evidencia para la etapa de prototipo, piloto o producción.