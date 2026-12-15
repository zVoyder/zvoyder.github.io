# Attivazione del pannello portfolio

Il sito pubblico rimane statico su GitHub Pages. Il pannello vive su un Cloudflare Worker separato; l'accesso è consentito soltanto all'account GitHub `zVoyder`. Ogni salvataggio propone una PR: non modifica `main` e non pubblica direttamente.

## Configurazione iniziale (da eseguire dal proprietario)

1. Crea un GitHub App privato con accesso **solo** al repository `zVoyder/zvoyder.github.io`. Concedi `Contents: Read and write` e `Pull requests: Read and write`; lascia le altre autorizzazioni disattivate. Installa l'app solo su quel repository e conserva App ID, Installation ID e chiave privata PEM.
2. Crea un GitHub OAuth App distinto. Imposta la callback a `https://<worker>.workers.dev/auth/callback`. L'app OAuth serve solo per identificare l'account; il Worker rifiuta qualsiasi login diverso da `zVoyder`.
3. Installa Wrangler localmente e crea un namespace KV: `npx wrangler kv namespace create SESSIONS`. Copia l'ID restituito in `wrangler.toml`, poi imposta `ALLOWED_ORIGIN`, App ID, Installation ID e OAuth Client ID.
4. Inserisci i segreti senza aggiungerli al repository:

   ```text
   npx wrangler secret put OAUTH_CLIENT_SECRET
   npx wrangler secret put GITHUB_APP_PRIVATE_KEY
   ```

   Incolla la chiave PEM completa quando richiesto. Non salvarla in `wrangler.toml` o nel sito statico.
5. Dalla cartella `cloudflare/portfolio-admin`, esegui `npx wrangler deploy`; visita l'URL del Worker e prova login, anteprima e creazione PR. Configura la protezione del branch `main` affinché le modifiche passino da revisione PR, se non è già attiva.

## Uso

Apri l'URL Worker, accedi con l'account proprietario, modifica o riordina le schede e seleziona **Create pull request**. Il pannello supporta titolo, ID, descrizione, copertina, immagine/GIF hover, video, screenshot, link, stato, ruolo e selezione home. Controlla la PR e i media prima del merge. Una volta unita, GitHub Pages pubblica il nuovo JSON.

Le credenziali, i segreti, l'app OAuth, il GitHub App, il namespace KV e il deploy restano da configurare personalmente. Questa modifica non crea né installa servizi o app esterni.
