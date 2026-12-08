import { useState } from "react";
import { Plus, Briefcase, CheckCircle2, Circle, Clock, Flag } from "lucide-react";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { Page } from "../components/Layout";
import { Card, Button, Badge, StatusBadge, EmptyState, SectionHeading, Modal, Field, Input, Select, ProgressBar, StatCard } from "../components/ui";
import { addMission, addTask, setMissionProgress, setTaskMission, setTaskStatus } from "../lib/actions";
import { formatDate } from "../lib/format";
import type { Task } from "../lib/types";
import { libelleDossier, raisonVideMissions, raisonVideTaches } from "../lib/videMissions";
import { ecartProgression, missionCompatible, missionDeTache, missionsDuDossier, phraseRetard, resumeTachesDeMission, tacheEnRetard, tachesDeMission } from "../lib/rattachementTache";
import { libelleStatutTache, basculerStatut } from "../lib/statutTache";
import { texteur, type Cle } from "../lib/i18n";

/**
 * P198 — les types de mission sont des **valeurs** stockées (« révision »,
 * « clôture »…) : elles ne changent pas avec la langue, seule leur étiquette
 * change. Un type inconnu s'affiche tel qu'il est enregistré.
 */
const TYPE_MISSION: Record<string, Cle> = {
  révision: "missions.typeRevision",
  clôture: "missions.typeCloture",
  fiscal: "missions.typeFiscal",
  social: "missions.typeSocial",
  conseil: "missions.typeConseil",
};

/** P198 — la priorité s'affichait en code machine (« medium ») dans le badge. */
const PRIORITE: Record<string, Cle> = {
  low: "missions.prioriteBasse",
  medium: "missions.prioriteMoyenne",
  high: "missions.prioriteHaute",
};

export default function Missions() {
  const db = useDB();
  const { user } = useAuth();
  const langue = db.preferences.langue;
  const tr = texteur(langue);
  const orgId = user?.organizationId;
  const companies = db.companies.filter((c) => c.organizationId === orgId);
  const missions = db.missions.filter((m) => m.organizationId === orgId);
  const tasks = db.tasks.filter((t) => t.organizationId === orgId);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ companyId: companies[0]?.id || "", title: "", type: "révision", dueDate: "" });
  // P117 — une tâche porte son dossier : `""` = tâche de cabinet, jamais un trou.
  const [taskForm, setTaskForm] = useState({ title: "", priority: "medium", dueDate: "", companyId: "", missionId: "" });
  // P127 — les missions proposées sont celles du dossier choisi, jamais celles d'un autre client.
  const missionsTache = missionsDuDossier(missions, taskForm.companyId);
  const [taskOpen, setTaskOpen] = useState(false);
  // P168 — une mission s'ouvre sur ses tâches : une seule à la fois, comme un dépliage.
  const [missionOuverte, setMissionOuverte] = useState<string | null>(null);
  // P117 — deux vides qui nomment (et qui disent quand le geste est ailleurs).
  // P171 — le retard se juge à une seule date, relue au rendu.
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const retard = phraseRetard(tasks, aujourdhui, langue);
  const videMissions = raisonVideMissions(companies.length, langue);
  const videTaches = raisonVideTaches(missions.length, langue);

  return (
    <Page>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black tracking-tight text-slate-900">{tr("missions.titre")}</h2>
          <p className="text-sm text-slate-500">{tr("missions.sousTitre")}</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setTaskOpen(true)}><Plus size={15} /> {tr("missions.boutonTache")}</Button>
          <Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> {tr("missions.boutonMission")}</Button>
        </div>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title={tr("missions.statMissions")} value={String(missions.length)} icon={<Briefcase size={18} />} tone="indigo" />
        <StatCard title={tr("missions.statEnCours")} value={String(missions.filter((m) => m.status !== "done").length)} icon={<Clock size={18} />} tone="amber" />
        <StatCard title={tr("missions.statOuvertes")} value={String(tasks.filter((t) => t.status !== "done").length)} icon={<Flag size={18} />} tone="sky" />
        <StatCard title={tr("missions.statTerminees")} value={String(tasks.filter((t) => t.status === "done").length)} icon={<CheckCircle2 size={18} />} tone="emerald" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <SectionHeading title={tr("missions.listeMissions")} />
          {missions.length === 0 ? (
            <EmptyState
              icon={<Briefcase />}
              title={videMissions.titre}
              description={videMissions.description}
              action={videMissions.geste ? <Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> {videMissions.geste}</Button> : undefined}
            />
          ) : (
            <div className="space-y-3">
              {missions.map((m) => {
                const c = companies.find((x) => x.id === m.companyId);
                // P168 — la mission montre ses tâches, ou dit qu'elle n'en a pas.
                const sesTaches = tachesDeMission(tasks, m.id);
                const resume = resumeTachesDeMission(sesTaches, langue);
                const ouverte = missionOuverte === m.id;
                // P169 — la progression déclarée est confrontée aux tâches faites.
                const progression = ecartProgression(m.progress, sesTaches, langue);
                return (
                  <div key={m.id} className="rounded-xl border border-slate-100 p-4">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-slate-800">{m.title}</p>
                      <StatusBadge status={m.status} langue={langue} />
                    </div>
                    <p className="text-xs text-slate-500">
                      {libelleDossier(m.companyId, c?.name, langue)} · {TYPE_MISSION[m.type] ? tr(TYPE_MISSION[m.type]) : m.type} · {formatDate(m.dueDate)}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <ProgressBar value={m.progress} tone="violet" />
                      <span className="text-xs font-semibold text-slate-500">{m.progress}%</span>
                    </div>
                    {progression.phrase && progression.calcule !== null && (
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <p className="text-xs text-amber-700">{progression.phrase}</p>
                        {/* P170 — l'écart nommé par la P169 se résout d'un clic, ici. */}
                        <button
                          type="button"
                          onClick={() => setMissionProgress(m.id, progression.calcule!)}
                          className="rounded-md border border-amber-700/30 px-2 py-0.5 text-xs font-semibold text-amber-800 hover:bg-amber-50"
                        >
                          {tr("missions.aligner")} ({progression.calcule} %)
                        </button>
                      </div>
                    )}
                    {resume.totales === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">{resume.phrase} — {tr("missions.sansTache")}</p>
                    ) : (
                      <>
                        <button
                          type="button"
                          aria-expanded={ouverte}
                          aria-controls={`mission-taches-${m.id}`}
                          onClick={() => setMissionOuverte(ouverte ? null : m.id)}
                          className="mt-2 text-left text-xs font-semibold text-indigo-700 hover:underline"
                        >
                          {ouverte ? tr("missions.masquer") : tr("missions.voir")} {tr("missions.lesTaches")} ({resume.phrase})
                        </button>
                        {ouverte && (
                          <ul id={`mission-taches-${m.id}`} className="mt-2 space-y-1 border-l-2 border-slate-100 pl-3">
                            {sesTaches.map((t) => (
                              <li key={t.id} className="flex items-center gap-2 text-xs">
                                {/* P173 — la tâche se termine ici, là où la mission la montre. */}
                                <button
                                  type="button"
                                  onClick={() => setTaskStatus(t.id, basculerStatut(t.status))}
                                  aria-label={`${tr("missions.marquer")} « ${t.title} » ${tr("missions.comme")} ${libelleStatutTache(basculerStatut(t.status), langue)}`}
                                  className="shrink-0"
                                >
                                  {t.status === "done" ? <CheckCircle2 size={13} className="text-emerald-700" /> : <Circle size={13} className="text-slate-500" />}
                                </button>
                                <span className={t.status === "done" ? "text-slate-500 line-through" : "text-slate-700"}>{t.title}</span>
                                <span className="text-slate-500">· {tr("missions.echeance")} {formatDate(t.dueDate)}</span>
                                {tacheEnRetard(t, aujourdhui) && (
                                  <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-700">{tr("missions.enRetard")}</span>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
        <Card className="p-5">
          <SectionHeading title={tr("missions.listeTaches")} />
          {retard && <p className="mb-2 text-xs font-semibold text-rose-700">{retard}.</p>}
          {tasks.length === 0 ? (
            <EmptyState
              icon={<Flag />}
              title={videTaches.titre}
              description={videTaches.description}
              action={videTaches.geste ? <Button size="sm" variant="outline" onClick={() => setTaskOpen(true)}><Plus size={15} /> {videTaches.geste}</Button> : undefined}
            />
          ) : (
            <div className="space-y-2">
              {tasks.map((t) => {
                const c = companies.find((x) => x.id === t.companyId);
                const saMission = missionDeTache(t.missionId, missions);
                return (
                  <div key={t.id} className="flex items-center gap-3 rounded-xl border border-slate-100 px-4 py-3">
                    <button onClick={() => setTaskStatus(t.id, t.status === "done" ? "todo" : "done")}>
                      {t.status === "done" ? <CheckCircle2 size={18} className="text-emerald-700" /> : <Circle size={18} className="text-slate-500" />}
                    </button>
                    <div className="flex-1">
                      <p className={`text-sm font-medium ${t.status === "done" ? "text-slate-500 line-through" : "text-slate-800"}`}>
                        {t.title}
                        {tacheEnRetard(t, aujourdhui) && (
                          <span className="ml-2 rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-700">{tr("missions.enRetard")}</span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        {libelleDossier(t.companyId, c?.name, langue)} · {formatDate(t.dueDate)}
                        {saMission ? ` · ${saMission.title}` : ""}
                      </p>
                    </div>
                    {/* P167 — la mission se rattache aussi après coup, et se détache. */}
                    {t.companyId ? (
                      <Select
                        aria-label={`${tr("missions.missionDeLaTache")} « ${t.title} »`}
                        className="w-56"
                        value={t.missionId ?? ""}
                        onChange={(e) => setTaskMission(t.id, e.target.value || null)}
                      >
                        <option value="">{tr("missions.aucuneMission")}</option>
                        {missionsDuDossier(missions, t.companyId).map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                      </Select>
                    ) : null}
                    <Badge tone={t.priority === "high" ? "rose" : t.priority === "medium" ? "amber" : "slate"}>
                      {PRIORITE[t.priority] ? tr(PRIORITE[t.priority]) : t.priority}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={tr("missions.nouvelleMission")}>
        <div className="space-y-4">
          <Field label={tr("missions.champTitre")} required><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("missions.champClient")}>
              <Select value={form.companyId} onChange={(e) => setForm({ ...form, companyId: e.target.value })}>
                {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label={tr("missions.champType")}>
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {Object.keys(TYPE_MISSION).map((type) => <option key={type} value={type}>{tr(TYPE_MISSION[type])}</option>)}
              </Select>
            </Field>
          </div>
          <Field label={tr("missions.champEcheance")}><Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>{tr("missions.annuler")}</Button>
            <Button
              onClick={() => {
                if (form.title && form.companyId) {
                  addMission(form.companyId, form.title, form.type, new Date().toISOString().slice(0, 10));
                  setOpen(false);
                }
              }}
            >
              {tr("missions.creer")}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal open={taskOpen} onClose={() => setTaskOpen(false)} title={tr("missions.nouvelleTache")}>
        <div className="space-y-4">
          <Field label={tr("missions.champTitre")} required><Input value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("missions.champPriorite")}>
              <Select value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as Task["priority"] })}>
                <option value="low">{tr("missions.prioriteBasse")}</option>
                <option value="medium">{tr("missions.prioriteMoyenne")}</option>
                <option value="high">{tr("missions.prioriteHaute")}</option>
              </Select>
            </Field>
            <Field label={tr("missions.champEcheance")}><Input type="date" value={taskForm.dueDate} onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })} /></Field>
          </div>
          {/* P117 — le dossier de la tâche : sans ce champ, toute tâche créée ici
              naissait sans dossier et sa ligne commençait par « · ». */}
          <Field label={tr("missions.champClientOptionnel")}>
            <Select value={taskForm.companyId} onChange={(e) => setTaskForm({ ...taskForm, companyId: e.target.value, missionId: "" })}>
              <option value="">{tr("missions.cabinet")}</option>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          {/* P127 — une tâche se rattache à une mission du dossier choisi ; sans
              dossier, la liste est vide et le champ se désactive. */}
          <Field
            label={tr("missions.champMissionOptionnel")}
            hint={taskForm.companyId ? (missionsTache.length === 0 ? tr("missions.dossierSansMission") : undefined) : tr("missions.choisirClient")}
          >
            <Select aria-label={tr("missions.missionDeLaTache")} value={taskForm.missionId} disabled={!taskForm.companyId} onChange={(e) => setTaskForm({ ...taskForm, missionId: e.target.value })}>
              <option value="">{tr("missions.aucuneMission")}</option>
              {missionsTache.map((m) => <option key={m.id} value={m.id}>{m.title} · {TYPE_MISSION[m.type] ? tr(TYPE_MISSION[m.type]) : m.type}</option>)}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setTaskOpen(false)}>{tr("missions.annuler")}</Button>
            <Button
              onClick={() => {
                if (taskForm.title) {
                  addTask(taskForm.companyId || null, taskForm.title, taskForm.priority as Task["priority"], taskForm.dueDate || new Date().toISOString().slice(0, 10), missionCompatible(taskForm.missionId, missions, taskForm.companyId));
                  setTaskForm({ ...taskForm, title: "", dueDate: "", missionId: "" });
                  setTaskOpen(false);
                }
              }}
            >
              {tr("missions.creer")}
            </Button>
          </div>
        </div>
      </Modal>
    </Page>
  );
}
