# Elegir deliberadamente entre prototipo, piloto o producción

> Son entornos de aprendizaje distintos, no niveles de pulido. Elige la etapa que responda a la incógnita actual con la menor consecuencia innecesaria.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14, lecciones 50 a 52
**Tiempo:** ~70 minutos

## Objetivos de aprendizaje

- Elegir una etapa de construcción a partir de la incógnita, la audiencia, los datos, la consecuencia y la preparación.
- Definir controles específicos de la etapa y criterios de salida.
- Evitar que los prototipos se conviertan silenciosamente en sistemas de producción.
- Aplazar la autoridad real hasta que la evidencia y las operaciones la justifiquen.

## Tres preguntas distintas

| Etapa | Pregunta principal |
|---|---|
| Prototipo | ¿Puede este mecanismo siquiera producir la evidencia? |
| Piloto | ¿Funciona de manera segura con una audiencia real acotada y condiciones reales? |
| Producción | ¿Podemos responsabilizarnos de él de forma continua con el nivel de fiabilidad y riesgo prometido? |

Un prototipo puede estar técnicamente completo y aun así ser desechable. Un piloto puede usar datos de producción manteniéndose limitado en audiencia y autoridad. La producción comienza cuando la organización acepta una responsabilidad continua.

## Prototipo

Use un prototipo cuando la incógnita no requiera usuarios reales ni datos reales. Manténgalo:

- desechable;
- aislado;
- limitado en comportamiento;
- explícito respecto a la pregunta de aprendizaje;
- libre de garantías operativas falsas.

No optimice la arquitectura antes de que el mecanismo se gane otra etapa.

## Piloto

Use un piloto cuando la incógnita requiera comportamiento real, datos realistas o un flujo de trabajo real, pero la consecuencia o la preparación aún no sean compatibles con un despliegue amplio.

Un piloto necesita:

- una audiencia designada;
- un responsable humano;
- duración y autoridad acotadas;
- auditoría y reversión;
- umbrales de resultado y de barreras de seguridad;
- criterios de salida para expandir, revisar o detener.

## Producción

La producción necesita más que el despliegue:

- objetivo de nivel de servicio;
- titularidad de las guardias y de los incidentes;
- revisión de seguridad y privacidad;
- controles de costos y capacidad;
- reversión y recuperación;
- monitoreo continuo;
- una ruta de retirada.

```mermaid
flowchart LR
  U[Desconocido] --> R{¿Necesita usuarios o datos reales?}
  R -->|No| P[Prototipo]
  R -->|Sí| C{¿Consecuencia acotada y operaciones listas?}
  C -->|No| L[Piloto]
  C -->|Sí| D[Producción]
```

## Deriva de etapa

El código de prototipo se vuelve peligroso cuando adquiere usuarios, datos o autoridad sin adquirir titularidad. Marque los límites de prototipo y piloto en la configuración, el control de acceso, la telemetría y la documentación. Un banner de advertencia no es suficiente.

La etapa debería ser observable desde el propio sistema.

## Constrúyalo

El laboratorio elige una etapa a partir del contexto de decisión, devuelve los controles requeridos y escribe `outputs/stage-decisions.json`.

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Cambie el ejemplo de piloto a uno de baja consecuencia con preparación operativa. Explique qué evidencia adicional justificaría la producción.

## Ejercicios

1. Clasifique tres proyectos actuales por etapa de aprendizaje, no por estado de despliegue.
2. Escriba criterios de salida de piloto que incluyan una decisión de detención.
3. Añada un control técnico que impida que un prototipo llegue a los datos de producción.
4. Identifique la primera responsabilidad operativa que convierte la construcción en producción.
5. Diseñe un comprobante de reversión para el piloto acotado.

## Lecturas adicionales

- [Barry Boehm, A Spiral Model of Software Development and Enhancement](https://dl.acm.org/doi/10.1145/12944.12948), para alinear el compromiso de cada iteración con el riesgo resuelto.
- [Fagerholm et al., Building Blocks for Continuous Experimentation](https://doi.org/10.1145/2601248.2601276), sobre las condiciones organizacionales y técnicas necesarias para ejecutar experimentos de manera continua.

## Lo que conserva

Conserve `outputs/stage-decisions.json`. Registra por qué cada etapa está justificada y qué controles deben existir antes de la siguiente.