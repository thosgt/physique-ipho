# Physique des olympiades

Préparation au test de présélection des IPhO (Terminale et CPGE) et au Concours général de physique : cours, simulations, annales classées, fiches méthode, correction des réponses rédigées par Claude, comptes élèves et tableaux de bord.

- Site : https://physique-ipho.vercel.app
- Artefact Claude source : https://claude.ai/artifact/USoqxVAkNMq9ZvTr2Rf5M6
- Mis à jour le 22 décembre 2026 (version 38) : tous les exercices des tests 2005 à 2026 sont complets sur la page « Annales des IPhO ». 110 questions et 53 figures ajoutées (2013 à 2026), numérotation des sujets Terminale (T) et CPGE rétablie, constructions dans les corrigés, PDF de 13 années régénérés ; restent partielles les épreuves internationales.
- Mis à jour le 22 décembre 2026 (version 37) : page « Annales des IPhO » (`#annales`) : tests 2005 à 2026 et parties d’épreuves internationales, choix par année, PDF assemblé dans le navigateur (énoncés, puis corrigés concis avec l’astuce et la méthode), questions en ligne, série préremplie pour les professeurs ; 167 QCM et 41 exercices d’annales ajoutés.
- Mis à jour le 1er décembre 2026 (version 36) : un élève crée son code lui-même et le reçoit aussitôt (prénom, nom, niveau, classe ; si un compte existe déjà avec ces informations, son code est redonné) ; « Code oublié ? » redonne le code contre les mêmes informations, et propose sinon de créer un nouveau code ; historique (créé, retrouvé, introuvable) dans « Élèves et codes » ; correction : les réglages du professeur sont désormais bien appliqués (ils étaient relus de travers).
- Mis à jour le 24 novembre 2026 (version 31) : les nouveaux codes élèves ont 4 caractères (les codes de 6 caractères déjà donnés restent valables) ; un élève qui demande un code choisit sa classe : Terminale 4 à 9, ou MPSI 1 ou 2, ou PCSI 1, 2 ou 3.
- Mis à jour le 24 novembre 2026 (version 30) : comptes professeurs supplémentaires, créés par le compte principal dans l’onglet « Professeurs » (mot de passe propre à chacun) : accès à tous les résultats et création de séries d’exercices, sans les codes ni la gestion des élèves sauf autorisation ; filtre par provenance (QCM d’annales, problèmes d’annales IPhO, Concours général…) pour composer une série.
- Mis à jour le 23 novembre 2026 (version 29) : suivi détaillé des réponses (option cochée, valeur saisie, réponse vue sans essayer, temps à l’écran), onglets professeur « Suivi détaillé » (tableau élèves × questions, analyse de chaque question) et « Séries d’exercices » (séries avec date limite, page « Mes séries » pour les élèves), maîtrise par méthode, export de toutes les réponses.
- Mis à jour le 23 novembre 2026 (version 28) : calcul détaillé des pulsations propres de deux oscillateurs couplés, chaîne de N oscillateurs et suite de N lentilles traitées par une relation de récurrence (fiche méthode, deux simulations, quatre exercices) ; cartes « À venir » retirées de l’accueil.
- Mis à jour le 23 novembre 2026 (version 27) : 23 simulations pour les chapitres de mécanique (point, énergie, céleste, oscillateurs, solide) ; demande de code par les élèves (prénom, nom, niveau, classe), validée par le professeur dans « Élèves et codes », le code s’affichant ensuite sur l’appareil de l’élève.
- Mis à jour le 20 novembre 2026 (version 22) : chapitre « Approche énergétique », quinze QCM à figure et trente-deux exercices de cours pour les chapitres de mécanique.
- Mis à jour le 20 novembre 2026 (version 21) : onze QCM de circuits avec leur schéma ; les cinq nouveaux chapitres sont alignés sur le code couleur du syllabus 2026-2027.
- Mis à jour le 20 novembre 2026 (version 20) : cinq nouveaux chapitres (mécanique du point, mécanique céleste, oscillateurs, circuits électriques, thermodynamique et rayonnement), deux problèmes EuPhO corrigés et la liste des sujets EuPhO 2017-2026 ; version 19 : section CPGE « Problèmes à prise d’initiative », poids de chaque chapitre dans les tests 2014-2026, vidéos PhysiCité.

Généré depuis l'artefact Claude ; ne pas modifier à la main, redemander un déploiement à Claude. Hébergé sur Vercel.

## Organisation

- `index.html`, `chap/`, `data/`, `img/`, `sim/`, `simkit.js` : le site, identique à l'artefact.
- `annales.js`, `annales.css`, `data/annales.json` (années et corrigés concis), `annales/` (PDF par année, positions des blocs dans `blocs.json`), `vendor/pdf-lib.min.js` : page des annales. Après toute modification d’une question d’annales, relancer `outils/annales/gen.js` puis `compress.py`.
- `compte.js` : connexion par code, création de code par l’élève (donné aussitôt) et « Code oublié ? », enregistrement des réponses, tableau de bord élève (`#suivi`) et espace professeur (`#admin`).
- `api/app.js` : une seule fonction Vercel (`/api/app?a=…`) ; `lib/db.js` (Postgres Neon, tables créées automatiquement), `lib/auth.js` (session signée), `lib/claude.js` (correction par l'API Anthropic).

## Variables d'environnement (projet Vercel → Settings → Environment Variables)

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Base Postgres, ajoutée automatiquement par l'intégration Neon (Storage) |
| `ADMIN_PASSWORD` | Mot de passe du compte professeur principal, saisi dans le même champ que les codes élèves ; les autres comptes professeurs se créent dans le site (onglet « Professeurs ») |
| `ANTHROPIC_API_KEY` | Clé API Anthropic pour la correction par Claude |
| `ANTHROPIC_MODEL` | Facultatif, `claude-haiku-5-5` par défaut |

Après un changement de variable, redéployer (Deployments → ⋯ → Redeploy).
