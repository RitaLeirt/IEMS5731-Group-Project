-- Stable catalogue names for synthetic hotels. Real property names live in open_stay_properties.
WITH names(slot, label) AS (
  VALUES (0, 'The Alder House'), (1, 'Meridian Suites'), (2, 'Parkline Hotel'),
    (3, 'The Linden Hotel'), (4, 'Westcourt Inn'), (5, 'Crescent Residence'),
    (6, 'Juniper Court Hotel'), (7, 'The Laurel House'), (8, 'Arcadia Suites'),
    (9, 'Terrace Park Hotel'), (10, 'Cypress House Hotel'), (11, 'The Marlowe'),
    (12, 'Fairhaven Lane Inn'), (13, 'Briarwood Residence'), (14, 'Westbourne Hotel'),
    (15, 'The Elm Court'), (16, 'Brookfield Suites'), (17, 'The Arden House'),
    (18, 'Park Crescent Hotel'), (19, 'The Rowan Hotel'), (20, 'Sterling Court Hotel'),
    (21, 'The Ashford'), (22, 'Hawthorn Park Hotel'), (23, 'Northbridge Suites'),
    (24, 'The Birch House'), (25, 'Kingswell Residence'), (26, 'The Ivory Court'),
    (27, 'Ridgeway Hotel'), (28, 'The Willow House'), (29, 'Grove Park Inn'),
    (30, 'The Oakwell Hotel'), (31, 'Aster Court Suites')
), ranked AS (
  SELECT s.stay_id, d.name_en AS city,
    row_number() OVER (PARTITION BY s.destination_id ORDER BY s.stay_id) - 1 AS position,
    unicode(substr(s.destination_id, -1)) + unicode(substr(d.name_en, 1)) AS city_offset
  FROM stays s JOIN destinations d USING (destination_id)
  WHERE s.stay_type='hotel' AND s.place_is_simulated=1
), display_names AS (
  SELECT stay_id,
    CASE WHEN position % 3 = 0 THEN city || ' ' || label ELSE label || ' ' || city END AS name
  FROM ranked JOIN names ON names.slot=(position + city_offset) % 32
)
UPDATE stays
SET demo_name_en=display_names.name
FROM display_names
WHERE stays.stay_id=display_names.stay_id AND stays.demo_name_en IS NOT display_names.name;

