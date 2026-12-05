import json

PAX_KEYS=('adults','children','infantsInSeat','infantsOnLap')

def dump(data):
    return json.dumps(data,separators=(',',':'),ensure_ascii=False)

def ref(kind, id):
    return {'kind':kind,'id':id}

def money(amount, currency='USD'):
    return {'amountMinor':int(amount),'currency':currency}

def write_offer(db,profile,trip,cabin,pax,offer,provenance):
    legs=offer['legs']
    head=legs[0]['segments'][0]
    tail=legs[0]['segments'][-1]
    last=legs[-1]['segments'][0]
    m=offer['totalPrice']
    db.execute('INSERT INTO v1_offers VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(
        profile,offer['id'],trip,cabin,*(pax[k] for k in PAX_KEYS),head['origin']['id'],
        tail['destination']['id'],head['departAt'][:10],last['departAt'][:10],m['amountMinor'],m['currency'],dump(offer),provenance))
    for position,l in enumerate(legs):
        existing=db.execute('SELECT duration_minutes,stops FROM v1_legs WHERE profile=? AND id=?',(profile,l['id'])).fetchone()
        if existing is None:
            db.execute('INSERT INTO v1_legs VALUES(?,?,?,?)',(profile,l['id'],l['durationMinutes'],l['stops']))
            db.executemany('INSERT INTO v1_segments VALUES(?,?,?,?,?,?,?,?,?,?)',[
                (profile,s['id'],l['id'],i,s['origin']['id'],s['destination']['id'],s['departAt'],s['arriveAt'],
                 s['marketingAirlineCode'],s['flightNumber']) for i,s in enumerate(l['segments'])])
        else:
            assert tuple(existing)==(l['durationMinutes'],l['stops'])
            stored=[row[0] for row in db.execute('SELECT id FROM v1_segments WHERE profile=? AND leg_id=? ORDER BY position',(profile,l['id']))]
            assert stored==[s['id'] for s in l['segments']]
        db.execute('INSERT INTO v1_offer_legs VALUES(?,?,?,?)',(profile,offer['id'],position,l['id']))
