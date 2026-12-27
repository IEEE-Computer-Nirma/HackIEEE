import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import countryCodes from "@/app/lib/country-codes.json";
import { extractProfileBio, unzipSingleFile } from "@/app/lib/kaggle";
import {
  buildLeaderboard,
  parseLeaderboardCsv,
  type KaggleRow,
  type RosterTeam,
} from "@/app/lib/kaggle-leaderboard";
import { groupTopTwo, pageWindow, rankWithin } from "@/app/lib/leaderboard-view";
import { normalizeCity, resolveCountry, resolveIndianState } from "@/app/lib/regions";

const CSV = [
  "\uFEFFRank,TeamId,TeamName,LastSubmissionDate,Score,SubmissionCount,TeamMemberUserNames",
  '1,111,"Outside, Inc ""X""","2026-12-21 21:59:43",0.92486,20,stranger',
  '2,222,Dune Riders,"2026-12-22 04:46:13",0.92302,2,"Asha_K,ravi-ml"',
  "",
].join("\r\n");

function row(rank: number, usernames: string[], score = 1 - rank / 100): KaggleRow {
  return { rank, score, entries: rank, lastEntryAt: null, usernames };
}

function team(id: string, members: Partial<RosterTeam["members"][number]>[]): RosterTeam {
  return {
    id,
    name: `Team ${id}`,
    university: "Nirma University",
    members: members.map((m, i) => ({
      isLeader: i === 0,
      country: "India",
      state: "Gujarat",
      city: "Ahmedabad",
      verifiedKaggle: null,
      ...m,
    })),
  };
}

function zip(name: string, content: string): Buffer {
  const data = deflateRawSync(Buffer.from(content));
  const local = Buffer.alloc(30 + name.length);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt16LE(name.length, 26);
  local.write(name, 30);
  const central = Buffer.alloc(46 + name.length);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt16LE(name.length, 28);
  central.write(name, 46);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt32LE(local.length + data.length, 16);
  return Buffer.concat([local, data, central, end]);
}

describe("Kaggle download", () => {
  it("unzips and reads the leaderboard, including quoted names and UTC dates", () => {
    const rows = parseLeaderboardCsv(unzipSingleFile(zip("lb.csv", CSV)).toString("utf8"));
    expect(rows).toEqual([
      { rank: 1, score: 0.92486, entries: 20, lastEntryAt: "2026-12-21T21:59:43.000Z", usernames: ["stranger"] },
      { rank: 2, score: 0.92302, entries: 2, lastEntryAt: "2026-12-22T04:46:13.000Z", usernames: ["asha_k", "ravi-ml"] },
    ]);
  });

  it("refuses a file that is not the leaderboard", () => {
    expect(() => unzipSingleFile(Buffer.from("<html>sign in</html>"))).toThrow();
    expect(() => parseLeaderboardCsv("Name,Email\nx,y")).toThrow(/Rank/);
  });

  it("reads the bio only from the description tags", () => {
    const html =
      '<title>HACKIEEE-TITLE</title><meta property="og:title" content="HACKIEEE-NAME" />' +
      '<meta name="description" content="HACKIEEE-AB12CD34 I like trees" />';
    expect(extractProfileBio(html)).toBe("HACKIEEE-AB12CD34 I like trees");
    expect(extractProfileBio("<p>none</p>")).toBe("");
  });
});

describe("HackIEEE-only leaderboard", () => {
  it("drops outsiders and ranks the rest again from 1", () => {
    const { entries, standings } = buildLeaderboard(
      [row(1, ["stranger"]), row(2, ["asha"]), row(3, ["another"]), row(4, ["ravi", "meera"])],
      [team("a", [{ verifiedKaggle: "asha" }]), team("b", [{ verifiedKaggle: "ravi" }, { verifiedKaggle: "meera" }])]
    );
    expect(entries.map((e) => [e.rank, e.teamId])).toEqual([[1, "a"], [2, "b"]]);
    expect(standings.get("b")).toEqual({ kind: "ranked", rank: 2 });
  });

  it("leaves out Kaggle teams mixed with unverified people or another HackIEEE team", () => {
    const { entries, standings } = buildLeaderboard(
      [row(1, ["asha", "outsider"]), row(2, ["ravi", "meera"])],
      [
        team("a", [{ verifiedKaggle: "asha" }, {}]),
        team("b", [{ verifiedKaggle: "ravi" }]),
        team("c", [{ verifiedKaggle: "meera" }]),
      ]
    );
    expect(entries).toEqual([]);
    expect(standings.get("a")).toEqual({ kind: "mixed", unknownUsernames: ["outsider"] });
    expect(standings.get("b")).toEqual({ kind: "mixed", unknownUsernames: ["meera"] });
  });

  it("lists a team once, preferring the team leader's verified Kaggle ID on conflict", () => {
    const { entries, standings } = buildLeaderboard(
      [row(1, ["asha", "outsider"]), row(2, ["ravi"]), row(3, ["asha"])],
      [team("a", [{ verifiedKaggle: "asha" }, { verifiedKaggle: "ravi" }])]
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ rank: 1, entries: 3 });
    expect(standings.get("a")).toEqual({ kind: "ranked", rank: 1 });
  });

  it("falls back to a verified member's Kaggle ID when the leader has no verified ID", () => {
    const { entries, standings } = buildLeaderboard(
      [row(1, ["unverified_leader"]), row(2, ["ravi"])],
      [team("a", [{ verifiedKaggle: null }, { verifiedKaggle: "ravi" }])]
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ rank: 1, entries: 2 });
    expect(standings.get("a")).toEqual({ kind: "ranked", rank: 1 });
  });

  it("explains why a team is not ranked and never returns Kaggle usernames in entries", () => {
    const { entries, standings } = buildLeaderboard(
      [row(1, ["secret_handle"])],
      [team("a", [{ verifiedKaggle: "secret_handle" }]), team("b", [{}]), team("c", [{ verifiedKaggle: "idle" }])]
    );
    expect(standings.get("b")).toEqual({ kind: "unverified" });
    expect(standings.get("c")).toEqual({ kind: "no-entry" });
    expect(JSON.stringify(entries)).not.toContain("secret_handle");
  });

  it("places a team where most members are from, with ties going to the leader", () => {
    const place = (members: Partial<RosterTeam["members"][number]>[]) =>
      buildLeaderboard([row(1, ["x"])], [team("a", [{ verifiedKaggle: "x", ...members[0] }, ...members.slice(1)])])
        .entries[0];
    expect(place([{ country: "Germany" }, {}, {}])).toMatchObject({ country: "India", continent: "Asia", state: "Gujarat" });
    expect(place([{ country: "Germany" }, {}])).toMatchObject({ countryCode: "DE", continent: "Europe", state: null });
    expect(place([{ state: " new   delhi" }, { state: "GUJARAT" }, { state: "gujarat " }])).toMatchObject({ state: "Gujarat" });
    expect(place([{ country: "Atlantis" }])).toMatchObject({ country: null, continent: null, city: null });
    expect(place([{ city: "Surat" }, { city: "ahemdabad" }, { city: "AHMEDABAD " }])).toMatchObject({ city: "Ahmedabad" });
    expect(place([{ city: "Surat" }, { city: "Ahmedabad" }])).toMatchObject({ city: "Surat" });
    // Mumbai has the most people, but the tie between states goes to the leader's Gujarat.
    const mumbai = { state: "Maharashtra", city: "Mumbai" };
    expect(place([{ city: "Surat" }, { city: "Rajkot" }, mumbai, mumbai])).toMatchObject({ state: "Gujarat", city: "Surat" });
  });
});

describe("regions and views", () => {
  it("knows the continent of every country in the registration form", () => {
    const missing = countryCodes.filter((c) => !resolveCountry(c.name)?.continent).map((c) => c.code);
    expect(missing).toEqual([]);
  });

  it("reads hand-typed Indian states and drops anything else", () => {
    expect(["JAMMU AND KASHMIR", "gujrat", "tamilnadu/india", " tamil  nadu"].map(resolveIndianState)).toEqual([
      "Jammu and Kashmir",
      "Gujarat",
      "Tamil Nadu",
      "Tamil Nadu",
    ]);
    expect(["  ", "Select one", "haute savoie", null].map(resolveIndianState)).toEqual([null, null, null, null]);
  });

  it("merges the spellings of one city without merging different cities", () => {
    const one = (names: string[]) => [...new Set(names.map(normalizeCity))];
    expect(one(["Ahmedabad", "ahemedabad", "AHMEDABAD", "Ahemdabad", "Ahmedabad City"])).toEqual(["Ahmedabad"]);
    expect(one(["Trichy", "Tiruchirapalli", "Tiruchirappalli"])).toEqual(["Tiruchirappalli"]);
    expect(one(["bangaluru", "banglaore", "Bangalore", "banglore"])).toEqual(["Bengaluru"]);
    expect(one(["Tirupati", "Tirupathur"])).toEqual(["Tirupati", "Tirupathur"]);
    expect(one(["Dhaka , Narayanganj", "miami beach", "Singapore", "Buz\u0103u"])).toEqual([
      "Dhaka",
      "Miami Beach",
      "Singapore",
      "Buz\u0103u",
    ]);
    expect(["Saudi Arabia", " ", null].map(normalizeCity)).toEqual([null, null, null]);
  });

  it("keeps the top two per region and ranks a team inside its region", () => {
    const { entries } = buildLeaderboard(
      ["a", "b", "c", "d"].map((name, i) => row(i + 1, [name])),
      ["a", "b", "c", "d"].map((name) =>
        team(name, [{ verifiedKaggle: name, country: name === "b" ? "Nepal" : "India" }])
      )
    );
    const groups = groupTopTwo(entries, "country");
    expect(groups.map((g) => [g.label, g.count, g.top.map((t) => t.teamId)])).toEqual([
      ["India", 3, ["a", "c"]],
      ["Nepal", 1, ["b"]],
    ]);
    expect(rankWithin(entries, entries[3], "country")).toBe(3);
    expect(rankWithin(entries, entries[3], "continent")).toBe(4);
  });

  it("builds short page lists", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(1, 4)).toEqual([1, 2, 3, 4]);
    expect(pageWindow(6, 12)).toEqual([1, null, 5, 6, 7, null, 12]);
  });
});
