#!/usr/bin/env python3
"""Refresh the homepage's no-JavaScript order examples from data/cars.json.

Run from any directory: python3 scripts/update-catalog-snapshot.py
Use --check to verify that the HTML matches the source data.
The live catalog still uses data/cars.json; the snapshot omits prices and stock.
"""
import argparse
import html
import json
import math
import re
from pathlib import Path
from urllib.parse import quote

MARKER = '   <!-- Static examples from data/cars.json: no quoted prices; JS replaces this view with the latest feed. -->'
SECTION_END = '   </section>\n'
SOURCE_RE = re.compile(r'https://t\.me/alex_topcars/\d+\Z')
CONTACT = 'https://t.me/+79192826666?text='
CHANNEL = 'https://t.me/alex_topcars'

def escape(value):
    return html.escape(str(value or ''), quote=True).replace('&#x27;', '&#39;')

def eligible(car):
    if not isinstance(car, dict) or car.get('active') is not True or car.get('status') != 'order' or not car.get('title'):
        return False
    price = car.get('priceRub')
    if price is None:
        return True
    try:
        number = float(price)
        return math.isfinite(number) and number > 0
    except (TypeError, ValueError):
        return False

def render_card(car):
    title = str(car['title'])
    slug = re.sub(r'[^a-z0-9]+', '-', title.lower()).strip('-')
    if not slug:
        raise ValueError(f'Unsupported catalog title for an anchor: {title}')
    caption = ' · '.join(str(s) for s in [car.get('year'), f"{car['engine']} л" if car.get('engine') else '', car.get('power')] if s) or 'Индивидуальный подбор'
    photos = car.get('images') or []
    gallery = ''
    if photos:
        src = photos[0]
        if not isinstance(src, str) or not src.startswith('/'):
            raise ValueError(f'Expected a repository-relative image for {title}')
        gallery = f'<img class="stock-car-main-image" src="{escape(src)}" alt="{escape(car.get("imageAlt") or title)}" width="400" height="275" loading="lazy" decoding="async">'
    badge = escape(car.get('countryBadge') or car.get('country') or '')
    badge = f'{badge} · Авто под заказ' if badge else 'Авто под заказ'
    msg = f'Здравствуйте! Интересует автомобиль {title}' + (f" {car['year']} г." if car.get('year') else '') + '. Рассчитайте, пожалуйста, точную стоимость и уточните сроки доставки.'
    contact = CONTACT + quote(msg, safe="!~*'()")
    source = car.get('sourceUrl')
    exact = isinstance(source, str) and SOURCE_RE.fullmatch(source)
    link = source if exact else CHANNEL
    label = 'Публикация в Telegram' if exact else 'Канал в Telegram'
    return (
        f'<article class="stock-car-card at-showcase-card" id="{escape(slug)}-card">'
        f'<div class="stock-car-gallery">{gallery}<span class="stock-car-badge">{badge}</span></div>'
        f'<div class="stock-car-body"><div class="stock-car-title-row"><div><h3 class="stock-car-title">{escape(title)}</h3>'
        f'<div class="stock-car-subtitle">{escape(caption)}</div></div></div>'
        '<div class="stock-car-price">Цена по запросу</div><p class="stock-car-price-terms">Пример подбора, не предложение в наличии. Итоговая стоимость уточняется.</p>'
        f'<div class="stock-car-actions"><a class="stock-car-contact" href="{escape(contact)}" target="_blank" rel="noopener noreferrer">Получить точный расчёт</a>'
        f'<a class="stock-car-telegram at-pilot-source" href="{escape(link)}" target="_blank" rel="noopener noreferrer">{label}</a></div></div></article>'
    )

def refresh(root):
    page = root / 'index.html'
    source = json.loads((root / 'data/cars.json').read_text(encoding='utf-8'))
    if not isinstance(source, list):
        raise ValueError('data/cars.json must be an array')
    cards = [render_card(car) for car in source if eligible(car)]
    ids = [re.search(r'id="([^"]+)"', card).group(1) for card in cards]
    if len(set(ids)) != len(ids):
        raise ValueError('Duplicate catalog card IDs')
    if not cards:
        raise ValueError('No active order examples; review the snapshot manually')
    existing = page.read_text(encoding='utf-8')
    if existing.count(MARKER) != 1:
        raise ValueError('Missing or ambiguous static catalog marker')
    begin = existing.index(MARKER)
    end = existing.index(SECTION_END, begin) + len(SECTION_END)
    snapshot = (MARKER + '\n'
        '   <section class="catalog-group catalog-group--abroad" id="catalog-group-abroad" aria-label="Примеры автомобилей под заказ" data-catalog-snapshot>\n'
        '    <div class="stock-grid catalog-group__grid">\n'
        + '\n'.join(cards) + '\n    </div>\n' + SECTION_END)
    return page, existing, existing[:begin] + snapshot + existing[end:]

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parent.parent)
    args = parser.parse_args()
    page, previous, updated = refresh(args.root)
    if args.check:
        if previous != updated:
            raise SystemExit('Snapshot is outdated; run without --check.')
        print('Catalog snapshot is synchronized.')
    elif previous != updated:
        page.write_text(updated, encoding='utf-8')
        print('Catalog snapshot refreshed.')
    else:
        print('Catalog snapshot already synchronized.')

if __name__ == '__main__':
    main()
