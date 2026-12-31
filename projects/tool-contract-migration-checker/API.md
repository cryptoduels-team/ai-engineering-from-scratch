# Contrato público de implementación

Tool Contract Migration Checker evalúa esquemas JSON de antes y después para herramientas invocables y comprueba la compatibilidad hacia atrás contra llamadas grabadas.

### main.py

```python
def load_contract(raw: Any) -> Dict[str, Any]
def load_calls(raw: Any) -> List[Dict[str, Any]]
def validate_call(contract: Dict[str, Any], args: Any) -> Tuple[bool, List[str]]
def classify_changes(old_contract: Dict[str, Any], new_contract: Dict[str, Any]) -> List[Dict[str, Any]]
def generate_counterexamples(old_contract: Dict[str, Any], new_contract: Dict[str, Any]) -> List[Dict[str, Any]]
def replay_calls(old_contract: Dict[str, Any], new_contract: Dict[str, Any], calls: List[Dict[str, Any]]) -> Dict[str, Any]
def build_report(old_contract: Dict[str, Any], new_contract: Dict[str, Any], changes: List[Dict[str, Any]], counterexamples: List[Dict[str, Any]], replay_result: Dict[str, Any]) -> Dict[str, Any]
def export_fixtures(output_path: str, counterexamples: List[Dict[str, Any]], broken_calls: List[Dict[str, Any]]) -> Dict[str, Any]
```

### Invocación de la CLI

```bash
python3 cli.py --old samples/catalog_v1.json --new samples/catalog_v2.json --calls samples/saved_calls.json --output report.json --strict
```

### Códigos de salida

- `0`: El informe es compatible: sin cambios rupturistas, sin cambios sin resolver, y toda llamada guardada que era válida bajo el contrato antiguo sigue pasando. Las llamadas que ya eran inválidas bajo el contrato antiguo se listan por separado y no afectan el resultado. La CLI también sale con 0 cuando no se pasó `--strict`.
- `1`: Cuando `--strict` está habilitado y `report["compatible"]` es `False` (debido a cambios rupturistas, palabras clave sin resolver o llamadas históricas rotas).
