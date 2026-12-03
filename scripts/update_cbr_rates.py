#!/usr/bin/env python3
"""Refresh the homepage's cached official daily exchange rates from Bank of Russia."""
from __future__ import annotations

import json
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo
import xml.etree.ElementTree as ET

SOURCE_URL = "https://www.cbr.ru/scripts/XML_daily.asp"
CURRENCIES = ("USD", "EUR", "CNY", "KRW")


def main() -> None:
    request = Request(
        SOURCE_URL,
        headers={"User-Agent": "ALEX.TOPCARS official daily currency-rate updater"},
    )
    with urlopen(request, timeout=25) as response:
        xml_bytes = response.read()

    root = ET.fromstring(xml_bytes)
    effective_date = datetime.strptime(root.attrib["Date"], "%d.%m.%Y").date()
    rates: dict[str, float] = {"RUB": 1.0}

    for code in CURRENCIES:
        node = root.find(f"./Valute[CharCode='{code}']")
        if node is None:
            raise RuntimeError(f"Bank of Russia did not return {code}")
        raw_rate = node.findtext("VunitRate")
        if not raw_rate:
            value = Decimal(node.findtext("Value", "0").replace(",", "."))
            nominal = Decimal(node.findtext("Nominal", "1").replace(",", "."))
            rate = value / nominal
        else:
            rate = Decimal(raw_rate.replace(",", "."))
        if rate <= 0:
            raise RuntimeError(f"Bank of Russia returned an invalid {code} rate")
        rates[code] = float(rate)

    payload = {
        "source": SOURCE_URL,
        "baseCurrency": "RUB",
        "date": effective_date.isoformat(),
        "fetchedAt": datetime.now(ZoneInfo("Europe/Moscow")).isoformat(timespec="minutes"),
        "rates": rates,
    }
    output = Path(__file__).resolve().parents[1] / "data" / "cbr-rates.json"
    output.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Saved official CBR rates for {effective_date.isoformat()}.")


if __name__ == "__main__":
    main()
