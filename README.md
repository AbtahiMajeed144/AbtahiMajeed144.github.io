# abtahimajeed144.github.io

Personal academic site of Md Abtahi Majeed Chowdhury. Plain HTML, CSS and JavaScript: no build step, no framework, no trackers.

## Before the first push

1. **Photo.** Save a square photo as `assets/img/profile.jpg` (about 600 × 600 px). Until it exists, the sidebar shows an "AMC" monogram.
2. **CV.** Export the current CV from Overleaf and save it as `assets/Md_Abtahi_Majeed_Chowdhury_CV.pdf`. The "CV" button in the navigation links to this file.

## Deploy to GitHub Pages

The repository `AbtahiMajeed144/AbtahiMajeed144.github.io` already exists and holds a placeholder page.

```bash
git clone https://github.com/AbtahiMajeed144/AbtahiMajeed144.github.io.git
# delete the old placeholder files in the clone, then copy everything from this folder into it
cd AbtahiMajeed144.github.io
git add -A
git commit -m "New personal site"
git push
```

Then open the repository's Settings → Pages and set **Deploy from a branch → `main` / root**. The site appears at https://abtahimajeed144.github.io/ within a minute or two.

## Visitor map and analytics

Every ID goes in one place: the `CONFIG` block at the top of `assets/js/visitors.js`. Empty fields are not loaded. Nothing is tracked on `localhost`, so your own previews do not count.

| Service (free) | What you see | Where to get the ID |
|---|---|---|
| **MapMyVisitors** | The map at the bottom of the home page; country and city counts | mapmyvisitors.com → sign up → copy the value after `d=` in your widget code |
| **Statcounter** | A log of each recent visit: IP address, ISP or organisation (a university network shows the university's name), city, the page the visitor came from, pages viewed, time on page, new or returning | statcounter.com → add project → install code → `sc_project` and `sc_security` |
| **Google Analytics 4** | Totals over time: countries and cities, devices and browsers, traffic sources, engagement time, real-time view | analytics.google.com → create property → web stream → Measurement ID `G-…` |
| **Microsoft Clarity** (optional) | Click and scroll heatmaps, session recordings | clarity.microsoft.com → new project → Project ID |

After setup, exclude your own visits so they do not fill the logs: Statcounter has a "blocking cookie" option, and Google Analytics lets you define your own IP as internal traffic.

The footer automatically lists the services that are switched on. Set `respectDoNotTrack: true` if you prefer to skip visitors who ask not to be tracked.

## Preview locally

```bash
python -m http.server 8765
# open http://127.0.0.1:8765
```

## Where things live

| What | File |
|---|---|
| About text, research arc, interests, news, selected papers | `index.html` |
| Full publication list (with topic filter and BibTeX) | `publications.html` |
| Jobs, collaborations, education, skills | `experience.html` |
| Project cards | `projects.html` |
| Olympiads, ICPC, competitions, service | `achievements.html` |
| Programming Contests page: rating chart, best rounds, timeline, contests, favourite problem, contest handbook | `competitive-programming.html` (charts: `assets/js/cp.js`, cone problem: `assets/js/cone.js`) |
| Colours, fonts, layout | `assets/css/site.css` (the tokens at the top) |
| Hero animation (noise → footballer) | `assets/js/hero.js` |
| Paper thumbnails | `assets/img/pubs/*.svg` (swap in a PNG of a real figure if you prefer) |

### Refresh the Codeforces data

```bash
python tools/build_cf_data.py   # rewrites assets/data/cf.json from the public Codeforces API
```

The rating and difficulty charts read that file. The stat tiles and best-round cards are plain HTML, so update those numbers by hand if they change.

### Common edits

- **Add news:** copy an `<li>` in the News card of `index.html`. Put `class="new"` on the newest one or two; move older items into the "Older news" list.
- **Add a paper:** copy an `<article class="pub">` block in `publications.html`. Give it a unique `id` and unique ids for its Abstract and BibTeX panels (`abs-…`, `bib-…`, `bibtxt-…`). Set `data-tags` to any of `gen wm video rep med` for the filter. If it belongs on the home page, copy it there as well.
- **Change status:** swap the `status-review` / `status-preprint` / `status-accepted` chip and the venue text.
- **After editing CSS or JS,** bump the `?v=` number on the `<link>` and `<script>` tags so browsers fetch the new file.

Venue names of papers under review are left out on purpose (several conferences ask authors not to advertise submissions). Add them back once a paper is accepted.
