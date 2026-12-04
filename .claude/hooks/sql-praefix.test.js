import { describe, expect, it } from "vitest";
import { entscheideSql } from "./sql-praefix.mjs";

const P = ["vorlage_"];

describe("entscheideSql", () => {
  it("lässt reine Lesezugriffe durch", () => {
    expect(entscheideSql("select * from public.docs", P).frage).toBe(false);
    expect(entscheideSql("select * from private.geheim", P).frage).toBe(false);
  });
  it("lässt Schreiben in eigenem Präfix durch", () => {
    expect(entscheideSql("insert into public.vorlage_eintraege (titel) values ('a')", P).frage).toBe(false);
    expect(entscheideSql("delete from public.vorlage_e where id = '1'", P).frage).toBe(false);
  });
  it("fragt bei fremden Zielen", () => {
    expect(entscheideSql("update public.docs set data='{}' where id='x'", P).frage).toBe(true);
    expect(entscheideSql("create table public.kern_x (id uuid)", P).frage).toBe(true);
    expect(entscheideSql("insert into public.allowed_users (email) values ('a')", P).frage).toBe(true);
    expect(entscheideSql("insert into vorlage_e (titel) values ('a')", []).frage).toBe(true);
  });
  it("fragt bei anderen Schemas außer select", () => {
    expect(entscheideSql("insert into cron.job (x) values (1)", P).frage).toBe(true);
    expect(entscheideSql("update vault.secrets set x = 1", P).frage).toBe(true);
    expect(entscheideSql("delete from storage.objects where id = 1", P).frage).toBe(true);
  });
  it("warnt bei endgültigem Löschen", () => {
    expect(entscheideSql("drop table public.vorlage_eintraege", P).grund).toMatch(/löscht endgültig/);
    expect(entscheideSql("alter table public.vorlage_e drop column titel", P).grund).toMatch(/löscht endgültig/);
    expect(entscheideSql("truncate public.vorlage_e", P).frage).toBe(true);
    expect(entscheideSql("delete from public.vorlage_e", P).frage).toBe(true);
    expect(entscheideSql("drop table public.vorlage_eintraege", P).grund).toContain("vorlage_eintraege");
  });
  it("fragt, sobald eine von mehreren Anweisungen fragt", () => {
    const r = entscheideSql("insert into vorlage_a (x) values (1); update public.docs set data='{}' where id='x'", P);
    expect(r.frage).toBe(true);
    expect(r.grund).toContain("docs");
  });
  it("fragt bei allem, was nicht auf der Freigabeliste steht", () => {
    const fragt = [
      "do $$ begin drop table public.docs; end $$",
      "drop schema public cascade",
      "drop function private.is_allowed()",
      'drop policy "x" on public.docs',
      "drop index public.vorlage_i",
      "grant all on public.docs to anon",
      "revoke all on public.docs from authenticated",
      "with d as (delete from public.docs returning 1) select 1",
      "with d as (update public.vorlage_e set x = 1 where id = '1' returning 1) select 1",
      "alter table public.vorlage_e drop titel",
      "alter table public.vorlage_e add column a int, drop column b",
      "alter table public.vorlage_e rename to anders",
      "alter table public.vorlage_e disable row level security",
      "select * into public.kopie from public.docs",
      "explain analyze delete from public.docs where id = '1'",
      "select pg_terminate_backend(1)",
      "vacuum public.docs",
      "(select 1)",
    ];
    for (const sql of fragt) expect(entscheideSql(sql, P).frage, sql).toBe(true);
  });
  it("erkennt Anweisungen hinter Zeichenketten und Kommentaren", () => {
    expect(entscheideSql("insert into public.vorlage_a values ('a--b'); drop table public.docs", P).frage).toBe(true);
    expect(entscheideSql("insert into vorlage_a values ('x;y'); select 1", P).frage).toBe(false);
    expect(entscheideSql("insert into vorlage_a values ('it''s'); drop table public.docs", P).frage).toBe(true);
    expect(entscheideSql("select 1 /* ; drop table docs */", P).frage).toBe(false);
    expect(entscheideSql("select 1 -- x\n; drop table docs", P).frage).toBe(true);
    expect(entscheideSql("select $$ drop table x; $$", P).frage).toBe(false);
  });
  it("lässt freigegebene Anweisungen in eigenem Präfix durch", () => {
    const frei = [
      "select 1",
      "explain select * from public.docs",
      "show search_path",
      "update public.vorlage_e set titel = 'x' where id = '1'",
      "create table public.vorlage_x (id uuid)",
      "create table if not exists vorlage_x (id uuid)",
      "alter table public.vorlage_e add column a int, add column b text",
      "comment on table public.vorlage_e is 'Text'",
      "comment on column public.vorlage_e.titel is 'Text'",
      "create index vorlage_e_i on public.vorlage_e (titel)",
      'create policy "p" on public.vorlage_e for all using ((select private.is_allowed()))',
      "create or replace function public.vorlage_f() returns void language plpgsql as $$ begin delete from docs; end $$",
      "create trigger t before insert on public.vorlage_e for each row execute function public.vorlage_f()",
      "select kern_verlauf_an('public.vorlage_e')",
      "select public.kern_verlauf_an('vorlage_e')",
    ];
    for (const sql of frei) expect(entscheideSql(sql, P).frage, sql).toBe(false);
  });
  it("lässt enable/force row level security im eigenen Präfix durch", () => {
    expect(entscheideSql("alter table public.vorlage_e enable row level security", P).frage).toBe(false);
    expect(entscheideSql("alter table vorlage_e force row level security", P).frage).toBe(false);
    expect(entscheideSql("alter table public.docs enable row level security", P).frage).toBe(true);
    expect(entscheideSql("alter table public.vorlage_e disable row level security", P).frage).toBe(true);
    expect(entscheideSql("alter table public.vorlage_e enable row level security, rename to x", P).frage).toBe(true);
  });
  it("fragt bei unpassenden Zielen der Freigabeliste", () => {
    expect(entscheideSql("select kern_verlauf_an('public.docs')", P).frage).toBe(true);
    expect(entscheideSql("create index i on public.docs (id)", P).frage).toBe(true);
    expect(
      entscheideSql("create or replace function private.is_allowed() returns bool as $$ select true $$ language sql", P)
        .frage,
    ).toBe(true);
    expect(entscheideSql("alter table public.docs add column a int", P).frage).toBe(true);
    expect(entscheideSql("comment on column public.docs.data is 'x'", P).frage).toBe(true);
  });
  it("fragt bei update und delete ohne enge Bedingung", () => {
    for (const bed of ["", "where true", "where 1=1", "where (1 = 1)", "where id = '1' or true"]) {
      expect(entscheideSql(`update public.vorlage_e set a = 1 ${bed}`, P).frage, bed).toBe(true);
      expect(entscheideSql(`delete from public.vorlage_e ${bed}`, P).frage, bed).toBe(true);
    }
    expect(entscheideSql("update public.vorlage_e set a = (select 1 where true)", P).frage).toBe(true);
    expect(entscheideSql("delete from public.vorlage_e where id = '1' and 1=1", P).frage).toBe(false);
  });
  it("beschreibt Löschen klar", () => {
    expect(entscheideSql("drop schema public cascade", P).grund).toMatch(/löscht endgültig/);
    expect(entscheideSql("alter table public.vorlage_e drop titel", P).grund).toMatch(/löscht endgültig/);
    expect(entscheideSql("delete from public.vorlage_e where true", P).grund).toMatch(/löscht endgültig/);
    expect(entscheideSql("truncate public.vorlage_e", P).grund).toMatch(/löscht endgültig/);
  });
});
