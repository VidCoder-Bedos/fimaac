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

## Comparaison locale préparatoire des octets

Pour un exercice synthétique isolé, `node scripts/comparer-restauration.mjs DOSSIER_REFERENCE DOSSIER_RESTAURE` compare deux répertoires distincts, sans écriture et sans réseau. Chaque répertoire doit être plat : chaque fichier régulier non vide porte pour nom un UUID de document en minuscules. Ce nom doit être attribué de façon cohérente et vérifiée lors de la préparation des deux jeux ; ce n'est pas le nom ni la version d'un objet Storage. La référence doit contenir au moins un fichier ; le jeu restauré peut être vide. Maximum 1 000 fichiers, 50 Mio par fichier et 1 Gio par jeu. Les liens symboliques et noms inattendus sont refusés, ainsi que les fichiers partageant un même inode entre les deux jeux. La comparaison calcule SHA-256 depuis les octets et compte les absents, supplémentaires, différents et conformes, sans afficher les identifiants.

Codes : 0 si tous les fichiers comparés correspondent ; 3 si des écarts sont constatés ; 1 si le contrôle est impossible ; 2 en cas d'erreur d'utilisation. Un exercice synthétique automatisé teste une copie, puis une altération. L'outil n'effectue lui-même ni copie ni restauration ; il ne se connecte pas à Supabase. Les dossiers doivent être figés pendant la comparaison et ne pas être modifiés par un acteur concurrent : les vérifications de métadonnées ne constituent pas une protection contre un acteur malveillant ni un instantané atomique. Deux dossiers concordants ne prouvent pas que la référence est complète, authentique ou issue du cloud. Conserver séparément une référence d'inventaire authentifiée, vérifier la correspondance document/objet et réaliser l'exercice complet de reprise avant toute bascule.

## Exercice PostgreSQL automatisé en CI

Le job `PostgreSQL restauration synthétique` crée un service PostgreSQL 17 jetable avec des substituts Auth et Storage, applique les migrations, crée deux organisations, une écriture synthétique équilibrée et sa contrepassation avec des montants exacts puis effectue un `pg_dump` logique et un `pg_restore` dans une seconde base du même service. Il contrôle les montants, les lignes, le scellement, des triggers, la RLS, le MFA et l’isolation entre les deux organisations ainsi que certains droits avant et après restauration, puis recontrôle la source. Le dump n'est pas publié en artefact. Cet exercice ne restaure ni les objets Storage ni une installation Supabase gérée, ses secrets, ses comptes réels ou sa configuration. Il ne remplace pas une sauvegarde ou une restauration du projet réel, ni une preuve exhaustive des permissions.
