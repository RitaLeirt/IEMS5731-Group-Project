const marker = 'IEMS5731 simulated Asia demo';
const additions = [
  ['delhi', 'New Delhi', '新德里', 'IN', 'India', '印度', 'south-asia', 'Asia/Kolkata', 28.61, 77.21, 'DEL', 'Indira Gandhi International Airport', 28.56, 77.10],
  ['kathmandu', 'Kathmandu', '加德滿都', 'NP', 'Nepal', '尼泊爾', 'south-asia', 'Asia/Kathmandu', 27.72, 85.32, 'KTM', 'Tribhuvan International Airport', 27.70, 85.36],
  ['colombo', 'Colombo', '科倫坡', 'LK', 'Sri Lanka', '斯里蘭卡', 'south-asia', 'Asia/Colombo', 6.93, 79.86, 'CMB', 'Bandaranaike International Airport', 7.18, 79.88],
  ['siem-reap', 'Siem Reap', '暹粒', 'KH', 'Cambodia', '柬埔寨', 'southeast-asia', 'Asia/Phnom_Penh', 13.36, 103.86, 'SAI', 'Siem Reap–Angkor International Airport', 13.37, 104.22],
  ['vientiane', 'Vientiane', '永珍', 'LA', 'Laos', '寮國', 'southeast-asia', 'Asia/Vientiane', 17.98, 102.63, 'VTE', 'Wattay International Airport', 17.99, 102.57]
];
const simulatedMonthlyHighs = {
  delhi: [21, 24, 30, 36, 40, 39, 35, 34, 34, 33, 29, 23],
  kathmandu: [18, 20, 24, 28, 29, 29, 28, 28, 27, 25, 22, 19],
  colombo: [30, 31, 32, 32, 31, 30, 30, 30, 30, 30, 30, 30],
  'siem-reap': [31, 33, 35, 36, 35, 33, 32, 32, 31, 31, 30, 30],
  vientiane: [28, 31, 33, 35, 34, 32, 31, 31, 31, 31, 29, 28]
};

export const asianRoutes = [
  ['BKK', 'MU', 270, '+07:00', 20300], ['CNX', 'MU', 245, '+07:00', 19600],
  ['HKT', 'MU', 310, '+07:00', 24900], ['SIN', 'SQ', 340, '+08:00', 29200],
  ['KUL', 'MU', 330, '+08:00', 23500], ['HAN', 'MU', 210, '+07:00', 17800],
  ['SGN', 'MU', 265, '+07:00', 22900], ['MNL', 'MU', 225, '+08:00', 17300],
  ['DPS', 'MU', 400, '+08:00', 32000], ['FUK', 'MU', 110, '+09:00', 15000],
  ['NGO', 'MU', 150, '+09:00', 17200], ['CTS', 'MU', 220, '+09:00', 21900],
  ['PUS', 'KE', 115, '+09:00', 13900], ['KHH', 'CI', 125, '+08:00', 14900],
  ['MFM', 'MU', 160, '+08:00', 14200], ['PEK', 'CA', 145, '+08:00', 15200],
  ['CAN', 'MU', 150, '+08:00', 13700], ['SZX', 'ZH', 150, '+08:00', 14000],
  ['TFU', 'CA', 200, '+08:00', 16600], ['KMG', 'MU', 210, '+08:00', 15700],
  ['DXB', 'MU', 565, '+04:00', 42200], ['DOH', 'QR', 585, '+03:00', 44600],
  ['DEL', 'MU', 405, '+05:30', 30200], ['KTM', 'MU', 335, '+05:45', 31200],
  ['CMB', 'MU', 465, '+05:30', 37400], ['SAI', 'MU', 280, '+07:00', 25400],
  ['VTE', 'MU', 260, '+07:00', 22700]
].map(([to, airline, minutes, offset, base], index) => ({ to, airline, minutes, offset, base, flightNumber: 900 + index * 10 }));

export function prepareAsia(db, render) {
  const destination = db.prepare('INSERT INTO destinations VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const airport = db.prepare('INSERT INTO airports VALUES (?,?,?,?,?,?,?,?,?,?,?)');
  const place = db.prepare("INSERT INTO v1_places VALUES ('demo',?,?,?)");
  const image = db.prepare('INSERT INTO destination_images VALUES (?,?,?,?,?,?,?,?,?)');
  const month = db.prepare(`INSERT INTO destination_months(destination_id,month,avg_high_c,avg_low_c,
    popularity,season,popularity_source,popularity_is_simulated,weather_source) VALUES (?,?,?,?,?,?,?,1,?)`);
  const stay = db.prepare(`INSERT INTO stays(stay_id,destination_id,stay_type,demo_name_zh_tw,demo_name_en,latitude,longitude,
    place_source,place_is_simulated,coordinates_are_simulated,review_score,review_count,nightly_price_hkd,
    occupancy_max,available_rooms,currency,price_is_simulated,reviews_are_simulated,inventory_is_simulated)
    VALUES (?,?,?,?,?,?,?,?,1,1,0,0,?,?,?,?,1,1,1)`);
  for (const [id, name, zh, cc, country, countryZh, region, timezone, lat, lng, code, airportName, airportLat, airportLng] of additions) {
    destination.run(id, zh, name, cc, region, 'AS', countryZh, country, lat, lng, timezone, marker, id, id, '模擬旅遊目的地', 1);
    airport.run(code, id, airportName, airportName, null, airportLat, airportLng, timezone, 0, marker, code);
    place.run('city', id, JSON.stringify({ id, kind: 'city', name, countryCode: cc, timezone, location: {lat,lng}, airportCode: null }));
    place.run('airport', code, JSON.stringify({ id: code, kind: 'airport', name: airportName, countryCode: cc, timezone,
      cityId: id, location: { lat: airportLat, lng: airportLng }, airportCode: code }));
    const art = render('exterior', '#56767d', name + ' illustration');
    image.run(id, name + ' simulated illustration', art, art, 'IEMS5731 original demo art',
      'Project-owned illustration', '', marker, '2026-12-05');
    simulatedMonthlyHighs[id].forEach((high, index) => {
      const peak = [10, 11, 0, 1].includes(index);
      const dayRange = region === 'south-asia' && id !== 'colombo' ? 11 : 7;
      month.run(id, index + 1, high, high - dayRange, peak ? 'high' : 'moderate',
        peak ? 'peak' : 'shoulder', marker, marker);
    });
    for (const [type, names] of [
      ['hotel', ['City Garden Hotel', 'Courtyard Hotel', 'Skyline Hotel']],
      ['vacation_rental', ['City Terrace Apartment', 'Courtyard House', 'Garden Loft']]
    ]) {
      names.forEach((suffix, index) => {
        const n = index + 1;
        stay.run(['stay',id,type,n].join('-'), id, type, zh + ' · ' + suffix + '（模擬）',
          name + ' ' + suffix + ' (Demo)', lat + index * 0.005, lng + (type === 'hotel' ? 0.003 : -0.003),
          marker, (type === 'hotel' ? 380 : 440) + index * 220, n + 2, type === 'hotel' ? 3 : 1, 'HKD');
      });
    }
  }

  // Remove out-of-scope geography from this copy before preparing its stay extensions.
  db.exec(`
    CREATE TEMP TABLE outside_asia AS
      SELECT d.destination_id AS id FROM destinations d WHERE d.continent_code <> 'AS'
      UNION SELECT a.iata_code FROM airports a JOIN destinations d USING(destination_id) WHERE d.continent_code <> 'AS';
    CREATE TEMP TABLE excluded_demo_offers AS
      SELECT DISTINCT ol.offer_id AS id FROM v1_offer_legs ol JOIN v1_segments s
        ON s.profile=ol.profile AND s.leg_id=ol.leg_id
      WHERE ol.profile='demo' AND (s.origin_id IN (SELECT id FROM outside_asia) OR s.destination_id IN (SELECT id FROM outside_asia));
    DELETE FROM v1_offer_legs WHERE profile='demo' AND offer_id IN (SELECT id FROM excluded_demo_offers);
    DELETE FROM v1_offers WHERE profile='demo' AND id IN (SELECT id FROM excluded_demo_offers);
    DELETE FROM v1_segments WHERE profile='demo' AND leg_id NOT IN (SELECT leg_id FROM v1_offer_legs WHERE profile='demo');
    DELETE FROM v1_legs WHERE profile='demo' AND id NOT IN (SELECT leg_id FROM v1_offer_legs WHERE profile='demo');
    DELETE FROM v1_places WHERE profile='demo' AND id IN (SELECT id FROM outside_asia);
    CREATE TEMP TABLE excluded_archive_offers AS
      SELECT offer_id FROM flight_offers WHERE origin_iata IN (SELECT id FROM outside_asia) OR destination_iata IN (SELECT id FROM outside_asia)
      UNION SELECT offer_id FROM flight_legs WHERE origin_iata IN (SELECT id FROM outside_asia) OR destination_iata IN (SELECT id FROM outside_asia);
    DELETE FROM flight_legs WHERE offer_id IN (SELECT offer_id FROM excluded_archive_offers);
    DELETE FROM flight_offers WHERE offer_id IN (SELECT offer_id FROM excluded_archive_offers);
    DELETE FROM v1_stay_rates WHERE stay_id IN (SELECT stay_id FROM stays WHERE destination_id IN (SELECT id FROM outside_asia));
    DELETE FROM stays WHERE destination_id IN (SELECT id FROM outside_asia);
    DELETE FROM open_stay_properties WHERE destination_id IN (SELECT id FROM outside_asia)
      AND property_id NOT IN (SELECT property_id FROM stays WHERE property_id IS NOT NULL);
    DELETE FROM destination_aliases WHERE destination_id IN (SELECT id FROM outside_asia);
    DELETE FROM destination_images WHERE destination_id IN (SELECT id FROM outside_asia);
    DELETE FROM destination_interests WHERE destination_id IN (SELECT id FROM outside_asia);
    DELETE FROM destination_months WHERE destination_id IN (SELECT id FROM outside_asia);
    DELETE FROM airports WHERE iata_code IN (SELECT id FROM outside_asia);
    DELETE FROM destinations WHERE destination_id IN (SELECT id FROM outside_asia);
    UPDATE dataset_metadata SET value = CAST((SELECT count(*) FROM flight_offers) AS TEXT)
      WHERE key='expected_offer_count';
  `);
}
export function addLegacyFares(db, makeFares) {
  const update = db.prepare("UPDATE v1_offers SET dto_json=? WHERE profile='demo' AND id=?");
  const rows = db.prepare("SELECT id,cabin,adults,children,infants_in_seat,amount_minor,dto_json FROM v1_offers WHERE profile='demo' AND json_array_length(dto_json,'$.fareOptions')=0").all();
  for (const row of rows) {
    const dto = JSON.parse(row.dto_json);
    dto.fareOptions = makeFares(row.id, row.amount_minor, row.adults + row.children + row.infants_in_seat, row.cabin)
      .map((tier, index) => ({
        ...tier, carryOnIncluded: dto.carryOnIncluded ?? tier.carryOnIncluded,
        checkedBagsIncluded: (dto.checkedBagsIncluded ?? 0) + index
      }));
    update.run(JSON.stringify(dto), row.id);
  }
}
