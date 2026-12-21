import { analyticsEnabled } from "./analytics";
import { SupportLink } from "./support-link";
import { useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { usePrototype } from "./store";
import { serializeState, MAX_IMPORT_BYTES } from "./storage";
import { PageTitle } from "./shell";

export function downloadText(name: string, text: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function SettingsPage() {
  const { state, reset, importState, original, mode, canReplaceScenario } = usePrototype();
  const [pending, setPending] = useState<"reset" | "import" | null>(null);
  const [raw, setRaw] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function readFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    setError("");
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setError("Plik jest za duży (maksymalnie 2 MB).");
      return;
    }
    try {
      setRaw(await file.text());
      setPending("import");
    } catch {
      setError("Nie udało się odczytać pliku.");
    }
  }
  async function confirm() {
    setPending(null);
    setMessage("");
    if (pending === "reset") {
      if (await reset()) setMessage("Przywrócono scenariusz początkowy.");
    } else if (pending === "import" && (await importState(raw))) {
      setMessage("Dane zostały zaimportowane.");
    }
  }
  return (
    <>
      <PageTitle>Ustawienia prototypu</PageTitle>
      <section className="prototype-panel prototype-form">
        <h2>Dane scenariusza</h2>
        <p>
          {mode === "sqlite"
            ? "Tryb lokalny zapisuje scenariusz w pliku SQLite na tym komputerze."
            : mode === "netlify"
              ? "Oferty i zgłoszenia są wspólne. Odśwież stronę, aby zobaczyć cudze zmiany."
              : "Scenariusz zapisuje się tylko w tej przeglądarce."}{" "}
          Eksport pozwala zachować kopię danych.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            onClick={() => downloadText("doroboty-scenariusz.json", serializeState(state))}
          >
            Eksportuj dane
          </Button>
          {canReplaceScenario && (
            <Button variant="outline" render={<label />}>
              Importuj dane
              <input
                className="sr-only"
                type="file"
                accept="application/json,.json"
                aria-label="Importuj plik scenariusza"
                onChange={readFile}
              />
            </Button>
          )}
          {original !== null && (
            <Button
              variant="outline"
              onClick={() =>
                downloadText("doroboty-zapis-do-odzyskania.txt", original, "text/plain")
              }
            >
              Pobierz poprzedni zapis
            </Button>
          )}
        </div>
        {canReplaceScenario && (
          <Button variant="destructive" onClick={() => setPending("reset")}>
            Resetuj scenariusz
          </Button>
        )}
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
        {message && <p role="status">{message}</p>}
      </section>
      <section className="prototype-panel prototype-form mt-6">
        <h2>O prototypie</h2>
        <p>
          Wybór osoby zastępuje logowanie. Propozycje AI, Match Score i podsumowania odtwarzają
          przygotowany scenariusz; nie oceniają kompetencji. Używaj przykładowych danych i CV.
        </p>
        <SupportLink />
      </section>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(v) => {
          if (!v) setPending(null);
        }}
        title={pending === "reset" ? "Zresetować scenariusz?" : "Zastąpić dane scenariusza?"}
        description="Ta operacja zastąpi lokalne zmiany. Możesz najpierw wyeksportować dane."
        label={pending === "reset" ? "Resetuj" : "Importuj"}
        pending={false}
        onConfirm={confirm}
      />
    </>
  );
}
export function PrivacyPage() {
  const { mode, canReplaceScenario } = usePrototype();
  return (
    <section className="prototype-section max-w-4xl">
      <h1>Prywatność prototypu</h1>
      <div className="mt-6 space-y-5">
        <p>
          Ta wersja służy do ćwiczeń i testów interfejsu. Nie wpisuj prawdziwych danych osobowych
          ani poufnych informacji.
        </p>
        <p>
          {mode === "sqlite"
            ? "Profile, aplikacje i ustawienia zapisują się w lokalnym pliku SQLite na tym komputerze."
            : mode === "netlify"
              ? "Wspólne dane scenariusza trafiają do bazy Netlify i są widoczne dla odwiedzających tę wersję. Wybór osoby, zapisane oferty i szkice pozostają w tej karcie."
              : "Profile, aplikacje i ustawienia zapisują się w tej przeglądarce."}{" "}
          Plik eksportu zawiera cały scenariusz, w tym notatki.
        </p>
        {analyticsEnabled && (
          <p>
            PostHog EU zlicza odwiedzane ekrany i wykonane działania, np. wybór roli i wysłanie
            aplikacji. Na stronie głównej może też zliczać kliknięcia „Zobacz oferty” i „Jak
            wybieramy role”. Łączy zdarzenia za pomocą losowego identyfikatora zapisanego w tej
            przeglądarce. Treść odpowiedzi i nazwy osób są pomijane. Nagrywanie sesji jest
            wyłączone.
          </p>
        )}
        <p>
          {canReplaceScenario
            ? "Możesz usunąć zmiany przyciskiem „Resetuj scenariusz” w ustawieniach."
            : "Import i reset wspólnego scenariusza są wyłączone w publicznym demo."}
          {mode === "browser" &&
            " Możesz też wyczyścić dane tej witryny w przeglądarce. Hosting może prowadzić własne logi dostępu."}
        </p>
      </div>
    </section>
  );
}
