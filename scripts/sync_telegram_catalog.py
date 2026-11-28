#!/usr/bin/env python3
"""Read publicly visible @alex_topcars posts into a *separate* carefully classified catalog feed.

No Telegram token, paid API, AI, scraping browser, credentials or customer data.
Fail closed: a broken/unavailable public channel NEVER erases the previous feed.
Only vehicle-specific sale offers enter the catalog; unknown prices/stock are labeled.
"""
from __future__ import annotations

import argparse
from collections import Counter
import datetime as dt
import hashlib
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
import urllib.parse
import urllib.request

CHANNEL = "alex_topcars"
BASE = f"https://t.me/s/{CHANNEL}"
OUT = Path("data/telegram-cars.json")
MAX_PAGES = 12
MAX_AGE_DAYS = 60
MAX_ITEMS = 90
MAX_PHOTOS = 3
IMAGE_DIR = Path("images/telegram")
MAX_IMAGE_BYTES = 3_000_000
USER_AGENT = "Mozilla/5.0 (compatible; AlexTopCarsCatalogSync/1.0; public Telegram preview)"
POST_PATTERN = re.compile(r"^alex_topcars/([1-9]\d*)$")
PHOTO_URL_PATTERN = re.compile(r"""url\(\s*['"]?(https?://[^)'"]+)""")
PRICE_VALUE = re.compile(r"(?<!\d)(\d[\d \u00a0.,]{3,19}\d)\s*(?:₽|руб(?:\.|лей)?)", re.I)
YEAR_PATTERN = re.compile(r"(?:год(?:\s+(?:выпуска|производства))?|г\.?\s*в\.?)\s*[:：-]?\s*((?:19|20)\d{2})", re.I)
SOLD_PATTERN = re.compile(r"(?:#продано|#продан|(?:^|[\s.,!?])продан[аоы]?(?:$|[\s.,!?])|снят[аоы]?\s+с\s+продажи|#снято)", re.I | re.M)
AVAILABLE_PATTERN = re.compile(r"(?:автомобиль\s+в\s+наличии|в\s+наличии\b|#вналичии)", re.I)
ORDER_PATTERN = re.compile(r"(?:автомобиль\s+под\s+заказ|#подзаказ|#под_заказ)", re.I)
PREFIX_PATTERN = re.compile(r"^(?:на\s+продажу\b.*?(?:поступает|предлагается)|в\s+наличии\b.*?:)\s*:?\s*$", re.I)
TITLE_PATTERN = re.compile(r"^(?=[A-Za-z])(?=.*[A-Za-z])([A-Za-z][A-Za-z0-9 +.\/()-]{3,70})$")
SKIP_TITLE = re.compile(r"^(?:Trade.?in|Telegram|Direct|Instagram|Price|НДС|http|www|ALEX\.TOPCARS)", re.I)
BRAND_ALIASES = {"Mercedes-Benz": "Mercedes-Benz", "Land Rover": "Land Rover", "Rolls-Royce": "Rolls-Royce"}
IMAGE_HOSTS = ("telesco.pe", "telegram.org", "telegram-cdn.org")


class PublicChannelParser(HTMLParser):
    """Parse Telegram's public /s/ channel message HTML, with original post ids."""
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.messages: list[dict] = []
        self.current: dict | None = None
        self.depth = 0
        self.text_depth: int | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        a = dict(attrs)
        cls = set((a.get("class") or "").split())
        if self.current is None:
            if tag == "div" and "tgme_widget_message" in cls:
                post_ref = a.get("data-post") or ""
                if POST_PATTERN.fullmatch(post_ref):
                    self.current = {"post": post_ref, "text_fragments": [], "photos": [], "date": ""}
                    self.depth = 1
                    self.text_depth = None
            return
        if tag == "div":
            self.depth += 1
            if "tgme_widget_message_text" in cls:
                self.text_depth = self.depth
            if "tgme_widget_message_photo_wrap" in cls:
                self._photo(a.get("style") or "")
        if "tgme_widget_message_photo_wrap" in cls or tag in ("a", "video"):
            self._photo(a.get("style") or "")
        if tag == "img":
            self._photo(a.get("src") or "")
        if tag == "time" and a.get("datetime"):
            self.current["date"] = a["datetime"]
        if tag == "br" and self.text_depth is not None:
            self.current["text_fragments"].append("\n")
        if tag in ("p", "div") and self.text_depth is not None and tag != "div":
            self.current["text_fragments"].append("\n")

    def handle_endtag(self, tag: str) -> None:
        if self.current is None:
            return
        if tag == "div":
            if self.text_depth is not None and self.depth == self.text_depth:
                self.text_depth = None
            self.depth -= 1
            if self.depth == 0:
                msg = self.current
                msg["text"] = re.sub(r"\n{3,}", "\n\n", "".join(msg.pop("text_fragments")).strip())
                self.messages.append(msg)
                self.current = None
                self.text_depth = None
        elif tag in ("p",) and self.text_depth is not None:
            self.current["text_fragments"].append("\n")

    def handle_data(self, data: str) -> None:
        if self.current is not None and self.text_depth is not None:
            self.current["text_fragments"].append(data)

    def _photo(self, raw: str) -> None:
        if self.current is None:
            return
        match = PHOTO_URL_PATTERN.search(raw)
        value = match.group(1) if match else raw
        value = html.unescape(value.replace("\\/", "/"))
        if not value.startswith("https://"):
            return
        parsed = urllib.parse.urlparse(value)
        host = (parsed.hostname or "").lower()
        if not any(host == h or host.endswith("." + h) for h in IMAGE_HOSTS):
            return
        if value not in self.current["photos"]:
            self.current["photos"].append(value)



BRAND_PATTERN = re.compile(
    r"(?i)\b(?:Mercedes[- ]?Benz|Rolls[- ]?Royce|Land Rover|Volkswagen|"
    r"Mitsubishi|Chevrolet|Hyundai|Porsche|Lexus|Toyota|Honda|Nissan|"
    r"Geely|Haval|Changan|Chery|Jetour|Mazda|Audi|BMW|Kia|KIA|"
    r"Volvo|Ford|Skoda|Subaru|Infiniti|Renault|Peugeot|Opel|Mini|"
    r"Zeekr|Voyah|Lixiang|Li Auto|BYD|Tank|Genesis|Dodge|Suzuki|"
    r"Great Wall|GAC|Omoda|Exeed|Jaecoo|Hongqi|УАЗ|Лада|Lada)\b")
SOLD_PATTERN = re.compile(
    r"(?:#продано|#продан|(?:^|[\s.,!?])продан[аоы]?(?:$|[\s.,!?])|"
    r"снят[аоы]?\s+с\s+продажи|#снято|под\s+задатком|под\s+бронью)", re.I | re.M)
HEADER_STOCK = re.compile(
    r"(?i)(?:в\s+наличии\b|из\s+наличия\b|уже\s+в\s+Белгороде\b|"
    r"автомобил[ьи]\s+в\s+наличии\b|#вналичии\b)")
SPECIFIC_ORDER = re.compile(
    r"(?i)(?:автомобиль\s+под\s+заказ\b|#подзаказ\b|#под_заказ\b|"
    r"под\s+заказ\s*[!✅])")
PREFIX_FOR_SALE = re.compile(r"(?i)на\s+продажу\s+из\s+.+?поступает\s*:?")
SALE_INTENT = re.compile(
    r"(?i)(?:на\s+продажу\b|стоимость\b|цен[аыу]\s*[:：]|"
    r"под\s+ключ\b|для\s+заказа\b|для\s+дополнительной\s+информации\b|"
    r"рассмотрю\s+обмен\b|#вналичии\b|#подзаказ\b)")
DELIVERY_OR_SHOWCASE = re.compile(
    r"(?i)(?:\bпоздравляю\b|\bвыдал\b|(?:был|была)\s+доставлен[ао]?\s+"
    r"(?:для\s+)?клиент[ауе]|\bзабронировал[иа]?\b|"
    r"осмотрели\s+.+?\s+для\s+клиента|\bуже\s+у\s+клиента\b)")


def extract_title(lines: list[str]) -> str | None:
    """Require a recognizable automotive brand near the opening, not in promo footer."""
    for line in lines[:11]:
        line = re.sub(r"^[^A-Za-zА-Яа-яЁё]+", "", line).strip()
        match = BRAND_PATTERN.search(line)
        if not match:
            continue
        lead = line[:match.start()].strip().lower()
        # Do not extract car titles from long promotional sentences or delivery reports.
        if len(lead) > 35 or re.search(r"(?:партия|владельц|клиент|поздрав)", lead, re.I):
            continue
        if lead and not (
            re.search(r"^(?:на\s+продажу\b|в\s+наличии\b|новая\b|новый\b|"
                      r"обновленн(?:ая|ый)\b|обновлённ(?:ая|ый)\b|"
                      r"продам\b|продаётся\b|продается\b)", lead, re.I)
        ):
            continue
        candidate = line[match.start():]
        # Stop after the model designation, before pricing, prose and specifications.
        candidate = re.split(r"\s*[—–•⚡✅🔥🔑]\s*|[!;]|[,:]\s*(?:\d|\w{5,})", candidate, maxsplit=1)[0]
        candidate = re.split(
            r"\s+(?:в\s+наличии\b|уже\s+в\b|год\b|пробег\b|"
            r"под\s+ключ\b|новый\s+гибрид\b|абсолютно\s+новый\b|"
            r"топ\s+продаж\b|за\s+всего\b|стоимость\b)",
            candidate, maxsplit=1, flags=re.I)[0]
        candidate = re.sub(r"\s+", " ", candidate).strip(" .:-\t")
        # A model is mandatory; a bare brand is not an individual car offer.
        brand_match = BRAND_PATTERN.match(candidate)
        if brand_match and len(candidate[brand_match.end():].strip(" -")) >= 1 and len(candidate) <= 75:
            return candidate
    return None


def extract_price(lines: list[str]) -> int | None:
    for line in lines:
        if "₽" not in line and not re.search(r"руб", line, re.I):
            continue
        if re.search(r"(?:доп(?:ы|олнительные)|опции|подар[окка])\s+(?:на|стоимостью)\s*[\d .,]+(?:₽|руб)", line, re.I):
            continue  # Price of accessories is NOT the car's sale price.
        # A first-line model offer can state the price directly, while other
        # lines must specifically describe the vehicle's sale price.
        if not re.search(r"(?:стоимость|цен[аыу]|под\s+ключ|всего\s+[\d .,]+(?:₽|руб))", line, re.I):
            continue
        m = PRICE_VALUE.search(line)
        if not m:
            continue
        digits = re.sub(r"\D", "", m.group(1))
        if digits:
            price = int(digits)
            if 200000 <= price <= 100000000:
                return price
    return None


def extract_year(lines: list[str]) -> int | None:
    for line in lines:
        if re.search(r"(?<!\d)(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}\s*\(?модельный\s+ряд", line, re.I):
            continue  # Model-year range does not certify the actual production year.
        match = YEAR_PATTERN.search(line)
        if match:
            return int(match.group(1))
        if re.search(r"(?:год\s+и\s+пробег|главное\s+об\s+авто|год\s+выпуска)", line, re.I):
            m = re.search(r"(?<!\d)((?:19|20)\d{2})\s*(?:г(?:\.|\b)|год\b)", line, re.I)
            if m:
                return int(m.group(1))
    # Do not infer a production year from a model range or a sales headline.
    return None


def build_car(message: dict, today: dt.date) -> dict | None:
    match = POST_PATTERN.fullmatch(message.get("post", ""))
    if not match:
        return None
    content = (message.get("text") or "").replace("\xa0", " ").strip()
    if not content or SOLD_PATTERN.search(content):
        return None
    lines = [re.sub(r"\s+", " ", line).strip(" \t\u200b") for line in content.splitlines()]
    lines = [line for line in lines if line]
    title = extract_title(lines)
    if not title:
        return None

    # Channel footer regularly says "Большой выбор автомобилей в наличии и
    # под заказ". This is an advertisement for the dealer, NOT a car status.
    head = "\n".join(lines[:4])
    explicit_stock = bool(HEADER_STOCK.search(head) or re.search(r"\bавтомобиль\s+в\s+наличии\b", content, re.I))
    explicit_order = bool(SPECIFIC_ORDER.search(content))
    price = extract_price(lines)
    year = extract_year(lines)

    # A model mentioned in an editorial video is not automatically for sale.
    # An explicit car-specific offer, stock/order statement, or a supported
    # sale price combined with a CTA is needed.
    intent = explicit_stock or explicit_order or bool(
        SALE_INTENT.search(head) or
        (price is not None and SALE_INTENT.search(content))
    )
    if not intent:
        return None
    if DELIVERY_OR_SHOWCASE.search(head) and not explicit_stock and not explicit_order:
        return None

    date_value = message.get("date") or ""
    if not date_value:
        return None
    try:
        posted = dt.datetime.fromisoformat(date_value.replace("Z", "+00:00")).date()
    except ValueError:
        return None
    age = (today - posted).days
    if age < -1 or age >= MAX_AGE_DAYS:
        return None

    brand_match = BRAND_PATTERN.match(title)
    if not brand_match:
        return None
    make = brand_match.group(0)
    if make.lower().replace(" ", "-") in ("mercedes-benz", "mercedesbenz"):
        make = "Mercedes-Benz"
    elif make.upper() == "BMW":
        make = "BMW"
    elif make.lower() == "kia":
        make = "Kia"
    elif make.lower() == "уаз":
        make = "УАЗ"
    else:
        make = make[0].upper() + make[1:].lower()
    model = title[brand_match.end():].strip(" -")
    if year and re.search(rf"\s{year}$", model):
        model = re.sub(rf"\s{year}$", "", model).strip()
        title = title[:brand_match.end()] + " " + model
    if not model:
        return None

    engine_match = re.search(
        r"двигатель\s*[:：]?\s*(?:(?:дизель|бензин|гибрид|бензиновый)\s*)?(\d[.,]\d)", content, re.I)
    power_match = re.search(r"\(?\s*(\d{2,4})\s*л\.?\s*с\.?\s*\)?", content, re.I)
    transmission_match = re.search(r"(?:коробка|КПП)\s*[:：]?\s*(автомат|механика|вариатор|робот)", content, re.I)
    drive_match = re.search(r"привод\s*[:：]?\s*(передний|задний|полный)", content, re.I)
    mileage_match = re.search(r"(?im)(?:^|[•◾✅\n])\s*пробег\s*[:：-]?\s*([\d .]+)\s*(?:км)?", content)
    mileage = int(re.sub(r"\D", "", mileage_match.group(1))) if mileage_match else None
    if mileage is not None and not (0 <= mileage <= 1000000):
        mileage = None
    outside = bool(re.search(r"(?:из\s+Китая|в\s+Китае|в\s+Бишкеке|из\s+Кореи|в\s+Корее|из\s+Европы)", head, re.I))
    arrival = bool(re.search(r"стоимость\s+под\s*🔑\s+до\s+Белгорода", content, re.I))

    if explicit_order:
        status = "order"
        availability_label = "Под заказ"
    elif explicit_stock and age < 15:
        status = "stock"
        availability_label = "В наличии за рубежом (по посту)" if outside else "В наличии (по посту)"
    else:
        # Older stock declarations and unspecified offers must not be presented
        # as definitely available in Belgorod today.
        status = "offer"
        availability_label = "Наличие уточняется"

    price_note = "Цена не указана в публикации — уточняйте перед заказом." if price is None else (
        "Цена по публикации" + (" под ключ до Белгорода" if arrival else "") +
        ". Подтвердите стоимость и наличие перед оплатой."
    )
    return {
        "sourceId": message["post"],
        "sourceUrl": f"https://t.me/{CHANNEL}/{match.group(1)}",
        "source": "telegram",
        "postedAt": posted.isoformat(),
        "title": title,
        "make": make,
        "model": model,
        "year": year,
        "mileageKm": mileage,
        "priceRub": price,
        "priceNote": price_note,
        "availabilityLabel": availability_label,
        "engine": engine_match.group(1).replace(",", ".") if engine_match else "",
        "power": f"{power_match.group(1)} л.с." if power_match else "",
        "transmission": transmission_match.group(1).capitalize() if transmission_match else "",
        "drive": drive_match.group(1).capitalize() if drive_match else "",
        "images": (message.get("photos") or [])[:6],
        "imageAlt": f"{title}, фото из публикации Telegram",
        "active": True,
        "status": status,
    }


def fetch_page(url: str) -> str:
    req = urllib.request.Request(url, headers={
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "ru,en;q=0.8",
    })
    with urllib.request.urlopen(req, timeout=22) as response:
        if response.status != 200:
            raise RuntimeError(f"Telegram page returned HTTP {response.status}")
        body = response.read(4_000_000)
    if len(body) < 1000:
        raise RuntimeError("Telegram HTML unexpectedly small")
    return body.decode("utf-8", errors="replace")


def get_messages() -> list[dict]:
    seen: set[str] = set()
    posts: list[dict] = []
    before: int | None = None
    for page_index in range(MAX_PAGES):
        url = BASE + (f"?before={before}" if before else "")
        parser = PublicChannelParser()
        parser.feed(fetch_page(url))
        parsed = parser.messages
        if not parsed:
            if page_index == 0:
                raise RuntimeError("No verifiable Telegram post IDs; preserving existing feed")
            break
        for message in parsed:
            if message["post"] not in seen:
                posts.append(message)
                seen.add(message["post"])
        ids = sorted(int(m["post"].split("/")[1]) for m in parsed)
        if not ids:
            break
        next_before = ids[0]
        if before is not None and next_before >= before:
            break
        before = next_before
    return posts


def merge_existing(existing: list[dict], fetched: list[dict], today: dt.date) -> list[dict]:
    """Retain posts omitted from a sliding HTML window, but not stale items or edited removals."""
    observed = {m["post"] for m in fetched}
    merged: dict[str, dict] = {}
    for car in existing:
        if not isinstance(car, dict) or car.get("source") != "telegram":
            continue
        source_id = car.get("sourceId", "")
        if not POST_PATTERN.fullmatch(source_id) or source_id in observed:
            continue
        try:
            age = (today - dt.date.fromisoformat(car["postedAt"])).days
        except (ValueError, KeyError, TypeError):
            continue
        if 0 <= age < MAX_AGE_DAYS:
            merged[source_id] = car
    for message in fetched:
        car = build_car(message, today)
        if car:
            merged[car["sourceId"]] = car
    ordered = sorted(merged.values(), key=lambda c: (c["postedAt"], int(c["sourceId"].split("/")[1])), reverse=True)
    # Reposting the same vehicle with a changed price should not produce two
    # cards. When mileage is known, it is part of the stable vehicle identity.
    def key(car: dict) -> tuple:
        base = (re.sub(r"[-\s]", "", str(car.get("make", "")).casefold()), str(car.get("model", "")).casefold(), car.get("year"))
        mileage = car.get("mileageKm")
        return base + (("mileage", mileage) if mileage is not None else ("price", car.get("priceRub")),)

    sold: dict[tuple, dt.date] = {}
    for message in fetched:
        caption = message.get("text", "") or ""
        if not SOLD_PATTERN.search(caption):
            continue
        lines = [re.sub(r"\s+", " ", line).strip() for line in caption.splitlines() if line.strip()]
        title = extract_title(lines)
        if not title:
            continue
        brand_match = BRAND_PATTERN.match(title)
        if not brand_match:
            continue
        normalized_make = re.sub(r"[-\s]", "", brand_match.group(0).casefold())
        model = title[brand_match.end():].strip(" -")
        year = extract_year(lines)
        mileage_match = re.search(r"(?im)(?:^|[•◾✅\n])\s*пробег\s*[:：-]?\s*([\d .]+)\s*(?:км)?", caption)
        mileage = int(re.sub(r"\D", "", mileage_match.group(1))) if mileage_match else None
        price = extract_price(lines)
        fp = (normalized_make, model.casefold(), year)
        fp += (("mileage", mileage) if mileage is not None else ("price", price),)
        try:
            sold_date = dt.datetime.fromisoformat(message["date"].replace("Z", "+00:00")).date()
        except (ValueError, KeyError):
            continue
        sold[fp] = max(sold_date, sold.get(fp, sold_date))

    cars: list[dict] = []
    observed_keys: set[tuple] = set()
    for car in ordered:
        fingerprint = key(car)
        if fingerprint in observed_keys:
            continue
        if fingerprint in sold and sold[fingerprint] >= dt.date.fromisoformat(car["postedAt"]):
            continue
        observed_keys.add(fingerprint)
        cars.append(car)
        if len(cars) >= MAX_ITEMS:
            break
    # Telegram may repeat one unrelated preview thumbnail on multiple posts.
    # Shared external photo URLs are ambiguous; never present them as a car's photo.
    photo_counts = Counter(url for c in cars for url in (c.get("images") or []) if url.startswith("https://"))
    for car in cars:
        car["images"] = [
            url for url in (car.get("images") or [])
            if not url.startswith("https://") or photo_counts[url] == 1
        ]
    return cars


def cache_images(rows: list[dict]) -> None:
    """Persist up to 3 Telegram JPEG thumbnails locally so expiring CDN links do not break cards.

    No remote/other-host content is accepted; each download is size and format checked.
    A media error degrades to the original public URL, never invents a picture.
    """
    IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    in_use: set[str] = set()
    for car in rows:
        source_id = car.get("sourceId", "")
        if not POST_PATTERN.fullmatch(source_id):
            continue
        post_id = source_id.split("/")[1]
        images: list[str] = []
        for i, url in enumerate((car.get("images") or [])[:MAX_PHOTOS]):
            if url.startswith("/images/telegram/"):
                if Path(url.lstrip("/")).exists():
                    images.append(url)
                    in_use.add(url)
                continue
            parsed = urllib.parse.urlparse(url)
            host = (parsed.hostname or "").lower()
            if parsed.scheme != "https" or not any(host == h or host.endswith("." + h) for h in IMAGE_HOSTS):
                continue
            digest = hashlib.sha256(url.encode("utf-8")).hexdigest()[:12]
            name = f"{post_id}-{i}-{digest}.jpg"
            destination = IMAGE_DIR / name
            if destination.is_file() and destination.stat().st_size > 1000:
                pass
            else:
                try:
                    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "image/jpeg"})
                    with urllib.request.urlopen(req, timeout=16) as response:
                        mime = (response.headers.get("Content-Type") or "").lower().split(";")[0]
                        raw = response.read(MAX_IMAGE_BYTES + 1)
                    if mime not in ("image/jpeg", "image/jpg") or len(raw) > MAX_IMAGE_BYTES or len(raw) < 1000:
                        raise ValueError(f"Unexpected image size/type: {mime}/{len(raw)}")
                    if not raw.startswith(b"\xff\xd8\xff"):
                        raise ValueError("Invalid JPEG image content")
                    destination.write_bytes(raw)
                except (OSError, ValueError) as exc:
                    print(f"Photo {post_id}/{i} unavailable; using public URL as fallback: {exc}")
                    images.append(url)
                    continue
            local = "/" + destination.as_posix()
            images.append(local)
            in_use.add(local)
        car["images"] = images

    # Delete stale auto-imported pictures as listings expire or posts are marked sold.
    for file in IMAGE_DIR.iterdir():
        if file.is_file() and file.name != ".gitkeep" and "/" + file.as_posix() not in in_use:
            file.unlink()


def main() -> int:
    arg = argparse.ArgumentParser()
    arg.add_argument("--dry-run", action="store_true", help="check remote feed without updating JSON")
    arg.add_argument("--audit", action="store_true", help="diagnose titles, dates and status for fetched posts, no writes")
    args = arg.parse_args()
    today = dt.datetime.now(dt.timezone.utc).date()
    existing: list[dict] = []
    if OUT.is_file():
        saved = json.loads(OUT.read_text(encoding="utf-8"))
        if not isinstance(saved, list):
            raise RuntimeError("Existing Telegram feed must be a JSON array")
        existing = saved
    fetched = get_messages()
    if args.audit:
        print(f'AUDIT: {len(fetched)} public posts found')
        for m in fetched:
            short = ' '.join((m.get('text') or '').split())[:145]
            print(m['post'], m.get('date',''), repr(short))
        return 0
    rows = merge_existing(existing, fetched, today)
    if not args.dry_run:
        cache_images(rows)
    print(f"Telegram: {len(fetched)} source posts; {len(rows)} confirmed listing(s); {len(existing)} previous listing(s).")
    for row in rows:
        print(f"  {row['sourceId']}: {row['title']} {row['year']}, {row['priceRub']} RUB")
    if args.dry_run:
        return 0
    content = json.dumps(rows, ensure_ascii=False, indent=2) + "\n"
    if not OUT.exists() or OUT.read_text(encoding="utf-8") != content:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(content, encoding="utf-8")
        print("Updated", OUT)
    else:
        print("No changes to", OUT)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(f"SYNC FAILED (catalog not overwritten): {exc}", file=sys.stderr)
        sys.exit(1)
