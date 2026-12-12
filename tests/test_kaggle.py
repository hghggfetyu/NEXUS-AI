import json
from pathlib import Path
import unittest
import threading
import urllib.request
import urllib.error
from unittest.mock import patch
import numpy as np
import pandas as pd
from backend.model_manager import ModelManager, CONFIG, FEATURES, validate, verify_artifacts
from backend.server import Handler, HTTPServer

BASE = dict(zip(FEATURES, [300, 310, 1500, 40, 100, 'L']))
class ModelTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.manager = ModelManager()
    def test_dependencies_and_integrity(self): verify_artifacts()
    def test_incompatible_dependency(self):
        with patch('backend.model_manager.version', return_value='0'):
            with self.assertRaises(RuntimeError): verify_artifacts()
    def test_modified_artifact(self):
        with patch('backend.model_manager.hashlib.sha256') as digest:
            digest.return_value.hexdigest.return_value = 'bad'
            with self.assertRaises(RuntimeError): verify_artifacts()
    def test_real_probability_and_threshold(self):
        p = self.manager.predict(BASE)
        self.assertEqual(p['threshold'], 0.13793103448275862)
        self.assertEqual(p['probability'], self.manager.model.predict_proba(pd.DataFrame([BASE]))[0, 1])
        self.assertEqual(p, self.manager.predict(BASE))
    def test_threshold_boundary(self):
        t = CONFIG['limite_decisao']
        for p, label in [(np.nextafter(t, 0), 'Sem falha'), (t, 'Falha'), (np.nextafter(t, 1), 'Falha')]:
            with patch.object(self.manager.model, 'predict_proba', return_value=np.array([[1-p,p]])):
                self.assertEqual(self.manager.predict(BASE)['classification'], label)
    def test_invalid_model_probability(self):
        with patch.object(self.manager.model, 'predict_proba', return_value=np.array([[float('nan'),float('nan')]])):
            with self.assertRaises(RuntimeError): self.manager.predict(BASE)
    def test_invalid_inputs(self):
        cases = [{}, None, {**BASE, 'extra': 1}]
        for key in FEATURES[:-1]:
            for value in [None, '', True, float('nan'), float('inf'), -1]: cases.append({**BASE, key:value})
        cases += [{**BASE, 'Type': x} for x in ['X', None, 1]]
        for case in cases:
            with self.subTest(case=case), self.assertRaises(ValueError): validate(case)
    def test_metrics_consistency(self):
        m = json.loads(Path('models/kaggle/metricas.json').read_text())
        self.assertAlmostEqual(m['Acuracia'], (1894+55)/2000)
        self.assertAlmostEqual(m['Precisao'],55/(55+38))
        self.assertAlmostEqual(m['Recall'],55/(55+13))
        self.assertAlmostEqual(m['F1-Score'],110/(110+38+13))
        self.assertAlmostEqual(m['F2-Score'],275/(275+52+38))
    def test_http_success_invalid_and_failure(self):
        server = HTTPServer(('127.0.0.1',0),Handler)
        thread = threading.Thread(target=server.serve_forever,daemon=True); thread.start()
        def request(data):
            return urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{server.server_port}/api/predict',json.dumps(data).encode(),{'Content-Type':'application/json'}))
        try:
            with patch.object(Handler,'manager',self.manager):
                with request({'model':'kaggle','values':BASE}) as response: self.assertIn('probability',json.load(response))
                with self.assertRaises(urllib.error.HTTPError) as error: request({'model':'kaggle','values':{}})
                self.assertEqual(error.exception.code,400)
            with patch.object(Handler,'manager',None):
                with self.assertRaises(urllib.error.HTTPError) as error: request({'model':'kaggle','values':BASE})
                self.assertEqual(error.exception.code,503)
                self.assertNotIn('probability',json.load(error.exception))
        finally: server.shutdown(); server.server_close(); thread.join()
