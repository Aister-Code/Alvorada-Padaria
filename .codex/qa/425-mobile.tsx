import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { ThemeProvider } from "next-themes";
import LoginPage from "/src/pages/login/page";
import "/src/index.css";

// Isolated real login presentation, blank credentials, skipped queries, no login.
const params = new URLSearchParams(location.search);
const client = new ConvexReactClient("https://qa425.invalid");
function Inner() {
  const night = params.get("night") === "1";
  useEffect(() => {
    const simulateNativeScroll = (event: MessageEvent) => {
      if (
        event.source !== parent ||
        event.origin !== location.origin ||
        event.data !== "qa425-native-scroll"
      )
        return;
      const form = document.querySelector("form");
      if (form?.parentElement && form.contains(document.activeElement))
        form.parentElement.scrollTop = 150;
    };
    window.addEventListener("message", simulateNativeScroll);
    return () => window.removeEventListener("message", simulateNativeScroll);
  }, []);
  return (
    <ThemeProvider
      attribute="class"
      forcedTheme={night ? "dark" : "light"}
      defaultTheme={night ? "dark" : "light"}
      storageKey="qa425-theme"
      enableSystem={false}
    >
      <ConvexProvider client={client}>
        <LoginPage onOperatorLogin={() => {}} />
      </ConvexProvider>
    </ThemeProvider>
  );
}
function Comparison() {
  const [keyboard, setKeyboard] = useState(false);
  return (
    <main style={{ padding: 20, background: "#e8ebe5", minHeight: "100vh" }}>
      <h1 style={{ fontSize: 22, marginBottom: 12 }}>
        Login geral · dia e noite
      </h1>
      <div style={{ display: "flex", gap: 16, marginBottom: 16 }}>
        <button onClick={() => setKeyboard((current) => !current)}>
          {keyboard ? "Fechar teclado simulado" : "Abrir teclado simulado"}
        </button>
        <button
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            document.querySelectorAll("iframe").forEach((frame) => {
              frame.contentWindow?.postMessage(
                "qa425-native-scroll",
                location.origin,
              );
            });
          }}
        >
          Reproduzir deslocamento automático
        </button>
      </div>
      <div style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>
        {[false, true].map((night) => (
          <section key={String(night)} style={{ width: 360 }}>
            <h2 style={{ marginBottom: 8 }}>{night ? "Noite" : "Dia"}</h2>
            <iframe
              title={night ? "Login noite" : "Login dia"}
              src={`?inner=1&night=${night ? 1 : 0}`}
              style={{
                border: 0,
                width: 360,
                height: keyboard ? 470 : 800,
                display: "block",
              }}
            />
            {keyboard && (
              <div
                style={{
                  background: "#32373b",
                  color: "white",
                  padding: 18,
                  textAlign: "center",
                }}
              >
                Teclado simulado · role para acessar o restante
              </div>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  params.has("inner") ? <Inner /> : <Comparison />,
);
