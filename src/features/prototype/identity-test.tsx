import { useEffect, useState, type FormEvent } from "react";
import { getUser, handleAuthCallback, login, logout, signup } from "@netlify/identity";
import { Button } from "@/components/ui/button";

const pageUrl = "?identity-test=1";

let initialSession: ReturnType<typeof loadSession> | undefined;
async function loadSession() {
  if (new URLSearchParams(location.hash.slice(1)).has("confirmation_token")) {
    history.replaceState(null, "", pageUrl + location.hash);
    const result = await handleAuthCallback();
    return result?.user ?? (await getUser());
  }
  return getUser();
}

export function IdentityTest() {
  const [user, setUser] = useState<Awaited<ReturnType<typeof getUser>>>(null);
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    initialSession ??= loadSession();
    void initialSession
      .then(setUser)
      .catch(() =>
        setNotice("Nie udało się potwierdzić sesji. Zaloguj się lub sprawdź link z wiadomości."),
      )
      .finally(() => setBusy(false));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim();
    const password = String(data.get("password"));
    setBusy(true);
    setNotice("");
    try {
      if (register) {
        await signup(email, password);
        setNotice("Sprawdź pocztę i otwórz link potwierdzający konto.");
      } else {
        setUser(await login(email, password));
      }
    } catch {
      setNotice(
        register
          ? "Nie udało się założyć konta. Sprawdź adres i hasło."
          : "Logowanie się nie powiodło. Sprawdź dane i potwierdzenie adresu.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setNotice("");
    try {
      await logout();
      setUser(null);
    } catch {
      setNotice("Nie udało się wylogować. Spróbuj ponownie.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="prototype-section mx-auto max-w-lg">
      <h1>Test konta doRoboty AI</h1>
      <p className="my-4">Użyj konta testowego. Logowanie obejmuje ten ekran.</p>
      {user ? (
        <section className="prototype-panel prototype-form">
          <p>Sesja aktywna dla {user.email}</p>
          <Button disabled={busy} onClick={() => void signOut()}>
            Wyloguj się
          </Button>
        </section>
      ) : (
        <form className="prototype-panel prototype-form" onSubmit={(event) => void submit(event)}>
          <label htmlFor="identity-email">Adres e-mail</label>
          <input id="identity-email" name="email" type="email" autoComplete="email" required />
          <label htmlFor="identity-password">Hasło</label>
          <input
            id="identity-password"
            name="password"
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            minLength={register ? 8 : undefined}
            required
          />
          <Button type="submit" disabled={busy}>
            {register ? "Utwórz konto" : "Zaloguj się"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setRegister(!register);
              setNotice("");
            }}
          >
            {register ? "Wróć do logowania" : "Przejdź do rejestracji"}
          </Button>
        </form>
      )}
      <p className="my-4" role="status">
        {notice}
      </p>
      <a className="underline" href="./">
        Wróć do demo
      </a>
    </main>
  );
}
