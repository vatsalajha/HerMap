# HerMap

Find a pad or tampon near you, and tell the next person what you found.

![The finder in New York: seven places that should have products, sorted by walking time, next to a map](docs/find.png)

A period starts at the wrong moment, and the restroom has an empty dispenser or none at all. HerMap shows the restrooms around you, which of them are known to have products, how sure that is, and how long the walk takes. If there is nothing, it shows the nearest shops that sell them.

It began in February 2025 with a need at Rutgers University, as a prototype that ran on its makers' own computers. This version covers 517,410 real restrooms around the world.

## What it does

| | |
|---|---|
| **Find** | Restrooms around you or any town, surest first, with walking minutes, opening hours and filters for wheelchair access, all-gender doors, changing tables and disposal bins. |
| **One-tap reports** | Stocked, low or empty, for pads and tampons. Every tap is saved at once and can be taken back. Works without signal and sends itself later. |
| **Signs for the wall** | A printable A5 sign with a QR code for each restroom. A scan opens one page with large buttons in ten languages. |
| **Campuses** | Map a campus building by building. Rutgers New Brunswick is ready with 199 real buildings and waits for its first visitor. Anyone can start another. |
| **Refill list** | Caretakers see empty dispensers first, mark them as filled, download a spreadsheet, and get a Slack or Discord message. |
| **Guide** | Short health answers, each with its medical source. Danger signs come first. |
| **Private calendar** | Predicts the next period on your device. There is no server side to it. |
| **The gap** | How few restrooms are known to have products, counted from open data, and a letter that asks for a dispenser with the cost and the law in it. |
| **Open data** | JSON and GeoJSON without a key. |

<p><img src="docs/find-phone.png" width="31%" alt="The finder on a phone in dark mode"> <img src="docs/scan.png" width="31%" alt="The report page in Hindi"> <img src="docs/sign.png" width="34%" alt="A printable sign with a QR code"></p>

*The report page, the sign and the refill list show an example campus.*

## Run it

You need Node 22.18 or newer. There are no keys to get and no accounts to open.

```bash
npm install
npm run dev
```

The first start builds a search database from `data/`, which takes about ten seconds. Then open http://localhost:3000.

## Host it

```bash
docker build -t hermap .
docker run -p 3000:3000 -v hermap:/data -e SITE_URL=https://your-address hermap
```

Set `SITE_URL` before you print signs, because the QR codes point to it. Reports live in the `/data` volume, so back it up. On hosts without a disk, set `LIVE_DB` to a [Turso](https://turso.tech) or other libSQL address. All settings are in [`.env.example`](.env.example).

`GET /api/health` answers 200 when both databases work. Run one copy, or put the request limits in your proxy, because each copy counts requests on its own. The site trusts `X-Forwarded-For`, so your proxy must set that header itself.

Jobs for the host:

```bash
node scripts/host.ts key rutgers      # make a caretaker key for a campus
node scripts/host.ts campuses         # see new campuses, then `list <id>` to make one public
node scripts/host.ts added            # see restrooms visitors added, then `hide <id>` if needed
```

In Docker, put `docker exec <container>` in front.

## Where the data comes from

| Source | Places | Says something about products |
|---|---|---|
| [OpenStreetMap](https://www.openstreetmap.org), through [Overture Maps](https://overturemaps.org) | 490,629 | 416 have them, 1,583 do not |
| [New York City public restrooms](https://data.cityofnewyork.us/City-Government/Public-Restrooms/i7jb-7jku) | 1,095 | 38 have them, 845 do not |
| [Australia's National Public Toilet Map](https://data.gov.au/data/dataset/national-public-toilet-map) | 25,686 | records disposal bins, not products. OpenStreetMap adds 4 that have them and 70 that do not |

Nothing is guessed. A blank in the source is shown as "Nobody has checked". Where two lists have the same restroom within 40 metres, the official entry stays and the map fills its blanks. Family latrines from a survey in Liberia, staff toilets and closed places are left out.

To refresh the data:

```bash
pip install -r scripts/import/requirements.txt
npm run data:fetch      # downloads the lists, and reads the needed columns of a 14 GB map file
npm run data:read       # writes data/
```

## How a status is worked out

One rule in [`src/core/stock.ts`](src/core/stock.ts) decides, everywhere:

- A report loses half its weight every 36 hours. After about a week it says nothing about today.
- A report from the spot counts double: the sign was scanned, or the phone was within 120 metres.
- A caretaker's refill starts the count again.
- Two people have to say a place is closed before it leaves the list.

## Privacy

There are no accounts, cookies or trackers. A report holds the place, the time, what was tapped, and whether it came from the spot. The check that a phone is near a restroom runs on the phone, and only yes or no is sent. The calendar never leaves the browser. There are no photos, because a camera has no place in a restroom.

## How it is built

Next.js 16, React 19 and strict TypeScript. The published places sit in a read-only SQLite file with a spatial index and full-text search, so a search takes milliseconds and needs no outside service. Visitor reports sit in a second database. The map is MapLibre with OpenFreeMap tiles.

```
data/             tidy snapshots of the public lists
scripts/          importers, database builder, host tools
src/core/         rules without a server or a browser: status, hours, calendar, guide, letter
src/server/       databases, search, caretaker access
src/app/          pages and the API
tests/, e2e/      unit and browser tests
```

```bash
npm run check       # lint, types, unit tests
npm run build
npm run e2e         # browser tests on desktop and phone, with accessibility checks
```

## Known limits

- For most restrooms nobody has written down what is in them. The site says so. It gets better with every report.
- Reports are open to everyone, so a determined person can lie. Fading, double weight for people at the spot, one voice per visitor and request limits keep the damage small.
- Address and shop search use OpenStreetMap's own server, which is meant for light use. A busy site should set `NOMINATIM_URL` to its own.
- The guide is general information and was checked against its sources on 23 December 2026. The laws page covers only rules confirmed at the source.
- The ten translations need a read by native speakers. They are all in [`src/core/words.ts`](src/core/words.ts).

## Credits

The first version was made in February 2025 by Vatsala Jha and Khyati Prajapati. The code is under the [MIT licence](LICENSE). The data keeps the licence of its source: [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) for OpenStreetMap, [CC BY 3.0 AU](https://creativecommons.org/licenses/by/3.0/au/) for Australia, and the [NYC Open Data terms](https://opendata.cityofnewyork.us/overview/) for New York.
