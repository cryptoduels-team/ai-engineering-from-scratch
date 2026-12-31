---
description: "Plantilla de paquete de escenario de Architect Foundations: límite, orquestación, contratos de herramientas, fiabilidad, evaluación y economía."
---

# Paquete de escenario de Architect Foundations

Completa este paquete para un escenario original. Después explica qué cambia en
cada una de las otras cinco categorías de contexto de la guía pública. Sustituye
las indicaciones entre corchetes por evidencia.

## 1. Límite del escenario

```text
Identificador del escenario:
Categoría de contexto de la guía pública:
Decisión que se busca fundamentar:
Usuarios y personas afectadas:
Acciones permitidas:
Acciones prohibidas:
Fuentes de entrada y sensibilidad de los datos:
Latencia y volumen:
Consecuencias de un fallo:
Persona con autoridad para decidir:
```

## 2. Arquitectura agéntica y orquestación

### Grafo de dependencias

```mermaid
flowchart LR
    A["Recepción"] --> B["Análisis acotado"]
    B --> C["Propuesta validada"]
    C --> D["Revisión independiente"]
    D --> E["Decisión humana"]
```

| ID de tarea | Motivo para separar el contexto | Prerrequisitos | Herramientas permitidas | Completa | Parcial | Bloqueada |
|---|---|---|---|---|---|---|
| [tarea] | [aislamiento, especialización, paralelismo o revisión] | [identificadores] | [nombres] | [criterio de aceptación] | [carencias concretas] | [estado necesario] |

```text
Prerrequisitos deterministas:
Decisiones adaptativas:
Límite de paralelismo:
Reglas para identificar resultados y resolver conflictos al combinarlos:
Política de reanudación, bifurcación y compactación:
```

## 3. Contratos de herramientas y MCP

| Herramienta o primitiva | Cuándo usarla | Cuándo evitarla | Esquema de entrada cerrado | Resultado y error | Alcance de la autorización | Efecto secundario |
|---|---|---|---|---|---|---|
| [nombre] | [regla de uso] | [regla de exclusión] | [esquema del objeto] | [complete, partial, blocked] | [alcance] | [ninguno o escritura acotada] |

Registra el esquema de entrada de cada herramienta en el paquete del validador como
`input_schema`. Indica el tipo de cada propiedad, exige únicamente propiedades
declaradas y establece `additionalProperties` en `false`. Incluso una herramienta
sin argumentos usa un esquema de objeto cerrado, con un objeto vacío en
`properties` y una lista vacía en `required`.

```json
{
  "type": "object",
  "properties": {
    "case_id": {"type": "string"}
  },
  "required": ["case_id"],
  "additionalProperties": false
}
```

```text
Alcance del servidor MCP:
Recursos:
Herramientas:
Prompts:
Política de descubrimiento progresivo:
Autorización de escritura:
Idempotencia y conciliación:
Provisión de secretos:
```

## 4. Configuración y flujo de trabajo de Claude Code

```text
Instrucciones en la raíz del proyecto:
Instrucciones importadas:
Reglas específicas por ruta y patrones de archivo probados:
Habilidades:
Comandos:
Agentes y herramientas permitidas:
Hooks e invariantes que garantizan:
Límite entre planificación y entrevista:
Configuración local del usuario excluida de la política del equipo:
```

### Integración continua sin interfaz interactiva

- [ ] Parte de un commit limpio y de entradas declaradas.
- [ ] Usa configuración de proyecto versionada.
- [ ] Tiene herramientas de revisión de solo lectura acotadas.
- [ ] Emite hallazgos estructurados con IDs estables.
- [ ] Ejecuta por separado las pruebas deterministas y los controles de políticas.
- [ ] Recibe los identificadores de los hallazgos previos para verificar las correcciones.
- [ ] Registra el modelo y la configuración del entorno de ejecución actuales.

## 5. Prompt y salida estructurada

```text
Criterios de evaluación:
Ejemplos de casos límite:
Versión del contrato del prompt:
Versión del esquema:
Representación de valores desconocidos o sin respaldo:
Política de selección de herramientas:
Validador de sintaxis:
Validador del esquema:
Validador semántico:
Validador de procedencia:
Límite de reintentos y contrato de retroalimentación:
Entradas y salida de la revisión independiente:
Decisión entre procesamiento por lotes y en tiempo real:
```

## 6. Gestión de contexto y fiabilidad

```text
Ubicación de los datos críticos:
Presupuesto de contexto:
Ubicación y esquema del manifiesto:
Ciclo de vida de las notas de trabajo:
Límites del contexto de los subagentes:
Paquete de compactación y reanudación:
Reglas para recortar las salidas de herramientas:
Propagación de los estados complete, partial y blocked:
Campos de procedencia:
Reglas sobre fechas y conflictos entre fuentes:
Comprobaciones de extracción y presentación por tipo de contenido:
Tipos de evidencia que respaldan el nivel de confianza:
Estratos y muestra aleatoria para revisión humana:
Responsables de atender los casos derivados:
```

## 7. Casos de prueba de fallos

| ID | Fallo inducido | Detección | Contención | Reintento o derivación | Evidencia persistente | Responsable |
|---|---|---|---|---|---|---|
| [fallo] | [condición] | [señal] | [detención segura] | [regla] | [artefacto] | [rol] |

Cobertura requerida:

- [ ] Prerrequisito de orquestación, resultado parcial o reanudación obsoleta.
- [ ] Error de validación de una herramienta, falta de autorización, conflicto, tiempo de espera agotado o efecto secundario desconocido.
- [ ] Alcance de reglas de Claude Code, permiso, hook o fallo de CI limpio.
- [ ] Fallo semántico o de procedencia con esquema válido.
- [ ] Hecho perdido, fuente en conflicto, tipo de contenido o fallo de escalado.

## 8. Decisiones de arquitectura

Completa un registro por cada elección importante.

```text
ID de la decisión:
Contexto y factores condicionantes:
Opción elegida:
Alternativas descartadas:
Concesión aceptada:
Evidencia:
Condición para revisar la decisión:
Responsable:
```

## 9. Diferencias entre escenarios

Repite para los seis contextos, incluido el escenario principal.

```text
Categoría de contexto:
Invariantes principales que se mantienen:
Nueva fuente o nuevo límite de autoridad:
Nuevo requisito de herramientas o de MCP:
Nuevo requisito de configuración de Claude Code:
Nuevo requisito de salida y validación:
Nuevo riesgo de contexto y de derivación:
Control eliminado o añadido y justificación:
```

## 10. Revisión y traspaso

```text
Responsable de la decisión:
Responsable de la implementación:
Revisor independiente:
Resultado de la validación:
Identificadores de hallazgos y decisiones tomadas:
Artefactos de evidencia:
Riesgos residuales y responsables:
Alternativa en caso de fallo:
Alcance del despliegue:
Cambios de modelo, API, SDK, Claude Code o MCP que exigen revisión:
Fecha de la próxima verificación:
```

Recomendación de lanzamiento:

- [ ] Bloqueado a la espera de autoridad, política, evidencia o corrección de arquitectura.
- [ ] Listo para un piloto en paralelo sin efectos reales o de solo lectura.
- [ ] Listo para uso acotado con revisión humana.
- [ ] Listo para automatizar una tarea concreta de bajo riesgo.

Razonamiento:

```text
[Indica qué escenarios y fallos se probaron, qué invariantes aprobaron, qué sigue incierto y quién es responsable de la decisión.]
```
