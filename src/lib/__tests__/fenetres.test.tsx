// @vitest-environment jsdom
import React, { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Les animations n'ont pas de géométrie sous jsdom ; elles ne doivent pas
// masquer la logique d'ouverture, de focus et de fermeture testée ici.
vi.mock("framer-motion", async () => {
  const React = await import("react");
  const Div = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & Record<string, unknown>>(
    ({ initial, animate, exit, transition, layoutId, ...props }, ref) => {
      void initial; void animate; void exit; void transition; void layoutId;
      return React.createElement("div", { ...props, ref });
    },
  );
  return { motion: { div: Div }, AnimatePresence: ({ children }: { children: React.ReactNode }) => children };
});
import { Modal } from "../../components/ui";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  host.style.transform = "translateY(12px)";
  host.style.overflow = "hidden";
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.style.overflow = "";
});

function Fenetres() {
  const [open, setOpen] = useState(false);
  const [child, setChild] = useState(false);
  const [text, setText] = useState("");
  return <>
    <button onClick={() => setOpen(true)}>Ouvrir</button>
    <Modal open={open} onClose={() => setOpen(false)} title="Écriture longue" size="xl">
      <input aria-label="Libellé" value={text} onChange={(e) => setText(e.target.value)} />
      <button onClick={() => setChild(true)}>Voir la pièce</button>
    </Modal>
    <Modal open={child} onClose={() => setChild(false)} title="Pièce jointe"><p>Document</p></Modal>
  </>;
}
const click = (element: Element) => act(() => (element as HTMLElement).click());
const key = (value: string) => act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: value, bubbles: true, cancelable: true })));

describe("Fenêtres adaptées à la page et au clavier", () => {
  it("monte le dialogue dans le body hors des parents transformés et conserve un contenu défilable", () => {
    act(() => root.render(<Fenetres />));
    const bouton = host.querySelector("button")!;
    bouton.focus(); click(bouton);
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(host.contains(dialog)).toBe(false);
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.className).toContain("max-h-[calc(100dvh-1.5rem)]");
    expect(dialog.querySelector(".overflow-auto")).not.toBeNull();
    expect(document.body.style.overflow).toBe("hidden");
    key("Escape");
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(bouton);
    expect(document.body.style.overflow).toBe("");
  });
  it("ne referme que la fenêtre supérieure et garde le fond verrouillé", () => {
    act(() => root.render(<Fenetres />));
    click(host.querySelector("button")!);
    const parent = document.querySelector('[role="dialog"]')!;
    const voir = Array.from(parent.querySelectorAll("button")).find((b) => b.textContent === "Voir la pièce")!;
    voir.focus(); click(voir);
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(2);
    key("Escape");
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(document.activeElement).toBe(voir);
    expect(document.body.style.overflow).toBe("hidden");
    key("Escape");
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
    expect(document.body.style.overflow).toBe("");
  });
  it("ne vole pas le focus à chaque nouveau rendu du formulaire", () => {
    act(() => root.render(<Fenetres />)); click(host.querySelector("button")!);
    const input = document.querySelector<HTMLInputElement>('input[aria-label="Libellé"]')!;
    input.focus();
    // Force un rendu avec une nouvelle fonction onClose, comme les pages réelles.
    act(() => root.render(<Fenetres />));
    expect(document.activeElement).toBe(input);
    expect(document.body.style.overflow).toBe("hidden");
  });
  it("garde Tab dans un dialogue ne contenant qu'un seul bouton", () => {
    act(() => root.render(<Modal open onClose={() => {}} title="Simple"><p>Texte</p></Modal>));
    const close = document.querySelector<HTMLButtonElement>('button[aria-label="Fermer le dialogue"]')!;
    const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    act(() => document.dispatchEvent(event));
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(close);
  });
});
