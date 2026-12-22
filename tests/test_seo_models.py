"""Check indexable model pages against the catalog and sitemap, without network."""
import json
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://alextopcars.github.io"

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.h1 = 0
        self.links, self.images, self.meta, self.canonicals, self.schemas = [], [], {}, [], []
        self.title = ""
        self.in_title = False
        self.in_schema = False
        self.schema = ""
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "h1":
            self.h1 += 1
        if tag == "title":
            self.in_title = True
        if tag == "a" and d.get("href"):
            self.links.append(d["href"])
        if tag == "img" and d.get("src"):
            self.images.append(d["src"])
        if tag == "meta":
            self.meta[d.get("name") or d.get("property")] = d.get("content")
        if tag == "link" and d.get("rel") == "canonical":
            self.canonicals.append(d.get("href"))
        if tag == "script" and d.get("type") == "application/ld+json":
            self.in_schema = True
            self.schema = ""

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.in_schema:
            self.schema += data

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if tag == "script" and self.in_schema:
            self.schemas.append(json.loads(self.schema))
            self.in_schema = False

class SeoModels(unittest.TestCase):
    def test_existing_catalog_examples_are_indexable_and_linked(self):
        cars = json.loads((ROOT / "data/cars.json").read_text(encoding="utf-8"))
        order = [c for c in cars if c.get("active") is True and c.get("status") == "order"]
        locations = [x.text for x in ET.parse(ROOT / "sitemap.xml").findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
        self.assertEqual(len(locations), len(set(locations)))
        home = Page(ROOT / "index.html")
        titles, descriptions = set(), set()
        for c in order:
            slug = re.sub(r"[^a-z0-9]+", "-", c["title"].lower()).strip("-")
            route = f"/catalog/{slug}/"
            # Additional future catalog entries may be created before their dedicated pages.
            # Existing model pages must never lose their metadata or internal links.
            file = ROOT / route.strip("/") / "index.html"
            if not file.exists():
                continue
            with self.subTest(model=c["title"]):
                page = Page(file)
                self.assertEqual(page.h1, 1)
                self.assertEqual(page.canonicals, [BASE + route])
                self.assertIn(BASE + route, locations)
                self.assertEqual(page.meta["og:url"], BASE + route)
                self.assertIn(c["title"], page.title)
                self.assertNotIn(page.title, titles)
                self.assertNotIn(page.meta["description"], descriptions)
                titles.add(page.title)
                descriptions.add(page.meta["description"])
                self.assertNotIn("noindex", (page.meta.get("robots") or "").lower())
                self.assertTrue(page.schemas)
                self.assertIn(route, home.links)
                country = "auto-iz-korei" if c["country"] == "Корея" else "auto-iz-kitaya"
                self.assertIn(route, Page(ROOT / country / "index.html").links)
                self.assertTrue(any(urlparse(a).netloc == "t.me" for a in page.links))
                for src in page.images:
                    self.assertTrue((ROOT / urlparse(src).path.lstrip("/")).is_file(), src)
        self.assertGreaterEqual(len(titles), 8)

if __name__ == "__main__":
    unittest.main()
