---
name: skill-contract-reviewer
description: Valida un paquete de Agent Skill y elige la primitiva correcta de instrucción, capacidad o ciclo de vida antes de implementarlo.
license: MIT
metadata:
  lesson: "22"
---

# Revisor del contrato de skills

Usa esta skill cuando un flujo de trabajo esté a punto de convertirse en un artefacto de agente reutilizable.

1. Fija `SKILL_ROOT` al directorio absoluto que contiene este `SKILL.md`
   instalado. No supongas que el directorio de trabajo del proceso es el paquete.
2. Fija `TARGET_ROOT` al directorio de trabajo original del espacio de trabajo y
   resuelve el directorio propuesto de la skill bajo esa raíz.
3. Lee `$SKILL_ROOT/references/contract.md` y valida los campos de identidad
   portables de `SKILL.md`.
4. Lee `$SKILL_ROOT/references/decision-model.md` y separa el contexto del
   repositorio, el método reutilizable, la capacidad externa, el momento del
   ciclo de vida, la lógica determinista y la delegación aislada.
5. Antes de ejecutar, muestra el vector de argumentos resuelto exacto. Ejecuta
   `python3 "$SKILL_ROOT/scripts/check_skill.py" "$TARGET_SKILL"`, donde
   `TARGET_SKILL` es el directorio absoluto propuesto de la skill bajo
   `TARGET_ROOT`.
6. Inspecciona el informe JSON. Corrige todos los errores antes de hablar de
   extensiones específicas del host.
7. Compara el artefacto propuesto con
   `$SKILL_ROOT/assets/task-shapes.json` y devuelve el conjunto componible más
   pequeño de primitivas.

No afirmes que una extensión en tiempo de ejecución forme parte del contrato portable. No trates una skill válida como permiso para ejecutar scripts o acceder a herramientas.

Devuelve el informe de validación, las primitivas seleccionadas y una frase que explique cada selección. Incluye evidencia de ejecución con la ruta resuelta del script, la ruta resuelta del objetivo, el cwd, el argv exacto y el código de salida. Si el host no puede exponer alguna de esas observaciones, márcala como no verificada en lugar de inventarla.
