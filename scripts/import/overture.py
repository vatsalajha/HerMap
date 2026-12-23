"""Reads every public toilet and period-product machine from Overture Maps, which republishes OpenStreetMap as
open files each month. The full file is about 14 GB, so only the needed columns are fetched, in parallel.

    pip install -r scripts/import/requirements.txt
    python scripts/import/overture.py            newest release
Writes .raw/osm.jsonl and .raw/campus.json. Then run: npm run data:read
"""
import bisect, io, json, os, re, sys, time, urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq

HOST = "https://overturemaps-us-west-2.s3.amazonaws.com/"
WANTED = "menstrual|feminine_hygiene|tampon|sanitary_(pads|towel|napkin)"


def get(url, a=None, b=None):
    for n in range(6):
        try:
            head = {} if a is None else {"Range": f"bytes={a}-{b - 1}"}
            d = urllib.request.urlopen(urllib.request.Request(url, headers=head), timeout=60).read()
            if a is None or len(d) == b - a:
                return d
        except Exception:
            if n == 5:
                raise
        time.sleep(1 + n)


def listing(prefix, delimiter=""):
    x = get(f"{HOST}?list-type=2&prefix={prefix}&delimiter={delimiter}").decode()
    return re.findall("<Prefix>(release/20[^<]+)", x) if delimiter else list(zip(re.findall("<Key>([^<]*)", x), map(int, re.findall(r"<Size>(\d+)", x))))


class Remote(io.RawIOBase):
    """A file on the web, read in pieces. Pieces fetched ahead are served from memory."""

    def __init__(self, url, size, parts):
        self.url, self.size, self.parts, self.at = url, size, parts, 0

    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.at

    def seek(self, o, whence=0):
        self.at = o if whence == 0 else self.at + o if whence == 1 else self.size + o
        return self.at

    def read(self, k=-1):
        k = self.size - self.at if k < 0 else k
        if not k:
            return b""
        for a, d in self.parts:
            if a <= self.at and self.at + k <= a + len(d):
                r = d[self.at - a:self.at - a + k]
                break
        else:
            r = get(self.url, self.at, self.at + k)
        self.at += len(r)
        return r


def footer(url, size):
    n = int.from_bytes(get(url, size - 8, size - 4), "little")
    return size - 8 - n, get(url, size - 8 - n, size)


def ahead(md, group, columns):
    r, spans = md.row_group(group), []
    for i in range(r.num_columns):
        c = r.column(i)
        if c.path_in_schema.startswith(columns):
            a = min(c.dictionary_page_offset or c.data_page_offset, c.data_page_offset)
            spans.append((a, a + c.total_compressed_size))
    spans.sort()
    out = [list(spans[0])]
    for a, b in spans[1:]:
        if a - out[-1][1] < 600_000:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return out


COLUMNS = ("class", "bbox.xmin", "bbox.ymin", "names.primary", "source_tags", "sources.list.element.record_id", "sources.list.element.update_time")


def toilets(file):
    key, size = file
    url = HOST + key
    foot = footer(url, size)
    md = pq.read_metadata(Remote(url, size, [foot]))

    def group(g):
        parts = [(a, get(url, a, b)) for a, b in ahead(md, g, COLUMNS)] + [foot]
        t = pq.ParquetFile(Remote(url, size, parts), metadata=md).read_row_group(g, columns=list(COLUMNS), use_threads=False).combine_chunks()
        if not t.num_rows:
            return []
        tags = t["source_tags"].chunk(0)
        hit = pc.indices_nonzero(pc.or_(pc.match_substring_regex(tags.keys, WANTED), pc.match_substring_regex(tags.items, WANTED))).to_pylist()
        starts = tags.offsets.to_pylist()
        rows = {bisect.bisect_right(starts, x) - 1 for x in hit} | set(pc.indices_nonzero(pc.fill_null(pc.equal(t["class"], "toilets"), False)).to_pylist())
        out = []
        for r in t.take(pa.array(sorted(rows), pa.int64())).to_pylist():
            s = (r["sources"] or [{}])[0]
            out.append(json.dumps({"class": r["class"], "lon": round(r["bbox"]["xmin"], 6), "lat": round(r["bbox"]["ymin"], 6), "name": (r["names"] or {}).get("primary"), "id": s.get("record_id"), "edited": s.get("update_time"), "tags": dict(r["source_tags"] or [])}, ensure_ascii=False))
        return out

    with ThreadPoolExecutor(10) as ex:
        rows = [x for g in ex.map(group, range(md.num_row_groups)) for x in g]
    print(key[-60:-50], len(rows), flush=True)
    return rows


def inside(prefix, box, columns):
    """Rows of a layer that lie inside a small box. Files that cannot hold any are skipped by their summaries."""
    def one(file):
        key, size = file
        url = HOST + key
        foot = footer(url, size)
        md = pq.read_metadata(Remote(url, size, [foot]))
        first = md.row_group(0)
        at = {first.column(i).path_in_schema: i for i in range(first.num_columns)}
        out = []
        for g in range(md.num_row_groups):
            s = {c: md.row_group(g).column(at["bbox." + c]).statistics for c in ("xmin", "xmax", "ymin", "ymax")}
            if s["xmin"].min > box[2] or s["xmax"].max < box[0] or s["ymin"].min > box[3] or s["ymax"].max < box[1]:
                continue
            for r in pq.ParquetFile(Remote(url, size, [foot]), metadata=md).read_row_group(g, columns=columns + ["bbox"], use_threads=False).to_pylist():
                b = r["bbox"]
                if b["xmin"] >= box[0] and b["xmax"] <= box[2] and b["ymin"] >= box[1] and b["ymax"] <= box[3]:
                    out.append(r)
        return out
    with ThreadPoolExecutor(24) as ex:
        return [r for rows in ex.map(one, listing(prefix)) for r in rows]


# Buildings nobody walks into to find a restroom, and homes that only residents may enter.
SKIP = re.compile(r"residen|residnt|\bres unit|day care|counseling|behavioral|apartment|greenhouse|barn|storage|shed|garage|warehouse|substation|sub-station|converte?r|convertor|plant\b|pump|chiller|hort farm|farm|shop\b|shops\b|dwelling|parking|\blot\b|grounds|poultry|swine|livestock|solvent|silo|boiler|heating|canop|housing|kiln|trailer|switchgear|sewage|feed|seed|shelter|implement|insecticide|repository|exxon|tiger mart|burrito|gyro|stuff yer|church|annex b|headhouse|electric sub|fuel|club of|clubs of|psi\b|phi\b|federal credit|dairy|mammal|vivarium|modular|utilities|gatehouse|carriage|round house|press box|kitchen|^\d|^office building|maintenance|facilities|surplus|material (svcs|services)|fire |emergency serv|golf|tennis|laundry|glen|trinity house|president|deans res|house$|material", re.I)
AREAS = {"Rutgers Livingston Campus": "Livingston", "Rutgers Busch Campus": "Busch", "Rutgers College Avenue Campus": "College Avenue", "Rutgers Cook-Douglass Campus": "Cook/Douglass"}


def campus(release):
    from shapely import wkb
    from shapely.geometry import Point
    box = (-74.485, 40.46, -74.42, 40.535)
    land = [(r["names"] or {}, r["class"], wkb.loads(r["geometry"])) for r in inside(release + "theme=base/type=land_use/", (-74.52, 40.44, -74.38, 40.56), ["names", "class", "geometry"])]
    areas = [(AREAS.get(n.get("primary"), None), g) for n, c, g in land if c in ("university", "college") and "Polygon" in g.geom_type]
    out = {}
    for r in inside(release + "theme=buildings/type=building/", box, ["names", "class", "subtype", "sources"]):
        name = (r["names"] or {}).get("primary")
        if not name or r["class"] in ("dormitory", "house", "apartments", "parking", "roof", "shelter", "barn", "garage") or SKIP.search(name):
            continue
        b = r["bbox"]
        p = Point((b["xmin"] + b["xmax"]) / 2, (b["ymin"] + b["ymax"]) / 2)
        area = next((a for a, g in sorted(areas, key=lambda x: x[0] is None) if g.contains(p)), "")
        if area == "":
            continue
        out.setdefault(name, {"name": name, "area": area, "lat": round(p.y, 6), "lon": round(p.x, 6), "id": (r["sources"] or [{}])[0].get("record_id")})
    # Unnamed university land belongs to the nearest named part.
    named = [(a, g) for a, g in areas if a]
    for x in out.values():
        x["area"] = x["area"] or min(named, key=lambda n: n[1].distance(Point(x["lon"], x["lat"])))[0]
    return sorted(out.values(), key=lambda x: x["name"])


def towns(release):
    """Cities and towns for the search box, so that typing a city never leaves this site."""
    def one(file):
        key, size = file
        url = HOST + key
        foot = footer(url, size)
        md = pq.read_metadata(Remote(url, size, [foot]))
        want = ["names", "class", "country", "population", "hierarchies", "bbox", "cartography"]
        heads = tuple(want)

        def group(g):
            parts = [(a, get(url, a, b)) for a, b in ahead(md, g, heads)] + [foot]
            t = pq.ParquetFile(Remote(url, size, parts), metadata=md).read_row_group(g, columns=want, use_threads=False)
            t = t.filter(pc.is_in(t["class"], pa.array(["megacity", "city", "town"])))
            out = []
            for r in t.to_pylist():
                name = r["names"]["primary"]
                common = dict(r["names"].get("common") or [])
                up = {h["subtype"]: h["name"] for h in (r["hierarchies"] or [[]])[0]}
                en = common.get("en")
                out.append([name, en if en and en != name else None, up.get("region"), r["country"], round(r["bbox"]["ymin"], 4), round(r["bbox"]["xmin"], 4), r["population"] or 0, {"megacity": 3, "city": 2, "town": 1}[r["class"]]])
            return out
        with ThreadPoolExecutor(8) as ex:
            return [x for g in ex.map(group, range(md.num_row_groups)) for x in g]
    with ThreadPoolExecutor(4) as ex:
        return sorted((x for f in ex.map(one, listing(release + "theme=divisions/type=division/")) for x in f), key=lambda x: (x[3] or "", x[0]))


if __name__ == "__main__":
    release = listing("release/", "/")[-1]
    os.makedirs(".raw", exist_ok=True)
    print("Overture", release)
    c = campus(release)
    json.dump({"release": release[8:18], "buildings": c}, open(".raw/campus.json", "w"), ensure_ascii=False, indent=1)
    print(len(c), "campus buildings")
    t = towns(release)
    json.dump(t, open(".raw/towns.json", "w"), ensure_ascii=False)
    print(len(t), "towns")
    with ProcessPoolExecutor(4) as ex, open(".raw/osm.jsonl", "w") as f:
        f.write(json.dumps({"release": release[8:18]}) + "\n")
        for rows in ex.map(toilets, listing(release + "theme=base/type=infrastructure/")):
            f.writelines(x + "\n" for x in rows)
