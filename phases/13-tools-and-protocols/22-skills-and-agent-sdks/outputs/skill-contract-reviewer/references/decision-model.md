# Modelo de decisión de primitivas

Elige por responsabilidad. Más de una primitiva puede ser correcta.

| Necesidad | Primitiva | Frontera |
|---|---|---|
| Instrucción puntual | Prompt | Existe para la interacción actual |
| Valor predeterminado para todo el repositorio | AGENTS.md | Aplica mientras se trabaja en ese ámbito del repositorio |
| Método de tarea reutilizable | Agent Skill | Carga conocimiento procedimental para una tarea |
| Operación o dato externo | Herramienta MCP | Expone una capacidad invocable con un contrato de entrada |
| Reacción a un evento en tiempo de ejecución | Hook | Se ejecuta en un punto del ciclo de vida definido por el host |
| Transformación determinista | Código ordinario | Produce salida repetible sin juicio del modelo |
| Contexto aislado o en paralelo | Subagente | Delega una tarea acotada en una ventana de contexto aparte |

Un método de revisión de releases que consulta un servicio remoto puede usar a la vez una Agent Skill y una herramienta MCP. Las convenciones de pruebas del repositorio pueden añadir un AGENTS.md. Una auditoría posterior a una herramienta puede añadir un hook. El análisis estable pertenece al código ordinario. La investigación independiente que se beneficia del aislamiento de contexto puede usar un subagente.
