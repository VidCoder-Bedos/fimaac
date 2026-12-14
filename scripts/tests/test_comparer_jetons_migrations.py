import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / 'comparer-jetons-migrations.py'
spec = importlib.util.spec_from_file_location('comparateur', SCRIPT)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class Comparaison(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = Path(self.tmp.name)
        self.fichier = self.dir / '20260101000000_test.sql'
        self.entree = {'version': '20260101000000', 'name': 'test', 'statements': []}

    def comparaison(self, local, distant):
        self.fichier.write_text(local, encoding='utf-8')
        self.entree['statements'] = [distant]
        return module.comparer([self.entree], self.dir)[0][1]

    def test_commentaires_espaces_et_unicode(self):
        self.assertTrue(self.comparaison("-- commentaire\n select 'café' ;", "select /* imbriqué /* ici */ aussi */ 'café';"))
        self.assertFalse(self.comparaison("select 'café';", "select 'cafe';"))
        self.assertFalse(self.comparaison("select 'a b';", "select 'ab';"))
        self.assertFalse(self.comparaison('select "Ident";', 'select ident;'))

    def test_corps_et_litteraux(self):
        a = "create function f() returns text language plpgsql as $$ begin return '-- café'; end $$;"
        self.assertTrue(self.comparaison(a, a.replace('begin return', 'begin /* commentaire */ return')))
        self.assertFalse(self.comparaison(a, a.replace('-- café', '-- cafe')))
        self.assertFalse(self.comparaison(a, a.replace('begin return', 'begin raise')))
        with self.assertRaises(ValueError):
            self.comparaison('select $tag$abc$tag$;', 'select $tag$abc$tag$;')
        with self.assertRaises(ValueError):
            self.comparaison('select $$abc$$;', 'select $$abc$$;')

    def test_syntaxe_et_inventaire_refuses(self):
        with self.assertRaises(Exception):
            self.comparaison('select 1;', 'select ( ;')
        with self.assertRaises(ValueError):
            self.comparaison('-- rien', '-- rien')
        self.fichier.write_text('select 1;', encoding='utf-8')
        self.entree['statements'] = ['select 1;']
        for historique in ([], [self.entree, self.entree], [dict(self.entree, name='../test')], [dict(self.entree, statements=[])], [dict(self.entree, version='20260101000001')]):
            with self.assertRaises(ValueError):
                module.comparer(historique, self.dir)
        (self.dir / '20260101000000_autre.sql').write_text('select 1;')
        with self.assertRaises(ValueError):
            module.comparer([self.entree], self.dir)

    def test_cli_identite_et_ecart(self):
        migration = module.MIGRATIONS / '20261210232847_verrouillage_creation.sql'
        contenu = migration.read_text(encoding='utf-8')
        historique = self.dir / 'historique.json'
        entree = {'version': '20261210232847', 'name': 'verrouillage_creation', 'statements': [contenu]}
        historique.write_text(json.dumps([entree]), encoding='utf-8')
        resultat = subprocess.run([sys.executable, str(SCRIPT), str(historique)], capture_output=True)
        self.assertEqual(resultat.returncode, 0)
        entree['statements'] = ['select 1;']
        historique.write_text(json.dumps([entree]), encoding='utf-8')
        resultat = subprocess.run([sys.executable, str(SCRIPT), str(historique)], capture_output=True)
        self.assertEqual(resultat.returncode, 3)

    def test_cli_erreurs_ne_revelent_pas_sql(self):
        historique = self.dir / 'historique.json'
        historique.write_text(json.dumps([dict(self.entree, statements=['SECRET_TEST'])]), encoding='utf-8')
        result = subprocess.run([sys.executable, str(SCRIPT), str(historique)], text=True, capture_output=True)
        self.assertEqual(result.returncode, 1)
        self.assertNotIn('SECRET_TEST', result.stdout + result.stderr)
        self.assertEqual(subprocess.run([sys.executable, str(SCRIPT)], capture_output=True).returncode, 2)


if __name__ == '__main__':
    unittest.main()
