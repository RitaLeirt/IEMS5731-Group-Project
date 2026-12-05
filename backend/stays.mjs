import { FlightSearchError, requireQuery, isLocalDate, validateCurrency, convertMoney } from './flight-search.mjs';
import { hasTable, httpsUrl } from './explore-supplement.mjs';
export function paginate(items, q, defaultSize = 20) {
  const page = q.page ?? 1,
    pageSize = q.pageSize ?? defaultSize;
  requireQuery(Number.isSafeInteger(page) && page >= 1, 'page', 'Invalid page.');
  requireQuery(Number.isSafeInteger(pageSize) && pageSize >= 1 && pageSize <= 50, 'pageSize', 'Invalid page size.');
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    page,
    pageSize
  };
}
export function boundsCheck(bounds) {
  if (bounds === undefined) return () => true;
  const valid = (n, max) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= max;
  requireQuery(bounds && valid(bounds.north, 90) && valid(bounds.south, 90) && valid(bounds.east, 180) && valid(bounds.west, 180) && bounds.south <= bounds.north && bounds.west <= bounds.east, 'bounds', 'Invalid map bounds.');
  return p => p.lat >= bounds.south && p.lat <= bounds.north && p.lng >= bounds.west && p.lng <= bounds.east;
}
function stayFilters(f, kind, currency) {
  requireQuery(f && typeof f === 'object' && !Array.isArray(f), 'filters', 'Invalid filters.');
  for (const k of ['minNightlyPrice', 'maxNightlyPrice']) if (f[k] !== undefined) requireQuery(f[k]?.currency === currency && Number.isSafeInteger(f[k]?.amountMinor) && f[k].amountMinor >= 0, 'filters.' + k, 'Invalid price boundary.');
  if (f.minNightlyPrice && f.maxNightlyPrice) requireQuery(f.minNightlyPrice.amountMinor <= f.maxNightlyPrice.amountMinor, 'filters.minNightlyPrice', 'Price range is reversed.');
  for (const k of ['amenityCodes', 'propertyTypes', 'hotelClasses']) if (f[k] !== undefined) requireQuery(Array.isArray(f[k]) && f[k].every(x => k === 'hotelClasses' ? Number.isInteger(x) && x >= 1 && x <= 5 : typeof x === 'string' && x.length), 'filters.' + k, 'Invalid filter options.');
  for (const k of kind === 'hotel' ? ['propertyTypes', 'minBedrooms', 'minBathrooms'] : ['hotelClasses']) requireQuery(f[k] === undefined, 'filters.' + k, 'Filter does not apply to this property kind.');
  for (const k of ['minRating', 'minBedrooms', 'minBathrooms']) if (f[k] !== undefined) requireQuery(Number.isFinite(f[k]) && f[k] >= 0 && (k !== 'minRating' || f[k] <= 5) && (k !== 'minBedrooms' || Number.isInteger(f[k])), 'filters.' + k, 'Invalid filter value.');
  requireQuery(['relevance', 'price_asc', 'rating_desc', 'reviews_desc'].includes(f.sort ?? 'relevance'), 'filters.sort', 'Unknown sort order.');
}
export function stayReviews(db,id,q,topicCode) {
  const rows = db.prepare(`SELECT id, score, body, source_label AS sourceLabel, visited_on AS visitedOn, language_code AS languageCode,
    (SELECT json_group_array(topic_code) FROM (SELECT topic_code FROM stay_review_topics WHERE review_id=r.id ORDER BY topic_code)) AS topics
    FROM stay_reviews r WHERE stay_id=? AND (?='' OR EXISTS (SELECT 1 FROM stay_review_topics t WHERE t.review_id=r.id AND t.topic_code=?))
    ORDER BY position,id`).all(id,topicCode,topicCode);
  return paginate(rows.map(({topics,visitedOn,languageCode,...review})=>({...review,topics:JSON.parse(topics),...(visitedOn && {visitedOn}),...(languageCode && {languageCode})})),q,5);
}
function stayRates(db,cityId,checkIn,checkOut,rooms,guests,nights,currency,stayId) {
  const rates = new Map();
  if (!db) return rates;
  const includeLinks=stayId !== undefined && hasTable(db,'stay_rate_booking_links');
  const join=includeLinks ? `LEFT JOIN stay_rate_booking_links b ON b.rate_id=r.id
    AND b.stay_id=r.stay_id AND b.provider_label=r.provider_label
    AND b.check_in=r.check_in AND b.check_out=r.check_out` : '';
  const rows = db.prepare(`SELECT r.* ${includeLinks ? ',b.booking_url' : ''} FROM integration_stay_rates r
    JOIN stays s ON s.stay_id=r.stay_id ${join}
    WHERE s.destination_id=? AND r.check_in=? AND r.check_out=? AND r.max_rooms>=? AND r.max_guests*?>=?
    AND (? IS NULL OR r.stay_id=?)`).all(cityId,checkIn,checkOut,rooms,rooms,guests,stayId ?? null,stayId ?? null);
  for (const r of rows) {
    const totalPrice=convertMoney({amountMinor:r.nightly_amount_minor*nights*rooms,currency:r.currency},currency);
    const bookingUrl=httpsUrl(r.booking_url);
    const rate={id:r.id,providerLabel:r.provider_label,totalPrice,nightlyPrice:{currency,amountMinor:Math.round(totalPrice.amountMinor/nights)},
      cancellable:r.cancellable==null ? null : Boolean(r.cancellable),
      ...(r.fees_note && {feesNote:r.fees_note}), ...(r.provider_logo_url && {providerLogoUrl:r.provider_logo_url}),
      ...(r.cancellation_note && {cancellationNote:r.cancellation_note}), ...(bookingUrl && {bookingUrl})};
    if (!rates.has(r.stay_id)) rates.set(r.stay_id,[]);
    rates.get(r.stay_id).push(rate);
  }
  for(const list of rates.values()) list.sort((a,b)=>a.totalPrice.amountMinor-b.totalPrice.amountMinor || a.id.localeCompare(b.id));
  return rates;
}
export function staySearch(q, store, id) {
  const {
    kind,
    cityId,
    checkIn,
    checkOut,
    adults,
    children,
    rooms = 1,
    currency = 'USD',
    filters = {}
  } = q;
  requireQuery(['hotel', 'rental'].includes(kind), 'kind', 'Invalid property kind.');
  requireQuery(typeof cityId === 'string' && cityId.length, 'cityId', 'Select a city.');
  requireQuery(isLocalDate(checkIn), 'checkIn', 'Invalid check-in date.');
  requireQuery(isLocalDate(checkOut) && checkOut > checkIn, 'checkOut', 'Check-out must follow check-in.');
  requireQuery(Number.isInteger(adults) && adults >= 1 && adults <= 9, 'adults', 'Invalid adults.');
  requireQuery(Number.isInteger(children) && children >= 0 && children + adults <= 9, 'children', 'Invalid children.');
  requireQuery(Number.isInteger(rooms) && rooms >= 1 && rooms <= 9 && (kind === 'hotel' || q.rooms === undefined), 'rooms', 'Invalid room count.');
  validateCurrency(currency);
  stayFilters(filters, kind, currency);
  const within = boundsCheck(q.bounds),
    nights = (Date.parse(checkOut) - Date.parse(checkIn)) / 86400000;
  const db = store.profile === 'demo' ? store.db : null;
  const hasRules = Boolean(db?.prepare("SELECT 1 FROM sqlite_master WHERE name='integration_stay_rules'").get());
  const city = store.places.find(p => p.id === cityId && p.kind === 'city');
  requireQuery(city,'cityId','Unknown destination. Select a city from the suggestions.');
  const rates = stayRates(db,cityId,checkIn,checkOut,rooms,adults+children,nights,currency,id);
  const hasPreviews=hasTable(db,'explore_stay_photos') && hasTable(db,'hotel_photo_assets');
  const assetColumns=hasPreviews ? `,h.asset_path AS demo_cover,h.source_url,h.author,h.license_url,
    h.license_name,h.alt AS demo_alt,h.is_illustrative` : '';
  const assetJoin=hasPreviews ? `LEFT JOIN explore_stay_photos x USING(stay_id)
    LEFT JOIN hotel_photo_assets h USING(photo_id)` : '';
  const rows = db ? db.prepare(`SELECT s.*,p.name AS property_name,a.hotel_class,a.property_type,a.bedrooms,a.bathrooms,a.description,
    (SELECT url FROM stay_photos WHERE stay_id=s.stay_id ORDER BY position,id LIMIT 1) AS cover,
    (SELECT json_group_array(code) FROM (SELECT code FROM stay_amenities WHERE stay_id=s.stay_id ORDER BY code)) AS amenities
    ${assetColumns}
    FROM stays s LEFT JOIN open_stay_properties p USING(property_id) LEFT JOIN stay_profiles a USING(stay_id) ${assetJoin}
    WHERE s.destination_id=? AND s.stay_type=? ORDER BY s.stay_id`).all(cityId,kind === 'hotel' ? 'hotel' : 'vacation_rental') : [];
  const items = rows.map(r => {
    const cheapest = rates.get(r.stay_id)?.[0];
    const previewPhoto=r.demo_cover ? {
      url:r.demo_cover,sourceUrl:r.source_url,author:r.author,licenseUrl:r.license_url,licenseName:r.license_name,
      alt:r.demo_alt,isIllustrative:Boolean(r.is_illustrative)
    } : null;
    return {
      id:r.stay_id, kind, cityId, name:r.property_name ?? r.demo_name_en ?? r.stay_id,
      location:{lat:r.latitude,lng:r.longitude},coverImageUrl:previewPhoto?.url ?? r.cover,
      ...(hasPreviews && {previewPhoto}),
      rating:r.review_score,reviewCount:r.review_count,
      totalPrice:cheapest?.totalPrice ?? null, nightlyPrice:cheapest?.nightlyPrice ?? null,
      amenityCodes:JSON.parse(r.amenities),hotelClass:r.hotel_class,propertyType:r.property_type,bedrooms:r.bedrooms,bathrooms:r.bathrooms,
      sleeps: kind === 'rental' ? r.occupancy_max : null
    };
  });
  if (id !== undefined) {
    const item = items.find(v => v.id === id);
    if (!item) {
      const exists = db?.prepare('SELECT 1 FROM stays WHERE stay_id=?').get(id);
      throw new FlightSearchError(exists ? 'cityId' : null, exists ? 'Property does not match the query.' : 'Property not found.', exists ? 409 : 404);
    }
    const reviews = stayReviews(db,id,{page:1,pageSize:5},'');
    const existingPhotos=db.prepare('SELECT id,url,alt,category,position FROM stay_photos WHERE stay_id=? ORDER BY position,id').all(id);
    const preview=item.previewPhoto;
    const photos=preview ? [
      {id:'v6-course-photo:'+id,url:preview.url,alt:preview.alt,category:'exterior',position:0,
        isIllustrative:preview.isIllustrative},
      ...existingPhotos.map(photo=>({...photo,position:photo.position+1}))
    ] : existingPhotos;
    const location = db.prepare('SELECT neighborhood,summary,score FROM stay_locations WHERE stay_id=?').get(id);
    const houseRules = hasRules ? db.prepare(`SELECT check_in_after AS checkInAfter,check_out_by AS checkOutBy,
        children_rule AS childrenRule,pet_rule AS petRule,cancellation_rule AS cancellationRule,host_label AS hostLabel
        FROM integration_stay_rules WHERE stay_id=?`).get(id) : undefined;
    const nearby = db.prepare('SELECT id,name,category,lat,lng,distance_meters AS distanceMeters FROM stay_nearby_places WHERE stay_id=? ORDER BY category,id').all(id)
      .map(({lat,lng,...p})=>({...p,location:lat!=null && lng!=null ? {lat,lng} : null}));
    return {item, description:rows.find(r=>r.stay_id===id).description,photos,
      reviews:reviews.items,reviewTotal:reviews.total,rates:rates.get(id) ?? [], ...(houseRules && {houseRules}),
      locationInfo:location || nearby.length ? {neighborhood:null,summary:null,score:null,...location,nearby} : null};
  }
  const f = filters;
  const matched = items.filter((i,index) => {
    const property=rows[index];
    if (q.requireAvailable===true && i.nightlyPrice===null) return false;
    if (hasRules && (property.occupancy_max*rooms<adults+children || property.available_rooms<rooms)) return false;
    if (hasRules && kind==='rental' && f.minRating!==undefined && i.reviewCount<2) return false;
    return within(i.location) && (f.amenityCodes ?? []).every(c => i.amenityCodes.includes(c)) && (!f.hotelClasses?.length || f.hotelClasses.includes(i.hotelClass)) && (!f.propertyTypes?.length || f.propertyTypes.includes(i.propertyType)) && (f.minRating === undefined || i.rating !== null && i.rating >= f.minRating) && (f.minBedrooms === undefined || i.bedrooms != null && i.bedrooms >= f.minBedrooms) && (f.minBathrooms === undefined || i.bathrooms != null && i.bathrooms >= f.minBathrooms) && (!f.minNightlyPrice || i.nightlyPrice && i.nightlyPrice.amountMinor >= f.minNightlyPrice.amountMinor) && (!f.maxNightlyPrice || i.nightlyPrice && i.nightlyPrice.amountMinor <= f.maxNightlyPrice.amountMinor);
  });
  function order(i) {
    switch (f.sort) {
      case 'price_asc':
        return i.nightlyPrice?.amountMinor ?? Infinity;
      case 'rating_desc':
        return -(i.rating ?? -Infinity);
      case 'reviews_desc':
        return -(i.reviewCount ?? -Infinity);
      default:
        return 0;
    }
  }
  const desc = (a,b,key) => (b[key]??-1)-(a[key]??-1);
  function secondary(a,b) {
    if (!hasRules || kind!=='rental') return 0;
    if (f.sort==='rating_desc') return desc(a,b,'reviewCount');
    if (f.sort==='price_asc' || f.sort==='reviews_desc') return desc(a,b,'rating');
    return 0;
  }
  matched.sort((a, b) => order(a) - order(b) || secondary(a,b) || a.id.localeCompare(b.id));
  return paginate(matched, q);
}
