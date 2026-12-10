"""Reproduce the Precision Update using only synthetic data and the frozen v1 export."""
import json
from pathlib import Path
import warnings

import numpy as np
import pandas as pd
from scipy.optimize import minimize_scalar
from scipy.special import expit, logit
from sklearn.base import clone
from sklearn.ensemble import RandomForestClassifier
from sklearn.exceptions import ConvergenceWarning
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score, brier_score_loss, confusion_matrix, f1_score,
    precision_score, recall_score, roc_auc_score, log_loss, accuracy_score,
)
from sklearn.model_selection import StratifiedKFold, train_test_split
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'src/data'
SEED = 202611
LEGACY = json.loads((DATA / 'modelo_regras.json').read_text())
FEATURES = LEGACY['variaveis']
RANGES = np.array([[20,120], [0,15], [0,15], [0,12], [0,10000], [0,365]])
PROFILES = pd.read_csv(DATA / 'testes.csv')
ANCHORS = PROFILES[FEATURES].to_numpy()


def synthetic():
    rng = np.random.default_rng(SEED)
    n = 10_000
    regime = rng.choice(['leve', 'nominal', 'intenso', 'transitorio'], n, p=[.24,.38,.24,.14])
    levels = pd.Series(regime).map({'leve': -1.1, 'nominal': -.2, 'intenso': .85, 'transitorio': .3}).to_numpy()
    load = levels + rng.normal(0, .62, n)
    hours = np.clip(rng.gamma(2.2, 1700, n) + 650 * load, 0, 10000)
    days = np.clip(rng.gamma(1.8, 42, n) + hours / 210, 0, 365)
    transient = (regime == 'transitorio') * rng.normal(.5, .9, n)
    temperature = 70 + 9*load + hours/850 + transient*3 + rng.normal(0, 6, n)
    vibration = 3.8 + .95*load + days/70 + transient*1.1 + rng.normal(0, 1.2, n)
    power = 5.8 + 1.25*load + transient*.6 + rng.normal(0, 1.05, n)
    pressure = 5.9 + .65*load + transient*.6 + rng.normal(0, .9, n)
    raw = np.column_stack([temperature, vibration, power, pressure, hours, days])
    x = np.round(np.clip(raw, RANGES[:, 0], RANGES[:, 1]), 4)
    t, v, w, p, h, d = ((x - [75,5,6,6,4000,85]) / [10,2,2,1.4,3000,65]).T
    margin = -.8 + .62*t + .9*v + .32*w + .22*p + .23*h + .43*d
    margin += .2*np.maximum(v, 0)*np.maximum(t, 0) + .16*p**2 + .28*transient
    borderline = rng.random(n) < .15
    margin[borderline] *= .36
    probability = .035 + .93*expit(1.8*margin + rng.normal(0, .38, n))
    y = (rng.random(n) < probability).astype(int)
    return x, y, regime, borderline


def candidates():
    return {
        'RF 500': RandomForestClassifier(n_estimators=500, min_samples_leaf=12, max_depth=12, n_jobs=4, random_state=SEED),
        'RF 1000': RandomForestClassifier(n_estimators=1000, min_samples_leaf=12, max_depth=12, n_jobs=4, random_state=SEED),
        'Logística': make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)),
        'XGBoost': XGBClassifier(n_estimators=350, max_depth=3, learning_rate=.035, subsample=.85, colsample_bytree=.9, n_jobs=4, random_state=SEED),
        'MLP': make_pipeline(StandardScaler(), MLPClassifier(hidden_layer_sizes=(24,12), activation='tanh', alpha=.04, early_stopping=True, max_iter=450, random_state=SEED)),
    }


def fit_model(model, x, y):
    model.fit(x, y)
    if isinstance(model, RandomForestClassifier):
        # Keep the floating-point accumulation order fixed during inference.
        model.set_params(n_jobs=1)
    return model


def measures(y, p):
    pred = p > .5
    return dict(accuracy=accuracy_score(y, pred), precision=precision_score(y, pred, zero_division=0),
                recall=recall_score(y, pred), f1=f1_score(y, pred), roc=roc_auc_score(y, p),
                ap=average_precision_score(y, p), brier=brier_score_loss(y, p))


def legacy_predict(x):
    x = x.astype(np.float32).astype(float)
    total = np.zeros(len(x))
    for tree in LEGACY['arvores']:
        left = np.array(tree['esquerda'])
        right = np.array(tree['direita'])
        feature = np.array(tree['variavel'])
        threshold = np.array(tree['limiar'])
        nodes = np.zeros(len(x), dtype=int)
        active = left[nodes] != -1
        while active.any():
            current = nodes[active]
            nodes[active] = np.where(x[active, feature[current]] <= threshold[current], left[current], right[current])
            active = left[nodes] != -1
        total += np.array(tree['p_anomalia'])[nodes]
    return total / len(LEGACY['arvores'])


def fit_calibrator(kind, p, y):
    z = logit(np.clip(p, 1e-12, 1 - 1e-12))
    if kind == 'Platt':
        lr = LogisticRegression(alpha=1e-6).fit(z[:, None], y)
        return dict(kind=kind, scale=float(lr.coef_[0,0]), offset=float(lr.intercept_[0]))
    if kind == 'Temperatura':
        best = minimize_scalar(lambda scale: log_loss(y, expit(scale*z)), bounds=(.05, 10), method='bounded')
        return dict(kind=kind, scale=float(best.x), offset=0)
    return dict(kind=kind, scale=1, offset=0)


def calibrate(p, calibration):
    if calibration['kind'] == 'Bruto':
        return p
    return expit(calibration['scale'] * logit(np.clip(p, 1e-12, 1 - 1e-12)) + calibration['offset'])


def calibration_study(p, y):
    scores = {}
    for kind in ['Bruto', 'Platt', 'Temperatura']:
        out = np.empty_like(p)
        for fit, val in StratifiedKFold(5, shuffle=True, random_state=SEED).split(p, y):
            out[val] = calibrate(p[val], fit_calibrator(kind, p[fit], y[fit]))
        scores[kind] = brier_score_loss(y, out)
    kind = min(scores, key=scores.get)
    return fit_calibrator(kind, p, y), scores


def sensitivity(predict):
    by_feature = []
    all_jumps = []
    curves = []
    for i, (lo, hi) in enumerate(RANGES):
        grid = np.linspace(lo, hi, 201)
        jumps = []
        profiles = []
        for anchor in ANCHORS:
            values = np.tile(anchor, (len(grid), 1))
            values[:, i] = grid
            output = predict(values) * 100
            jumps.extend(np.abs(np.diff(output)))
            profiles.append(output.tolist())
        all_jumps.extend(jumps)
        by_feature.append(dict(feature=FEATURES[i], step=(hi-lo)/200, max=float(max(jumps)),
                               p95=float(np.quantile(jumps, .95))))
        curves.append(dict(x=grid.tolist(), profiles=profiles))
    return dict(max=float(max(all_jumps)), p95=float(np.quantile(all_jumps, .95)), features=by_feature), curves


def export_model(model, calibration):
    scaler, estimator = list(model.named_steps.values())
    if isinstance(estimator, LogisticRegression):
        weights = [estimator.coef_.T.tolist()]
        biases = [estimator.intercept_.tolist()]
        kind = 'logistic'
    else:
        weights = [layer.tolist() for layer in estimator.coefs_]
        biases = [layer.tolist() for layer in estimator.intercepts_]
        kind = 'mlp'
    return dict(version='1.1.0', kind=kind, features=FEATURES, means=scaler.mean_.tolist(),
                scales=scaler.scale_.tolist(), weights=weights, biases=biases, calibration=calibration)


def write_json(file, value):
    file.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n')


def main():
    x, y, regimes, borderline = synthetic()
    ids = np.arange(len(y))
    train, rest = train_test_split(ids, test_size=.40, stratify=y, random_state=SEED)
    cal, test = train_test_split(rest, test_size=.50, stratify=y[rest], random_state=SEED+1)
    assert not (set(train) & set(cal) or set(train) & set(test) or set(cal) & set(test))
    split = np.empty(len(y), dtype=object)
    split[train], split[cal], split[test] = 'treino', 'calibracao', 'teste'
    frame = pd.DataFrame(x, columns=FEATURES)
    frame.insert(0, 'id_maquina', ids + 1)
    frame = frame.assign(regime=regimes, caso_limitrofe=borderline.astype(int), anomalia=y, particao=split)
    frame.to_csv(ROOT / 'training/base_sintetica_10000.csv', index=False)

    models = candidates()
    runs = {}
    folds = list(StratifiedKFold(5, shuffle=True, random_state=SEED).split(x[train], y[train]))
    for name, model in models.items():
        print('Treinando', name, flush=True)
        per_fold = []
        with warnings.catch_warnings(record=True) as captured:
            warnings.simplefilter('always', ConvergenceWarning)
            for fit, val in folds:
                model_fold = fit_model(clone(model), x[train[fit]], y[train[fit]])
                per_fold.append(measures(y[train[val]], model_fold.predict_proba(x[train[val]])[:, 1]))
            fit_model(model, x[train], y[train])
        errors = [str(w.message) for w in captured if issubclass(w.category, ConvergenceWarning)]
        if errors:
            print(name, errors, flush=True)
        cv = {k: dict(mean=float(np.mean([row[k] for row in per_fold])),
                      sd=float(np.std([row[k] for row in per_fold]))) for k in per_fold[0]}
        calibration, alternatives = calibration_study(model.predict_proba(x[cal])[:, 1], y[cal])
        predictor = lambda points, m=model, c=calibration: calibrate(m.predict_proba(points)[:,1], c)
        stability, curves = sensitivity(predictor)
        runs[name] = dict(cv=cv, calibration=calibration, calibrationCV=alternatives,
                          sensitivity=stability, predictor=predictor, curves=curves, convergenceWarnings=len(errors))

    best_ap = max(run['cv']['ap']['mean'] for run in runs.values())
    eligible = [name for name in ['Logística','MLP'] if runs[name]['cv']['ap']['mean'] >= best_ap-.025]
    assert eligible, 'Nenhum modelo contínuo atingiu a margem em AP'
    selected = min(eligible, key=lambda name: (runs[name]['sensitivity']['max'], runs[name]['sensitivity']['p95']))
    print('Selecionado:', selected, flush=True)
    legacy_stability, legacy_curves = sensitivity(legacy_predict)
    rows = [dict(name='Random Forest 1.0.0', cv=None, calibration=None, calibrationCV=None,
                 sensitivity=legacy_stability, test=measures(y[test], legacy_predict(x[test])))]
    for name, run in runs.items():
        result = {key: value for key, value in run.items() if key not in ('predictor','curves')}
        rows.append(dict(name=name, **result, test=measures(y[test], run['predictor'](x[test])),
                         testRaw=measures(y[test], models[name].predict_proba(x[test])[:,1])))

    chosen = runs[selected]
    p = chosen['predictor'](x[test])
    estimator = models[selected]
    perm = permutation_importance(estimator, x[test], y[test], scoring='average_precision',
                                  n_repeats=8, random_state=SEED)
    fixtures = np.vstack([ANCHORS, x[test[:32]], RANGES.T])
    write_json(DATA / 'precision-model.json', export_model(estimator, chosen['calibration']))
    write_json(ROOT / 'training/browser-parity.json',
               dict(values=fixtures.tolist(), probabilities=chosen['predictor'](fixtures).tolist()))
    write_json(DATA / 'precision-report.json', dict(
        selected=selected, selection=dict(bestAP=best_ap, tolerance=.025, eligible=eligible),
        counts=dict(train=len(train), calibration=len(cal), test=len(test), positive=int(y.sum()),
                    testPositive=int(y[test].sum()), borderline=int(borderline.sum()),
                    regimes=frame.regime.value_counts().to_dict()),
        comparison=rows, confusion=confusion_matrix(y[test], p > .5, labels=[0,1]).tolist(),
        importance=dict(zip(FEATURES, perm.importances_mean.tolist())),
        sensitivity=[dict(feature=FEATURES[i], x=legacy_curves[i]['x'],
                          legacy=legacy_curves[i]['profiles'], precision=chosen['curves'][i]['profiles'])
                     for i in range(len(FEATURES))],
        scenarios=[dict(name=name, probability=float(value)) for name, value in zip(PROFILES.perfil, chosen['predictor'](ANCHORS))],
    ))


if __name__ == '__main__':
    main()
