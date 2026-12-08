# Feature: Traducción 100% al español neutro de ai-engineering-from-scratch

## Specs

Fork `Y:/DEV/ai-engineering-from-scratch` (base upstream `2ffed0d60`), rama local
`changeset/i18n-es-phase-00`. Objetivo del usuario, verbatim:

> "Traduce de forma autónoma el 100% del contenido visible para el usuario del repositorio ... a un español neutro natural, técnico y de alta calidad, superando ampliamente las traducciones automáticas básicas del CI original."

> "Avanza fase por fase ... manteniendo un historial de commits limpio y ordenado en la rama local; no des por finalizado el bucle hasta haber auditado y verificado que el 100% del contenido del proyecto está traducido y validado ... sin hacer git push ni abrir ningún Pull Request".

> "Puedes usar hasta 5 conexiones concurrentes. No derives todo en un solo subagente. Por fases, despliega varios para que repartan la carga. Y aparte de traducir, tienes que verificar luego la traducción, no te fies de los primeros sub-agentes que implementen."

S1: 542 lecciones (`phases/*/*/docs/en.md`), cada una con su `i18n/es/phases/<fase>/<lección>/docs/es.md`.
S2: Calidad: español neutro (sin voseo, sin marcas regionales), terminología de `i18n/es/GLOSSARY.md`, defectos documentados (trampa/Primero/suave máxima/embebedidos) prohibidos.
S3: Verificación doble: validador `scripts/pg_validate_es.py` (centinelas + glosario) + revisión independiente (subagentes distintos de los traductores) por muestra por fase.
S4: Empaquetado: ramas locales `changeset/i18n-es-phase-NN` con commits limpios convencionales; NUNCA push ni PR.
S5: Prohibido tocar archivos fuera del worktree de sesión y de `Y:/DEV/ai-engineering-from-scratch`.
S6 (ampliación, decisión owner 2026-12-05): el fork irá en español sin depender del upstream: el 100% del contenido visible debe quedar en español neutro — incluyendo títulos de lecciones/descripciones de fase en `site/data.js`, páginas estáticas (about, books, roadmap, assessment, interviews…), hubs de fase, glosario y cheat-sheets. Los archivos de la preview (`site/*.html`, `site/data.js`) se hornean post-build; los mapas de traducción viven en `i18n/es/site/` para reproducibilidad.

## Tasks

- T1 (S1,S2): Fase 00 — 13/13. DONE [changeset/i18n-es-phase-00]
- T2 (S1,S2): Fase 01 Math — 22 lecciones. Estado: 16/22 (01-16), faltan 17-22.
- T3 (S1,S2): Fase 11 LLM Eng — 17 lecciones. 0/17.
- T4 (S1,S2): Fase 14 Agent Eng — 54 lecciones. 0/54.
- T5 (S1,S2): Fases 02-10, 12, 13 (2/30), 15-19 — resto (~440).
- T6 (S3): Validación doble por fase (subagente verificador independiente).
- T7 (S4): Changeset per-phase + commits limpios + log de traccción.
- T8 (S3): Auditoría final 100%: contador 542 es.md en i18n/es/phases; pg_validate_es.py 0 problemas.

## Log

- L1 ( viability): User request original: traducción completa fork propio. Decisión owner: parar batch GLM automático, traducción "a mano" supervisada; después goal mode con workers por fase (fase 01 reanudada, 16/22 logrados antes del corte).
- L2: qdiv0 endpoint OK (https://api.qdiv0.com/v1, OPENAI_BASE_URL + LLM_MODEL=unlimited:z.ai/glm-5.3-flash). Testa ~2min/lección media general.
- L3: Fix as_posix Windows en translate_lessons.py, en changeset/i18n-es-phase-00 (commit f473006a8), reaplicado tras checkout main del writer.
- L4: Validador pg_validate_es.py: 0 problemas en todo lo traducido hasta fase 01 lección 16.
