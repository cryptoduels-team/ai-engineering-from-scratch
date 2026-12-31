---
name: skill-catalog-builder
description: Construye un catálogo Agent Skill acotado a través de alcances de descubrimiento explícitos y reporta colisiones antes de cargar cuerpos de instrucción.
license: MIT
metadata:
  lesson: "24"
---

# Constructor de catálogo de skills

Usa esta skill cuando un host de agente necesite descubrimiento determinista a través de más de un directorio de skills.

1. Lee `references/discovery-contract.md`.
2. Revisa la política de host de ejemplo en `assets/scope-policy.json`; no supongas que su orden es universal.
3. Ejecuta `python3 scripts/build_catalog.py project=PATH user=PATH` con los alcances listados de mayor a menor precedencia.
4. Inspecciona los arreglos JSON `collisions` y `omitted` antes de activar una skill.
5. Carga solo el cuerpo del SKILL.md seleccionado. Carga una referencia directa solo cuando ese cuerpo la nombre.

Nunca ejecutes un script incluido en el paquete durante el descubrimiento. Nunca elijas un duplicado de igual precedencia por el orden accidental del sistema de archivos.

Devuelve el presupuesto del catálogo, las entradas seleccionadas, las resoluciones de colisiones y las omisiones.
