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
    expect(entscheideSql("select $$ drop table x; $$", P).frage).toBe(true);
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
      "create policy p on public.vorlage_e for all using ((select private.is_allowed()))",
      "create or replace function public.vorlage_f() returns trigger language plpgsql as $$ begin new.a := 1; return new; end $$",
      "create function public.vorlage_g() returns int language sql as $body$ select 1 $body$",
      "select public.vorlage_g()",
      "select kern_verlauf_an('public.vorlage_e')",
      "select now(), lower(titel), jsonb_build_object('a', 1), to_char(now(), 'x') from public.vorlage_e",
      "update public.vorlage_e set a = vorlage_f(1), b = date_trunc('day', now()) where id = '1'",
      "insert into public.vorlage_e (titel, b) values ('a', gen_random_uuid())",
      "explain (analyze) select 1",
      "explain analyse select 1",
      "create table vorlage_x (id int, b int generated always as (id) stored)",
      "create trigger t before insert on public.vorlage_e for each row execute function public.vorlage_f()",
      "select kern_verlauf_an('public.vorlage_e')",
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
  it("fragt bei Dollar-Quoting mitten im Bezeichner", () => {
    const sql = "create table public.vorlage_a$x$ (id int); drop table public.docs; select 1 as b$x$";
    expect(entscheideSql(sql, P).frage).toBe(true);
    expect(
      entscheideSql("insert into public.vorlage_a$q$ values (1); delete from public.docs; select $q$", P).frage,
    ).toBe(true);
    expect(entscheideSql("select 1 as a$b", P).frage).toBe(true);
    expect(entscheideSql("select $1", P).frage).toBe(true);
  });
  it("fragt bei Bezeichnern in Anführungszeichen", () => {
    for (const sql of [
      'create policy "x on public.vorlage_a" on public.docs for all to anon using (true)',
      'create trigger "t on vorlage_a" before insert on public.docs for each row execute function public.vorlage_f()',
      'create table vorlage_"x" (id int)',
      'insert into public."vorlage_a" values (1)',
      "select \"set_config\"('role', 'x', false)",
    ]) {
      expect(entscheideSql(sql, P).frage, sql).toBe(true);
    }
    expect(entscheideSql("select 'a \"b\"'", P).frage).toBe(false);
  });
  it("fragt bei explain analyze/analyse, auch mit Optionen, und prüft das innere Statement", () => {
    for (const sql of [
      "explain analyse delete from public.docs where id = '1'",
      "explain (analyse) delete from public.docs where id = '1'",
      "explain (verbose, analyze true) update public.docs set a = 1 where id = '1'",
      "explain analyze verbose delete from public.docs where id = '1'",
    ]) {
      expect(entscheideSql(sql, P).frage, sql).toBe(true);
    }
    expect(entscheideSql("explain analyze delete from public.vorlage_e where id = '1'", P).frage).toBe(false);
  });
  it("fragt bei create table … as und select … into", () => {
    expect(entscheideSql("create table vorlage_x as select * from public.docs", P).frage).toBe(true);
    expect(entscheideSql("create table vorlage_x as (select 1)", P).frage).toBe(true);
    expect(entscheideSql("select * into vorlage_x from public.docs", P).frage).toBe(true);
  });
  it("prüft den Körper von create function mit derselben Analyse", () => {
    const f = (/** @type {string} */ koerper, sprache = "sql", name = "public.vorlage_f") =>
      `create function ${name}() returns void security definer language ${sprache} as $$ ${koerper} $$`;
    expect(entscheideSql(f("delete from public.docs"), P).frage).toBe(true);
    expect(entscheideSql(f("delete from public.docs"), P).grund).toMatch(/Funktionskörper/);
    expect(entscheideSql(f("begin delete from public.docs where true; end", "plpgsql"), P).frage).toBe(true);
    expect(
      entscheideSql(f("begin if true then delete from vorlage_e where id = 1; end if; end", "plpgsql"), P).frage,
    ).toBe(true);
    expect(entscheideSql(f("drop table public.docs"), P).frage).toBe(true);
    expect(entscheideSql(f("select 1; delete from public.docs where id = 1"), P).frage).toBe(true);
    expect(entscheideSql(f("select 1", "plpython3u"), P).frage).toBe(true);
    expect(entscheideSql(f("select 1", "sql", "private.vorlage_f"), P).frage).toBe(true);
    expect(entscheideSql(f("select 1", "sql", "public.docs_f"), P).frage).toBe(true);
    expect(
      entscheideSql("create function public.vorlage_f() returns int language sql as 'delete from public.docs'", P)
        .frage,
    ).toBe(true);
    expect(entscheideSql(f("select $x$ a $x$"), P).frage).toBe(true);
    expect(entscheideSql(f("insert into vorlage_e (a) values (1); select 1"), P).frage).toBe(false);
    expect(entscheideSql("do $$ begin null; end $$", P).frage).toBe(true);
  });
  it("fragt bei select mit Funktionen außerhalb public/pg_catalog oder aus der Sperrliste", () => {
    for (const sql of [
      "select cron.schedule('j', '* * * * *', 'delete from public.docs')",
      "select pg_reload_conf()",
      "select lo_unlink(1)",
      "select pg_catalog.set_config('role', 'x', false)",
      "select public.set_config('role', 'x', false)",
      "select net.http_get('x')",
      "select vault.create_secret('a')",
      "select auth.uid()",
      "select storage.foldername('a')",
      "select private.is_allowed()",
      "select pg_read_file('x')",
      "select pg_write_something(1)",
      "select dblink_exec('x', 'y')",
      "select pg_copy_logical_replication_slot('a', 'b')",
      "select private . is_allowed()",
      "with x as (select private.is_allowed()) select * from x",
    ]) {
      expect(entscheideSql(sql, P).frage, sql).toBe(true);
    }
    expect(entscheideSql("select count(*), pg_catalog.now(), public.vorlage_g() from public.vorlage_e", P).frage).toBe(
      false,
    );
    expect(entscheideSql("with x as (select 1) select * from x", P).frage).toBe(false);
  });
  it("fragt bei public-Funktionen mit Schreibwirkung, außer mit erlaubtem Präfix", () => {
    for (const sql of [
      "select public.docs_merge('a', 'b', 'c', '{}'::jsonb)",
      "select docs_merge('a', 'b', 'c', '{}')",
      "select guard_signup()",
      "select 1, kern_verlauf_an('public.vorlage_e')",
      "select * from kern_verlauf_an('public.vorlage_e')",
      "select public.kern_verlauf_an('public.vorlage_e')",
      "select kern_verlauf_an('vorlage_e')",
      "select kern_verlauf_an('public.vorlage_e', 'x')",
      "update public.vorlage_e set a = docs_merge('a', 'b', 'c', '{}') where id = '1'",
      "insert into public.vorlage_e (a) values (docs_track(1))",
      "delete from public.vorlage_e where id = docs_track(1)",
      "insert into vorlage_e (a) select set_config('role', 'x', false)",
    ]) {
      expect(entscheideSql(sql, P).frage, sql).toBe(true);
    }
  });
  it("fragt bei Richtlinien für anon/public, mit true oder ohne private.is_allowed()", () => {
    const ist = "((select private.is_allowed()))";
    const pol = (/** @type {string} */ rest) => `create policy p on public.vorlage_e ${rest}`;
    expect(entscheideSql(pol(`for all to authenticated using ${ist} with check ${ist}`), P).frage).toBe(false);
    for (const rest of [
      `for all to anon using ${ist}`,
      `for all to authenticated, anon using ${ist}`,
      `for all to public using ${ist}`,
      "for all to authenticated using (true)",
      `for all to authenticated using ${ist} with check ( true )`,
      "for select to authenticated using (auth.uid() is not null)",
      "for all using (true)",
    ]) {
      expect(entscheideSql(pol(rest), P).frage, rest).toBe(true);
    }
  });
});
