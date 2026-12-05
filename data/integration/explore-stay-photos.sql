-- Licensed property photography for the Explore preview.
CREATE TABLE IF NOT EXISTS explore_stay_photos (
  stay_id TEXT PRIMARY KEY REFERENCES stays(stay_id),
  url TEXT NOT NULL,
  source_url TEXT NOT NULL,
  author TEXT NOT NULL,
  license_url TEXT NOT NULL,
  license_name TEXT NOT NULL
);

INSERT OR IGNORE INTO explore_stay_photos (stay_id, url, source_url, author, license_url, license_name)
SELECT seed.* FROM (VALUES
  ('stay-hong-kong-hotel-1', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/HK_Jordan_%E5%90%B3%E6%9D%BE%E8%A1%97_Woosung_Street_%E8%B1%AA%E6%99%AF%E9%85%92%E5%BA%97_Goodrich_Hotel_name_sign_morning_am_Jan-2014.JPG/330px-HK_Jordan_%E5%90%B3%E6%9D%BE%E8%A1%97_Woosung_Street_%E8%B1%AA%E6%99%AF%E9%85%92%E5%BA%97_Goodrich_Hotel_name_sign_morning_am_Jan-2014.JPG', 'https://commons.wikimedia.org/wiki/File:HK_Jordan_%E5%90%B3%E6%9D%BE%E8%A1%97_Woosung_Street_%E8%B1%AA%E6%99%AF%E9%85%92%E5%BA%97_Goodrich_Hotel_name_sign_morning_am_Jan-2014.JPG', 'Yaudre Tai Ming', 'https://creativecommons.org/licenses/by-sa/3.0/', 'CC BY-SA 3.0'),
  ('stay-hong-kong-hotel-2', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e5/The_outside_of_Metropark_Hotel_Kowloon_in_June_2021.jpg/330px-The_outside_of_Metropark_Hotel_Kowloon_in_June_2021.jpg', 'https://commons.wikimedia.org/wiki/File:The_outside_of_Metropark_Hotel_Kowloon_in_June_2021.jpg', 'Jason Kwok', 'https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0'),
  ('stay-hong-kong-hotel-3', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/Regal_Airport_Hotel.jpg/330px-Regal_Airport_Hotel.jpg', 'https://commons.wikimedia.org/wiki/File:Regal_Airport_Hotel.jpg', 'Baycrest', 'https://creativecommons.org/licenses/by-sa/2.5/', 'CC BY-SA 2.5')
) AS seed
JOIN stays ON stays.stay_id=seed.column1;
