"""Replay representative V3 cases against a fresh demo HTTP process."""
import json
import subprocess
import sys
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen


def ref(kind, id):
    return {'kind': kind, 'id': id}


def request(base, path, body=None, expected=200):
    encoded = None if body is None else json.dumps(body).encode()
    req = Request(base+path, data=encoded, headers={'Content-Type': 'application/json'})
    try:
        response = urlopen(req, timeout=10)
    except HTTPError as error:
        response = error
    with response:
        payload = json.load(response)
        assert response.status == expected, (path, response.status, payload)
    return payload


def check(base):
    def get(path, body=None, expected=200):
        return request(base, path, body, expected)

    pax = dict(adults=2, children=0, infantsOnLap=0, infantsInSeat=0)
    flexible = dict(origin=ref('airport', 'PVG'), travellers=pax, cabin='economy',
                    dates={'mode': 'flexible'}, pageSize=50)
    cards = get('/explore/search', flexible)['items']
    assert len(cards) > 1 and len({x['destinationId'] for x in cards}) == len(cards)
    assert all(x['place']['id'] == x['destinationId'] for x in cards)
    print('PASS Shanghai Explore search and unique map identities')

    nonstop = dict(flexible, filters={'maxStops': 0})
    n_cards = get('/explore/search', nonstop)['items']
    assert n_cards and all(x['stops'] == 0 for x in n_cards)
    card = next(x for x in n_cards if x['destinationId'] == 'hong-kong')
    route = '/explore/destinations/hong-kong/detail'
    detail = get(route, nonstop)
    assert detail['item'] == card
    top = detail['flightOffers'][0]
    assert top['id'] == card['bestOfferId'] and top['totalPrice'] == card['minPrice']
    for offer in detail['flightOffers']:
        assert [leg['segments'][0]['departAt'][:10] for leg in offer['legs']] == [card['departDate'], card['returnDate']]
        assert all(leg['stops'] == 0 for leg in offer['legs'])
    assert top == get('/flights/offers/'+top['id'])
    print('PASS filtered Explore card, detail, same dates and shared quotation')

    leg_queries = [
        dict(origin=leg['segments'][0]['origin'], destination=leg['segments'][-1]['destination'],
             departDate=leg['segments'][0]['departAt'][:10]) for leg in top['legs']]
    query = dict(tripType='round_trip', legs=leg_queries, travellers=pax, cabin='economy', filters={'maxStops': 0})
    flights = get('/flights/search', query)
    assert flights['minPrice'] == card['minPrice']
    calendar = get('/flights/date-prices', dict(search=query, departFrom=card['departDate'], departTo=card['departDate'],
                   returnFrom=card['returnDate'], returnTo=card['returnDate']))
    assert calendar['points'] == [dict(departDate=card['departDate'], returnDate=card['returnDate'], minPrice=card['minPrice'])]
    print('PASS flight search and same-quote date matrix')

    for currency, factor in [('CNY', Decimal('7.20')), ('TWD', Decimal('32.00'))]:
        converted = get('/flights/offers/'+top['id']+'?currency='+currency)
        expected = int((Decimal(top['totalPrice']['amountMinor'])*factor).quantize(Decimal(1), rounding=ROUND_HALF_UP))
        expected_money = dict(amountMinor=expected, currency=currency)
        snapshot = get(route, dict(nonstop, currency=currency))
        assert converted['totalPrice'] == snapshot['item']['minPrice'] == expected_money
        result = get('/flights/search', dict(query, currency=currency, filters={'maxStops': 0, 'maxPrice': expected_money}))
        assert result['minPrice'] == expected_money
        fail = get('/flights/search', dict(query, currency=currency, filters={'maxPrice': card['minPrice']}), 400)
        assert fail['error']['field'] == 'filters.maxPrice'
    print('PASS CNY/TWD rounding and same-currency budget validation')

    for origin in ('HKG', 'SZX', 'CAN', 'SHA'):
        assert get('/explore/search', dict(flexible, origin=ref('airport', origin)))['items']
    from_shenzhen = dict(flexible, origin=ref('airport', 'SZX'), destination=ref('city', 'tokyo'))
    assert [x['destinationId'] for x in get('/explore/search', from_shenzhen)['items']] == ['tokyo']
    empty = dict(nonstop, bounds={'south': -1, 'west': -1, 'north': 1, 'east': 1})
    assert get('/explore/search', empty)['total'] == 0
    assert get(route, empty, 409)['error']['code'] == 'SELECTION_STALE'
    print('PASS five origins, city expansion, map bounds and stale selection')

    for kind in ('hotel', 'rental'):
        stay = next(i for i in detail['stays'] if i['kind'] == kind)
        sq = dict(kind=kind, cityId=card['destinationId'], checkIn=card['departDate'],
                  checkOut=card['returnDate'], adults=2, children=0)
        path = '/stays/'+stay['id']
        result = get(path+'/detail', sq)
        assert result['item'] == stay and result['rates'][0]['nightlyPrice'] == stay['nightlyPrice']
        assert stay in get('/stays/search', sq)['items']
        assert get(path+'/reviews')['items'] == []
        later = get(path+'/detail', dict(sq, checkIn='2028-01-01', checkOut='2028-01-08'))
        assert later['rates'] == [] and later['item']['nightlyPrice'] is None
        assert get('/stays/search', dict(sq, filters=dict(minNightlyPrice=stay['nightlyPrice'])))['items'][0]['nightlyPrice']
    print('PASS hotel and rental ID, rate, date and nullable price')

    first = get('/places?q=hkg')['items'][0]
    assert first['airportCode'] == 'HKG' and {'location', 'timezone', 'cityId'} <= first.keys()
    assert get('/flight-recommendations?originId=PVG')['items']
    assert all(get('/filters/'+scope)['groups'] for scope in ('flights','explore','hotels','rentals'))
    print('PASS place lookup, recommendations and filter codes')


if __name__ == '__main__':
    server = Path(__file__).with_name('api_v1.py')
    with subprocess.Popen([sys.executable, str(server), '--port', '0'], stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL, text=True) as process:
        try:
            line = process.stdout.readline()
            assert 'HTTP listening on ' in line, line
            check(line.strip().split('HTTP listening on ',1)[1])
        finally:
            process.terminate()
