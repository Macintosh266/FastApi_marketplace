import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Har bir test fayli yangi modul muhitida boshlanadi: til o'zbekcha bo'lsin
localStorage.setItem("lang", "uz");
beforeEach(() => { localStorage.clear(); localStorage.setItem("lang", "uz"); });
afterEach(() => cleanup());
