# File Server

Serveur de fichiers sécurisé avec interface web en Bun.js.

## 📋 Table des matières

- [Fonctionnalités](#fonctionnalités)
- [Installation](#installation)
- [Configuration](#configuration)
- [Utilisation](#utilisation)
- [Sécurité](#sécurité)
- [Logs](#logs)
- [Structure du projet](#structure-du-projet)

## 🚀 Fonctionnalités

### File Server (`FS`)
- **Gestionnaire de fichiers web** complet avec interface intuitive
- **Upload/Download** de fichiers avec support des gros volumes (plusieurs Go)
- **Navigation** dans les dossiers avec fil d'Ariane
- **Authentification** par mot de passe avec sessions sécurisées
- **Protection anti-bruteforce** (5 tentatives max, blocage 15min)
- **Logs détaillés** de toutes les activités
- **Streaming** pour les gros fichiers sans limite mémoire

## 🛠 Installation

### Prérequis
- [Bun](https://bun.sh) >= 1.0.0

### Installation rapide
```bash
git clone <votre-repo>
cd fileServer

# Configuration
cp .env.example .env
# Modifier le mot de passe dans .env

# Démarrage
bun run start
```

## ⚙️ Configuration

### Fichier `.env`
```env
# Mot de passe pour protéger l'accès au serveur de fichiers
SERVER_PASSWORD="votre_mot_de_passe_sécurisé"
PORT=8080

# Fichier pour sauvegarder les logs d'activité
PASSWORD_LOG_FILE=/home/micuit-cuit/bin/storage/activity_log.log
```

### Variables disponibles
| Variable | Description | Défaut |
|----------|-------------|---------|
| `SERVER_PASSWORD` | Mot de passe d'accès | `admin123` |
| `PORT` | Port du serveur | `5500` |
| `PASSWORD_LOG_FILE` | Fichier de log d'activité | `./password_attempts.log` |

## 🎯 Utilisation

### Serveur principal (File Server)
```bash
# Démarrage depuis n'importe où
FS

# Ou depuis le dossier du projet
bun run start
bun run dev  # Mode développement avec rechargement automatique
```

### Interface web
- **URL** : http://localhost:5500
- **Authentification** : Utilisez le mot de passe configuré dans `.env`
- **Navigation** : Cliquez sur les dossiers pour naviguer
- **Upload** : Glissez-déposez ou sélectionnez des fichiers
- **Download** : Cliquez sur "Télécharger" à côté des fichiers

## 🔒 Sécurité

### Protection anti-bruteforce
- **5 tentatives maximum** par adresse IP
- **Blocage de 15 minutes** après dépassement
- **Tromperie** : Même avec le bon mot de passe, l'accès est refusé après 5 tentatives
- **Sessions sécurisées** avec cookies HttpOnly
- **Logs de sécurité** détaillés

## 📝 Logs

### Format des logs console
```
[2025-12-06T01:15:30.123Z] 192.168.1.100 POST /login ✅ CONNEXION RÉUSSIE - Session: 3a7f2b8c...
[2025-12-06T01:16:15.456Z] 192.168.1.100 POST /upload ⬆️ UPLOAD RÉUSSI - document.pdf (1.2 MB) vers /documents
[2025-12-06T01:17:30.789Z] 192.168.1.100 GET /download/file.txt ⬇️ DOWNLOAD - file.txt (256 KB)
```

### Format des logs d'activité
```
[2025-12-06T01:15:30.123Z] IP: 192.168.1.100 | Password: "admin123" | Correct: false
[2025-12-06T01:15:35.456Z] IP: 192.168.1.100 | Password: "password" | Correct: false
[2025-12-06T01:15:40.789Z] IP: 192.168.1.100 | Password: "motdepasse_correct" | Correct: true
```

### Types de logs
- ✅ Connexions réussies
- ❌ Échecs de connexion
- 🚫 IPs bloquées
- ⬆️ Uploads de fichiers
- ⬇️ Downloads de fichiers
- 🗑️ Suppressions de fichiers
- 🚪 Déconnexions

## 📁 Structure du projet

```
fileServer/
├── server.js              # Serveur principal avec gestionnaire de fichiers
├── package.json            # Configuration du projet
├── .env                    # Variables d'environnement
├── .gitignore             # Fichiers ignorés par Git
└── README.md              # Documentation
```

## 🛡️ Conseils de sécurité

1. **Mot de passe fort** : Utilisez un mot de passe complexe dans `.env`
2. **HTTPS** : En production, utilisez un reverse proxy avec SSL/TLS
3. **Firewall** : Limitez l'accès aux IPs autorisées
4. **Monitoring** : Surveillez régulièrement les logs d'activité
5. **Sauvegarde** : Sauvegardez régulièrement vos fichiers importants
6. **Updates** : Maintenez Bun à jour

## 📊 Monitoring avancé

### Surveillance en temps réel
```bash
# Logs du serveur principal
journalctl -f -u fileserver

# Logs d'activité
tail -f /chemin/vers/activity_log.log

# Statistiques d'accès
grep "CONNEXION" /chemin/vers/logs | wc -l
```

### Analyse des activités
```bash
# Connexions les plus fréquentes
grep "CONNEXION RÉUSSIE" /chemin/vers/logs | wc -l

# IPs les plus actives
grep "IP:" /chemin/vers/activity_log.log | cut -d' ' -f3 | sort | uniq -c | sort -nr
```

## 🔧 Développement

### Scripts disponibles
- `bun run start` : Démarrage en production
- `bun run dev` : Développement avec rechargement automatique

### Contribution
1. Fork du projet
2. Créer une branche feature (`git checkout -b feature/nouvelle-fonctionnalite`)
3. Commit des modifications (`git commit -am 'Ajout nouvelle fonctionnalité'`)
4. Push de la branche (`git push origin feature/nouvelle-fonctionnalite`)
5. Créer une Pull Request

---

## 📄 License

MIT License - Voir le fichier [LICENSE](LICENSE) pour plus de détails.

## 🤝 Support

Pour toute question ou problème, ouvrez une issue sur le repository GitHub.