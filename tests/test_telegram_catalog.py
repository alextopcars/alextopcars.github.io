#!/usr/bin/env python3
"""Offline regression tests. No network, tokens, credentials or paid services."""
import datetime as dt
import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import sync_telegram_catalog as sync

TODAY = dt.date(2026, 11, 28)
DATE = "2026-11-26T08:45:42+00:00"

MONZA = """На продажу из Китая поступает:
Chevrolet Monza
•год производства: 2023г
•пробег: 19.000км
•двигатель: 1.5(108л.с)
•привод: передний
•коробка: автомат
Стоимость под 🔑 до Белгорода: 1.500.000₽
Автомобиль в наличии полностью проверен и готов к отправке.
Большой выбор автомобилей в наличии и под заказ: Корея Китай Европа
Также возможен: Trade-In / Кредит
"""
AUDI = """На продажу из Китая поступает:
Audi Q3 35TFCI
•год производства: 2020г
•пробег: 68.000км
•двигатель: 1.4(150л.с)
•привод: передний
•коробка: автомат
Стоимость под 🔑: 2.300.000₽
Автомобиль в наличии полностью проверен и готов к отправке.
"""
ORDER_ONLY = """В наличии в Бишкеке Geely Galaxy M9🔥
Осмотрен и готов к отправке!
Характеристики:
✅год выпуска 2025
✅пробег 10км(новый)
✅двигатель 1.5hyb (870л.с)
Автомобиль под заказ!
Дополнительные фото/видео и стоимость по запросу.
"""

def message(number, text=MONZA, date=DATE):
    return {"post":f"alex_topcars/{number}","text":text,"date":date,"photos":["https://cdn4.telesco.pe/file/testphoto"]}


class TelegramCatalogTests(unittest.TestCase):
    def test_extract_real_chevrolet_caption(self):
        car=sync.build_car(message(100),TODAY)
        self.assertIsNotNone(car)
        self.assertEqual(car["title"],"Chevrolet Monza")
        self.assertEqual(car["priceRub"],1500000)
        self.assertEqual(car["year"],2023)
        self.assertEqual(car["engine"],"1.5")
        self.assertEqual(car["power"],"108 л.с.")
        self.assertEqual(car["drive"],"Передний")
        self.assertEqual(car["sourceUrl"],"https://t.me/alex_topcars/100")
        self.assertIn("за рубежом",car["availabilityLabel"])
        self.assertTrue(car["images"])

    def test_extract_real_audi_caption(self):
        car=sync.build_car(message(104,AUDI),TODAY)
        self.assertEqual(car["title"],"Audi Q3 35TFCI")
        self.assertEqual(car["priceRub"],2300000)
        self.assertEqual(car["year"],2020)

    def test_no_order_only_or_missing_price(self):
        self.assertIsNone(sync.build_car(message(11,ORDER_ONLY),TODAY))
        self.assertIsNone(sync.build_car(message(12,MONZA.replace("1.500.000₽","по запросу")),TODAY))

    def test_no_general_marketing_or_negative_status(self):
        self.assertIsNone(sync.build_car(message(14,"Как устроен подбор автомобилей в Корее?"),TODAY))
        self.assertIsNone(sync.build_car(message(16,MONZA+"\n#продано"),TODAY))
        self.assertIsNone(sync.build_car(message(17,MONZA+" Автомобиль под заказ!"),TODAY))
        self.assertIsNone(sync.build_car(message(18,MONZA.replace("Автомобиль в наличии полностью проверен", "Автомобиль в продаже")),TODAY))

    def test_age_and_invalid_messages(self):
        self.assertIsNone(sync.build_car(message(20,MONZA,"2026-09-25T10:00:00+00:00"),TODAY))
        self.assertIsNone(sync.build_car(message(20,MONZA,""),TODAY))
        self.assertIsNone(sync.build_car({"post":"other_channel/10","text":MONZA,"date":DATE},TODAY))

    def test_parser_realistic_public_markup(self):
        def card(number, caption, year="2026-11-26T08:45:42+00:00"):
            return f'''<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message js-widget_message" data-post="alex_topcars/{number}"><div class="tgme_widget_message_bubble"><div class="tgme_widget_message_text js-message_text">{caption}</div><a class="tgme_widget_message_photo_wrap" style="background-image:url('https://cdn4.telesco.pe/file/ABC');"></a><a class="tgme_widget_message_date"><time datetime="{year}">17:00</time></a></div></div></div>'''
        markup=card(21,MONZA.replace("\n","<br>"))+card(22,ORDER_ONLY.replace("\n","<br>"))
        parser=sync.PublicChannelParser()
        parser.feed(markup)
        self.assertEqual([x["post"] for x in parser.messages],["alex_topcars/21","alex_topcars/22"])
        self.assertIn("Chevrolet Monza",parser.messages[0]["text"])
        self.assertEqual(parser.messages[0]["photos"],["https://cdn4.telesco.pe/file/ABC"])
        self.assertEqual(parser.messages[0]["date"],DATE)
        self.assertIsNotNone(sync.build_car(parser.messages[0],TODAY))
        self.assertIsNone(sync.build_car(parser.messages[1],TODAY))

    def test_shared_unrelated_photo_is_removed(self):
        repeated="https://cdn4.telesco.pe/file/shared-preview"
        a=message(100,MONZA)
        a["photos"]=[repeated,"https://cdn4.telesco.pe/file/monza-real"]
        b=message(101,AUDI)
        b["photos"]=[repeated,"https://cdn4.telesco.pe/file/audi-real"]
        rows=sync.merge_existing([],[a,b],TODAY)
        self.assertEqual(len(rows),2)
        self.assertTrue(all(repeated not in car["images"] for car in rows))
        self.assertEqual({img for car in rows for img in car["images"]},
                         {"https://cdn4.telesco.pe/file/monza-real","https://cdn4.telesco.pe/file/audi-real"})

    def test_merge_dedupe_edits_and_age_expiry(self):
        old=sync.build_car(message(50),TODAY)
        latest=[message(50,MONZA+" #продано"),message(51,AUDI),message(51,AUDI)]
        updated=sync.merge_existing([old],latest,TODAY)
        self.assertEqual([x["sourceId"] for x in updated],["alex_topcars/51"])
        prev=sync.build_car(message(60,MONZA,"2026-11-01T10:00:00+00:00"),TODAY)
        self.assertEqual(len(sync.merge_existing([prev],[],TODAY)),1)
        self.assertEqual(len(sync.merge_existing([prev],[],TODAY+dt.timedelta(days=3))),0)

if __name__=="__main__":
    unittest.main(verbosity=2)
