# Especialización de roles — Planificador, Crítico, Ejecutor, Verificador

> La descomposición multiagente más común en 2026: un agente planifica, otro ejecuta, otro critica o verifica. MetaGPT (arXiv:2308.00352) lo formaliza como SOP codificados en prompts de rol — Product Manager, Architect, Project Manager, Engineer, QA Engineer — siguiendo `Code = SOP(Team)`. ChatDev (arXiv:2307.07924) encadena diseñador, programador, revisor y tester mediante una "chat chain" (cadena de chat) con "dehalucinación comunicativa" (los agentes solicitan explícitamente los detalles faltantes). El verificador es el rol que sostiene todo: Cemri et al. (MAST, arXiv:2503.13657) muestran que todo fallo multiagente puede rastrearse hasta una verificación ausente o rota. PwC reportó una ganancia de precisión de 7× (10% → 70%) gracias a bucles de validación estructurados en CrewAI.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 04 (Primitive Model), Fase 16 · 05 (Supervisor)
**Tiempo:** ~60 minutos

## Problema

Los sistemas multiagente genéricos producen resultados genéricos. Tres programadores en un chat de grupo escriben tres variantes del mismo código mediocre. Puedes añadir más agentes, añadir más rondas, y aun así no cruzar el umbral de calidad.

La solución no son más agentes — son agentes *diferentes*. Asigna roles distintos. Dale al crítico herramientas que el planificador no tiene. Dale al verificador una suite de pruebas objetiva. Ahora el sistema tiene desacuerdo interno con corrección fundamentada, y no solo conjeturas en paralelo.

## Concepto

### Los cuatro roles canónicos

**Planificador.** Lee el objetivo y produce una lista de pasos o una especificación. Herramientas: recuperación de conocimiento, documentación. Salida: plan estructurado.

**Ejecutor.** Lee un paso del plan a la vez y produce el artefacto. Herramientas: las herramientas reales de trabajo (compilador de código, shell, cliente de API). Salida: el artefacto.

**Crítico.** Lee la salida del ejecutor contra la intención del planificador. Herramientas: acceso de solo lectura al artefacto, análisis estático. Salida: aceptar/rechazar con razones.

**Verificador.** Lee el artefacto y ejecuta una comprobación determinista. Herramientas: runner de pruebas, comprobador de tipos, validador de esquemas. Salida: pasa/falla con evidencia.

El crítico es subjetivo, con opiniones marcadas, a menudo basado en LLM. El verificador es objetivo, determinista, a menudo basado en código. No son el mismo rol.

### El patrón SOP de MetaGPT

MetaGPT (arXiv:2308.00352) codifica los SOP de ingeniería de software como prompts de rol:

- **Product Manager** escribe el PRD.
- **Architect** produce el diseño del sistema.
- **Project Manager** divide las tareas.
- **Engineer** implementa.
- **QA Engineer** ejecuta las pruebas.

Cada rol tiene un esquema estricto de entrada/salida. El prompt de rol dice qué *es* el rol y qué *debe producir*. La formulación `Code = SOP(Team)` — los SOP deterministas convierten un equipo de LLMs en un pipeline predecible.

### La dehalucinación comunicativa de ChatDev

ChatDev añade un movimiento clave: cuando un ejecutor necesita un detalle específico que no estaba en el plan, pregunta explícitamente al diseñador antes de continuar. Esto previene el fallo clásico de los LLM de inventar el detalle de manera plausible.

Implementación: el prompt de rol incluye "cuando necesites información específica que no te hayan dado, pregunta por su nombre al rol correspondiente antes de producir salida".

### Por qué el verificador es el más importante

Cemri et al. (MAST) rastrearon 1642 fallos de ejecución multiagente. El 21.3% fueron brechas de verificación — el sistema entregó una respuesta que nadie había comprobado. El 79% restante suele rastrearse hasta "había una comprobación que falló en silencio o nunca se ejecutó". La verificación es el rol que sostiene todo.

PwC reportó (despliegues con CrewAI, 2025) que añadir un bucle de validación estructurado llevó la precisión del 10% al 70%. Una ganancia de 7× por un solo rol.

### Crítico vs verificador

- Un crítico es un LLM que revisa la calidad de un artefacto. Subjetivo. Puede dejarse engañar por prosa plausible.
- Un verificador es un programa determinista que se ejecuta sobre el artefacto. Objetivo. Da pasa/falla con evidencia.

Usa ambos. El crítico detecta cuestiones de gusto que el verificador no sabe articular. El verificador detecta bugs que el crítico no puede ver porque solo aparecen en tiempo de ejecución.

### El antipatrón

Cada rol de tu sistema es un LLM y la salida de cada rol es "a mí me parece bien". Modo de fallo clásico de MAST. Añade al menos un verificador cuyo pasa/falla lo decida el código, no un LLM.

### Mapeos a frameworks

- **CrewAI** — `Agent(role, goal, backstory)` es la superficie de especialización por excelencia.
- **LangGraph** — los nodos pueden tener prompts especializados; las aristas imponen el pipeline.
- **AutoGen** — ConversableAgents específicos por rol con nombres de una sola palabra en un GroupChat.
- **OpenAI Agents SDK** — herramientas de handoff entre Agents especializados por rol.

```figure
swarm-roles
```

## Constrúyelo

`code/main.py` implementa un pipeline de 4 roles que construye una función de Python sencilla:

- **Planificador** produce una especificación.
- **Ejecutor** genera una cadena de código.
- **Crítico** (simulado con LLM) señala problemas evidentes.
- **Verificador** ejecuta el código generado en un sandbox (`exec`) contra un caso de prueba.

La demo se ejecuta dos veces: una en la que el ejecutor produce código correcto (crítico y verificador pasan ambos), y otra en la que el ejecutor produce código fuera de especificación (el crítico pasa por alto el bug porque parece plausible, el verificador lo detecta porque la prueba falla).

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

## Úsalo

`outputs/skill-role-designer.md` toma una tarea y produce la lista de roles (3-5 roles), el esquema de entrada/salida por rol y la comprobación del verificador. Usa esto antes de conectar los agentes en un framework.

## Lánzalo

Lista de comprobación:

- **Al menos un verificador determinista.** Nunca todo-LLM.
- **Esquema de I/O explícito por rol.** El planificador devuelve una especificación, no prosa; el ejecutor lee ese esquema.
- **Dehalucinación comunicativa.** El ejecutor debe preguntar al planificador cuando falta información; nunca inventarla.
- **Secuencia crítico/verificador.** Ejecuta primero el crítico (barato, detecta problemas de diseño) y después el verificador (lento, detecta bugs).
- **Presupuesto de bucle.** Máximo 2 rondas de revisión crítico-ejecutor antes de escalar a un humano.

## Ejercicios

1. Ejecuta `code/main.py` y observa cómo el verificador detecta el bug que el crítico pasó por alto. Añade una comprobación de análisis estático (contar las ocurrencias de `return`) como verificador adicional. ¿Qué detecta esta comprobación que no detecta la prueba en tiempo de ejecución?
2. Añade un 5.º rol: "analista de requisitos", que traduzca el deseo del usuario en una especificación lista para el planificador. ¿Qué solicitudes de dehalucinación comunicativa deberían fluir hacia él?
3. Lee la Sección 3 de MetaGPT ("Agents"). Enumera el esquema de entrada/salida de cada uno de los 5 roles de MetaGPT.
4. Lee el diagrama de la cadena de chat de ChatDev (Figura 3 de arXiv:2307.07924). Identifica dónde la dehalucinación comunicativa rompe un bucle que de otro modo sería infinito.
5. La ganancia de precisión de 7× de PwC vino de los bucles de verificación. Plantea una hipótesis sobre tres tareas en las que añadir un verificador no ayudaría — en las que la comprobación determinista de la corrección es imposible o prohibitivamente cara.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|------------------------|------------------------|
| Especialización de roles | "Agentes distintos, trabajos distintos" | System prompts distintos, ajustados para los roles de planificador/ejecutor/crítico/verificador. |
| Patrón SOP | "Procedimiento operativo estándar codificado" | El encuadre de MetaGPT: esquemas estrictos de I/O por rol convierten un equipo en un pipeline. |
| Dehalucinación comunicativa | "Preguntar antes de inventar" | Patrón de ChatDev: el ejecutor pregunta al planificador cuando falta un detalle en lugar de inventarlo. |
| Crítico | "Revisor LLM" | Revisor subjetivo y con opiniones marcadas. Detecta cuestiones de gusto. Puede dejarse engañar por prosa plausible. |
| Verificador | "Comprobación determinista" | Pasa/falla basado en código. Runner de pruebas, comprobador de tipos, validador de esquemas. No se deja engañar. |
| Brecha de verificación | "Nadie comprobó" | 21.3% de los fallos de MAST. Respuesta entregada sin una comprobación que habría detectado el bug. |
| Bucle de revisión | "El crítico lo devuelve" | El rechazo del crítico dispara una reejecución del ejecutor con retroalimentación. Necesita un presupuesto. |
| Antipatrón todo-LLM | "A mí me parece bien" | Cada rol es un LLM, sin comprobación determinista. Fallo clásico de MAST. |

## Lecturas adicionales

- [Hong et al. — MetaGPT: Meta Programming for Multi-Agent Collaboration](https://arxiv.org/abs/2308.00352) — el paper de referencia sobre SOP como prompt de rol
- [Qian et al. — Communicative Agents for Software Development (ChatDev)](https://arxiv.org/abs/2307.07924) — cadena de chat + dehalucinación comunicativa
- [Cemri et al. — Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657) — taxonomía MAST; las brechas de verificación son el 21.3% de los fallos
- [CrewAI docs — Agent roles](https://docs.crewai.com/en/introduction) — superficie de especificación de roles en producción