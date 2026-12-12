"""Only the reviewed, local Kaggle artifact may be deserialized."""
import hashlib
import json
import math
from importlib.metadata import version
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'models' / 'kaggle'
CONFIG = json.loads((ROOT / 'configuracao.json').read_text())
FEATURES = CONFIG['variaveis']


def verify_artifacts():
    manifest = json.loads((ROOT / 'sha256.json').read_text())
    for name, digest in manifest.items():
        path = ROOT / name
        if path.parent != ROOT or path.is_symlink() or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise RuntimeError('Artefato local ausente ou alterado.')
    for line in (ROOT / 'requirements.txt').read_text().splitlines():
        if line.strip():
            package, expected = line.split('==')
            if version(package) != expected:
                raise RuntimeError(f'Dependência incompatível: {package}; requer {expected}.')


def validate(values):
    if not isinstance(values, dict) or set(values) != set(FEATURES):
        raise ValueError('Informe exatamente as seis variáveis Kaggle.')
    for name in FEATURES[:-1]:
        value = values[name]
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value < 0:
            raise ValueError(f'Valor inválido: {name}')
        if '[K]' in name and value == 0:
            raise ValueError('Temperatura deve ser maior que zero Kelvin.')
    if values['Type'] not in ('L', 'M', 'H'):
        raise ValueError('Type deve ser L, M ou H.')
    return values


class ModelManager:
    def __init__(self):
        verify_artifacts()
        import joblib
        self.model = joblib.load(ROOT / 'modelo_nexus_ai.joblib')
        if list(self.model.feature_names_in_) != FEATURES or list(self.model.classes_) != [0, 1] or self.model.method != 'isotonic':
            raise RuntimeError('Contrato do modelo incompatível.')
        forest = self.model.calibrated_classifiers_[0].estimator.named_steps['modelo']
        if len(forest.estimators_) != 500:
            raise RuntimeError('Número inesperado de árvores.')

    def predict(self, values):
        import pandas as pd
        frame = pd.DataFrame([validate(values)], columns=FEATURES)
        probabilities = self.model.predict_proba(frame)[0]
        if not all(math.isfinite(float(p)) and 0 <= p <= 1 for p in probabilities) or not math.isclose(float(sum(probabilities)), 1):
            raise RuntimeError('Probabilidades inválidas retornadas pelo modelo.')
        probability = float(probabilities[list(self.model.classes_).index(1)])
        threshold = CONFIG['limite_decisao']
        return dict(model='kaggle', version=CONFIG['versao'], probability=probability,
                    threshold=threshold, classification='Falha' if probability >= threshold else 'Sem falha')
