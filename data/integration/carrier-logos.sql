CREATE TABLE IF NOT EXISTS carrier_logos (
  carrier_id TEXT PRIMARY KEY NOT NULL REFERENCES carriers(carrier_id),
  asset_path TEXT NOT NULL
);

WITH assets(carrier_id, asset_path) AS (
  VALUES ('BA', '/airline-logos/BA.svg'),
         ('CA', '/airline-logos/CA.svg'),
         ('CI', '/airline-logos/CI.svg'),
         ('CX', '/airline-logos/CX.svg'),
         ('JL', '/airline-logos/JL.svg'),
         ('KE', '/airline-logos/KE.svg'),
         ('MU', '/airline-logos/MU.svg'),
         ('NH', '/airline-logos/NH.svg'),
         ('QF', '/airline-logos/QF.svg'),
         ('QR', '/airline-logos/QR.svg'),
         ('SQ', '/airline-logos/SQ.svg'),
         ('UA', '/airline-logos/UA.svg'),
         ('ZH', '/airline-logos/ZH.svg')
)
INSERT OR IGNORE INTO carrier_logos (carrier_id, asset_path)
SELECT assets.carrier_id, assets.asset_path
FROM assets JOIN carriers ON carriers.carrier_id = assets.carrier_id;
