/* Collegamento al database Supabase (Project Settings > API).
   Qui va SOLO la chiave "anon public": è fatta per stare nel sito.
   Mai la chiave "service_role". */
const CONFIG = {
  SUPABASE_URL: "https://aqtwgtirzxzkifodseje.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFxdHdndGlyenh6a2lmb2RzZWplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA3NzkxNzYsImV4cCI6MjEwNjM1NTE3Nn0.c40RU018POD3Yxj4mKFkjg_6THCFeIUvOSRnQi28CCc"
};

/* Dati per l'informativa privacy (pagina privacy.html).
   Compila tra le virgolette. Finché manca qualcosa di obbligatorio la pagina lo segnala. */
const PRIVACY = {
  ASSOCIAZIONE: "ASD Mozzangeles",
  SEDE: "",                 // obbligatorio: via, numero, CAP, comune
  CODICE_FISCALE: "",       // facoltativo
  EMAIL: "",                // obbligatorio: a cui scrivere per la privacy
  REGIONE_DATI: "",         // obbligatorio: dove sta il database, es. "Francoforte, Germania" (Supabase > Project Settings > General)
  CANCELLAZIONE: "31 dicembre 2027",   // entro quando cancellate i dati del torneo
  AGGIORNATA: "28 dicembre 2026"
};
