// Original vector illustrations embedded in SQLite so property images also work offline.
export function illustration(category, accent, label) {
  const scenes = {
    room: `<rect x="300" y="66" width="179" height="133" rx="5" fill="#39465b"/>
      <rect x="313" y="79" width="153" height="107" fill="url(#sky)"/><path d="M313 181l49-40 34 18 28-34 42 29v32H313z" fill="#537782"/>
      <path d="M390 79v107" stroke="#39465b" stroke-width="6"/><rect x="86" y="140" width="204" height="94" rx="14" fill="${accent}"/>
      <path d="M70 238q0-28 27-28h194q21 0 33 24l30 53H61z" fill="#f9f2dd"/>
      <path d="M68 247h268l18 40H61z" fill="#aac1b8"/><rect x="105" y="202" width="69" height="31" rx="9" fill="#fffcf2"/>
      <rect x="184" y="202" width="69" height="31" rx="9" fill="#fffcf2"/><rect x="371" y="236" width="65" height="49" fill="#a26e52"/>
      <path d="M386 230h38l-8-30h-22z" fill="#e8aa61"/>`,
    exterior: `<rect width="560" height="256" fill="url(#sky)"/><circle cx="445" cy="79" r="29" fill="#ffe3aa"/>
      <path d="M0 220l98-69 82 44 116-62 145 60 119-53v119H0z" fill="#819f9e"/><rect x="128" y="103" width="291" height="181" rx="4" fill="${accent}"/>
      <path d="M111 112h323l-35-23H147z" fill="#364858"/><path d="M152 128h241v102H152z" fill="#486378"/>
      <path d="M174 153h196m-196 40h196m-165-54v80m63-80v80m63-80v80" stroke="#b5d3d1" stroke-width="8"/>
      <rect x="228" y="238" width="87" height="47" fill="#ecd5a8"/><path d="M0 285h560" stroke="#9c8d7f" stroke-width="7"/>
      <path d="M93 278v-44m358 44v-33" stroke="#634e42" stroke-width="7"/>
      <circle cx="93" cy="229" r="23" fill="#4e735d"/><circle cx="451" cy="239" r="19" fill="#4e735d"/>`,
    living_area: `<rect x="60" y="66" width="160" height="122" rx="5" fill="#436075"/><rect x="69" y="75" width="142" height="104" fill="url(#sky)"/>
      <path d="M71 170l49-28 30 18 33-29 28 30v18H69z" fill="#749493"/><path d="M142 75v104" stroke="#436075" stroke-width="6"/>
      <rect x="242" y="141" width="214" height="111" rx="17" fill="${accent}"/><rect x="231" y="216" width="234" height="42" rx="10" fill="${accent}"/>
      <rect x="262" y="170" width="47" height="38" rx="9" fill="#e8aa61"/><rect x="384" y="171" width="44" height="38" rx="9" fill="#efe1bf"/>
      <ellipse cx="321" cy="293" rx="128" ry="24" fill="#d7b691"/><ellipse cx="305" cy="266" rx="70" ry="15" fill="#774f3e"/>
      <path d="M267 273l-8 30m88-30 8 30" stroke="#774f3e" stroke-width="6"/><circle cx="306" cy="263" r="10" fill="#e9d9bd"/>`,
    kitchen: `<rect x="65" y="77" width="154" height="98" rx="4" fill="#36566d"/><rect x="75" y="86" width="134" height="79" fill="url(#sky)"/>
      <path d="M143 86v79" stroke="#36566d" stroke-width="5"/><rect x="248" y="91" width="202" height="66" rx="5" fill="${accent}"/>
      <path d="M314 94v58m67-58v58" stroke="#eadac2" stroke-width="3"/><rect x="60" y="219" width="403" height="67" fill="${accent}"/>
      <path d="M60 219h403" stroke="#394c55" stroke-width="11"/><path d="M89 237h337m-252-5v47m99-47v47m95-47v47" stroke="#ecd9c2" stroke-width="4"/>
      <path d="M126 216v-24q0-15 17-15h7" fill="none" stroke="#546b73" stroke-width="7"/>
      <rect x="310" y="193" width="59" height="20" rx="5" fill="#3e5364"/><circle cx="325" cy="191" r="8" fill="#e5b872"/>`
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 340" width="560" height="340">
    <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#9dc4d3"/><stop offset="1" stop-color="#f3dfbb"/></linearGradient></defs>
    <rect width="560" height="340" fill="#eee2cc"/><path d="M0 248h560v92H0z" fill="#c69c75"/>
    ${scenes[category]}
    <rect x="19" y="304" width="243" height="24" rx="5" fill="#263a46"/>
    <text x="29" y="321" font-family="sans-serif" font-size="13" fill="#fff">SIMULATED · ${label}</text>
  </svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

const properties = [
  { city: 'tokyo', type: 'hotel', scene: 'Tokyo hotel', accent: '#667a8a', area: 'Shinjuku',
    description: 'A compact hotel room with a desk and a quiet seating area.',
    amenities: ['breakfast', 'accessible_elevator'], photos: ['room', 'exterior'], rates: [7800, 8900], nearby: 'Shinjuku neighborhood transit stop',
    reviews: [['comfort', 4.5, 'The desk had enough room for a laptop, and the room was quiet after midnight.'],
      ['transport', 4, 'We walked to the station with carry-on bags and found a café on the way.'],
      ['service', 5, 'The morning team held our mock luggage while we explored the neighborhood.']] },
  { city: 'tokyo', type: 'vacation_rental', scene: 'Tokyo apartment', accent: '#668377', area: 'Shinjuku residential area',
    description: 'A one-bedroom apartment with a full kitchen and a separate lounge.',
    amenities: ['washer', 'workspace'], photos: ['living_area', 'kitchen'], rates: [9700, 10800], nearby: 'Shinjuku neighborhood market',
    reviews: [['kitchen', 4.5, 'We cooked breakfast twice and found a saucepan and a rice cooker.'],
      ['comfort', 4, 'The living room worked well for two adults and a child. The bedroom was on the compact side.'],
      ['cleanliness', 5, 'The kitchen counters and bedding were clean at check-in.']] },
  { city: 'hong-kong', type: 'hotel', scene: 'Hong Kong hotel', accent: '#9c6752', area: 'Jordan',
    description: 'A compact city hotel with a desk, elevator and optional breakfast.',
    amenities: ['breakfast', 'accessible_elevator'], photos: ['room', 'exterior'], rates: [7200, 8500], nearby: 'Jordan neighborhood transit stop',
    reviews: [['transport', 5, 'The mock station walk was short and easy to follow with luggage.'],
      ['comfort', 4, 'The desk and reading light were useful, though the room felt small for three.'],
      ['service', 4.5, 'The demo front desk explained the two breakfast options clearly.']] },
  { city: 'hong-kong', type: 'vacation_rental', scene: 'Hong Kong apartment', accent: '#747d5c', area: 'Kowloon residential area',
    description: 'A one-bedroom city apartment with a kitchen, washing machine and dining nook.',
    amenities: ['washer', 'workspace'], photos: ['living_area', 'kitchen'], rates: [8900, 10400], nearby: 'Kowloon neighborhood market',
    reviews: [['kitchen', 5, 'We made a simple dinner and had enough dishes for the whole family.'],
      ['transport', 4, 'The demo apartment was easy to reach by bus, with a short uphill walk.'],
      ['comfort', 4.5, 'The separate lounge made it easier to settle the child before dinner.']] }
];

function asianWindows(db) {
  const byCity = new Map();
  const rows = db.prepare(`
    SELECT DISTINCT a.destination_id AS city, o.first_date AS start, o.last_date AS end
    FROM v1_offers o JOIN airports a ON a.iata_code=o.first_destination
    WHERE o.profile='demo' AND o.trip_type='round_trip' AND o.last_date>o.first_date
    ORDER BY city,start,end
  `).all();
  for (const {city,start,end} of rows) {
    if (!byCity.has(city)) byCity.set(city, new Map());
    const windows = byCity.get(city);
    const key = start + ':' + end;
    windows.set(key, [start, end, 100 * ((Number(start.slice(-2)) + Number(end.slice(-2))) % 7)]);
  }
  return byCity;
}

const hotelReviews = [
  ['comfort', 4.5, 'The room had a usable desk and the curtains kept out the early light.'],
  ['transport', 4, 'The sample route to the transit stop was straightforward with a small suitcase.'],
  ['service', 5, 'The desk answered a question about early check-out and listed the breakfast hours.']
];
const rentalReviews = [
  ['kitchen', 4.5, 'The kitchen had enough cookware for a simple dinner after our day out.'],
  ['comfort', 4, 'It was useful to have a separate place to sit while the others got ready.'],
  ['cleanliness', 5, 'The check-in guide was clear and the bedding and kitchen were clean.']
];
function otherAsianProperties(db) {
  const known = new Set(properties.map(p => 'stay-' + p.city + '-' + p.type + '-1'));
  const rows = db.prepare(`
    SELECT s.stay_id AS id, s.destination_id AS city, s.stay_type AS type, d.name_en AS cityName, s.nightly_price_hkd AS hkd
    FROM stays s JOIN destinations d USING(destination_id)
    WHERE d.continent_code='AS' ORDER BY s.stay_id
  `).all();
  return rows.filter(row => !known.has(row.id)).map(row => {
    const hotel = row.type === 'hotel';
    const ordinal = Number(row.id.at(-1));
    const base = Math.round(row.hkd / 7.8) * 100;
    return {
      ...row, scene: row.cityName + (hotel ? ' hotel ' : ' rental ') + ordinal,
      accent: ['#667a8a', '#668377', '#9c6752'][ordinal - 1],
      area: row.cityName + ' sample neighborhood', nearby: hotel ? 'Local transit stop' : 'Neighborhood market',
      description: hotel ? 'A city hotel room with a reading light, writing desk and staffed reception.' :
        'An independent stay with a kitchen, seating area and self check-in.',
      amenities: hotel ? ['breakfast', 'accessible_elevator'] : ['washer', 'workspace'],
      photos: hotel ? ['room', 'exterior'] : ['living_area', 'kitchen'],
      reviews: hotel ? hotelReviews : rentalReviews, rates: [base, base + (hotel ? 1100 : 1400)]
    };
  });
}

export function addStayInventory(db) {
  const property = db.prepare('SELECT latitude,longitude,occupancy_max,available_rooms FROM stays WHERE stay_id=? AND destination_id=? AND stay_type=?');
  const profile = db.prepare('UPDATE stay_profiles SET description=? WHERE stay_id=?');
  const rating = db.prepare('UPDATE stays SET review_score=?,review_count=? WHERE stay_id=?');
  const amenity = db.prepare('INSERT INTO stay_amenities VALUES (?,?)');
  const photo = db.prepare('INSERT INTO stay_photos(id,stay_id,position,url,alt,category) VALUES (?,?,?,?,?,?)');
  const review = db.prepare('INSERT INTO stay_reviews VALUES (?,?,?,?,?,?,?,?)');
  const topic = db.prepare('INSERT INTO stay_review_topics VALUES (?,?)');
  const location = db.prepare('INSERT INTO stay_locations VALUES (?,?,?,?)');
  const nearby = db.prepare('INSERT INTO stay_nearby_places VALUES (?,?,?,?,?,?,?)');
  const supplier = db.prepare('INSERT INTO stay_provider_rates(id,stay_id,check_in,check_out,max_rooms,max_guests,nightly_amount_minor,currency,provider_label,cancellable,fees_note,cancellation_note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');

  const extraDates = asianWindows(db);
  const catalog = [...properties, ...otherAsianProperties(db)];
  for (const data of catalog) {
    const id = data.id ?? 'stay-' + data.city + '-' + data.type + '-1';
    const row = property.get(id, data.city, data.type);
    if (!row || !profile.run('Simulated property details. ' + data.description, id).changes) {
      throw new Error('Missing existing property/profile: ' + id);
    }
    const score = data.reviews.reduce((sum, [, value]) => sum + value, 0) / data.reviews.length;
    rating.run(score, data.reviews.length, id);
    for (const code of data.amenities) amenity.run(id, code);
    data.photos.forEach((category, index) => {
      const alt = 'Simulated ' + data.scene + ' ' + category.replaceAll('_', ' ');
      photo.run('sim-photo-' + id + '-' + category, id, index, illustration(category, data.accent, data.scene), alt, category);
    });
    data.reviews.forEach(([code, value, body], index) => {
      const reviewId = 'sim-review-' + id + '-' + (index + 1);
      review.run(reviewId, id, index, value, body, 'Simulated guest review', '2026-11-' + (18 + index * 3), 'en');
      topic.run(reviewId, code);
    });
    location.run(id, data.area, 'Simulated neighborhood guide with sample walking distances.', 4.5);
    nearby.run('sim-nearby-' + id, id, data.nearby + ' (simulated)', data.type === 'hotel' ? 'transport' : 'shopping',
      row.latitude + 0.002, row.longitude, 225);

    const featuredWindows = [
      ['2026-12-11', '2026-12-17', 600], ['2026-12-11', '2026-12-18', 0],
      ['2026-12-11', '2026-12-19', 900], ['2026-12-12', '2026-12-19', 500]
    ];
    if (data.city === 'hong-kong') {
      featuredWindows.push(['2027-01-07', '2027-01-13', 800], ['2027-01-07', '2027-01-14', 300],
        ['2027-01-07', '2027-01-15', 1200], ['2027-01-08', '2027-01-15', 700]);
    }
    const windows = new Map(extraDates.get(data.city));
    for (const values of featuredWindows) windows.set(values.slice(0, 2).join(':'), values);
    for (const [start, end, delta] of windows.values()) {
      for (const [index, [code, label]] of [['direct', 'Simulated Direct'], ['desk', 'Simulated Stay Desk']].entries()) {
        supplier.run(['sim-rate', id, start, end, code].join('-'), id, start, end,
          data.type === 'hotel' ? Math.min(row.available_rooms, 2) : 1, row.occupancy_max,
          data.rates[index] + delta, 'USD', label, index === 0 ? 1 : 0,
          'Simulated total includes the demo fees.', index === 0 ? 'Free cancellation up to 48 hours before check-in.' : 'Non-refundable demo rate.');
      }
    }
  }

  const duplicates = db.prepare("SELECT stay_id,check_in,check_out,provider_label FROM stay_provider_rates WHERE id LIKE 'sim-rate-%' GROUP BY 1,2,3,4 HAVING count(*) > 1").all();
  if (duplicates.length) throw new Error('Duplicate simulated stay provider business key');
  const coverage = db.prepare(`
    SELECT s.stay_id, s.stay_type,
      (SELECT count(*) FROM stay_photos WHERE stay_id=s.stay_id) AS photos,
      (SELECT count(*) FROM stay_reviews WHERE stay_id=s.stay_id) AS reviews,
      (SELECT count(*) FROM stay_amenities WHERE stay_id=s.stay_id) AS amenities,
      (SELECT count(*) FROM stay_nearby_places WHERE stay_id=s.stay_id) AS nearby
    FROM stays s JOIN stay_profiles p USING(stay_id) WHERE destination_id=? AND p.description IS NOT NULL
  `);
  const rateCount = db.prepare('SELECT count(*) AS total FROM stay_provider_rates WHERE stay_id=? AND check_in=? AND check_out=?');
  for (const [city, windows] of extraDates) {
    const stays = coverage.all(city);
    for (const type of ['hotel', 'vacation_rental']) {
      if (stays.filter(stay => stay.stay_type === type).length < 3) throw new Error('Missing ' + type + ' in ' + city);
    }
    for (const stay of stays) {
      if (stay.photos < 2 || stay.reviews < 3 || !stay.amenities || !stay.nearby) throw new Error('Incomplete details: ' + stay.stay_id);
      for (const [start, end] of windows.values()) {
        if (rateCount.get(stay.stay_id, start, end).total < 2) throw new Error('Missing supplier rate: ' + stay.stay_id + ' ' + start + ' to ' + end);
      }
    }
  }
}
