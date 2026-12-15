"""Refresh the Codeforces snapshot used by competitive-programming.html.

    python tools/build_cf_data.py

Reads the public Codeforces API (no key needed) and writes assets/data/cf.json.
The page never calls the API itself, so it stays fast and works if Codeforces is down.
"""
import collections
import datetime as dt
import json
import pathlib
import urllib.request

HANDLE = "Abtahi_Majeed"
OUT = pathlib.Path(__file__).resolve().parents[1] / "assets" / "data" / "cf.json"
DHAKA = dt.timezone(dt.timedelta(hours=6))


def api(method):
    req = urllib.request.Request(f"https://codeforces.com/api/{method}", headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = json.load(r)
    if data.get("status") != "OK":
        raise SystemExit(f"Codeforces API error for {method}: {data.get('comment')}")
    return data["result"]


def day(ts):
    return dt.datetime.fromtimestamp(ts, DHAKA).strftime("%Y-%m-%d")


def main():
    info = api(f"user.info?handles={HANDLE}")[0]
    rating = api(f"user.rating?handle={HANDLE}")
    subs = api(f"user.status?handle={HANDLE}")

    rows = []
    for i, r in enumerate(rating):
        delta = None if i == 0 else r["newRating"] - r["oldRating"]  # the first round has no meaningful delta
        rows.append([day(r["ratingUpdateTimeSeconds"]), r["newRating"], delta, r["rank"], r["contestId"], r["contestName"]])

    peak = max(rows, key=lambda x: x[1])
    best = sorted(rows, key=lambda x: x[3])[:6]
    gains = sorted([x for x in rows if x[2] is not None], key=lambda x: -x[2])[:5]

    tiers = [(1600, "Expert"), (1900, "Candidate Master"), (2100, "Master")]
    milestones = []
    for th, name in tiers:
        hit = next((x for x in rows[1:] if x[1] >= th), None)  # skip the first round's provisional jump
        if hit:
            milestones.append({"tier": name, "rating": hit[1], "date": hit[0], "contest": hit[5], "contestId": hit[4]})

    solved = {}
    for s in subs:
        if s.get("verdict") != "OK":
            continue
        p = s["problem"]
        key = (p.get("contestId"), p.get("index"))
        if key not in solved or s["creationTimeSeconds"] < solved[key]["t"]:
            solved[key] = {"t": s["creationTimeSeconds"], "p": p, "type": s["author"]["participantType"]}

    diff = collections.Counter(v["p"]["rating"] for v in solved.values() if v["p"].get("rating"))
    tags = collections.Counter(t for v in solved.values() for t in v["p"].get("tags", []))
    per_year = collections.Counter(int(day(v["t"])[:4]) for v in solved.values())

    def prob(v):
        p = v["p"]
        return {"rating": p.get("rating"), "contestId": p.get("contestId"), "index": p.get("index"),
                "name": p.get("name"), "date": day(v["t"]), "mode": v["type"].lower()}

    hardest = sorted((v for v in solved.values() if v["p"].get("rating")), key=lambda v: -v["p"]["rating"])[:5]
    live = sorted((v for v in solved.values() if v["p"].get("rating") and v["type"] == "CONTESTANT"),
                  key=lambda v: -v["p"]["rating"])[:3]

    out = {
        "asOf": dt.datetime.now(DHAKA).strftime("%Y-%m-%d"),
        "handle": HANDLE,
        "summary": {
            "rating": info.get("rating"), "rank": info.get("rank"),
            "maxRating": info.get("maxRating"), "maxRank": info.get("maxRank"),
            "registered": day(info["registrationTimeSeconds"]),
            "ratedContests": len(rows), "firstContest": rows[0][0], "lastContest": rows[-1][0],
            "solved": len(solved), "submissions": len(subs),
            "div1Rounds": sum(1 for x in rows if "Div. 1)" in x[5] and "Div. 2" not in x[5]),
            "top200": sum(1 for x in rows if x[3] <= 200),
        },
        "peak": peak,
        "milestones": milestones,
        "best": best,
        "gains": gains,
        "hardest": [prob(v) for v in hardest],
        "hardestLive": [prob(v) for v in live],
        "difficulty": sorted(diff.items()),
        "tags": tags.most_common(12),
        "solvedPerYear": sorted(per_year.items()),
        "rating_history": rows,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB): {len(rows)} contests, {len(solved)} solved")


if __name__ == "__main__":
    main()
