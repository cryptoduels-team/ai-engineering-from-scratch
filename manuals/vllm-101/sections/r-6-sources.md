# Fuentes

> Esta página ordena las fuentes del manual por autoridad.

Usa esta página para juzgar cuánto peso lleva un enunciado del manual.

Cuando dos fuentes discrepan, gana la de mayor rango, y la página lo dice.

| Rango | Fuente | Qué toma el manual de ella |
|---|---|---|
| 1 | el código fuente de vLLM en el release 0.31.0 | cada valor por defecto, cada nombre de flag, y cada mecanismo en la Parte 8 |
| 2 | nuestras propias ejecuciones en una NVIDIA L4 y un DGX Spark | cada número marcado como medido |
| 3 | los issues y pull requests de vLLM | las fallas conocidas y la historia de cada función |
| 4 | las notas de versión de vLLM | qué agregó, cambió, o eliminó cada release |
| 5 | la documentación de vLLM en el release 0.31.0 | comportamiento documentado, comprobado contra el código fuente |
| 6 | los papers | el diseño original de PagedAttention y de la decodificación especulativa |
| 7 | posts de blog y charlas del equipo de vLLM y de otros | contexto e historia, nunca un valor por defecto ni un número |

## Lo que no usamos

No usamos números de benchmark de proveedores ni de otros equipos como evidencia para una decisión. Donde el manual reporta un resultado de otro equipo, nombra al equipo una vez y dice que el número es de ellos.

Sources: this manual.