# UrbanLink — Smart City & Blockchain

## Présentation du projet

UrbanLink est une application web de gestion des signalements urbains développée dans le cadre du mini-projet *Smart City & Blockchain*.

L'objectif est de faciliter la communication entre les citoyens et les services municipaux. Un citoyen peut signaler un problème rencontré dans la ville, comme un lampadaire en panne, une fuite d'eau ou une route endommagée. La municipalité peut ensuite affecter une équipe d'intervention et suivre l'évolution du problème jusqu'à sa résolution.

Les différentes opérations sont enregistrées sur une blockchain locale afin de conserver un historique consultable des interventions.

## Fonctionnalités

L'application propose les fonctionnalités suivantes :

- Création de signalements urbains avec un identifiant unique.
- Consultation publique des signalements enregistrés.
- Connexion à MetaMask pour effectuer des transactions.
- Affectation d'une équipe d'intervention par la municipalité.
- Mise à jour du statut d'un signalement.
- Consultation de l'historique des interventions.
- Importation de plusieurs signalements depuis un fichier Excel ou CSV.
- Vérification des données et gestion des erreurs de transaction.

### Cycle de traitement d'un signalement

Chaque signalement passe par les étapes suivantes :

`Reported → Assigned → InProgress → Resolved → Closed`

- **Reported :** le problème a été déclaré.
- **Assigned :** une équipe d'intervention a été affectée.
- **InProgress :** les travaux sont en cours.
- **Resolved :** le problème a été résolu.
- **Closed :** le dossier est clôturé.

Chaque changement est conservé dans l'historique avec sa date, le commentaire de l'intervention et l'adresse blockchain du compte responsable.

## Technologies utilisées

| Technologie | Utilisation |
|---|---|
| Solidity | Développement du smart contract |
| Hardhat | Compilation, tests et déploiement local |
| React + Vite | Interface web |
| ethers.js | Communication avec le smart contract |
| MetaMask | Connexion au wallet et confirmation des transactions |
| SheetJS | Lecture des fichiers Excel et CSV |
| JavaScript | Logique du frontend |

## Organisation du projet

```text
Mini_Projet_Smart_City_Soft/
│
├── contracts/
│   └── UrbanIssueRegistry.sol
│
├── scripts/
│   └── deploy.js
│
├── test/
│   └── UrbanIssueRegistry.test.js
│
├── data/
│   └── urban_issues.xlsx
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   ├── style.css
│   │   └── contract.json
│   ├── index.html
│   └── package.json
│
├── hardhat.config.js
├── package.json
└── README.md
```

Le dossier `contracts` contient le smart contract. Les tests automatisés sont placés dans `test`, tandis que le dossier `frontend` regroupe l'interface React.

Le fichier `urban_issues.xlsx` contient des données fictives utilisées pour tester l'importation.

## Installation

### 1. Installer les dépendances

Ouvrir le dossier du projet dans VS Code, puis exécuter les commandes suivantes depuis sa racine :

```powershell
npm install
```

Installer ensuite les dépendances du frontend :

```powershell
cd frontend
npm install
cd ..
```

### 2. Compiler le smart contract

```powershell
npm run compile
```

### 3. Exécuter les tests

```powershell
npm run test
```

Les huit tests automatisés ont été exécutés avec succès.

Ils vérifient notamment la création des signalements, le refus des identifiants en double, les autorisations municipales, l'ordre des statuts et la conservation de l'historique.

## Exécution de l'application

L'application nécessite trois terminaux dans VS Code.

### Terminal 1 — Démarrer la blockchain locale

Depuis la racine du projet :

```powershell
npm run node
```

Le réseau Hardhat Local démarre sur :

`http://127.0.0.1:8545`

Conserver ce terminal ouvert.

### Terminal 2 — Déployer le smart contract

Depuis la racine du projet :

```powershell
npm run deploy
```

Le script affiche l'adresse du contrat `UrbanIssueRegistry` et enregistre son adresse et son ABI dans :

`frontend/src/contract.json`

### Terminal 3 — Démarrer l'interface

```powershell
cd frontend
npm run dev
```

Ouvrir ensuite l'adresse indiquée par Vite, généralement :

`http://127.0.0.1:5173/`

## Configuration de MetaMask

Pour utiliser l'application, sélectionner le réseau local dans MetaMask.

| Paramètre | Valeur |
|---|---|
| Nom du réseau | Hardhat Local |
| URL RPC | `http://127.0.0.1:8545` |
| Chain ID | `31337` |
| Symbole | ETH |

Le premier compte de test fourni par Hardhat est utilisé comme compte municipal.

Ce compte est autorisé à affecter des équipes et à modifier le statut des signalements.

Les citoyens peuvent déclarer et consulter les problèmes urbains.

## Exemple d'utilisation

### Déclaration d'un problème

Un signalement a été créé avec les informations suivantes :

| Champ | Valeur |
|---|---|
| Identifiant | CITY-2026-030 |
| Type | StreetLight |
| Localisation | Avenue Mohammed V |
| Description | Lampadaire en panne |
| Priorité | High |
| Déclaré par | Citizen30 |
| Équipe affectée | UrbanTeam01 |

Après l'enregistrement, le signalement apparaît dans la zone de consultation publique avec le statut `Reported`.

### Gestion municipale

La municipalité affecte l'équipe `UrbanTeam01` au signalement.

Le dossier passe ensuite par les étapes `Assigned`, `InProgress`, `Resolved` et `Closed`.

À chaque étape, un commentaire est enregistré. L'historique permet ainsi de retrouver le déroulement complet de l'intervention.

### Importation Excel

L'application permet également d'importer plusieurs signalements à partir du fichier `data/urban_issues.xlsx`.

Les données sont affichées dans un tableau avant leur enregistrement. L'utilisateur peut vérifier les informations, sélectionner les lignes souhaitées et confirmer les transactions dans MetaMask.

Le fichier Excel utilise les colonnes suivantes :

`issueId`, `issueType`, `location`, `description`, `reportDate`, `priority`, `reportedBy`, `assignedTo`, `status`.

## Résultats obtenus

Les essais réalisés sur Hardhat Local ont permis de vérifier :

- La compilation du smart contract.
- La réussite des huit tests automatisés.
- Le déploiement du contrat `UrbanIssueRegistry`.
- La connexion entre React, MetaMask et Hardhat.
- La création et la consultation d'un signalement.
- L'affectation d'une équipe municipale.
- Le passage du signalement jusqu'au statut `Closed`.
- L'enregistrement de l'historique des interventions.
- La lecture et la sélection de signalements depuis Excel.

Le contrat a été déployé sur **Hardhat Local (Chain ID 31337)** à l'adresse suivante lors de la démonstration :

`0x5FbDB2315678afecb367f032d93F642f64180aa3`

## Remarques

Le projet utilise exclusivement des données fictives.

Les transactions sont effectuées sur un réseau Hardhat local, sans utilisation d'ETH réel. Si ce réseau est redémarré, les données précédemment enregistrées sont perdues et le contrat doit être redéployé.

Les clés privées ne sont pas enregistrées dans le frontend.

## Conclusion

Ce mini-projet a permis de développer une application simple de gestion des services urbains avec la blockchain.

UrbanLink permet de déclarer un problème, de suivre son traitement et de conserver un historique des interventions réalisées. L'utilisation de React et de MetaMask rend les échanges avec le smart contract accessibles depuis une interface web.

Le projet a été testé sur Hardhat Local avec des données fictives, conformément aux consignes du mini-projet.
## Vidéo de démonstration

Une vidéo de démonstration est disponible pour présenter le fonctionnement du mini-projet **UrbanLink — Smart City & Blockchain**.

Elle présente les principales étapes réalisées :

- Connexion à MetaMask sur Hardhat Local.
- Création et consultation d'un signalement urbain.
- Affectation d'une équipe d'intervention.
- Mise à jour des statuts : `Reported → Assigned → InProgress → Resolved → Closed`.
- Consultation de l'historique des interventions.
- Importation des signalements depuis un fichier Excel.
- Vérification des tests automatisés avec Hardhat.

**https://drive.google.com/file/d/1UZjo7Six5-HkBsJSDiqgYQLPtN-oYSED/view?usp=drive_link**

La vidéo présente les tests effectués sur le réseau Hardhat Local avec des données fictives.
