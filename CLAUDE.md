@AGENTS.md

# CLAUDE.md : Contexte du projet GETUMA

## C'est quoi GETUMA ?
Catalogue pédagogique public des éléments de gymnastique aux agrès (STV/FSG), complément au catalogue officiel STV.
Promesse : « Tout le savoir des agrès, ouvert à tous. » Logo « getuma » en minuscules ; dans les textes : GETUMA.
Domaine : getuma.app (projet Vercel `gym-agres`, auto-deploy sur push `main`).

Recentrage du 10.12.2026 : le catalogue redevient l'app principale (`public/index.html`, servie sur `/`).
L'outil de gestion GETUMA Coach est en pause, masqué mais conservé tel quel dans `public/coach.html` (servi sur `/coach`, aucun lien depuis le catalogue).
Les fiches Markdown restent dans `content/elements/` (non utilisées).

## Catalogue public (public/index.html, refonte du 10.12.2026)
- HTML + CSS + JS vanilla, sans build, sans compte. Routes par hash : `#/` accueil, `#/{engin}` liste, `#/el/{id}[/erreurs|exercices|fsg]` fiche.
  Hiérarchie : accueil (engins) › engin (liste par famille, filtre de niveau non mémorisé) › fiche (4 onglets : Technique, Erreurs, Exercices, FSG).
  Sur ordinateur (≥ 1024 px) : liste à gauche et fiche à droite sans changer de page.
- Données : `public/data/catalogue.json` généré par `node scripts/build-catalogue.mjs` depuis les constantes de `public/coach.html`
  (RAW, EST, FUND, familles, PRE, FICHE_DEF, POSTES_*, POSTE_INFO) et `public/data/fiches.json`. Relancer le script après toute
  modification de ces données. `public/data/exercices.json` chargé en arrière-plan.
- Corrections de l'admin : `GET /api/catalogue` (public) renvoie la collection `content` sans les champs privés (rev, ok, by).
  Le catalogue applique noms, noms courants, masqués/supprimés, éléments ajoutés, familles, textes de fiches (règle `ver`/`edAt`),
  postes et exercices. Si la base est indisponible, il garde la version d'origine (dernière réponse gardée dans localStorage `getuma-content`).
- Onglet FSG : uniquement l'officiel (valeur EST et règle d'utilisation, programme C1-C4, `--` tenue 2 s, colonne i, critères `check`, source EST + lien STV).
- Identité « Terrain v3 » : polices auto-hébergées dans `public/fonts` (Inter Tight titres et logo, Instrument Sans texte, JetBrains Mono codes ; licence OFL).
  Couleurs de base magnésie #F2EFE8 / carte #FBF9F5 / encre #23211E / bois #C9A27A ; sombre automatique (prefers-color-scheme).
  Une couleur + un pictogramme par engin (`[data-a=…]` → `--c` texte, `--t` fond) : Sol #2C5A8A, Anneaux #A3392E, Saut #B7862A (texte #8C6414),
  Barres parallèles #8A5A3B, Barre fixe #5E7A5A (texte #4E6A4A), Barres asymétriques #6B4A7A. Pictogrammes provisoires (dessins maison).
  Icône : « g » Inter Tight 800 + deux traits bois (le signe --) : `public/icon.svg`, PNG générés avec rsvg-convert.
- Mouvement (principes Apple) : retour visuel au toucher (scale 0,97), View Transitions entre pages (avancer = glisse depuis la droite,
  revenir = repart à droite, le nom de l'élément devient le titre de la fiche), ressorts sans rebond (`--spring` en CSS linear(), `spring()` en JS),
  panneau du bas pour postes et exercices (glisser au doigt, projection de la vitesse, résistance en butée), retour par glissement depuis
  le bord gauche dans l'app installée seulement, en-tête translucide. prefers-reduced-motion : fondus ; prefers-reduced-transparency : en-tête opaque.
- Clavier : `/` ou ⌘K / Ctrl K = recherche (nom, code EST, famille, niveau), ↑ ↓ Entrée, Échap = fermer puis remonter d'un niveau, ← → entre onglets.
- Chargement : écran avec l'icône ; si plus d'1 s, les deux traits se remplissent en boucle (2 s, comme une tenue).
- Service worker `getuma-v30` : données, polices et icônes servies depuis le cache puis mises à jour ; pages réseau d'abord.
- À venir (feuille de route) : propositions de correction par la communauté avec modération, connexion sécurisée + mot de passe oublié
  (noreply@getuma.app), vraies pages par fiche et plusieurs langues (FR, DE, IT, EN) pour le référencement, AdSense (confidentialité + cookies).

## Architecture
- Next.js 16 (App Router) utilisé seulement pour l'API et l'hébergement.
- `public/index.html` : catalogue public. `public/coach.html` : app coach (en pause). Rewrites `/` et `/coach` dans `next.config.ts`.
- `public/sw.js` + `public/manifest.json` + icônes : PWA installable, coquille disponible hors-ligne. Monter la version `V` de sw.js à chaque changement d'index.html ou de coach.html.
- `lib/blobdb.ts` : lecture, écriture, mise à jour conditionnelle (etag) des documents JSON, stockés dans Postgres (Neon, table `docs`).
- `lib/pg.ts` : connexion Neon, création des tables, import unique des anciens documents Blob (table `meta`, clé `blob_import`).
  Tant que l'import n'a pas réussi, l'API répond en erreur (le cache local des appareils est conservé). `SKIP_BLOB_IMPORT=1` pour démarrer à vide.
  `/api/etat` : état technique sans données (base joignable, import fait ou en attente, nombre de documents).
- `lib/auth.ts` : comptes (scrypt), session en cookie HttpOnly signé HMAC (`gsess`, 30 jours), version de session `sv` pour couper les sessions.
- Routes : `/api/auth/{signup,login,logout,me,password,profile}`, `/api/admin` (admin seulement), `/api/db` (données filtrées par droits).
- Chemins des documents (table `docs`) : `db/{clubs|groups|gymnasts|sessions|attendance|content}/{id}.json`, `media/{uuid}.{ext}`, `users/{uid}.json`, `users-email/{sha256(email)}.json`.
- Médias : toujours dans le Blob privé (`media/{uuid}.{ext}`).
- Variables requises : `DATABASE_URL` (intégration Neon), `BLOB_READ_WRITE_TOKEN` (médias et import), `SESSION_SECRET` (64 caractères hex), `ADMIN_EMAIL` (emails admin séparés par des virgules).
  `CLUB_CODE` n'est plus utilisé depuis le passage aux comptes.

## Comptes et droits
- Inscription libre (email + mot de passe 10 caractères min.) ; le compte reste « en attente » jusqu'à validation par un admin.
- Un email listé dans `ADMIN_EMAIL` devient admin et actif dès l'inscription.
- Admin : voit tout, crée sociétés et groupes, valide les comptes, rattache les coachs aux sociétés, génère un mot de passe provisoire.
- Coach : voit seulement les sociétés de son compte (`user.clubs`), modifie gymnastes et séances de leurs groupes, ne crée ni société ni groupe.
- Protection CSRF : toute requête qui modifie doit envoyer l'en-tête `x-getuma: 1`.
- Verrouillage 15 min après 5 mots de passe faux. Pas d'envoi d'email pour l'instant : mot de passe oublié = l'admin en génère un nouveau.
- Migration : à la première ouverture par un admin, les groupes sans société sont rattachés à une société « Ma société ».
- Gymnastes multi-groupes : champ `groupIds` (l'ancien `groupId` reste lu en secours). Un gymnaste peut être dans des groupes
  de plusieurs sociétés ; ses évaluations sont communes. Un coach ne reçoit que les `groupIds` de ses sociétés, et le serveur
  conserve les autres lors des modifications. Un coach qui « supprime » un gymnaste présent ailleurs le retire seulement de ses groupes.

## Présences et BDNS
- Statut par gymnaste dans `attendance.st[gid]` = {s: p|e|a (présent, excusé, absent), m: motif, late: min, early: min}.
  `present[gid]` reste à 1 seulement pour « p » (sert à l'export BDNS). Ancien format (present seul) toujours lu.
- Liste triée par nom de famille. Enregistrer une séance crée/complète la feuille de présences du jour (heure, durée, moniteurs).
- Groupes de travail et génération de séance retirent les excusés et absents du jour ; retard et départ anticipé affichés à côté du nom.
- Motif d'excuse : rester générique (« Santé »), jamais de détail médical (donnée sensible nLPD).
- Onglet Présences : un document `attendance/{groupId}_{date}` (heure, durée, lieu, gymnastes présents, moniteurs présents).
- Pas d'API publique BDNS : export CSV au format d'importation du contrôle des présences J+S
  (N° PERSONNEL;FONCTION;DATE;TYPE D'ACTIVITE;HEURE;DUREE;LIEU, séparateur `;`, UTF-8 avec BOM), import manuel dans la BDNS.
- N° personnel BDNS : champ `bdns` sur les gymnastes et sur les comptes (Réglages › Mon compte). Les lignes sans numéro sont ignorées et signalées.
- À vérifier avec un vrai import : libellés FONCTION (« Participant », « Moniteur »), TYPE (« Entraînement »), durées admises.

## Fonctionnement côté app
- Cache local (localStorage) + file d'attente des modifications (`getuma-outbox`) : on évalue hors-ligne, l'envoi part au retour du réseau.
- Synchronisation : pull toutes les 5 min quand l'app est visible, au retour sur l'app (visibilitychange) et au retour en ligne. Les opérations refusées par le serveur (droits) sont retirées de la file.
- Catalogue : programme (RAW, fichier GETUMA_elements.xlsx, catégories C1-C3 exigées) + 4 fondamentaux GETUMA
  + catalogue complet EST (`EST`, 709 éléments extraits le 24.11.2026 des tableaux d'évaluation : Sol 2025-09, Anneaux 2025-09,
  Saut 2025-01, Reck 2025-01, Barres parallèles 2025-01, Barres asymétriques scolaires 2018-04 ; script /tmp/est/parse.py, pdfplumber).
  Champs EST : id `x{code}`, a, n (nom FR), stv (code), v (valeur B, L = liaison, ou 4 à 7), s (famille FR), i (passe par l'appui renversé).
  Fusion : un élément du programme avec le même code reçoit v/i/s ; les autres deviennent `XTRA` (x:1).
  Affichage : valeur EST (« B », « C5 ») puis « Programme C1-C2 » si exigé. Niveaux d'affichage (Évaluer, Réglages) :
  base (bases C1-C2), all (programme), est (catalogue complet). Les éléments x:1 sont proposés aux gymnastes dont la catégorie
  atteint la valeur (B pour tous) mais n'entrent dans les besoins qu'une fois commencés, et jamais dans la progression.
  Familles Sol dans l'ordre des codes 101 à 112 (FAM_ORDER) ; autres engins : familles EST (ordre `EST_FAMNUM`).
- Engins : sélecteur dans Évaluer, Groupes, Séance et Biblio (`S.engin`, gardé dans localStorage `getuma-engin`).
  Catalogue RAW : sol, anneaux, saut, reck, bp (barres parallèles), ba (barres asymétriques). Hors Sol, familles = « Éléments C1 », etc.
  PRE (prérequis) et ateliers détaillés n'existent que pour le Sol pour l'instant.
- Classement par élément : `gymnast.rk[eid]` = rang (0 = le meilleur) parmi les gymnastes à « acquis » ou « maîtrisé » ; flèches dans la page de l'élément.
- Tableau : la position de scroll des zones `.tscroll` et `.pillbar` est conservée à chaque rendu.
- Pas d'acquis implicite (essayé puis abandonné le 24.11.2026 à la demande d'Hippolyte) : `implicitOk` renvoie toujours faux.
  Progression = éléments de sa catégorie ET des catégories inférieures + bases, tous à évaluer.
- Stockage Postgres (Neon gratuit, 100 heures-CU/mois : la base se met en veille sans requêtes, d'où le poll à 5 min) : `/api/db` garde la base en mémoire par instance et ne la relit
  que si `db/_rev.json` a changé (`touchRev` à chaque écriture, y compris comptes). Le client envoie `?rev=` et reçoit `{same:true}`
  si rien n'a changé ; poll toutes les 5 min. Utilisateur de session gardé 60 s en mémoire (`UCACHE`), liste des comptes 5 min.
- Page d'un élément (Évaluer) : accordéons par statut (non abordé en haut, maîtrisé en bas), état gardé dans `S.acc`.
  Mode « Classer » : `gymnast.rk[eid]` ordonne les gymnastes à l'intérieur de chaque statut (qui est le plus proche de réussir).
- Fiche gymnaste façon profil (avatar, catégorie, année, groupes, 3 chiffres), « Modifier le profil » repliable.
  Programme perso : `gymnast.prog[exId]` = {dos, charge, note, d} ; attribué depuis la fiche d'un exercice (null = retiré).
- Séance : plusieurs engins (`apps[]`, temps principal réparti à parts égales) + blocs libres (« Chorégraphie 15 ») avant le retour au calme.
- Présences : « Tous présents » / « Décocher les présents » (ne touchent pas aux excusés et absents).
- Affichage mobile : `.wrap` en `minmax(0,1fr)` (évite le débordement horizontal), champs à 16 px sur écran tactile (sinon zoom iPhone),
  barre du bas avec « Équipe » au lieu de « Gymnastes ». Rendu immédiat au clic, sauvegarde locale différée (saveCacheSoon).
- Statuts : 0 non abordé, 1 découverte, 2 avec aide, 3 acquis, 4 maîtrisé.
- Besoin prioritaire = élément de la catégorie pas encore acquis dont les prérequis (table PRE) sont validés.

## Bibliothèque (onglet Biblio)
- Éléments : fiche par élément. RIEN ne renvoie vers Claude : les fiches complètes sont intégrées dans `FICHE_DEF` (Roue e58 importée
  le 24.11.2026 depuis l'ancien doc) : desc, cue, obj[], pts[], phases[[phase,action,posture,regard,consigne]], rythme, preTech/prePhys[[nom,test]],
  err[[erreur,phase,cause,correction]], aide, parade, progNote, prog[], jeunes, prepaNote, prepa[[exercice,cible,dosage]], check[], checkNote, nextNote.
  Fiches intégrées (24.11.2026) : Roue e58 + 10 bases du Sol : f1 fente, f2 appui renversé contre le mur, e53 s'établir à l'appui renversé,
  e54 bougie et roulé avant, e69 roulé avant, e68 roulé avant à la station, e61 roulé arrière, e65 roulé arrière jambes tendues,
  e59 roue ¼ de tour, e60 rondade et saut en extension. Leurs postes sont dans POSTES_EL (+ détail dans POSTE_INFO).
  Programme complet (24.11.2026) : `public/data/fiches.json` {el, postes, postesEl} chargé au démarrage par `loadFiches()`
  (mis en cache hors-ligne par sw.js) : 101 fiches (tout le programme Sol, Anneaux, Reck, Barres parallèles, Barres asymétriques, Saut,
  + f3 pont, f4 gainage). Générées par /tmp/fiches/*.py (helper lib.py : fiche(), P()). Les fiches inline (FICHE_DEF) restent prioritaires.
  Fiches hors Sol plus compactes ; plusieurs descriptions d'éléments de barres ou d'anneaux sont à valider par Hippolyte (relecture du jour).
  Détail des postes d'origine : `POSTE_INFO` (par nom). « Version d'origine » = FICHE_DEF + catalogue ; le doc `content` surcharge.
- Noms et doublons (25.11.2026) : codes ajoutés aux éléments du programme qui avaient un équivalent EST (anneaux e86-e109,
  saut e41) ; e53 = 10108 (et non 10109, qui est la version tenue --) ; e65 sans code ; e70 = « Roulé en av. au siège écarté » (10602) ;
  x11006 = « Souplesse en av. sur un bras » (nom FR incomplet dans le PDF, corrigé d'après l'allemand « Bögli vw. einarmig »).
  Plusieurs éléments du programme partagent légitimement un code EST (variantes : 10606, 10106, 10901, 20206, 20207, 20304, 20306, 20301).
  Admin : nom modifiable (`content.el_X.n`, nom d'origine dans `e.n0`) et « Masquer » (`hide`) dans l'éditeur ; `syncEls()` applique
  à chaque rendu. Les éléments masqués disparaissent d'Évaluer, des besoins, des groupes et de l'arbre (l'admin les voit dans Biblio).
- Tableau des éléments (Biblio › Tableau, admin, route `biblio--table`) : Code (1re colonne), Nom (texte entier, zone qui grandit),
  Famille, Valeur, Programme, Origine, État (Doublon / Sans code / Modifié), Masqué ; saisie `saveElCell`. Identité éditable aussi dans l'éditeur
  (`elIdent` : n, stv, v, c ; valeurs d'origine n0/stv0/v0/c0 dans `syncEls`). Un nom modifié REMPLACE le nom (pas de double nom
  affiché) ; à chaque export « Mes corrections », intégrer les nouveaux noms dans RAW pour qu'ils deviennent l'origine.
- Ajouter / supprimer des éléments (30.11.2026, admin) : « + Ajouter un élément » (Biblio › Éléments, tableau des éléments) crée
  `content.el_u{uid}` avec `new:{a,n}` + stv, v, c, fam ; `syncEls` ajoute ces éléments à ALLE/BY (`e.cu`) et les retire si le doc disparaît.
  Supprimer (🗑 dans le tableau, bouton dans l'éditeur, `delEl`) : élément ajouté = doc effacé ; élément d'origine = `del:1`
  (masqué partout, barré dans le tableau, bouton « Restaurer »). `preOf` ignore les éléments supprimés ou inconnus.
- Éditeur d'élément : sections dans l'ordre de la fiche affichée (identité, médias, présentation, objectifs, phases, progression,
  erreurs, exercices d'apprentissage, préparation physique, checklist, remarques de relecture).
- Familles d'éléments (25.11.2026) : clé interne stable `famKey(e)` (FAM pour le Sol, famille EST sinon ; `content.el_X.fam` déplace un
  élément) et nom affiché `famOf(e)` = `famName(engin,clé)`. Noms par défaut du Sol dans `FAM_LABEL` (proches des familles EST ;
  les anciens noms courts comme « Souplesse » ou « Ponts et souplesses » étaient faux). Admin : doc `content.fams` =
  {n:{"engin|clé":nom}, o:{engin:[clés ordonnées]}, x:{engin:[familles créées]}}. Biblio › Familles d'éléments (`vFamilles`) : renommer,
  ↑↓, créer ; crayon ✏️ (`famPen`) sur chaque titre de famille (Évaluer, Biblio) ; colonne Famille modifiable dans le tableau des éléments.
  Toujours utiliser `famKey` pour les tables internes (POSTES_FAM, FAM_ZONES, FAM_ORDER) et `famOf` pour l'affichage ; `keyOfFam(nom)` pour revenir à la clé.
- Arbre : panneau admin « Vérifications automatiques » (`treeChecks`) : même nom, prérequis demandé dans une catégorie plus haute,
  élément du programme C2+ sans prérequis.
- Relecture du jour : ordre Sol, Anneaux, Saut, Reck, Barres parallèles, Barres asymétriques (choix d'Hippolyte), 1 fiche par jour.
- Arbre de progression (Biblio › Arbre), refait le 25.11.2026 : tableau blanc plein écran (`.wrap.board`, fond pointillé,
  barre d'outils flottante `.tbar`, zoom `.tzbar` dont ⤢ = ajuster à la largeur, panneau bas `.tpanel`). Flux de gauche à droite.
  `treeLayout` : un petit arbre par groupe d'éléments reliés, ordre par barycentres ; éléments sans lien en grille en bas.
  Liens (30.11.2026) : mode « Modifier », toucher un élément A puis un élément B : un petit menu propose « B est un prérequis »,
  « B est un élément suivant », « Retirer le lien » (`treeTap` → `S.treePick`, `treeAct`, boucles refusées). Classe du nœud choisi :
  `.tsel` (PAS `.sel`, déjà utilisée par les menus déroulants : le nœud s'étirait sur toute la largeur). Toucher un lien = « Supprimer le lien ».
  Glisser une case la déplace (positions dans `content.tree_{hash(engin|famille)}`), « Réorganiser » efface les positions.
  Souris : glisser le fond = se déplacer, Ctrl + molette = zoom. Vérifications automatiques derrière le bouton ⚠️.
- Postes « Pour : » et « Utilisé pour » : seulement les éléments dont aucun prérequis (direct ou indirect) n'est déjà listé (`minimalEls`).
- Exercices de renforcement sans média : la 1re vidéo Instagram source (@get.gymnast.fit) est intégrée via l'embed officiel.
- Exercices d'apprentissage : ateliers par famille (POSTES_FAM) et par élément (POSTES_EL).
- Renforcement et mobilité : `public/data/exercices.json` (172 exercices), généré depuis la bibliothèque Obsidian
  d'Hippolyte (iCloud « 21 Bibliothèque d'exercices », textes reformulés, source @get.gymnast.fit créditée et liée).
  Les captures d'écran des vidéos ne sont PAS reprises (droits de l'auteur). Champs : id, n, orig, type, zone, niv (1-3),
  mat, dos, exec, keys, bio, var, rel {easier, same, harder}, routines, src, auteur. « ATR » remplacé par « appui renversé ».
- Renforcement conseillé pour un élément : correspondance famille → zones (FAM_ZONES), niveaux 1-2.

## Édition de la bibliothèque (admin)
- Collection `content` : lisible par tous les comptes actifs, modifiable par l'admin seulement. Clés :
  `el_{id}` (desc, pts[], err[], parade, fiche, pre[], postes[], media[]), `po_{pid}` (n, desc, fam, mat, steps[], crit[], secu, media[]),
  `ex_{id}` (n, dos, mat, exec[], keys[], bio, media[]). Ces documents surchargent les valeurs par défaut du code.
- Prérequis effectifs : `preOf(id)` (content.pre sinon table PRE). Éléments suivants = inverse (`nextOf`). Ajouter un suivant X
  à E écrit E dans les prérequis de X. Ces liens servent aussi au calcul des besoins.
- Postes : id `p` + hash du texte pour les postes d'origine (POSTES_EL / POSTES_FAM), `n…` pour les postes créés.
- Médias : `{url, cap, type?}`. Liens intégrés : YouTube (youtube-nocookie), Vimeo, Instagram, TikTok, Google Drive ; image/GIF/vidéo directe.
  Fichiers ≤ 4 Mo via `/api/media` ; plus lourds (≤ 100 Mo) : envoi direct navigateur → Blob privé avec `public/vendor/blob-client.js`
  (bundle esbuild de `@vercel/blob/client`) et jeton délivré par `/api/media/upload` (admin). Lecture : plages transmises au Blob.
  Ancienne règle : `/api/media` (POST admin, 4 Mo max, jpg/png/webp/gif/mp4/webm/mov ; photos réduites à 1600 px côté app),
  servis seulement aux comptes actifs, avec lecture par plages (vidéo iPhone). Seuls les liens https:// ou /api/media sont acceptés.

## Boucle de relecture (fiches)
- Relecture du jour (Biblio, admin) : `reviewQueue()` = fiches de FICHE_DEF (ordre des codes) suivies de leurs postes détaillés.
  « Relue ✓ » écrit `ok: AAAA-MM-JJ` dans le doc content de la fiche ; « Une autre » saute la fiche pour la journée (localStorage
  `getuma-revskip`). Pastille orange sur l'onglet Biblio tant qu'aucune fiche n'a été relue aujourd'hui. Bandeau « Pas encore relue »
  sur les fiches de la file. Les nouvelles fiches ajoutées à FICHE_DEF entrent automatiquement dans la file.
- Chaque fiche (élément, poste, exercice) a un champ admin `rev` « Remarques de relecture » dans l'éditeur.
- Biblio (admin) › « Mes corrections » : télécharge ou copie un JSON {fiches: {clé: {nom, modifie, origine}}}.
  Hippolyte l'envoie à Claude, qui : 1) intègre les fiches corrigées dans FICHE_DEF/POSTE_INFO (elles deviennent la version
  d'origine), 2) tire de ses corrections les règles générales (vocabulaire, longueur, ordre, contenu manquant) et les applique
  aux autres fiches, 3) note ces règles ici (section « Règles de rédaction des fiches »).

## Règles de rédaction des fiches (tirées de la correction de la Chandelle, 30.11.2026)
- Fiche de référence : e54 « Chandelle -- » (nom officiel FSG ; le programme C1 dit « Bougie, rouler en avant à la station, bras en haut »).
- Présentation : ton professionnel, pas enfantin. 1) définition précise de la position ; 2) rôle de l'élément (ce qu'il apprend : posture,
  alignement, gainage…) ; 3) ce qu'il prépare (éléments suivants). Pas de métaphores pour enfants (« tes pieds touchent le plafond »).
- Consigne clé (ex-« Pour le gymnaste ») : sobre et technique, ou rien. À valider avec Hippolyte.
- « Analyse technique » = une section avec 2 sous-parties : Objectifs pédagogiques (**verbe à l'infinitif en gras** + complément)
  et Points clés techniques (« Titre : détail », 4 points environ : grandissement, alignement, contrôle, engagement musculaire).
- Décomposition du mouvement : phases détaillées dès la position de départ (6 pour la Chandelle), format
  Phase | Action | Posture | Regard | Consigne ; mentionner « (critère officiel) » quand c'est une exigence FSG. Une image par
  phase (`phImg`, dessins à venir) affichée au-dessus des informations.
- Prérequis physiques : Qualité physique | Détail | Exercice lié (lien vers un exercice de la bibliothèque).
- Erreurs : Erreur | Phase | Cause probable | Correction concrète (souvent une action du coach).
- Exercices d'apprentissage (postes) = situations éducatives (culbuto, chandelle contre un mur…).
- Préparation physique = liste d'exercices de la bibliothèque (lien obligatoire, 4e colonne = id), jamais un tableau sans lien.
  Si l'exercice n'existe pas, le créer dans exercices.json avec `auteur:"GETUMA"` et un id `g-…`.
- « Checklist de validation » remplacée par « Exigences FSG » (points importants du programme).
- Liens internes façon Obsidian dans tous les textes : `[[Nom]]`, `[[id|texte]]` (élément, exercice ou poste ; `md()`, `wlFind`).
  Survol à la souris = aperçu (`pvHTML`). Dans l'éditeur, taper `[[` ouvre la liste des pages (`wbUpdate`). Préférer `[[id|texte]]`
  dans le code (les noms peuvent changer). Analyse technique en 2 colonnes sur grand écran (`.ana`).
- Chaque fiche d'élément suit le squelette de la Chandelle (décision du 30.11.2026) : Présentation, Analyse technique, Décomposition,
  Progression (prérequis techniques + physiques liés), Erreurs, Exercices d'apprentissage (postes), Préparation physique (exercices
  de la bibliothèque seulement : sélecteur dans l'éditeur, « + Créer un nouvel exercice »), Exigences FSG.
- Versions d'origine : une fiche de FICHE_DEF peut porter `ver` (AAAA-MM-JJTHH, UTC). Les textes enregistrés dans `content` avant
  cette version (`edAt` absent ou plus ancien) sont ignorés (`FICHE_TXT`, `elC`) : sert quand Claude intègre une correction.
  L'éditeur n'enregistre plus que les champs qui diffèrent de l'origine (+ `edAt`). L'éditeur attend le chargement des exercices.
- Exercices créés dans l'app : `content.ex_g{uid}` avec `new:{n,type,zone,niv}` (`newExBox`, `syncEx`), `auteur:"GETUMA"`.

## Interface (décisions du 25.11.2026)
- Préférences d'Hippolyte : contenu large (`.wrap` max 1080 px, marges 14 px sur mobile, `.wide` sans limite pour les tableaux),
  dans les tableaux tout le texte doit rester lisible (pas de texte coupé), filtres et tris dans l'ENTÊTE des colonnes, jamais
  dans un sélecteur hors du tableau.
- Filtres de colonnes génériques : `th(tid,col)` + `tfApply(tid,rows,cols)` + feuille `tfMenu` (tri, cases à cocher des valeurs ou
  « Contient… »). État dans `S.tf[tid]` (localStorage `getuma-tf`). Colonnes : {k,l,get,enum,num,sv (valeur de tri),order,sl (libellés de tri)}.
  Utilisé par : tableau des éléments (`el`), tableau des gymnastes (`gym`), « Qui sait faire quoi » (`rec`).
- Navigation : 5 onglets : Aujourd'hui (`#accueil`, page par défaut), Évaluer, Entraînement (Séance / Présences / Groupes, sous-onglets
  `trainNav`), Biblio, Équipe. Pastille de synchro (`syncPill`) dans chaque en-tête : À jour / n en attente / Hors ligne.
- Aujourd'hui (`vAccueil`) : séance du jour, présences (« Tous présents » en 1 tap), 3 besoins prioritaires, progression, fiche du jour (admin).
- « Qui sait faire quoi » (`gymnastes--recap`, `vRecap`) : gymnastes en lignes, éléments en colonnes, statut au croisement ;
  « Évaluer dans le tableau » : toucher une case = statut suivant. Case hachurée = pas demandé dans sa catégorie.
- Fiche gymnaste : « Éléments par catégorie » (`catCard`, maîtrisés et acquis sur les éléments exigés de chaque catégorie, engin choisi)
  et « Progression mois par mois » (`chart`, acquis/maîtrisés à la fin de chaque mois, tous engins, depuis `log`).
- Évaluation rapide : glisser une rangée `[data-sw]` vers la droite = statut suivant, vers la gauche = précédent (page élément et fiche gymnaste).
- Attention : ne jamais réutiliser la classe `.wrap` (conteneur principal) sur un autre élément.

## Carnet, sauvegarde, nom courant (30.11.2026)
- Carnet de corrections (Entraînement › Carnet, route `notes`, `vNotes`) : collection serveur `notes` (mêmes droits que `sessions`, par
  `groupId`). Note = {groupId, date, ts, text, refs:[{t:"g"|"e",id,l}], gyms[], els[], where: warm|prepa|tech, done, by}.
  Saisie avec autocomplétion `@` (gymnastes du groupe + éléments ; `mentionCands`, `mentionPick`, sans re-rendu). Tableau filtrable (`notes`).
  `buildPlan` reprend les notes « à travailler » des présents : warm → bloc Échauffement (+ éducatif = 1er poste), tech → atelier du même
  élément (sinon bloc principal), prepa → bloc final « Préparation physique ciblée et retour au calme » (+ exercice `suggestEx`).
  Aujourd'hui affiche « Corrections à reprendre ».
- Évaluer depuis la séance : bouton « ✓ Évaluer les présents » sur chaque atelier d'une séance enregistrée (`data-evfrom`) → page de
  l'élément filtrée sur les présents du jour (`S.evDate`, bandeau « Tout le groupe »).
- Sauvegarde : Réglages › Sauvegarde (`backupNow`, JSON complet hors comptes) + « Restaurer depuis un fichier… » (admin, `restoreFile`,
  remplace les documents de la sauvegarde, garde le reste). Rappel sur Aujourd'hui si aucune sauvegarde depuis 7 jours (localStorage `getuma-lastbackup`).
- Nom courant : `content.el_X.nc` (ex. « Flic »). `syncEls` : `e.no` = nom officiel, `e.nc` = nom courant, `e.n` = nc sinon officiel
  (affiché partout). Tableau des éléments : colonnes « Nom officiel » et « Nom courant » ; fiche : « Nom officiel : … » sous le titre.
  Les recherches portent sur les deux noms.

## Conventions importantes
- Langue : tout en français. Jamais de tiret long (em dash) dans les textes.
- Terminologie : "appui renversé" (jamais ATR ou Handstand).
- Niveaux de compétition : C1 à C7 (jamais K1/K2 ou "catégorie 3").
- Le symbole `--` dans un nom d'élément = tenue 2 secondes obligatoire (champ `h` dans le catalogue).
- Données des gymnastes (mineurs) : décision du 24.11.2026, données MINIMALES (Hippolyte n'utilise que le prénom + l'année de naissance).
  Champs de base : `prenom`, `nom` (facultatif), `annee` (AAAA, sert à voir quand un gymnaste change de groupe), `cat`, `fsg`.
  Champs étendus masqués par défaut (Réglages › Champs étendus, localStorage `getuma-extra`) : `naissance` (AAAA-MM-JJ), `bdns`,
  `adresse`, `tel1`, `tel2`, et l'export BDNS. `yearOf(g)` lit `annee` sinon l'année de `naissance`. `name` = prénom + nom (affichage).
  Visibles uniquement par les coachs des sociétés du gymnaste. Ne rien ajouter de plus sans besoin réel (nLPD).
- BDNS mis de côté pour l'instant (24.11.2026) ; excuses, retards et départs anticipés dans Présences restent utilisés.
- Tableau des infos (Gymnastes › Tableau des infos) : édition en ligne cellule par cellule + import par copier-coller depuis Excel.
- Tri des gymnastes (liste et tableau) : prénom, nom, âge (date ou année), niveau, progression, besoins ; 2e clic = sens inverse ;
  filtres par niveau et par année de naissance. Import collé : Prénom, Nom, Année (ou date), Niveau, N° FSG (+ champs étendus si activés).
  Choix gardé dans localStorage `getuma-sort`. Valeurs vides toujours en fin de liste. Dans le tableau, l'ordre est figé pendant la saisie
  (recalculé seulement quand le tri change ou à l'ouverture du tableau).

## Mémoire continue
À chaque session, si une décision technique est prise, une convention est établie,
un bug est résolu, ou une nouvelle fonctionnalité est implémentée :
→ Mettre à jour ce fichier CLAUDE.md en conséquence.
