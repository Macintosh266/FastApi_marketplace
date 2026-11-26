import "./devlog";
import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./auth";
import { CartProvider } from "./cart";
import { LangProvider } from "./i18n";
import { SiteProvider } from "./site";
import "./styles.css";
import { applyTheme, savedTheme } from "./theme";

applyTheme(savedTheme());

createRoot(document.getElementById("root")).render(
  <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <SiteProvider>
      <AuthProvider>
        <CartProvider>
          <LangProvider>
            <App />
          </LangProvider>
        </CartProvider>
      </AuthProvider>
    </SiteProvider>
  </BrowserRouter>
);
