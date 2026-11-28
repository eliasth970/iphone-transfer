import { readdir } from "node:fs/promises";
import QRCode from "qrcode";
import express, { type ErrorRequestHandler } from "express";
function nomSurDisque(nomOriginal: string): string {
  const nomNettoye = nomOriginal.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${randomUUID()}-${nomNettoye}`;
}
import multer from "multer";
import { randomUUID } from "node:crypto";

const app = express();

let codeQr = randomUUID();
const cleSession = randomUUID();

app.use(["/fichiers", "/download", "/upload"], (requete, reponse, suivant) => {
  const depuisPc = requete.socket.remoteAddress === "127.0.0.1";
  const cookies = (requete.headers.cookie ?? "").split(";");
  const iphoneConnecte = cookies.some(
    (cookie) => cookie.trim() === `airdrop_session=${cleSession}`,
  );

  if (depuisPc || iphoneConnecte) {
    suivant();
    return;
  }

  reponse.status(403).send("Scanne le QR code affiché sur ton PC.");
});

const upload = multer({
  storage: multer.diskStorage({
    destination: "received/",
    filename: (_requete, fichier, terminer) => {
      terminer(null, nomSurDisque(fichier.originalname));
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
}); 

// Affiche la liste des fichiers partagés par le PC.
app.get("/fichiers", async (_requete, reponse) => {
  const contenu = await readdir("shared", { withFileTypes: true });
  const fichiers = contenu.filter((element) => element.isFile());

  const liens = fichiers.map((fichier) => {
    const nomDansUrl = encodeURIComponent(fichier.name);
    const nomAffiche = fichier.name
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;");

    return `<li><a href="/download?nom=${nomDansUrl}">${nomAffiche}</a></li>`;
  });

  reponse.send(`
    <meta charset="utf-8">
    <h1>Fichiers partagés par le PC</h1>
    ${liens.length ? `<ul>${liens.join("")}</ul>` : "<p>Aucun fichier partagé.</p>"}
  `);
});

// Affiche le formulaire pour partager un fichier depuis le PC.
app.get("/partager", (_requete, reponse) => {
  reponse.send(`
    <meta charset="utf-8">
    <h1>Partager un fichier depuis le PC</h1>
    <form action="/partager" method="post" enctype="multipart/form-data">
      <input type="file" name="fichier" required>
      <button type="submit">Partager</button>
    </form>
  `);
});

const partage = multer({
  storage: multer.diskStorage({
    destination: "shared/",
    filename: (_requete, fichier, terminer) => {
      const nom = fichier.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
      terminer(null, `${randomUUID()}-${nom}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024},
});

// Enregistre un fichier choisi sur le PC pour le partager avec l’iPhone.
app.post("/partager", (requete, reponse, suivant) => {
  if (requete.socket.remoteAddress !== "127.0.0.1") {
    reponse.status(403).send("Ouvre cette page depuis le navigateur du PC.");
    return;
  }
  suivant();
}, partage.single("fichier"), (requete, reponse) => {
  if (!requete.file) {
    reponse.status(400).send("Choisis un fichier d’abord.");
    return;
  }

  reponse.status(201).send("Fichier partagé. Ouvre la liste sur ton iPhone.");
});

// Affiche le QR code à scanner pour ouvrir la page sur l’iPhone.
app.get("/qr", async (_requete, reponse) => {
  if (_requete.socket.remoteAddress !== "127.0.0.1") {
  reponse.status(403).send("Ouvre le QR code sur le PC.");
  return;
  }
  const adresse = `http://192.168.0.141:3000/connexion?code=${codeQr}`;
  const image = await QRCode.toDataURL(adresse);

  reponse.send(`
    <meta charset="utf-8">
    <h1>Scanne avec ton iPhone</h1>
    <img src="${image}" alt="QR code pour ouvrir la page de transfert">
    <p>${adresse}</p>
  `);
});

// Affiche le formulaire pour envoyer un fichier au PC.
app.get("/", (_requete, reponse) => {
  reponse.send(`
    <meta charset="utf-8">
    <h1>Envoyer une photo au PC</h1>

    <form action="/upload" method="post" enctype="multipart/form-data">
      <input type="file" name="photo" accept="image/*" required>
      <button type="submit">Envoyer</button>
    </form>
        <p><a href="/fichiers">Voir les fichiers partagés par le PC</a></p>

  `);
});

app.post("/upload", upload.single("photo"), (requete, reponse) => {
  if (!requete.file) {
    reponse.status(400).send("Choisis un fichier d'abord");
    return;
  }

  console.log("Fichier enregistré dans", requete.file.path);
  reponse.status(201).send("Photo recue sur le PC");
});

// Envoie le fichier partagé demandé en téléchargement.
app.get("/download", async (requete, reponse) => {
  const nom = requete.query.nom;

  if (typeof nom !== "string") {
    reponse.status(400).send("Indique un nom de fichier dans l’adresse.");
    return;
  }

  const fichiers = await readdir("shared", { withFileTypes: true });
  const existe = fichiers.some((fichier) => {
    return fichier.isFile() && fichier.name === nom;
  });

  if (!existe) {
    reponse.status(404).send("Ce fichier n’est pas dans le dossier shared.");
    return;
  }

  reponse.download(nom, { root: "shared" });
});

// Affiche une erreur lisible dans le navigateur si un transfert échoue.
const gererErreur: ErrorRequestHandler = (erreur, _requete, reponse, suivant) => {
  console.error(erreur);

  if (reponse.headersSent) {
    suivant(erreur);
    return;
  }

  if (erreur instanceof multer.MulterError && erreur.code === "LIMIT_FILE_SIZE") {
    reponse.status(413).send("Le fichier dépasse la limite de 10 Mio/Mb.");
    return;
  }

  if (erreur instanceof Error && erreur.message === "Unexpected end of form") {
    reponse.status(400).send("L’envoi est incomplet. Reviens en arrière et réessaie.");
    return;
  }

  reponse.status(500).send("Une erreur est survenue. Vérifie le terminal du PC.");
};

app.use(gererErreur);

// Échange le code du QR contre un accès pour ce navigateur.
app.get("/connexion", (requete, reponse) => {
  if (requete.query.code !== codeQr) {
    reponse.status(403).send("Ce QR code n’est plus valide. Recharge-le sur ton PC.");
    return;
  }

  codeQr = randomUUID();

  reponse.cookie("airdrop_session", cleSession, {
    httpOnly: true,
    sameSite: "strict",
  });

  reponse.redirect("/");
});

app.listen(3000, "0.0.0.0");