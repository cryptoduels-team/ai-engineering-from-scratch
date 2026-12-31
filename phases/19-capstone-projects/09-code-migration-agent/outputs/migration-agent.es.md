---
name: skill-migration-agent
description: Construye un agente de migración de código a nivel de repositorio que combina recetas deterministas con un bucle de agente de respaldo, supera MigrationBench y publica una taxonomía de fallos.
---

Dado un repo Java 8 o Python 2, produce una rama migrada (a Java 17 o Python 3.12) con suite de pruebas verde y regresión de cobertura mínima. Evalúa sobre el subconjunto de 50 repos de MigrationBench.
