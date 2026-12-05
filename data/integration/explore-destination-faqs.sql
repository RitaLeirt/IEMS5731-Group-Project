-- Original demo answers. Verified tourism references are stored separately from the copy.
WITH topics(position, category_code, suffix) AS (
  VALUES (1, 'getting_around', 'airport'), (2, 'getting_around', 'transport'),
         (3, 'trip_planning', 'visit')
), destination_airports AS (
  SELECT destination_id, group_concat(iata_code, ', ' ORDER BY iata_code) AS codes
  FROM airports GROUP BY destination_id
)
INSERT OR IGNORE INTO destination_faqs (id, destination_id, position, category_code, question, answer)
SELECT 'demo-faq:' || d.destination_id || ':' || t.suffix, d.destination_id, t.position, t.category_code,
  CASE t.suffix
    WHEN 'airport' THEN 'How can I plan my airport transfer to ' || d.name_en || '?'
    WHEN 'transport' THEN 'How do I plan local trips in ' || d.name_en || '?'
    ELSE 'What should I check before choosing dates for ' || d.name_en || '?'
  END,
  CASE t.suffix
    WHEN 'airport' THEN COALESCE('This demo lists ' || a.codes || ' for ' || d.name_en || '. ', '') ||
      'Check the airport code on your booking, then compare the route to your stay for your arrival time. Check late-night service if you land after regular transit hours.'
    WHEN 'transport' THEN 'Look up two or three places you want to see in ' || d.name_en || ' and compare travel times from your accommodation before booking. Check local transit fares and last departures for the evening.'
    ELSE 'Use When to visit for the demo’s month-by-month overview of ' || d.name_en || '. Check current events, public holidays and opening hours before you book.'
  END
FROM destinations d CROSS JOIN topics t LEFT JOIN destination_airports a ON a.destination_id=d.destination_id
WHERE d.continent_code='AS';

CREATE TEMP TABLE explore_faq_copy (
  id TEXT PRIMARY KEY, question TEXT NOT NULL, answer TEXT NOT NULL, label TEXT NOT NULL, url TEXT NOT NULL
);
INSERT INTO explore_faq_copy VALUES
  ('demo-faq:hong-kong:airport', 'How do I get from Hong Kong airport into the city?',
   'Compare the Airport Express with an airport bus that stops near your accommodation. The train connects the airport with Kowloon and Hong Kong stations.',
   'Hong Kong Tourism Board · Getting around', 'https://www.discoverhongkong.com/eng/travel-guide/traveller-essentials/getting-around.html'),
  ('demo-faq:hong-kong:transport', 'Can I use Octopus on the Star Ferry?',
   'Yes. You can tap an Octopus card at the ferry gate. For a harbour crossing between Kowloon and Hong Kong Island, look for departures from Tsim Sha Tsui to Central or Wan Chai.',
   'Hong Kong Tourism Board · Star Ferry', 'https://www.discoverhongkong.com/eng/place-to-go/travel.guide-star-ferry-pier.html'),
  ('demo-faq:hong-kong:visit', 'Where can I see Victoria Harbour on a first visit?',
   'Start at the Tsim Sha Tsui waterfront for a view across to Hong Kong Island. A ferry ride to Central gives you a second perspective of the skyline.',
   'Hong Kong Tourism Board · Star Ferry', 'https://www.discoverhongkong.com/eng/place-to-go/travel.guide-star-ferry-pier.html'),
  ('demo-faq:tokyo:airport', 'Which airports serve Tokyo?',
   'Tokyo is served by Haneda and Narita. Haneda is closer to central Tokyo, while rail and bus connections are available from both airports.',
   'GO TOKYO · Getting to Tokyo', 'https://www.gotokyo.org/en/plan/getting-to-tokyo/index.html'),
  ('demo-faq:tokyo:transport', 'Can I use Suica or PASMO on the Tokyo subway?',
   'Both cards work across participating subway, rail and bus services. Check the operator’s coverage if your trip goes beyond central Tokyo.',
   'GO TOKYO · IC cards', 'https://www.gotokyo.org/en/plan/getting-around/ic-card/'),
  ('demo-faq:tokyo:visit', 'What can I do in Asakusa on a first trip to Tokyo?',
   'Spend part of the day around Sensō-ji and the streets nearby. The Asakusa Culture Tourist Information Center has an upper-floor viewpoint over the neighborhood.',
   'GO TOKYO · Tokyo in three days', 'https://www.gotokyo.org/en/story/walks-and-tours/best-of-tokyo/index.html'),
  ('demo-faq:seoul:airport', 'How can I get from Incheon Airport to central Seoul?',
   'Compare the airport railroad to Seoul Station with an airport bus going closer to your stay. Check the last departure if your flight arrives late.',
   'VISITKOREA · Airport transportation', 'https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=140654'),
  ('demo-faq:seoul:transport', 'Can I use Tmoney on the Seoul subway?',
   'Yes. Use the card at the station gates. You can buy a card at many convenience stores and reload it at participating stations.',
   'VISITKOREA · Transportation cards', 'https://english.visitkorea.or.kr/svc/contents/infoHtmlView.do?vcontsId=140663');

UPDATE destination_faqs AS faq
SET (question, answer) = (SELECT question, answer FROM explore_faq_copy WHERE id=faq.id)
WHERE faq.id IN (SELECT id FROM explore_faq_copy);

INSERT OR REPLACE INTO destination_faq_sources (faq_id, label, url)
SELECT copy.id, copy.label, copy.url
FROM explore_faq_copy copy JOIN destination_faqs faq ON faq.id=copy.id;

DROP TABLE explore_faq_copy;
