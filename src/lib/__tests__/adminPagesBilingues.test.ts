import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CATALOGUE, type Cle } from "../i18n";
import { getDB } from "../store";

vi.mock("../../components/Layout", () => ({ Page: ({ children }: { children: ReactNode }) => children }));
import { AdminUsers, AdminAnnouncements, AdminData } from "../../pages/AdminPages";

const src = readFileSync(resolve(__dirname, "../../pages/AdminPages.tsx"), "utf8");
const keys = Object.keys(CATALOGUE.fr).filter((k) => k.startsWith("adminPages.")) as Cle[];

describe("P217 > utilisateurs, annonces et données administration", () => {
  it("couvre les clés, paramètres, filtres et opérations existantes", () => {
    expect(keys).toHaveLength(49);
    for (const key of keys) {
      expect(src).toContain(`"${key}"`);
      const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(params(CATALOGUE.en[key]), key).toEqual(params(CATALOGUE.fr[key]));
      expect(CATALOGUE.en[key].trim()).toBeTruthy();
    }
    expect(src).toContain('typeFilter !== "all" && u.userType !== typeFilter');
    expect(src).toContain('publishAnnouncement(announce.title, announce.body, announce.audience)');
    expect(src).toContain('a.download = `fimaac-platform-backup-${new Date().toISOString().slice(0, 10)}.json`');
    expect(src).toContain('new Blob([json], { type: "application/json" })');
  });
  it("rend les trois pages en deux langues sans modifier les données", () => {
    const db = getDB(), original = db.preferences.langue;
    const before = JSON.stringify({ users: db.users, notifications: db.notifications, organizations: db.organizations });
    try {
      db.preferences.langue = "en";
      const users = renderToStaticMarkup(createElement(AdminUsers));
      expect(users).toContain('aria-label="Platform users"');
      expect(users).toContain('aria-label="Search users"');
      expect(users).toContain('value="cabinet"');
      expect(users).toContain(db.users[0].email);
      expect(users).toContain("Last login");
      const annonces = renderToStaticMarkup(createElement(AdminAnnouncements));
      expect(annonces).toContain("New announcement");
      expect(annonces).toContain("Publish announcement");
      expect(annonces).toContain('value="cabinets"');
      if (db.notifications.length) expect(annonces).toContain(db.notifications[0].title);
      const data = renderToStaticMarkup(createElement(AdminData));
      expect(data).toContain("Platform data");
      expect(data).toContain("Export database");
      expect(data).toContain("Audit events");
      db.preferences.langue = "fr";
      expect(renderToStaticMarkup(createElement(AdminUsers))).toContain('aria-label="Utilisateurs de la plateforme"');
      expect(renderToStaticMarkup(createElement(AdminAnnouncements))).toContain("Nouvelle annonce");
      expect(renderToStaticMarkup(createElement(AdminData))).toContain("Exporter la base");
      expect(JSON.stringify({ users: db.users, notifications: db.notifications, organizations: db.organizations })).toBe(before);
    } finally { db.preferences.langue = original; }
  });
});
