# Préparation d'une restauration cloud des originaux

Ce document est une procédure de conception et de contrôle, pas une sauvegarde en place. La production FIMAAC n'utilise pas encore le stockage cloud ; aucun outil automatique de sauvegarde ou de restauration Supabase n'est livré ici. Les migrations de finalisation et d'inventaire sont préparatoires et appliquées au projet d'essai, sans accès client ni service connecté.

## Avant d'utiliser des données réelles

- Vérifier l'offre contractuelle, la localisation, les accès, les durées de conservation, les coûts et les obligations applicables ; ne pas utiliser de données sensibles sur le projet gratuit non validé.
- Définir responsables, confidentialité, chiffrement, stockage séparé, délai de reprise et perte maximale acceptable. Prévoir un accès de récupération indépendant et tester son renouvellement.
- Sauvegarder séparément la base, les configurations nécessaires à la reprise et **les octets de tous les objets Storage**. Une sauvegarde PostgreSQL ne contient pas les fichiers. Auth, secrets et clés nécessitent un traitement spécifique sécurisé ; ne pas les placer dans le dépôt ou les journaux.
- Choisir un instant cohérent ou une méthode de réconciliation entre base et objets ; une copie effectuée pendant des transferts peut être incomplète. Conserver des versions et un inventaire protégé (identifiant, version, taille, empreinte calculée depuis les octets) ; une empreinte stockée à côté d'un fichier n'authentifie pas une sauvegarde modifiable par le même acteur.

## Exercice synthétique dans un environnement isolé

1. Préparer un environnement de restauration **séparé**, sans accès à la production ni données réelles, et un corpus synthétique multi-organisations. Ne pas effacer ou écraser la base source.
2. Restaurer la base et les objets par les mécanismes pris en charge par le fournisseur, sans modifications directes des tables internes Storage. Reconstituer les configurations nécessaires de manière contrôlée, sans divulguer de secrets.
3. Recalculer les empreintes des octets restaurés et comparer identifiants, tailles, versions et liste attendue avec un inventaire de référence protégé ; expliquer explicitement les fichiers absents ou supplémentaires. Les versions peuvent changer lors d'une restauration et nécessiter une procédure de correspondance validée : ne pas supposer leur conservation.
4. Effectuer un inventaire des incohérences dans un instantané cohérent ; les outils préparatoires SQL et TypeScript du dépôt ne vérifient que les métadonnées, pas les octets. Ne supprimer aucun objet automatiquement.
5. Tester l'accès et l'isolation par organisation et entreprise, les comptes, le MFA, la lecture de pièces et les règles métier avec des utilisateurs synthétiques. Vérifier également l'absence d'accès anonyme. Les tests SQL ne remplacent pas les essais HTTP réels.
6. Consigner date, périmètre, résultats, limites, temps de reprise et anomalies, sans noms de pièces ni secrets. Corriger les écarts puis recommencer avant toute décision de bascule. Une restauration partielle ou non testée ne suffit pas.

Aucune de ces étapes ne justifie l'import automatique des données locales, leur suppression ou une bascule sans validation complète. Le JSON local et l'export ZIP de session ont leurs propres limites documentées dans `secours-originaux-session.md`.
