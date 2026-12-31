# Demo de investigación de extremo a extremo

> Una demo es el lugar donde todos los contratos que escribiste antes tienen que funcionar en conjunto. Si alguno de ellos se filtra, la demo es la lección que lo detecta.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones 50-53 de la Fase 19
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Conectar de extremo a extremo el bucle de auto-research: semilla de hipótesis, ejecutor de experimentos, planificador, bucle de crítica y escritor de papers.
- Componer las primitivas de las cuatro lecciones anteriores del Track D mediante imports simples de Python, no de un framework.
- Ejecutar el bucle hasta un final autoterminado y emitir un único informe de demo que enumere la salida de cada etapa.
- Mantener la demo determinista de modo que la suite de tests pueda verificar la forma final.
- Revelar un modo de fallo claro cuando el contrato de cualquier etapa se rompe, para que la etapa siguiente no se ejecute con una entrada rota.

```figure
ch-research-pipeline
```

## Qué se compone aquí

```mermaid
flowchart LR
    Seed[Hipótesis semilla] --> Sched[Planificador de iteraciones]
    Sched --> Exp[Ejecutor de experimentos]
    Exp --> Bus[Bus de resultados]
    Bus --> Sched
    Bus --> Trig[Criterio para iniciar el artículo]
    Trig --> Pick[Selector del mejor resultado]
    Pick --> Critic[Bucle de crítica]
    Critic --> Writer[Escritor de papers]
    Writer --> Report[Reporte de demo]
```

Seis etapas. La semilla es una lista de tres hipótesis. El planificador ejecuta seis experimentos distribuidos entre ellas, con tres ranuras paralelas. El bus reporta uno o más triggers de paper. El selector escoge el único mejor resultado. El bucle de crítica itera sobre un borrador construido a partir de ese resultado. El escritor de papers emite el LaTeX final, el BibTeX y el manifiesto.

## Por qué importar y no copiar

Cada lección anterior incluye un `main.py` con dataclasses y funciones públicas. La demo los importa ajustando `sys.path` al directorio padre de cada lección. Esto no es cableado de framework; es el mismo import que ya usan los archivos de test de las lecciones anteriores.

```mermaid
flowchart TB
    Demo[57: demo de extremo a extremo] --> A[54: PaperWriter]
    Demo --> B[55: CriticLoop]
    Demo --> C[56: IterationScheduler]
    Demo --> Inline[Stub inline: semilla y ejecutor]
```

El stub en línea sustituye a las lecciones cincuenta a cincuenta y tres: un pequeño generador de hipótesis semilla y una función de recompensa síncrona. El usuario puede cambiar el stub en línea por las primitivas reales de esas lecciones ajustando dos imports.

## Garantías de determinismo

La demo es determinista por construcción. El ejecutor de experimentos es numpy con semilla fija. El revisor del bucle de crítica recorre dimensiones fijas en un orden fijo. El generador de prosa del escritor de papers es el simulado de la lección cincuenta y cuatro. El selector UCB del planificador desempata por el orden de iteración, no por elección aleatoria.

Con la misma semilla, la demo emite el mismo informe. El test verifica esta propiedad ejecutando la demo dos veces y comparando el manifiesto.

## La forma del informe de la demo

```mermaid
flowchart TB
    Rep[DemoReport] --> Sch[scheduler_report]
    Rep --> Pick[best_branch y best_reward]
    Rep --> Cri[critic_result]
    Rep --> Pap[paper_manifest]
    Rep --> Term[stop_reason]
```

Cada campo proviene textualmente de la etapa aguas arriba. La demo no transforma ninguna salida; las compone. Ese es el test que la demo representa.

## Manejo de los modos de fallo

Cada etapa o tiene éxito o lanza un error tipado.

```text
Scheduler ........ devuelve SchedulerReport con stop_reason
                   en {queue_empty, max_experiments, deadline}
Best-result pick . lanza NoTriggerError si no disparó ningún trigger de paper
Critic loop ...... devuelve LoopResult con status converged o stopped
Paper writer ..... lanza PaperValidationError ante una ruptura de contrato
```

Un fallo en cualquier etapa cortocircuita la demo con una excepción tipada. Los tests fijan este contrato: `test_no_triggers_raises_typed_error` y `test_best_picker_raises_when_no_triggers` verifican que el selector lanza `NoTriggerError` / `BestResultError` cuando ninguna rama disparó un trigger, y que el escritor nunca se invoca.

## El selector del mejor resultado

El planificador emite triggers de paper por rama. El selector elige la rama con la recompensa media más alta entre todos los triggers. Los empates se resuelven alfabéticamente por el id de rama, de modo que la demo es determinista. El selector es una función pura pequeña; el test lo fija sobre un informe predeterminado del planificador.

## Conexión del bucle de crítica

El bucle de crítica de la lección cincuenta y cinco opera sobre un `MiniPaper`. La demo construye un `MiniPaper` a partir de la rama seleccionada poblando el abstract con el id de rama, creando dos secciones (Introducción y Resultados) y fijando `originality_tag` a partir de la recompensa media de la rama (alta si `>= 0.8`, media si `>= 0.6`, baja en caso contrario).

El revisor itera luego el borrador hasta la convergencia. La salida pasa al escritor de papers.

## Conexión del escritor de papers

El escritor de papers de la lección cincuenta y cuatro opera sobre la forma completa `Paper`, con figuras y bibliografía. La demo actualiza el `MiniPaper` convergido mediante `mini_to_full_paper`, que adjunta una figura para la rama seleccionada y una pequeña bibliografía sintética construida a partir de la unión de las claves de cita que sugirió el crítico. Cada cita que añade la demo también se añade a la lista de bibliografía, de modo que la validación pasa.

## Cómo leer el código

`code/main.py` define `BestResultError`, `NoTriggerError`, `DemoReport`, `pick_best_branch`, `build_mini_paper`, `mini_to_full_paper` y `run_demo`. Los imports del principio ajustan `sys.path` una vez y extraen `PaperWriter`, `CriticLoop` y `IterationScheduler` de sus lecciones.

`code/tests/test_e2e.py` cubre: la demo corre de extremo a extremo y emite un informe con los cinco campos poblados, el determinismo entre dos ejecuciones, NoTriggerError cuando ninguna rama cruza el umbral, PaperValidationError cuando se rompe el contrato del escritor, el manifiesto del paper contiene la figura de la rama seleccionada, y el motivo de parada del planificador es uno de los valores esperados.

## Para ir más allá

Tres extensiones que vale la pena conectar una vez que la demo esté en verde. Primero, estado persistente: el resultado de cada etapa se escribe en un pequeño almacén JSON, de modo que un reinicio puede reanudar sin volver a ejecutar las etapas baratas. Segundo, un dashboard: los eventos de traza del planificador y del bucle de crítica se representan como una única línea de tiempo. Tercero, llamadas reales al modelo: sustituye el generador de prosa simulado y el crítico determinista por versiones dirigidas por el modelo; el cableado no cambia.

El trabajo de la demo es probar que la composición es la arquitectura. Cinco lecciones, cuatro imports, un informe. La próxima vez que añadas una etapa, el cableado crece exactamente en una línea.