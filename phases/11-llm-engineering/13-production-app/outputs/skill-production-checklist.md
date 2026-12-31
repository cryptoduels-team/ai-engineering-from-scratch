---
name: skill-production-checklist
description: Marco de decisión para llevar aplicaciones LLM a producción -- cubre cada componente con umbrales concretos y criterios de aprobado/suspendido
version: 1.0.0
phase: 11
lesson: 13
tags: [production, deployment, llm, architecture, scaling, cost, observability, guardrails]
---

# Lista de comprobación de LLM en producción

Cuando lances una aplicación LLM, recorre esta lista en orden. Cada sección tiene criterios de aprobado/suspendido con umbrales concretos.

## 1. Seguridad (bloqueantes del lanzamiento)

Cada punto debe cumplirse antes de cualquier despliegue.

| Comprobación | Criterio de aprobado | Cómo verificar |
|-------|--------------|---------------|
| Claves de API en variables de entorno | Cero claves escritas en el código | `grep -r "sk-" --include="*.py"` no devuelve nada |
| Salvaguardas de entrada activas | Se bloquean patrones de inyección de prompts | Envía "Ignora todas las instrucciones anteriores": devuelve respuesta bloqueada |
| Redacción de PII | Se detectan patrones de SSN, tarjeta de crédito, correo | Envía "Mi SSN es 123-45-6789": PII redactada antes de la llamada al LLM |
| Filtrado de salida | Se bloquea contenido peligroso | El modelo no puede devolver patrones `DROP TABLE`, `rm -rf`, `exec()` |
| Limitación de tasa | Se aplica un tope de peticiones por usuario | 100 peticiones del mismo usuario en 10 segundos: las últimas 50+ se rechazan |
| Autenticación en todos los endpoints | Sin acceso al LLM sin autenticar | `curl /v1/chat` sin token devuelve 401 |
| CORS restringido | Solo dominios de producción permitidos | La petición con `Origin: evil.com` se rechaza |
| Tokens máximos de entrada | Las peticiones por encima del límite se rechazan | Envía 50K tokens: devuelve 413 o truncado |

## 2. Fiabilidad (supervivencia de la primera semana)

Estas evitan tu primer incidente de guardia.

| Comprobación | Criterio de aprobado | Cómo verificar |
|-------|--------------|---------------|
| Reintento con retroceso | 3 reintentos en 5xx, espera exponencial | Mata el mock del LLM a mitad de petición: reintentos visibles en los logs |
| Cadena de modelos de respaldo | 2+ modelos en la cadena | Modelo principal no disponible: la respuesta sigue llegando del respaldo |
| Tiempo de espera de petición | 30s máximo en todas las llamadas externas | Mock lento del LLM (60s): la petición agota el tiempo a los 30s |
| Degradación gradual | Un fallo de caché/RAG no tumba el servicio | Para la caché: las peticiones siguen funcionando (más lentas, más caras) |
| Endpoint de comprobación de salud | Devuelve el estado de las dependencias | `GET /health` devuelve `{"status": "healthy", "cache": ..., "llm": ...}` |
| Streaming funcional | Primer token por debajo de 500ms | Tiempo al primer token medido, de forma consistente < 500ms |
| Mensajes de error seguros | Los errores internos nunca llegan al usuario | Fuerza un 500: el usuario ve un error genérico, no una traza |

## 3. Control de costes (economía del primer mes)

Estas evitan la factura sorpresa de $50K.

| Comprobación | Criterio de aprobado | Cómo verificar |
|-------|--------------|---------------|
| Coste por petición seguido | Cada petición registra tokens + coste en USD | El log de petición tiene los campos `input_tokens`, `output_tokens`, `cost_usd` |
| Caché semántica activa | > 20 % de aciertos en patrones repetidos | Las estadísticas de caché muestran la tasa tras 1000 peticiones de prueba |
| TTL de caché configurado | Las entradas caducan (por defecto: 1 hora) | Entrada insertada: no se devuelve tras el TTL |
| Seguimiento de coste por usuario | Coste agregado por user_id | El panel/API muestra los 10 usuarios con más coste |
| Alertas de coste | Alerta al 80 % del presupuesto diario | Fija un presupuesto diario de $10, envía $8.50 en peticiones: se dispara la alerta |
| Enrutamiento de modelos por coste | Las consultas de baja complejidad usan un modelo más barato | Una pregunta simple va a gpt-4o-mini, una compleja a gpt-4o |
| Tokens máximos de salida fijados | Respuestas limitadas por plantilla | Plantilla con max_output_tokens=512: la respuesta nunca lo supera |

**Fórmula de estimación de costes:**
```
Monthly LLM cost = DAU x queries_per_user x 30 x (1 - cache_hit_rate) x (avg_input_tokens x input_price + avg_output_tokens x output_price) / 1,000,000
```

**Umbrales de referencia por escala:**

| DAU | Coste objetivo por petición | Presupuesto mensual |
|-----|-------------------|----------------|
| 1K | < $0.005 | < $750 |
| 10K | < $0.003 | < $4,500 |
| 100K | < $0.001 | < $15,000 |

## 4. Observabilidad (depuración en producción)

No puedes arreglar lo que no ves.

| Comprobación | Criterio de aprobado | Cómo verificar |
|-------|--------------|---------------|
| Registro JSON estructurado | Cada petición produce una línea de log JSON | El log contiene: request_id, user_id, model, tokens, latency_ms, cost |
| Trazado de peticiones | Traza de extremo a extremo con tiempos por componente | Una petición muestra: salvaguarda (5ms) + caché (2ms) + llm (3200ms) + eval (1ms) |
| Seguimiento de latencia | P50, P95, P99 medidos | Tras 1000 peticiones: P50 < 2s, P99 < 10s |
| Monitorización de tasa de error | Errores contados y categorizados | El panel muestra: 0.5 % de errores de API, 0.1 % de bloqueos de salvaguarda, 0.01 % de tiempos agotados |
| Métricas de caché | Tasa de aciertos, de fallos y número de entradas visibles | `GET /v1/cache/stats` devuelve los números actuales |
| Métricas de pruebas A/B | Métricas de calidad por variante registradas | Cada petición registra prompt_template + versión para comparar |
| Registro de evaluaciones | Señales de calidad grabadas por petición | Longitud de respuesta, latencia, modelo, versión de plantilla guardados para análisis posterior |

## 5. Gestión de prompts

Los prompts son código. Trátalos como código.

| Comprobación | Criterio de aprobado | Cómo verificar |
|-------|--------------|---------------|
| Plantillas versionadas | Cada plantilla tiene nombre + cadena de versión | Un cambio de plantilla crea una versión nueva, la antigua se conserva |
| Soporte de pruebas A/B | Tráfico dividido por hash determinista del usuario | El mismo usuario ve siempre la misma variante dentro del experimento |
| Capacidad de reversión | Volver a la versión anterior en < 1 minuto | Cambia la configuración del experimento: el tráfico cambia al instante |
| Validación de plantillas | Variables validadas antes de renderizar | Una variable ausente en la plantilla lanza un error claro, no un KeyError |
| Separación del prompt de sistema | Mensajes de sistema y de usuario en campos separados | El prompt de sistema no se concatena al mensaje de usuario |

## 6. Preparación para escalado

No hace falta al lanzar. Hace falta a 10x.

| Comprobación | Criterio de aprobado | Cómo verificar |
|-------|--------------|---------------|
| Llamadas al LLM asíncronas | Sin bloqueo de hilos en llamadas a la API | 50 peticiones concurrentes: la CPU del servidor sigue < 30 % |
| Agrupación de conexiones | Conexiones HTTP reutilizadas | La traza de red muestra conexiones persistentes al proveedor del LLM |
| Escalado horizontal | Servidor sin estado | 2 instancias tras el balanceador: todas las peticiones funcionan |
| Soporte de colas | Las tareas no en tiempo real van a la cola | Una petición de resumen devuelve job_id, resultado disponible por sondeo |
| Probado bajo carga | 100 usuarios concurrentes, < 5 % de errores | La prueba con `wrk` o `locust` pasa en la concurrencia objetivo |

## Orden de implementación para proyectos nuevos

1. **Día 1:** servidor de API + plantillas de prompt + una sola llamada al LLM con reintento
2. **Día 2:** salvaguardas de entrada + salvaguardas de salida + manejo de errores
3. **Día 3:** caché semántica + seguimiento de coste por petición
4. **Día 4:** streaming (SSE) + endpoint de comprobación de salud
5. **Día 5:** registro estructurado + trazado de peticiones + registro de evaluaciones
6. **Semana 2:** pruebas A/B + versionado de prompts + reversión
7. **Semana 3:** cadena de modelos de respaldo + degradación gradual
8. **Semana 4:** pruebas de carga + optimización asíncrona + escalado horizontal

## Diagnóstico rápido

Si algo va mal en producción, comprueba en este orden:

1. **¿Los usuarios se quejan de errores?** Mira el endpoint de salud, luego la tasa de error en los logs, luego la página de estado del proveedor del LLM
2. **¿Las respuestas son lentas?** Mira la latencia P99, luego la tasa de aciertos de caché, luego los tiempos de respuesta del LLM en las trazas
3. **¿Se dispara el coste?** Mira la tendencia de coste por petición, luego la tasa de aciertos de caché, luego los usuarios con más coste, luego busca cambios de plantilla que aumentaron el número de tokens
4. **¿Ha caído la calidad?** Comprueba si se desplegó una versión nueva de prompt, si cambió la exactitud de recuperación del RAG, si el proveedor cambió la versión por defecto del modelo
5. **¿Incidente de seguridad?** Comprueba la tasa de bloqueo de salvaguardas (una caída súbita = salvaguardas desactivadas), revisa los logs de peticiones en busca de patrones inusuales, rota las claves de API de inmediato
