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
});
