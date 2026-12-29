# Torneo delle Leve 2027, ASD Mozzangeles

Un solo sito, pubblicato con GitHub:

- **App per tutti**: `https://TUONOME.github.io/torneo-leve/`
- **Guida con video**: `https://TUONOME.github.io/torneo-leve/guida`
- **Gestionale**: `https://TUONOME.github.io/torneo-leve/gestionale` (con email e password, da computer e da telefono)

I dati (squadre, partite, voti) stanno nel database Supabase che usavate già. GitHub ospita solo pagine: un database non lo può ospitare. Netlify, Python e VS Code non servono più.

## Con che account si entra nel gestionale

Con un'email e una password che crei tu in Supabase (passo 1 qui sotto). Non è l'account GitHub, né la password del vecchio gestionale.

## Metterlo online

### 1. Aggiorna il database (una volta sola)

1. In **supabase.com** apri il progetto. Se è in pausa, riattivalo.
2. **Authentication → Users → Add user → Create new user**: scrivi la tua email e una password lunga, lascia attivo *Auto Confirm User*. Sono i dati con cui entrerai nel gestionale.
3. **SQL Editor → New query**: incolla tutto `schema.sql` e premi **Run**. I dati già inseriti restano.
4. Nuova query, con la tua email:
   ```sql
   select nomina_organizzatore('tuaemail@esempio.it');
   ```
   Senza questo passo l'accesso viene rifiutato. Ripeti i punti 2 e 4 per ogni altro organizzatore.

Consigliato: in **Authentication → Sign In / Providers** disattiva la registrazione libera (*Allow new users to sign up*). Chi si registrasse da solo non vedrebbe comunque nulla di riservato.

### 2. Carica su GitHub

1. Su **github.com**: **+ → New repository**. Nome `torneo-leve`, visibilità **Public** (con il piano gratuito GitHub Pages lo richiede), poi **Create repository**.
2. Clicca **uploading an existing file**. Apri la cartella `torneo-leve` sul computer, seleziona tutti i file (Ctrl+A, su Mac Cmd+A) e trascinali nella pagina: i file, non la cartella. Premi **Commit changes**.
3. **Settings → Pages**: in *Source* scegli **Deploy from a branch**, poi `main` e `/ (root)`, e **Save**.
4. Dopo qualche minuto in cima alla stessa pagina compare l'indirizzo.

**Non caricare mai** la vecchia cartella `admin`: il file `.env` contiene la chiave segreta del database.

### Quando modifichi qualcosa

I file stanno tutti insieme, senza sottocartelle. **Add file → Upload files**, trascini il file cambiato (o tutti, va bene lo stesso) e **Commit changes**: quelli con lo stesso nome vengono sostituiti. Per una correzione al volo apri il file su GitHub e clicca la matita.

### Provarlo con dati finti

Aggiungi `?demo` all'indirizzo: `…/torneo-leve/?demo` e `…/torneo-leve/gestionale?demo`. I due condividono gli stessi dati finti nel tuo browser: segni un gol nel gestionale e lo vedi nell'app. Il database vero non viene toccato.

## Primo giro

1. **Squadre e codici**: crea le squadre (anche dal file delle leve) e manda i codici con WhatsApp.
2. **Giornate e orari**: la struttura standard è già proposta (dal 24/05/2027, lunedì, mercoledì e venerdì).
3. I capitani, dall'app, iscrivono i giocatori e segnano quando non possono giocare.
4. **Tesseramenti**: inserisci su CSI, poi segna le quote. Solo i tesserati compaiono nell'app.
5. **Formula e gironi**, poi **Indisponibilità → Chiudi la raccolta**, poi **Calendario**.
6. Le sere di gara: **Partita live**, fischio finale, 4 candidati, chiusura del voto.

**Caricare le partite da file.** *Calendario → Carica da file* legge un CSV o un Excel con queste colonne:

```
Giornata;Data;Ora;Partita;Squadra A;Squadra B
1;24/05/2027;19:30;1;1985;2007
```

Crea da solo squadre, giornate e orari che mancano e imposta il girone unico. Prima di salvare mostra un'anteprima con errori e conflitti. Ricaricando il file, le partite già giocate restano com'erano.

**Attenzione ai posti.** Con 7 giornate da 4 partite ci sono 28 posti. Con 14 squadre: 2 gironi da 7 fanno 42 partite e non ci stanno; 4 gironi fanno 18 partite; 3 gironi ne fanno 26. Oppure girone unico con le partite estratte da voi. Il gestionale avvisa prima di calcolare.

## Forzare e modificare tutto dal gestionale

- **Giocatori**: aggiungi uno o tanti giocatori (anche da CSV o Excel), sposta di squadra, cambia foto e dati, e con *Mostralo nell'app comunque* lo pubblichi senza CSI e quota. La quota resta segnata come da pagare.
- **Calendario**: tocca una partita per cambiare squadre, fase, data, ora, stato, risultato e rigori.
- **Partita live**: gol e cartellini si aggiungono e si correggono anche a partita finita.
- **Migliore in campo**: da 2 a 4 candidati al voto, oppure scegli tu il vincitore. Nell'app si legge che lo ha scelto l'organizzazione.
- **Squadre e codici**: nome, colori, stemma, codice del capitano e punti in più o in meno in classifica, con il motivo.
- **Aspetto e testi**: titolo, colore, riquadri in Home (regolamento, sponsor, contatti) e sezioni visibili, con anteprima.

Servono le novità della versione 6 del database: esegui di nuovo `schema.sql` nel SQL Editor. I dati restano.

## Da sapere

- **Pausa di Supabase**: con il piano gratuito il progetto va in pausa dopo circa una settimana senza attività e arriva un'email. Si riattiva dal pannello, ma non lasciarlo fermo per mesi: apri il gestionale ogni tanto e scarica la copia di sicurezza da *Impostazioni*.
- **Password dimenticata**: elimina e ricrea l'utente in Supabase, poi ripeti `nomina_organizzatore`.
- Il gestionale chiede di rientrare dopo 3 ore senza attività.
- **Un voto per partita** vale per telefono e browser: evita i doppi voti normali, non è a prova di brogli.
- **Pubblico**: il codice del sito è visibile a tutti, i dati riservati no. Li protegge il database, che mostra al pubblico solo squadre, partite e giocatori tesserati (nome, numero, ruolo, foto).
- **Privacy**: l'informativa è `privacy.html`. Prima di diffondere l'app compila `SEDE`, `EMAIL` e `REGIONE_DATI` in `config.js`. I capitani la fanno leggere ai giocatori prima di iscriverli; per i minorenni decide un genitore. La foto si carica solo con il consenso. A fine torneo scarica la copia e usa *Impostazioni → Azzera → Tutto il torneo*.
- **Sul telefono come un'app**: Android, menu del browser, *Aggiungi a schermata Home*; iPhone, Condividi, *Aggiungi alla schermata Home*.

## I file

| File | A cosa serve |
|---|---|
| `config.js` | collegamento al database e dati per l'informativa privacy |
| `privacy.html` | informativa privacy |
| `index.html`, `app.js`, `app.css` | app |
| `gestionale.html`, `gestionale.js`, `gestionale.css`, `calendario.js`, `file.js` | gestionale |
| `base.css` | colori, caratteri e tabellone, comuni ad app e gestionale |
| `comune.js`, `demo.js` | funzioni comuni e dati di prova |
| `guida.html`, `tutorial.mp4`, `tutorial.webp`, `guida-1…6.webp` | pagina "Come si usa l'app", video e immagini |
| `schema.sql` | da incollare in Supabase |
| `logo.png`, `logo-sm.png`, `icon-192.png`, `icon-512.png` | stemma e icone |
| gli altri | librerie e caratteri: non si toccano |
