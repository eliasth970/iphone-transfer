# iphone-transfer

## Démarrer sur Windows

Installe Node.js avec npm, puis ouvre PowerShell dans le dossier du dépôt.

```powershell
npm.cmd ci
npx.cmd tsx watch server.ts
```

`npm.cmd ci` installe les dépendances à partir de `package-lock.json`. Aux prochains démarrages, relance seulement la deuxième commande si les dépendances sont déjà installées. Garde PowerShell ouvert pendant les transferts.

## Transférer des fichiers

1. Connecte le PC et l’iPhone au même réseau Wi-Fi.
2. Sur le PC, ouvre `http://127.0.0.1:3000/qr`. Scanne le QR code avec l’appareil photo de l’iPhone et ouvre le lien dans Safari.
3. **iPhone → PC.** Choisis un fichier dans Safari et appuie sur **Envoyer**. Le fichier arrive dans le dossier `received/` du projet.
4. **PC → iPhone.** Sur le PC, ouvre `http://127.0.0.1:3000/partager` et choisis un fichier. Le serveur l’enregistre dans `shared/`. Sur l’iPhone, ouvre **Voir les fichiers partagés par le PC**, recharge la liste si elle était déjà ouverte, puis touche le nom du fichier.

La limite est de **10 Mio par fichier**. Le serveur ajoute un identifiant au nom enregistré pour éviter les doublons.

## Si le lien du QR code ne s’ouvre pas

- Vérifie d’abord que la page du QR code s’ouvre sur le PC et que PowerShell affiche toujours le serveur en cours d’exécution.
- Dans un autre onglet PowerShell, lance `ipconfig` et relève l’adresse IPv4 de la carte **Wi-Fi**. Si elle a changé, mets à jour `const adresse` dans la route `GET /qr` de `server.ts`, puis recharge le QR sur le PC.
- Si Safari indique que le code a déjà été utilisé, recharge la page du QR sur le PC pour afficher le nouveau code. Après un redémarrage du serveur, scanne de nouveau pour récupérer l’accès.

## Où reprendre

La version locale contient le code du QR à usage unique. La prochaine vérification consiste à ouvrir `/fichiers` dans un onglet privé sur l’iPhone. L’accès doit être refusé avant le scan. Scanne ensuite un QR fraîchement affiché sur le PC, vérifie que la liste s’ouvre, puis rescane le même QR sans recharger la page du PC pour vérifier qu’il est refusé.
