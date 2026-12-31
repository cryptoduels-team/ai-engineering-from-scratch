"""Companion validator for this lesson's docs/en.md team review artifact."""

from __future__ import annotations

import json
import re
from pathlib import Path


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "team-configuration-review.md"
HOOK_ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "permission-request-decision.json"
REQUIRED_HEADINGS = (
    "## Alcance",
    "## Inventario de capacidades",
    "## Modos de permiso",
    "## Recuperación de contexto",
    "## Límite autónomo",
    "## Propiedad de worktree",
    "## Decisión de hook",
    "## Ejecución programada",
    "## Automatización de revisión",
    "## Fixture permitido",
    "## Fixture denegado",
    "## Evidencia de versión",
    "## Reversión",
)
REQUIRED_EVIDENCE = {
    "ownership": ("propietario",),
    "boundary fixtures": ("allow", "deny"),
    "versioning": ("fijados por versión", "versión"),
    "recovery": ("reversión",),
    "permissions": ("acceptedits", "dontask", "regla deny"),
    "context": ("/context", "/compact", "/clear", "/rewind"),
    "autonomy": ("/goal", "/loop", "límite de turnos"),
    "isolation": ("--worktree", "propietario"),
    "scheduling": ("rutina", "github actions"),
    "review": ("revisión gestionada de código", "anthropics/claude-code-action@v1"),
}


# Placeholder markers match whole words; Spanish words contain them ("todos").
PLACEHOLDER = re.compile(r"\b(?:tbd|todo)\b|\[replace")


def validate_text(text: str) -> dict[str, object]:
    text = text.replace("## Rollback", "## Reversión")
    lowered = " ".join(text.lower().split())
    findings = [f"missing heading: {heading}" for heading in REQUIRED_HEADINGS if heading not in text]
    for label, terms in REQUIRED_EVIDENCE.items():
        missing = [term for term in terms if term not in lowered]
        if missing:
            findings.append(f"missing {label} evidence: {', '.join(missing)}")
    if PLACEHOLDER.search(lowered):
        findings.append("artifact contains an unresolved placeholder")
    score = max(0, 100 - 12 * len(findings))
    return {"status": "ready_for_team_review" if not findings else "blocked", "score": score, "findings": findings}


def validate_artifact(path: Path = ARTIFACT) -> dict[str, object]:
    result = validate_text(path.read_text(encoding="utf-8"))
    hook_result = validate_permission_decision(json.loads(HOOK_ARTIFACT.read_text(encoding="utf-8")))
    findings = list(result["findings"]) + list(hook_result["findings"])
    return {
        "status": "ready_for_team_review" if not findings else "blocked",
        "score": max(0, 100 - 8 * len(findings)),
        "findings": findings,
    }


def validate_permission_decision(payload: object) -> dict[str, object]:
    findings: list[str] = []
    if not isinstance(payload, dict):
        findings.append("hook output must be an object")
        output: object = None
    else:
        output = payload.get("hookSpecificOutput")
    if not isinstance(output, dict):
        findings.append("missing hookSpecificOutput")
        decision: object = None
    else:
        if output.get("hookEventName") != "PermissionRequest":
            findings.append("hookEventName must be PermissionRequest")
        decision = output.get("decision")
    if not isinstance(decision, dict):
        findings.append("missing PermissionRequest decision")
    else:
        behavior = decision.get("behavior")
        if behavior not in {"allow", "deny"}:
            findings.append("decision behavior must be allow or deny")
        if behavior == "deny" and not isinstance(decision.get("message"), str):
            findings.append("deny decision requires a message")
    return {"status": "valid" if not findings else "blocked", "findings": findings}


if __name__ == "__main__":
    print(json.dumps(validate_artifact(), indent=2))
