import { describe, expect, it } from "vitest";
import { pruefeRechte } from "./pruefe-rechte.mjs";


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
  it("erlaubt an authenticated nur select, insert, update, delete", () => {
    for (const recht of ["all", "all privileges", "truncate", "trigger", "references", "select, truncate", "maintain"]) {
      const m = lauf(`${tab()}\n${rev}\ngrant ${recht} on public.vorlage_x to authenticated;`);
      expect(m.join("|"), recht).toMatch(/authenticated.*select, insert, update, delete/);
    }
    expect(lauf(`${tab()}\n${rev}\ngrant select, insert, update, delete on table public.vorlage_x to authenticated;`)).toEqual([]);
    expect(lauf(`${tab()}\n${rev}\ngrant select (titel), update (titel) on public.vorlage_x to authenticated;`)).toEqual([]);
  });
  it("verbietet with grant option an authenticated", () => {
    const m = lauf(`${tab()}\n${rev}\ngrant select on public.vorlage_x to authenticated with grant option;`);
    expect(m.join("|")).toMatch(/grant option/);
  });
  it("erkennt Rollen in Anführungszeichen", () => {
    expect(lauf(`${tab()}\n${rev}\n${gr}\ngrant select on public.vorlage_x to "anon";`)[0]).toMatch(/anon/);
    expect(lauf(`${tab()}\nrevoke all on public.vorlage_x from "anon", "authenticated";\n${gr}`)).toEqual([]);
    expect(lauf(`${tab()}\n${rev}\ngrant all on public.vorlage_x to "authenticated";`).join("|")).toMatch(/authenticated/);
  });
  it("wertet Anweisungen, nicht Zeilen: Umbrüche und Funktions-/Prozedur-Grants sind kein Falsch-Positiv", () => {
    const basis = `${tab()}\n${rev}\n${gr}\n`;
    expect(lauf(`${basis}grant execute\n on function public.f() to anon;`)).toEqual([]);
    expect(lauf(`${basis}grant execute on procedure public.p() to anon;`)).toEqual([]);
    expect(lauf(`${basis}grant execute on routine public.r() to public;`)).toEqual([]);
    expect(lauf(`${basis}grant select\n on\n public.vorlage_x\n to\n anon;`)[0]).toMatch(/anon/);
  });
});
