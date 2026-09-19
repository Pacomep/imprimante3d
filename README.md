# Dashboard Imprimante 3D

Mini-dashboard local pour une Creality Ender-3 V3 KE. Le serveur Node.js fait le relais entre le navigateur et le serveur WebSocket de l’imprimante, afin d’éviter les problèmes CORS.

## Prérequis

Installez Node.js depuis le site officiel :

<https://nodejs.org/>

Une version LTS est recommandée.

## Installation

Ouvrez PowerShell dans ce dossier, puis exécutez :

```powershell
npm init -y
npm install express ws
```

Si PowerShell bloque `npm.ps1`, utilisez les commandes Windows équivalentes :

```powershell
npm.cmd init -y
npm.cmd install express ws
```

## Lancement

Démarrez le proxy avec :

```powershell
node server.js
```

Le proxy écoute alors sur :

<http://127.0.0.1:3000>

Laissez cette fenêtre de terminal ouverte.

## Ouvrir le dashboard

Double-cliquez sur `dashboard.html` pour l’ouvrir directement dans votre navigateur. Le fichier local est autorisé à appeler le proxy grâce aux headers CORS.

Vous pouvez aussi le servir sur le port 8000 avec une autre fenêtre PowerShell :

```powershell
npx http-server . -p 8000
```

Puis ouvrez :

<http://127.0.0.1:8000/dashboard.html>

## En cas de problème

- Vérifiez que l’imprimante est allumée et accessible sur `192.168.1.26:9999` depuis le même réseau local.
- Le port `9999` de ce firmware utilise WebSocket (`ws://192.168.1.26:9999`), ce que gère automatiquement `server.js`.
- Le dashboard charge aussi les objets du plateau et leurs contours. Un clic sur un objet propose de l’exclure de l’impression.
- Le dashboard permet d’envoyer un fichier `.gcode` vers l’imprimante via `POST /upload/<nom-du-fichier>` et recharge la bibliothèque après l’envoi.
- Les commandes `cleanErr`, `restartKlipper` et `restartFirmware` sont protégées par une confirmation dans le dashboard. Les redémarrages peuvent interrompre le travail en cours.
- Les messages de connexion distinguent le serveur local non lancé, l’imprimante éteinte/inaccessible, un délai de réponse dépassé et une erreur du firmware.
- Si le proxy affiche une erreur WebSocket, vérifiez que l’imprimante est bien allumée et que son interface web sur `http://192.168.1.26/` fonctionne.
- Vérifiez que `node server.js` est toujours en cours d’exécution.
- Vérifiez que le pare-feu Windows n’empêche pas Node.js d’accéder au réseau local.
- Consultez la console du navigateur avec `F12` pour voir les erreurs réseau.
- Testez l’URL de l’imprimante et confirmez que son adresse IP n’a pas changé.
