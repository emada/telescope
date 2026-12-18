# p-catalogue: 100-film catalogue

Re-run: `node data/catalogue/acquire.mjs` (Node 24, no dependencies, no credentials, about 1 minute).
Verify: `node data/catalogue/acquire.mjs --check` (exactly 100 films, at least 90 with 500+ characters of text).

## How it is built
- `seeds.txt`: hand-picked English Wikipedia titles (10 well-known first, then lesser-known, then reserves). The script keeps the first 100 that resolve to a Wikidata film item with an IMDb id; the others go to `rejected.json` with a reason.
- Wikidata (CC0) through the SPARQL endpoint, truthy statements: label, year (earliest P577), directors (P57), countries (P495), original language (P364), genres (P136), IMDb id (P345), image (P3383 poster, else P18).
- Wikipedia (CC BY-SA 4.0) through the TextExtracts API: the level-2 "Plot" / "Synopsis" section with its sub-sections, else the article intro. The intro is also kept as `summary`. `text.source_url` points to the section.
- IMDb `title.ratings.tsv.gz` (non-commercial licence), downloaded to the OS temp folder and cached a day: vote count and rating only.
- Images: only Wikimedia Commons files referenced by Wikidata (Commons hosts free files only); the Wikipedia infobox poster is usually a non-free local file and is never used.

## Coverage (100 films)
| Field | Present |
|---|---|
| title, year, director, country, genre, IMDb id and votes | 100 |
| original language | 99 |
| Plot section | 99 (1 falls back to the intro: The Color of Pomegranates) |
| text of 500+ characters | 97 |
| Commons image | 22 |

## Text quality
- Length: median 3,055 characters, max 6,215; 14 under 1,500. Under 500: Marketa Lazarová (250), The Insect Woman (341), The Color of Pomegranates (423, intro only). The `summary` intro adds context to all of them.
- Plain text, no wiki markup; paragraphs separated by newlines. Plots spoil endings (Wikipedia convention), which matters if explanations quote them.

## Obscurity spread (IMDb votes)
| Votes | Films |
|---|---|
| under 5k | 14 |
| 5k to 20k | 49 |
| 20k to 100k | 25 |
| 100k to 500k | 8 |
| 500k and more | 4 |

Min 647 (Elippathayam), quartiles 7,321 / 15,654 / 26,613, max 1,214,581 (Parasite).
Decades: 1920s 1, 1940s 1, 1950s 4, 1960s 27, 1970s 15, 1980s 12, 1990s 9, 2000s 19, 2010s 12; none from the 2020s.
29 first-listed countries; France 17, United States 14, Japan 12, then Soviet Union, United Kingdom 5 each.

## Findings
- Wikimedia rate-limits clients without a descriptive User-Agent (HTTP 429 with retry-after 1000 s); the Wikidata `wbgetentities` API was throttled too, so facts come from the SPARQL endpoint. Any later runtime call to Wikimedia needs the same care.
- Images are the weak field: 22 of 100 have a free Commons image, so the designed title card will be the usual case.
- Wikidata genres are coarse: "drama" on 88 films; genre filters will not discriminate much, the plot text must carry the matching.
- Seeds can resolve to the wrong item (Local Hero went to a disambiguation target; 6 titles did not resolve; Spirited Away carries a film class the type filter does not list). The rejects are listed in `rejected.json`; reserves filled the gap.
