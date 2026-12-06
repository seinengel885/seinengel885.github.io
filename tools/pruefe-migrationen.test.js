import { describe, expect, it } from "vitest";
import { pruefeMigration, pruefeRechte } from "./pruefe-migrationen.mjs";

const pfad = "supabase/migrations/20261205000000_a.sql";

/**
 * Baut eine Migration; `ohne` lässt Bausteine weg, `extra` hängt Spalten samt Kommentaren an.
 * @param {{ name?: string, ohne?: string[], extra?: [string, string][], tabellenkommentar?: string }} [o]
 */
function bauen({ name = "vorlage_x", ohne = [], extra = [], tabellenkommentar = "x" } = {}) {
  const t = `public.${name}`;
  const spalten = [
    "id uuid primary key default gen_random_uuid()",
    "erstellt_am timestamptz not null default now()",
    "geaendert_am timestamptz not null default now()",
    "geaendert_von uuid default auth.uid()",
    "titel text not null",
    ...extra.map(([def]) => def),
  ];
  const namen = ["id", "erstellt_am", "geaendert_am", "geaendert_von", "titel", ...extra.map(([def]) => def.split(" ")[0])];
  const kommentare = namen.map((n, i) => {
    const text = i >= 5 ? extra[i - 5][1] : "x";
    return ohne.includes(`kommentar:${n}`) ? "" : `comment on column ${t}.${n} is '${text}';`;
  });
  return [
    `create table ${t} (${spalten.join(", ")});`,
    ohne.includes("rls") ? "" : `alter table ${t} enable row level security;`,
    ohne.includes("richtlinie")
      ? ""
      : `create policy "erlaubt" on ${t} for all to authenticated using ((select private.is_allowed())) with check ((select private.is_allowed()));`,
    `comment on table ${t} is '${tabellenkommentar}';`,
    ...kommentare,
    ohne.includes("verlauf") ? "" : `select kern_verlauf_an('${t}');`,
  ].join("\n");
}

const einzeln = (sql, praefixe = ["vorlage_"]) => pruefeMigration(pfad, sql, praefixe);

describe("pruefeMigration", () => {
  it("lässt eine vollständige Tabelle durch", () => {
    expect(einzeln(bauen())).toEqual([]);
  });
  it("überspringt Altmigrationen", () => {
    expect(pruefeMigration("supabase/migrations/20261101133507_a.sql", "create table public.x (a text);", [])).toEqual([]);
  });
  it("meldet einen fehlenden Spaltenkommentar", () => {
    const m = einzeln(bauen({ ohne: ["kommentar:titel"] }));
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/Spaltenkommentar fehlt: titel/);
  });
  it("meldet eine fehlende Richtlinie", () => {
    const m = einzeln(bauen({ ohne: ["richtlinie"] }));
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/Richtlinie/);
  });
  it("erlaubt fehlende Richtlinie mit 'ohne Richtlinie:' im Tabellenkommentar", () => {
    expect(einzeln(bauen({ ohne: ["richtlinie"], tabellenkommentar: "ohne Richtlinie: nur Dienstkonto" }))).toEqual([]);
  });
  it("meldet eine Richtlinie ohne is_allowed", () => {
    const sql = bauen().replaceAll("(select private.is_allowed())", "true");
    const m = einzeln(sql);
    expect(m.length).toBeGreaterThan(0);
    expect(m.every((z) => /is_allowed/.test(z))).toBe(true);
  });
  it("meldet fehlendes with check bei for all, insert und update", () => {
    const ohneCheck = bauen().replace(" with check ((select private.is_allowed()))", "");
    expect(einzeln(ohneCheck).join("|")).toMatch(/with check/);
    for (const art of ["insert", "update"]) {
      const sql = bauen().replace("for all", `for ${art}`).replace(" with check ((select private.is_allowed()))", "");
      expect(einzeln(sql).join("|")).toMatch(/with check/);
    }
  });
  it("verlangt bei select und delete kein with check", () => {
    const sql = bauen().replace("for all", "for select").replace(" with check ((select private.is_allowed()))", "");
    expect(einzeln(sql)).toEqual([]);
  });
  it("meldet 'or true' und Klauseln ohne is_allowed", () => {
    const oder = bauen().replace("using ((select private.is_allowed()))", "using ((select private.is_allowed()) or true)");
    expect(einzeln(oder).join("|")).toMatch(/using/);
    const check = bauen().replace("with check ((select private.is_allowed()))", "with check (true)");
    expect(einzeln(check).join("|")).toMatch(/with check/);
    const fremd = bauen().replace("using ((select private.is_allowed()))", "using (auth.uid() is not null)");
    expect(einzeln(fremd).join("|")).toMatch(/using/);
  });
  it("prüft Richtlinien auch ohne zugehörige create table", () => {
    const sql = "create policy p on public.kern_a for all to authenticated using (true) with check (true);";
    expect(einzeln(sql)).toHaveLength(2);
  });
  it("meldet eine Richtlinie ganz ohne using", () => {
    const sql = "create policy p on public.kern_a for select to authenticated;";
    expect(einzeln(sql).join("|")).toMatch(/using/);
  });
  it("meldet timestamp ohne Zeitzone", () => {
    const m = einzeln(bauen({ extra: [["faellig timestamp", "x"]] }));
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/timestamp ohne Zeitzone: faellig/);
  });
  it("lässt timestamp with time zone zu", () => {
    expect(einzeln(bauen({ extra: [["faellig timestamp with time zone", "x"]] }))).toEqual([]);
  });
  it("meldet jsonb ohne 'jsonb:' im Kommentar", () => {
    const m = einzeln(bauen({ extra: [["daten jsonb", "x"]] }));
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/jsonb:/);
    expect(einzeln(bauen({ extra: [["daten jsonb", "jsonb: {a: text}"]] }))).toEqual([]);
  });
  it("meldet einen Fremdschlüssel ohne on delete", () => {
    const sql = `${bauen({ extra: [["eltern uuid references public.kern_a (id)", "x"]] })}\ncreate index on public.vorlage_x (eltern);`;
    const m = einzeln(sql);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/on delete: eltern/);
  });
  it("meldet einen Fremdschlüssel ohne Index", () => {
    const m = einzeln(bauen({ extra: [["eltern uuid references public.kern_a (id) on delete cascade", "x"]] }));
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/Index: eltern/);
  });
  it("lässt einen Fremdschlüssel mit on delete und Index zu", () => {
    const sql = `${bauen({ extra: [["eltern uuid references public.kern_a (id) on delete cascade", "x"]] })}\ncreate index vorlage_x_eltern on public.vorlage_x using btree (eltern);`;
    expect(einzeln(sql)).toEqual([]);
  });
  it("meldet fehlendes row level security", () => {
    const m = einzeln(bauen({ ohne: ["rls"] }));
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/row level security/);
  });
  it("meldet fehlendes kern_verlauf_an", () => {
    const m = einzeln(bauen({ ohne: ["verlauf"] }));
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/kern_verlauf_an/);
  });
  it("meldet eine Tabelle ohne erlaubtes Präfix", () => {
    const m = einzeln(bauen({ name: "fremd_x" }));
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/Präfix/);
  });
  it("erlaubt kern_ immer", () => {
    expect(einzeln(bauen({ name: "kern_x" }), [])).toEqual([]);
  });
  it("meldet Bezeichner außerhalb von snake_case", () => {
    const m = einzeln(bauen({ extra: [["titelNeu text", "x"]] }));
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/snake_case: titelNeu/);
  });
  it("meldet eine abweichende Pflichtspalte", () => {
    const sql = bauen().replace("geaendert_am timestamptz not null default now()", "geaendert_am timestamptz");
    const m = einzeln(sql);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatch(/Pflichtspalte.*geaendert_am/);
  });
  it("verlangt bei Protokoll-Tabellen nur id und erstellt_am, kein kern_verlauf_an", () => {
    const sql = [
      "create table public.kern_log (id uuid primary key default gen_random_uuid(), erstellt_am timestamptz not null default now());",
      "alter table public.kern_log enable row level security;",
      'create policy "p" on public.kern_log for select to authenticated using ((select private.is_allowed()));',
      "comment on table public.kern_log is 'Protokoll: Einträge';",
      "comment on column public.kern_log.id is 'x'; comment on column public.kern_log.erstellt_am is 'x';",
    ].join("\n");
    expect(einzeln(sql, [])).toEqual([]);
  });
  it("gibt Pfad und Zeile der Tabelle an", () => {
    const m = einzeln(`\n\n${bauen({ ohne: ["rls"] })}`);
    expect(m[0].startsWith(`${pfad}:3 `)).toBe(true);
  });
  it("erfasst create table ohne Schema und mit if not exists", () => {
    const ohneSchema = bauen().replaceAll("public.", "").replace("alter table vorlage_x enable", "alter table vorlage_x enable");
    expect(einzeln(ohneSchema)).toEqual([]);
    expect(einzeln(ohneSchema.replace("create table", "create table if not exists").replace(/enable row level security;/, ";"))).toEqual(["supabase/migrations/20261205000000_a.sql:1 vorlage_x: enable row level security fehlt"]);
    expect(einzeln("create table vorlage_y (id uuid);")[0]).toMatch(/vorlage_y/);
  });
  it("prüft alter table … add column wie create table", () => {
    const alt = (/** @type {string} */ add, /** @type {string} */ rest = "") =>
      einzeln(`alter table public.vorlage_x ${add};\n${rest}`);
    const gut = "comment on column public.vorlage_x.d is 'jsonb: Form';";
    expect(alt("add column d jsonb", gut)).toEqual([]);
    expect(alt("add column d jsonb", "")[0]).toMatch(/Spaltenkommentar fehlt: d/);
    expect(alt("add column d jsonb", "comment on column public.vorlage_x.d is 'Form';")[0]).toMatch(/jsonb:/);
    expect(alt("add column d timestamp", "comment on column public.vorlage_x.d is 'x';")[0]).toMatch(/Zeitzone/);
    expect(alt("add column D text", "comment on column public.vorlage_x.D is 'x';")[0]).toMatch(/snake_case/);
    const fk = "add column d uuid references public.vorlage_y(id)";
    const k = "comment on column public.vorlage_x.d is 'x';";
    expect(alt(fk, k).join("|")).toMatch(/ohne on delete.*ohne Index/);
    expect(alt(`${fk} on delete cascade`, `${k} create index i on public.vorlage_x (d);`)).toEqual([]);
    expect(alt("add column a text, add column b text", "comment on column public.vorlage_x.a is 'x'; comment on column public.vorlage_x.b is 'x';")).toEqual([]);
    expect(alt("add column a text, add column b text", "comment on column public.vorlage_x.a is 'x';")).toHaveLength(1);
  });
});


describe("pruefeRechte", () => {
  const tab = (/** @type {string} */ k = "x") =>
    `create table public.vorlage_x (id uuid);\ncomment on table public.vorlage_x is '${k}';`;
  const rev = "revoke all on public.vorlage_x from anon, authenticated, service_role;";
  const gr = "grant select, insert on public.vorlage_x to authenticated;";
  const lauf = (/** @type {string[]} */ ...sqls) =>
    pruefeRechte(sqls.map((sql, i) => ({ pfad: `supabase/migrations/2026120500000${i}_a.sql`, sql })));
  it("lässt revoke und grant zu, auch in späterer Datei", () => {
    expect(lauf(`${tab()}\n${rev}\n${gr}`)).toEqual([]);
    expect(lauf(tab(), `${rev}\n${gr}`)).toEqual([]);
    expect(lauf(tab(), "revoke all on public.vorlage_y, public.vorlage_x from anon, authenticated;", gr)).toEqual([]);
  });
  it("meldet fehlendes revoke oder grant", () => {
    expect(lauf(`${tab()}\n${gr}`)[0]).toMatch(/vorlage_x.*revoke/);
    expect(lauf(`${tab()}\n${rev}`)[0]).toMatch(/vorlage_x.*grant/);
  });
  it("erlaubt bei „ohne Richtlinie“ keinen grant", () => {
    expect(lauf(`${tab("ohne Richtlinie: Dienst")}\n${rev}`)).toEqual([]);
    expect(lauf(`${tab("ohne Richtlinie: Dienst")}\n${rev}\n${gr}`)[0]).toMatch(/ohne Richtlinie.*grant/);
  });
  it("verbietet grant an anon oder public", () => {
    expect(lauf(`${tab()}\n${rev}\n${gr}\ngrant select on public.vorlage_x to anon;`)[0]).toMatch(/anon/);
    expect(lauf(`${tab()}\n${rev}\n${gr}\ngrant select on public.vorlage_x to public;`)[0]).toMatch(/public/);
  });
  it("ignoriert Tabellen vor der ersten Version", () => {
    expect(pruefeRechte([{ pfad: "supabase/migrations/20261101133507_a.sql", sql: "create table public.x (a text);" }])).toEqual([]);
  });
});
