"""Structural + literal preservation check for certification outputs.

Usage: python check.py before|after
"""
import pathlib, re, sys, hashlib, json

ROOTS = ['certifications/claude/lessons', 'certifications/mcpa/lessons']

MUTABLE = {
    'certifications/claude/lessons/15-claude-code-for-development-teams/outputs/team-configuration-review.md',
    'certifications/claude/lessons/16-multi-agent-orchestration-and-delegation/outputs/orchestration-contract.md',
    'certifications/claude/lessons/17-agent-sdk-sessions-subagents-and-context/outputs/session-recovery-packet.md',
    'certifications/claude/lessons/19-claude-code-memory-rules-skills-and-ci/outputs/configuration-scope-audit.md',
    'certifications/claude/lessons/19-claude-code-memory-rules-skills-and-ci/outputs/migration-review-skill/SKILL.md',
    'certifications/claude/lessons/19-claude-code-memory-rules-skills-and-ci/outputs/migration-review-skill/references/review-checklist.md',
    'certifications/claude/lessons/20-reliable-extraction-batch-and-reviewers/outputs/extraction-review-report.md',
    'certifications/claude/lessons/21-long-context-reliability-provenance-and-escalation/outputs/reliability-packet.md',
    'certifications/claude/lessons/22-business-discovery-requirements-and-slas/outputs/discovery-brief.md',
    'certifications/claude/lessons/23-end-to-end-architecture-and-value-tradeoffs/outputs/architecture-decision.md',
    'certifications/claude/lessons/27-enterprise-governance-compliance-and-hitl/outputs/governance-control-packet.md',
    'certifications/claude/lessons/28-stakeholder-communication-adrs-and-lifecycle/outputs/delivery-handoff-packet.md',
    'certifications/claude/lessons/29-associate-workflow-capstone/outputs/checklist.md',
    'certifications/claude/lessons/30-developer-application-capstone/outputs/architecture.md',
    'certifications/claude/lessons/30-developer-application-capstone/outputs/runbook.md',
    'certifications/claude/lessons/31-architect-foundations-scenario-capstone/outputs/architecture-packet.md',
    'certifications/claude/lessons/32-architect-professional-system-capstone/outputs/architecture-packet-template.md',
    'certifications/claude/lessons/32-architect-professional-system-capstone/outputs/reference-architecture-packet.md',
    'certifications/claude/lessons/32-architect-professional-system-capstone/outputs/scored-rubric.md',
    'certifications/mcpa/lessons/03-json-rpc-and-meta/outputs/message-shapes-reference.md',
    'certifications/mcpa/lessons/07-discovery-and-capability-negotiation/outputs/capability-negotiation-cheatsheet.md',
    'certifications/mcpa/lessons/09-reading-server-manifests/outputs/manifest-review-checklist.md',
    'certifications/mcpa/lessons/11-the-tools-primitive/outputs/tool-result-anatomy.md',
    'certifications/mcpa/lessons/14-multi-round-trip-requests-and-elicitation/outputs/mrtr-implementation-checklist.md',
    'certifications/mcpa/lessons/19-transports-and-http-headers/outputs/transport-selection-guide.md',
    'certifications/mcpa/lessons/26-risk-and-safety-controls/outputs/threat-control-matrix.md',
    'certifications/mcpa/lessons/27-auditability-and-observability/outputs/audit-and-telemetry-spec.md',
    'certifications/mcpa/lessons/28-roles-and-adoption/outputs/roles-responsibility-matrix.md',
    'certifications/mcpa/lessons/29-operational-use-cases/outputs/use-case-decision-matrix.md',
}

def profile(path):
    text = path.read_text(encoding='utf-8')
    lines = text.splitlines()
    heads = [l for l in lines if l.startswith('#')]
    fences = [l for l in lines if l.strip().startswith('```')]
    ticks = re.findall(r'`[^`\n]*`', text)
    links = re.findall(r'\]\([^)]*\)', text)
    ids = re.findall(r'`[^`\n]+`', text)
    backticks = text.count('`') // 2
    nbs = bool(text.rstrip('\n').endswith('\n')) and text.endswith('\n')
    return {
        'heads': tuple((len(h)-len(h.lstrip('#')), h.lstrip('# ').strip()) for h in heads),
        'fences': [f.strip() for f in fences],
        'ticks': sorted(ticks),
        'links': sorted(links),
        'ids': sorted(set(ids)),
        'lines': len(lines),
    }

if __name__ == '__main__':
    base = pathlib.Path('odd/scratch/es-outputs-before.json')
    if sys.argv[1] == 'before':
        data = {}
        for p in sorted(pathlib.Path(r) for r in ROOTS):
            pass
        files = [p for root in ROOTS for p in sorted(pathlib.Path(root).glob('*/outputs/**/*.md'))]
        for p in files:
            data[p.as_posix()] = profile(p)
        base.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding='utf-8')
        print('wrote', base, len(data))
    else:
        before = json.loads(base.read_text(encoding='utf-8'))
        files = [p for root in ROOTS for p in sorted(pathlib.Path(root).glob('*/outputs/**/*.md'))]
        now = {p.as_posix(): profile(p) for p in files}
        bad = 0
        for key in sorted(set(before) | set(now)):
            b, a = before.get(key), now.get(key)
            rel = key.split('lessons/')[1].split('/outputs/')[1] if 'lessons/' in key else key
            if b is None or a is None:
                print('MISSING', key); bad += 1; continue
            issues = [k for k in ('heads','fences','ticks','links','ids') if b[k] != a[k]]
            if issues:
                print('MUTATED', key, issues)
                for k in issues:
                    print('  before', k, b[k][:8])
                    print('  after ', k, a[k][:8])
                bad += 1
        print('files', len(now), 'mutated', bad)
