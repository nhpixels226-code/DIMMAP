# DIMMAP — Feuille de route

> Dernière mise à jour : 2026-12-07
> Statut : validée — Phase 0 en cours

---

## Vision

DIMMAP est un **outil de dimensionnement solaire PV** adressé principalement aux **techniciens** et aux **fournisseurs** du marché africain (zone FCFA).

- **Techniciens** : utilisateurs principaux, deux modes d'utilisation (Standard et Expert)
- **Fournisseurs** : partenaires commerciaux, financent la plateforme en échange de visibilité

Le modèle économique repose sur un système biface : les techniciens utilisent gratuitement, les fournisseurs paient pour être référencés et mis en avant.

---

## Cibles utilisateurs

### Techniciens

| Mode | Description |
|------|-------------|
| **Standard** | Dimensionnement simplifié, paramètres par défaut, résultats essentiels |
| **Expert** | Options détaillées de modification des rendements, adaptations de tirage, préfacture, prédimensionnement, affichage des 24 formules |

### Fournisseurs

Espaces dédiés où ils insèrent produits et tarifs. Trois niveaux d'abonnement :

| Niveau | Avantages |
|--------|-----------|
| **Essentiel** | Listing de base, produits visibles sans mise en avant |
| **Privilégié** | Recommandation prioritaire dans les résultats, bandeau publicitaire |
| **Exclusif** | Premier en recommandation, logo sur exports PDF/BOM, espace pub dédié, analytics avancés |

**Conditions d'adhésion fournisseur :**
- Être représentant officiel ou détenir un agrément valide
- Accepter de communiquer la marque DIMMAP à travers leur propre marque
- Fournir les documents justificatifs (RCCM/NIF, licence distributeur, certification constructeur)

---

## Chronologie

### Phase 0 — Finalisation du produit actuel

*Prérequis à tout le reste*

| Ref | Tâche | Détail |
|-----|-------|--------|
| 0.1 | Polish UX | Design tokens, motion, composants, accessibilité (sprints 1-4 du plan UX existant) |
| 0.2 | Stabilisation moteur | Validation des 24 formules avec des cas réels terrain |
| 0.3 | Enrichissement données | Catalogue d'appareils étendu, données HSP complètes pour les villes du Burkina |
| 0.4 | Tests terrain | Appareils Android bas de gamme, connexion 3G, conditions réelles |

**Livrable :** PWA stable, testée, prête à accueillir des utilisateurs techniciens.

---

### Phase 1 — Fondations backend

*Socle technique de tout ce qui suit*

| Ref | Tâche | Détail |
|-----|-------|--------|
| 1.1 | Choix backend | Supabase recommandé (PostgreSQL + Auth + Storage + API, gratuit pour MVP) |
| 1.2 | Schéma BDD | Tables : `users`, `suppliers`, `products`, `projects`, `reviews`, `subscriptions`, `ad_placements`. Relations normalisées |
| 1.3 | Authentification | Email + mot de passe et/ou OTP par téléphone. Rôles : `technicien`, `fournisseur`, `admin` |
| 1.4 | API | REST et/ou temps réel pour la synchronisation client-serveur |
| 1.5 | Sync offline | Le technicien travaille hors-ligne, les projets se synchronisent au retour de la connexion. Le moteur de calcul reste 100% côté client |

**Livrable :** Backend opérationnel, authentification fonctionnelle, synchronisation offline.

**Dépendance :** Phase 0.

---

### Phase 2 — Espace technicien connecté

*Le technicien passe d'un utilisateur anonyme à un utilisateur avec compte*

| Ref | Tâche | Détail |
|-----|-------|--------|
| 2.1 | Profil technicien | Nom, téléphone, zone d'intervention, spécialités |
| 2.2 | Projets cloud | Sauvegarde en base de données (plus seulement localStorage) |
| 2.3 | Historique | Dimensionnements passés avec recherche et filtres |
| 2.4 | Préférences mode | Expert / Standard lié au profil, préférence persistante |
| 2.5 | Export PDF enrichi | Coordonnées du technicien sur le devis (branding personnel) |
| 2.6 | Saisie vocale | Web Speech API (native navigateur, gratuite). Micro-icône sur chaque champ de saisie. Commande vocale structurée : *"Ajoute 3 ampoules LED 15 watts 8 heures par jour"* → pré-remplissage automatique. Dictée libre pour les notes. Français avec tolérance aux accents ouest-africains. Fallback silencieux si non supporté |

**Livrable :** Les techniciens ont un compte, leurs projets sont en cloud, la saisie vocale accélère l'utilisation terrain.

**Dépendance :** Phase 1.

---

### Phase 3 — Conformité et cadre légal

*À faire AVANT d'ouvrir aux fournisseurs et de collecter des données commerciales*

| Ref | Tâche | Détail |
|-----|-------|--------|
| 3.1 | CGU techniciens | Conditions générales d'utilisation pour les techniciens |
| 3.2 | CGU fournisseurs | Contrat de service, obligations, conditions de résiliation |
| 3.3 | Politique de confidentialité | Conforme à la loi informatique et libertés du Burkina Faso + bonnes pratiques RGPD |
| 3.4 | Consentement | Consentement explicite pour localisation, données de contact, cookies |
| 3.5 | Portabilité | Le technicien peut exporter et/ou supprimer toutes ses données |
| 3.6 | Rétention | Durées de conservation définies par type de donnée |
| 3.7 | Sécurité | Chiffrement des données sensibles (mots de passe, coordonnées fournisseurs) |

**Livrable :** Cadre juridique solide, conformité assurée avant la monétisation.

**Dépendance :** Phase 1.

---

### Phase 4 — Espace fournisseur (MVP)

*Le cœur du modèle économique entre en jeu*

| Ref | Tâche | Détail |
|-----|-------|--------|
| 4.1 | Inscription fournisseur | Formulaire : raison sociale, RCCM/NIF, adresse, zones de couverture géographique. Upload agréments et certifications. Workflow : `en_attente` → revue admin → `validé` / `refusé` |
| 4.2 | Gestion des produits | Interface d'ajout par catégorie (panneaux, batteries, onduleurs, régulateurs, câblage, accessoires). Par produit : marque, modèle, specs techniques, prix FCFA, photos, stock disponible. Mise à jour des tarifs en temps réel |
| 4.3 | Géolocalisation | Chaque fournisseur déclare ses zones de couverture (villes, régions). Le dimensionnement filtre et affiche les produits des fournisseurs présents dans la zone du technicien. Affichage distance / disponibilité locale |
| 4.4 | Catalogue dynamique | Remplacement progressif du catalogue statique par les produits fournisseurs. Fallback sur le catalogue statique si aucun fournisseur ne couvre la zone |

**Livrable :** Les fournisseurs peuvent s'inscrire, ajouter leurs produits, et être visibles dans les dimensionnements.

**Dépendance :** Phase 3.

---

### Phase 5 — Monétisation et tiers fournisseurs

*Le modèle économique s'active*

| Ref | Tâche | Détail |
|-----|-------|--------|
| 5.1 | Niveaux d'abonnement | Essentiel (listing de base) / Privilégié (recommandation prioritaire + bandeau pub) / Exclusif (premier en reco + logo PDF + espace pub + analytics) |
| 5.2 | Algorithme de recommandation | Facteurs : niveau d'abonnement (poids fort) + géolocalisation + note techniciens + pertinence technique. Transparence : le technicien voit pourquoi un produit est recommandé (*"Fournisseur local"*, *"Sponsorisé"*) |
| 5.3 | Espaces publicitaires | Bandeau dans l'écran Résultats (moment clé de décision). Encart dans l'écran Coûts (avant export devis). Rotation selon niveau d'abonnement et zone |
| 5.4 | Paiement | Mobile Money (Orange Money, Moov Money, Wave). Facturation mensuelle ou annuelle. Reçus automatiques |
| 5.5 | Dashboard fournisseur | Vues produits, nombre de recommandations, leads générés, comparaison période précédente |

**Livrable :** Les fournisseurs paient, sont mis en avant, et mesurent leur ROI.

**Dépendance :** Phase 4.

---

### Phase 6 — Engagement et canaux

*Renforcer l'usage et la rétention des deux côtés*

| Ref | Tâche | Détail |
|-----|-------|--------|
| 6.1 | Intégration WhatsApp | Bouton *"Envoyer le devis par WhatsApp"* (PDF ou lien). Bouton *"Contacter ce fournisseur"* → WhatsApp avec message pré-rempli (nom projet, liste matériel, zone). Tracking : comptage des leads WhatsApp par fournisseur |
| 6.2 | Notation et avis | Après achat/contact, le technicien note le fournisseur (1-5 étoiles + commentaire). Notes visibles par les autres techniciens. Note moyenne intégrée dans l'algorithme de recommandation. Modération anti-spam, avis vérifiés uniquement |
| 6.3 | Notifications | Push quand un fournisseur met à jour ses prix. Alerte nouveau fournisseur dans ta zone. Rappel projets non finalisés |
| 6.4 | IA assistante | Finalité exacte à définir. Pistes identifiées : assistant dimensionnement (langage naturel → formulaire pré-rempli), diagnostic installation, formation techniciens juniors, comparateur produits, matching fournisseur. Combinaison avec la saisie vocale (Phase 2.6) : le technicien parle à DIMMAP comme à un collègue |

**Livrable :** Écosystème vivant avec interactions technicien ↔ fournisseur mesurables.

**Dépendance :** Phase 5.

---

### Phase 7 — Administration et pilotage

*Les outils pour opérer la plateforme*

| Ref | Tâche | Détail |
|-----|-------|--------|
| 7.1 | Panel d'administration | Validation inscriptions fournisseurs et agréments. Modération des avis. Gestion abonnements et paiements. Suspension / bannissement de comptes |
| 7.2 | Dashboard analytics | Techniciens : inscriptions, actifs quotidiens/mensuels, projets créés, exports. Fournisseurs : inscrits, actifs, CA abonnements, taux de renouvellement. Produits : plus consultés, plus recommandés, mieux notés. Géographie : carte de couverture, zones sans fournisseur (opportunité commerciale) |
| 7.3 | Support | Système de tickets / FAQ. Chat support intégré ou lien WhatsApp support |

**Livrable :** Plateforme pilotable et opérable au quotidien.

**Dépendance :** Phase 4.

---

### Phase 8 — Lancement et acquisition

*Stratégie d'amorçage de la marketplace*

| Ref | Tâche | Détail |
|-----|-------|--------|
| 8.1 | Fournisseurs pilotes | Onboarding de 3-5 fournisseurs (Felicity Solar / ASEC TECH-BF déjà identifiés) |
| 8.2 | Offre de lancement | 3-6 mois gratuits au niveau Privilégié pour les premiers inscrits |
| 8.3 | Réseau techniciens | Démarchage associations de techniciens solaires et centres de formation |
| 8.4 | Réseaux sociaux | Facebook, groupes WhatsApp spécialisés (canaux réels du marché ouest-africain) |
| 8.5 | Itérations | Boucle de feedback rapide basée sur les retours terrain |

**Livrable :** Premiers utilisateurs réels des deux côtés, boucle de feedback en place.

**Dépendance :** Phases 5 + 7.

---

## Tableau de dépendances

```
Phase 0  Finalisation produit
  │
Phase 1  Backend + auth + offline
  ├──────────────┐
Phase 2          Phase 3
Technicien       Conformité
connecté + vocal    │
                 Phase 4
                 Fournisseur MVP
                 + géolocalisation
                 ├──────────────┐
                 Phase 5        Phase 7
                 Monétisation   Admin +
                 + tiers        analytics
                    │              │
                 Phase 6        ───┘
                 WhatsApp +
                 avis + IA
                    │
                 Phase 8
                 Lancement +
                 acquisition
```

---

## Principes directeurs

1. **Offline first** — Le dimensionnement de base fonctionne TOUJOURS hors connexion. Le backend sert pour les comptes, le catalogue dynamique et la marketplace
2. **Mobile first** — Conception prioritaire pour smartphones Android bas de gamme et connexions 3G
3. **Pas de framework lourd** — Rester léger et performant (vanilla JS pour le front, Supabase pour le backend)
4. **Monnaie FCFA** — Tous les prix, devis et paiements en Franc CFA
5. **Évolution incrémentale** — Chaque phase livre un produit utilisable, pas de big bang
6. **Données terrain** — Les décisions produit sont validées par les retours d'utilisateurs réels
