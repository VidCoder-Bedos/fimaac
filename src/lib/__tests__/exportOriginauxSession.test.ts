import { describe, it, expect } from "vitest";
import JSZip from "jszip";
import { exporterOriginauxSession } from "../exportOriginauxSession";

describe("Export de secours des originaux de session", () => {
  const docs = [
    { id: "doc-a", companyId: "dossier-a", name: "../../facture.pdf", size: 3 },
    { id: "doc-b", companyId: "dossier-a", name: "absent.pdf", size: 10 },
  ];
  it("inclut les octets exacts et signale les absents sans utiliser les noms comme chemins", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "facture.pdf");
    const r = await exporterOriginauxSession("dossier-a", docs, (id) => id === "doc-a" ? file : null);
    expect(r.inclus).toBe(1); expect(r.absents).toBe(1); expect(r.archive).not.toBeNull();
    const zip = await JSZip.loadAsync(r.archive!);
    expect(Object.keys(zip.files).sort()).toEqual(["inventaire.json", "originaux/", "originaux/000001"]);
    expect(Array.from(await zip.file("originaux/000001")!.async("uint8array"))).toEqual([1, 2, 3]);
    const inventaire = JSON.parse(await zip.file("inventaire.json")!.async("string"));
    expect(inventaire.companyId).toBe("dossier-a");
    expect(inventaire.documents[0]).toMatchObject({ documentId: "doc-a", nomDeclare: "../../facture.pdf", statut: "inclus", chemin: "originaux/000001", tailleOctets: 3, sha256: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81" });
    expect(inventaire.documents[1]).toMatchObject({ documentId: "doc-b", statut: "absent" });
  });
  it("ne crée pas d'archive si aucun original ne subsiste", async () => {
    expect(await exporterOriginauxSession("dossier-a", docs, () => null)).toEqual({ archive: null, inclus: 0, absents: 2 });
  });
  it("refuse mélange de dossiers, identifiants dupliqués, limite et lecture incomplète", async () => {
    await expect(exporterOriginauxSession("autre", docs, () => null)).rejects.toThrow("Périmètre");
    await expect(exporterOriginauxSession("dossier-a", [docs[0], docs[0]], () => null)).rejects.toThrow("Périmètre");
    await expect(exporterOriginauxSession("dossier-a", docs, () => ({ size: 101 * 1024 * 1024 } as File))).rejects.toThrow("100 Mio");
    const tronque = { size: 5, arrayBuffer: async () => new ArrayBuffer(2) } as File;
    await expect(exporterOriginauxSession("dossier-a", [docs[0]], () => tronque)).rejects.toThrow("Lecture incomplète");
    await expect(exporterOriginauxSession("dossier-a", Array.from({ length: 1001 }, (_, i) => ({ ...docs[0], id: String(i) })), () => null)).rejects.toThrow("nombre");
  });
});
