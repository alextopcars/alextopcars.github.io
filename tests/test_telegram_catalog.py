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

    def test_stock_labels_do_not_include_post_suffix(self):
        local = sync.build_car(message(110, MONZA.replace("из Китая", "из наличия")), TODAY)
        foreign = sync.build_car(message(111, MONZA), TODAY)
        self.assertEqual(local["availabilityLabel"], "В наличии")
        self.assertEqual(foreign["availabilityLabel"], "В наличии за рубежом")
        self.assertNotIn("(по посту)", local["availabilityLabel"] + foreign["availabilityLabel"])

    def test_extract_real_audi_caption(self):
        car=sync.build_car(message(104,AUDI),TODAY)
        self.assertEqual(car["title"],"Audi Q3 35TFCI")
        self.assertEqual(car["priceRub"],2300000)
        self.assertEqual(car["year"],2020)

    def test_order_and_price_on_request(self):
        order=sync.build_car(message(11,ORDER_ONLY),TODAY)
        self.assertIsNotNone(order)
        self.assertEqual(order["status"],"order")
        self.assertIsNone(order["priceRub"])
        self.assertEqual(order["title"],"Geely Galaxy M9")
        no_price=sync.build_car(message(12,MONZA.replace("1.500.000₽","по запросу")),TODAY)
        self.assertIsNotNone(no_price)
        self.assertEqual(no_price["status"],"stock")
        self.assertIsNone(no_price["priceRub"])

    def test_no_general_marketing_or_negative_status(self):
        self.assertIsNone(sync.build_car(message(14,"Как устроен подбор автомобилей в Корее?"),TODAY))
        self.assertIsNone(sync.build_car(message(16,MONZA+"\n#продано"),TODAY))
        self.assertEqual(sync.build_car(message(17,MONZA+" Автомобиль под заказ!"),TODAY)["status"],"order")
        self.assertEqual(sync.build_car(message(18,MONZA.replace("Автомобиль в наличии полностью проверен", "Автомобиль в продаже")),TODAY)["status"],"offer")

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
        self.assertEqual(sync.build_car(parser.messages[1],TODAY)["status"],"order")

    def test_actual_channel_geely_m7_without_year(self):
        raw="""Geely Galaxy M7 — абсолютно новый гибрид в наличии в Белгороде !
Современный кроссовер, который сочетает преимущества электромобиля.
✅Запас хода на электричестве— 220 км
✅Стоимость 3.550.000₽
Документы к постановке на учет готовы!
✅Рассмотрю обмен на ваш автомобиль."""
        car=sync.build_car(message(448,raw),TODAY)
        self.assertIsNotNone(car)
        self.assertEqual(car["title"],"Geely Galaxy M7")
        self.assertEqual(car["priceRub"],3550000)
        self.assertEqual(car["status"],"stock")
        self.assertIsNone(car["year"])

    def test_actual_channel_gle_coupe_price_in_headline(self):
        raw="""Mercedes Benz GLE Coupe — 13.000.000 ₽ под ключ! 🔑
Главное об авто:
⚡ Год и пробег: 2025 г. /3.000км
⚡ Двигатель: 3.0л дизель (370 л.с.)
Никаких скрытых доплат: доставка, таможня, СБКТС и УТИЛЬСБОР включены.
📲 Запросить фото/видеообзор"""
        car=sync.build_car(message(439,raw),TODAY)
        self.assertIsNotNone(car)
        self.assertEqual(car["status"],"offer")
        self.assertEqual(car["priceRub"],13000000)
        self.assertEqual(car["year"],2025)
        self.assertEqual(car["make"],"Mercedes-Benz")

    def test_actual_channel_sale_from_stock_and_stale_status(self):
        raw="""На продажу из наличия поступает:
Volkswagen Tiguan
•год производства: 2012г
•пробег: 177.000км
•двигатель: дизель 2.0(170л.с)
•коробка: автомат
Стоимость : 1.450.000₽
Большой выбор автомобилей в наличии и под заказ."""
        recent=sync.build_car(message(393,raw),TODAY)
        self.assertEqual(recent["priceRub"],1450000)
        self.assertEqual(recent["status"],"stock")
        old=sync.build_car(message(393,raw,"2026-10-28T15:00:00+00:00"),TODAY)
        self.assertEqual(old["status"],"offer")
        self.assertEqual(old["availabilityLabel"],"Наличие уточняется")

    def test_accessory_price_is_not_vehicle_price(self):
        raw="""🔷Mercedes-benz E-KLASSE 4MATIC
•2024г
✅Максимальная комплектация+допы на 500.000₽
•весь кузов оклеен в матовую защитную пленку
📩Подробности в личные сообщения"""
        self.assertIsNone(sync.build_car(message(407,raw),TODAY))
        self.assertIsNone(sync.extract_price(raw.splitlines()))

    def test_no_editorial_or_delivered_cars(self):
        self.assertIsNone(sync.build_car(message(200,"Этот Kia Seltos был доставлен из Китая для моего клиента под ключ! Поздравляю с покупкой.",DATE),TODAY))
        self.assertIsNone(sync.build_car(message(201,"Вчера осмотрели Camry 85 для клиента, сегодня будем бронировать.",DATE),TODAY))

    def test_brand_and_title_without_price_in_real_publication(self):
        raw="""ОБНОВЛЕННАЯ TOYOTA CAMRY 85
УЖЕ В БЕЛГОРОДЕ!
•год производства 2026-2027(модельный ряд)
✅Стоимость авто по запросу!
Для дополнительной информации пишите/звоните."""
        car=sync.build_car(message(408,raw),TODAY)
        self.assertIsNotNone(car)
        self.assertEqual(car["title"],"TOYOTA CAMRY 85")
        self.assertIsNone(car["priceRub"])
        self.assertIn(car["status"],("offer","stock"))

    def test_inline_telegram_media_caption_mileage(self):
        inline=("На продажу из наличия поступает: AUDI A6 "
                "•год производства: 2021г •пробег: 58.000км "
                "•двигатель: 2.0(252л.с) •коробка: автомат "
                "Стоимость: 4.450.000₽")
        car=sync.build_car(message(418,inline),TODAY)
        self.assertIsNotNone(car)
        self.assertEqual(car["mileageKm"],58000)
        self.assertEqual(car["title"],"AUDI A6")

    def test_repost_is_one_vehicle_even_if_price_changes(self):
        raw=MONZA.replace("•пробег: 19.000км", "•пробег: 19.000км")
        one=message(180,raw,"2026-11-18T10:00:00+00:00")
        two=message(190,raw.replace("1.500.000₽","1.450.000₽"),DATE)
        cars=sync.merge_existing([],[one,two],TODAY)
        self.assertEqual(len(cars),1)
        self.assertEqual(cars[0]["priceRub"],1450000)
        self.assertEqual(cars[0]["mileageKm"],19000)

    def test_explicit_sold_repost_removes_old_same_vehicle(self):
        old=message(180,MONZA,"2026-11-18T10:00:00+00:00")
        sold=message(191,MONZA+"\n#продано",DATE)
        cars=sync.merge_existing([],[old,sold],TODAY)
        self.assertEqual(cars,[])

    def test_marketing_batch_and_delivered_car_not_sale_listing(self):
        caption=("Новая партия авто уже в Белгороде! Автомобили в наличии "
                 "— выбирай свой и забирай без ожидания поставки. "
                 "Audi Q3 новому счастливому владельцу")
        self.assertIsNone(sync.build_car(message(267,caption),TODAY))
        self.assertIsNone(sync.extract_year(["год производства 2026-2027(модельный ряд)"]))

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
        self.assertEqual(len(sync.merge_existing([prev],[],TODAY+dt.timedelta(days=33))),0)

if __name__=="__main__":
    unittest.main(verbosity=2)
