#!/usr/bin/env python3
"""Comparaison indicative hors ligne ; ne modifie ni ne contacte PostgreSQL."""
import json
from importlib.metadata import version as version_paquet
import re
import sys
from pathlib import Path

try:
    from pglast import parse_sql, scan
    if version_paquet('pglast') != '8.9':
        raise ImportError('version non prise en charge')
except (ImportError, ValueError):
    print('Installer pglast==8.9 dans un environnement isolé.', file=sys.stderr)
    sys.exit(1)

MIGRATIONS = Path(__file__).resolve().parent.parent / 'backend/supabase/migrations'
VERSION = re.compile(r'[0-9]{14}\Z')
NOM = re.compile(r'[a-z0-9_]+\Z')
MAX_OCTETS = 20 * 1024 * 1024


def jetons(texte, corps=False):
    resultat = []
    for token in scan(texte):
        if token.name in ('SQL_COMMENT', 'C_COMMENT'):
            continue
        valeur = texte[token.start:token.end + 1]
        # Le scanner traite le corps dollar comme un seul littéral. Ne le
        # retraiter que dans le cas explicitement pris en charge, sans heuristique
        # de remplacement sur les littéraux ordinaires ou les identifiants.
        if token.name == 'SCONST' and valeur.startswith('$'):
            if corps or not valeur.startswith('$$') or not valeur.endswith('$$') or not resultat or resultat[-1][0] != 'AS':
                raise ValueError('chaîne dollar non prise en charge')
            resultat.append(('DEBUT_CORPS', '$$'))
            resultat.extend(jetons(valeur[2:-2], True))
            resultat.append(('FIN_CORPS', '$$'))
        else:
            resultat.append((token.name, valeur))
    return resultat


def comparer(historique, repertoire=MIGRATIONS):
    if not isinstance(historique, list) or not historique or len(historique) > 1000:
        raise ValueError('historique invalide')
    vus, resultats = set(), []
    for item in historique:
        if not isinstance(item, dict):
            raise ValueError('entrée invalide')
        version, nom, instructions = item.get('version'), item.get('name'), item.get('statements')
        if not isinstance(version, str) or not VERSION.fullmatch(version) or version in vus:
            raise ValueError('version invalide ou dupliquée')
        if not isinstance(nom, str) or not NOM.fullmatch(nom):
            raise ValueError('nom invalide')
        if not isinstance(instructions, list) or not instructions or not all(isinstance(x, str) and x for x in instructions):
            raise ValueError('instructions invalides')
        vus.add(version)
        fichiers = list(repertoire.glob(version + '_*.sql'))
        if len(fichiers) != 1 or fichiers[0].name != f'{version}_{nom}.sql' or fichiers[0].is_symlink():
            raise ValueError('migration locale manquante, ambiguë ou de nom différent')
        if fichiers[0].stat().st_size > MAX_OCTETS:
            raise ValueError('migration locale trop volumineuse')
        local = fichiers[0].read_text(encoding='utf-8')
        distant = '\n'.join(instructions)
        if len(distant.encode('utf-8')) > MAX_OCTETS:
            raise ValueError('migration distante trop volumineuse')
        if not parse_sql(local) or not parse_sql(distant):
            raise ValueError('migration vide')
        resultats.append((version, jetons(distant) == jetons(local)))
    return resultats


def main(argv):
    if len(argv) != 2:
        print('Usage : comparer-jetons-migrations.py HISTORIQUE_SQL.json', file=sys.stderr)
        return 2
    try:
        chemin = Path(argv[1])
        if chemin.stat().st_size > MAX_OCTETS:
            raise ValueError('historique trop volumineux')
        historique = json.loads(chemin.read_text(encoding='utf-8'))
        resultats = comparer(historique)
    except Exception:
        # Les exceptions du parseur peuvent contenir des fragments de SQL.
        print('Comparaison impossible : entrée, migration ou syntaxe non prise en charge.', file=sys.stderr)
        return 1
    for version, correspond in resultats:
        print(f'{version} : {"jetons concordants" if correspond else "jetons différents"}')
    print('Indice lexical uniquement : ni équivalence SQL/PL-pgSQL, ni sécurité, ni schéma courant.')
    return 0 if all(correspond for _, correspond in resultats) else 3


if __name__ == '__main__':
    sys.exit(main(sys.argv))
