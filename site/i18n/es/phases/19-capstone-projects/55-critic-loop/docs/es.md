# Bucle del crítico

> Un crítico que devuelve "está bien" a la primera está roto. Un crítico que siempre devuelve "necesita trabajo" está roto. El crítico interesante es el que converge, y la convergencia hay que Ingeniarla.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 19, lecciones 50-53
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Puntuar un borrador de artículo en cinco dimensiones fijas: claridad, novedad, evidencia, metodología, trabajo relacionado.
- Aplicar la crítica de cada ronda como un diff de revisión estructurado en lugar de una reescritura libre.
- Detectar la convergencia comparando puntuaciones entre rondas; detenerse en caso de meseta, objetivo alcanzado o presupuesto agotado.
- Limitar las rondas con un presupuesto máximo de iteraciones para que un crítico que no converge no se ejecute indefinidamente.
- Emitir una traza por ronda para que el dashboard o la siguiente etapa puedan representar la trayectoria de las puntuaciones.

```figure
ch-critic-converge
```

## Por qué cinco dimensiones fijas

Un crítico libre es un modelo que devuelve un párrafo de sugerencias. La revisión de la ronda siguiente trata ese párrafo como contexto ambiental. No se puede verificar si la reescritura atiende la crítica, porque la crítica nunca tuvo estructura.

Cinco dimensiones dan al harness un contrato.

```mermaid
flowchart LR
    Draft[Borrador del artículo] --> Critic[Critic]
    Critic --> Scores
    Scores --> Clar[claridad 0-10]
    Scores --> Nov[novedad 0-10]
    Scores --> Ev[evidencia 0-10]
    Scores --> Meth[metodología 0-10]
    Scores --> Rel[relacionado 0-10]
    Scores --> Revs[sugerencias de revisión]
```

La puntuación es un vector. El harness observa cada dimensión a lo largo de las rondas. Una revisión que mejora la claridad pero hunde la evidencia es una regresión en evidencia, y la comprobación de convergencia lo detecta. Un crítico basado solo en un modelo no puede ofrecer esa garantía.

## La forma de la crítica

```mermaid
flowchart TB
    Critique[Critique] --> Scores[dict de puntuaciones]
    Critique --> Sugg[lista de sugerencias]
    Sugg --> S1[Sugerencia: dimension, target, edit]
    Critique --> Round[ronda int]
    Critique --> Reason[razón global str]
```

Cada sugerencia lleva la dimensión que mejora, la sección a la que apunta y una instrucción `edit` que el revisor puede aplicar. El revisor también es un callable. La lección incluye un revisor determinista que interpreta la instrucción de edición como una operación de anexo a la sección. Un revisor dirigido por un modelo interpretaría el mismo campo como un prompt. El contrato no cambia.

## Reglas de convergencia, en orden

El bucle del crítico termina cuando se dispara cualquiera de tres condiciones.

```mermaid
flowchart TB
    Start[Ronda n completada] --> A{¿Las cinco dimensiones son >= objetivo?}
    A -- sí --> Stop1[convergido: objetivo]
    A -- no --> B{¿Meseta detectada?}
    B -- sí --> Stop2[convergido: meseta]
    B -- no --> C{¿Ronda >= máximo?}
    C -- sí --> Stop3[detenido: presupuesto]
    C -- no --> Next[Ejecutar ronda n + 1]
```

El objetivo es el caso más estricto: cada una de las cinco dimensiones (claridad, novedad, evidencia, metodología, related_work) debe alcanzar `>= target_score` (por defecto `8.0`) antes de que el bucle devuelva éxito. Una media alta con una dimensión débil no basta. La detección de meseta compara la media de la ronda actual con la de la ronda anterior. Si la mejora queda por debajo de `plateau_epsilon` (por defecto `0.1`) durante dos rondas consecutivas, el bucle termina con `plateau`. El presupuesto es un límite estricto de rondas (por defecto `5`) y termina con `budget`.

El orden importa. El objetivo gana sobre la meseta, y la meseta gana sobre el presupuesto. Si la ronda tres alcanza el objetivo en la misma iteración en la que también se dispararía una meseta, el resultado es `target`, no `plateau`.

## Por qué la detección de meseta cubre dos rondas

Una meseta de una sola ronda es ruido. Un crítico real devuelve una puntuación ligeramente distinta en cada iteración incluso sobre un borrador fijo, porque la puntuación determinista sigue dependiendo de qué sugerencias se aplicaron y en qué orden. Exigir dos rondas consecutivas de meseta filtra ese ruido. Si el harness informa una meseta, el borrador ha dejado de mejorar de verdad.

## El crítico determinista de esta lección

La lección no llama a un modelo. El crítico incluido es un callable que puntúa un borrador según tres señales: longitud media del cuerpo de las secciones (claridad), número de figuras y de citas (evidencia) y un campo `originality_tag` en los metadatos del artículo (novedad). El revisor sabe cómo empujar cada puntuación al alza.

```text
clarity      crece cuando la longitud media del cuerpo de las secciones aumenta
novelty      crece cuando originality_tag se establece a "high"
evidence     crece cuando el figure_refs de una sección no está vacío
methodology  crece cuando existe una sección titulada "Method" con cuerpo
related-work crece cuando existe una sección titulada "Related Work" con cuerpo
```

El revisor interpreta cada sugerencia como un anexo dirigido. Tras la ronda uno, el harness puede observar que la puntuación sube. Las pruebas usan esta propiedad para comprobar que el bucle reduce la brecha.

## El contrato completo del bucle

```mermaid
sequenceDiagram
    autonumber
    participant H as Harness
    participant C as Critic
    participant R as Reviser
    H->>C: critique(draft, round=1)
    C-->>H: Critique{scores, suggestions}
    H->>R: revise(draft, suggestions)
    R-->>H: borrador revisado
    H->>H: verificación de convergencia
    alt converged
        H-->>H: detener con motivo
    else continue
        H->>C: critique(draft, round=2)
    end
```

El harness posee el contador de rondas, la traza y la comprobación de convergencia. El crítico posee la puntuación. El revisor posee el diff. Ninguno de los tres toca el estado de los demás.

## La salida de la traza

Cada ronda emite un evento de traza con el número de ronda, el vector de puntuaciones, la cantidad de sugerencias y el veredicto de convergencia. La traza completa se devuelve junto al borrador final. Un dashboard posterior puede representar el gráfico de puntuación por ronda. La siguiente lección, el planificador de iteraciones, lee la traza para decidir si vale la pena conservar la rama.

## Presupuestos que protegen contra malos críticos

Un crítico que produce sugerencias que nunca mejoran la puntuación hará que el bucle se bloquee en el techo máximo de iteraciones. La traza lo hace visible: cinco rondas, puntuaciones planas, veredicto `budget`. El usuario lee eso como un fallo del crítico, no como un fallo del borrador. La alternativa, mostrar solo el borrador final, oculta el diagnóstico. Un diseño que da prioridad a la traza lo saca a la luz.

## Cómo leer el código

`code/main.py` define `Critique`, `Suggestion`, el protocolo `Critic`, el protocolo `Reviser`, `CriticLoop` y una fábrica `make_deterministic_critic_pair` que devuelve el crítico determinista y un revisor correspondiente. Se incluye una forma mínima de `Paper` para que la lección sea autocontenida.

`code/tests/test_critic_loop.py` cubre: mejora monótona tras la primera ronda, convergencia por objetivo en un borrador ajustado, detección de meseta tras dos rondas planas, agotamiento del presupuesto cuando ninguna sugerencia mejora, aplicación de sugerencias por el revisor y forma de la traza.

## Para profundizar

Dos extensiones que cualquier implementación real querrá. Primero, pesos por dimensión: un artículo para un taller pondera la novedad más que la metodología; una revista pondera lo contrario. La comprobación de convergencia pasa a ser una media ponderada. Segundo, críticos emparejados: un crítico puntúa, un segundo crítico arbitra las sugerencias antes de que las vea el revisor. Ambas añaden valor, y ambas se componen sobre la misma forma `Critique`.

La apuesta es el vector de puntuaciones. Una vez que la crítica está estructurada, cada otra mejora, regla de convergencia, dashboard, crítico emparejado, se suma sin cambiar el bucle.