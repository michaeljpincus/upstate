-- schema.sql
-- One row per "where are you from" answer (63 rows total, forever).
--   origin 0-61 = a NY county (same index as counties.js)
--   origin 62   = outside New York
-- voters  = how many people from this origin have voted
-- cN      = how many of those voters marked county N as "upstate"

DROP TABLE IF EXISTS tallies;

CREATE TABLE tallies (
  origin INTEGER PRIMARY KEY,
  voters INTEGER NOT NULL DEFAULT 0,
  c0  INTEGER NOT NULL DEFAULT 0, -- Albany
  c1  INTEGER NOT NULL DEFAULT 0, -- Allegany
  c2  INTEGER NOT NULL DEFAULT 0, -- Bronx
  c3  INTEGER NOT NULL DEFAULT 0, -- Broome
  c4  INTEGER NOT NULL DEFAULT 0, -- Cattaraugus
  c5  INTEGER NOT NULL DEFAULT 0, -- Cayuga
  c6  INTEGER NOT NULL DEFAULT 0, -- Chautauqua
  c7  INTEGER NOT NULL DEFAULT 0, -- Chemung
  c8  INTEGER NOT NULL DEFAULT 0, -- Chenango
  c9  INTEGER NOT NULL DEFAULT 0, -- Clinton
  c10 INTEGER NOT NULL DEFAULT 0, -- Columbia
  c11 INTEGER NOT NULL DEFAULT 0, -- Cortland
  c12 INTEGER NOT NULL DEFAULT 0, -- Delaware
  c13 INTEGER NOT NULL DEFAULT 0, -- Dutchess
  c14 INTEGER NOT NULL DEFAULT 0, -- Erie
  c15 INTEGER NOT NULL DEFAULT 0, -- Essex
  c16 INTEGER NOT NULL DEFAULT 0, -- Franklin
  c17 INTEGER NOT NULL DEFAULT 0, -- Fulton
  c18 INTEGER NOT NULL DEFAULT 0, -- Genesee
  c19 INTEGER NOT NULL DEFAULT 0, -- Greene
  c20 INTEGER NOT NULL DEFAULT 0, -- Hamilton
  c21 INTEGER NOT NULL DEFAULT 0, -- Herkimer
  c22 INTEGER NOT NULL DEFAULT 0, -- Jefferson
  c23 INTEGER NOT NULL DEFAULT 0, -- Kings
  c24 INTEGER NOT NULL DEFAULT 0, -- Lewis
  c25 INTEGER NOT NULL DEFAULT 0, -- Livingston
  c26 INTEGER NOT NULL DEFAULT 0, -- Madison
  c27 INTEGER NOT NULL DEFAULT 0, -- Monroe
  c28 INTEGER NOT NULL DEFAULT 0, -- Montgomery
  c29 INTEGER NOT NULL DEFAULT 0, -- Nassau
  c30 INTEGER NOT NULL DEFAULT 0, -- New York
  c31 INTEGER NOT NULL DEFAULT 0, -- Niagara
  c32 INTEGER NOT NULL DEFAULT 0, -- Oneida
  c33 INTEGER NOT NULL DEFAULT 0, -- Onondaga
  c34 INTEGER NOT NULL DEFAULT 0, -- Ontario
  c35 INTEGER NOT NULL DEFAULT 0, -- Orange
  c36 INTEGER NOT NULL DEFAULT 0, -- Orleans
  c37 INTEGER NOT NULL DEFAULT 0, -- Oswego
  c38 INTEGER NOT NULL DEFAULT 0, -- Otsego
  c39 INTEGER NOT NULL DEFAULT 0, -- Putnam
  c40 INTEGER NOT NULL DEFAULT 0, -- Queens
  c41 INTEGER NOT NULL DEFAULT 0, -- Rensselaer
  c42 INTEGER NOT NULL DEFAULT 0, -- Richmond
  c43 INTEGER NOT NULL DEFAULT 0, -- Rockland
  c44 INTEGER NOT NULL DEFAULT 0, -- St. Lawrence
  c45 INTEGER NOT NULL DEFAULT 0, -- Saratoga
  c46 INTEGER NOT NULL DEFAULT 0, -- Schenectady
  c47 INTEGER NOT NULL DEFAULT 0, -- Schoharie
  c48 INTEGER NOT NULL DEFAULT 0, -- Schuyler
  c49 INTEGER NOT NULL DEFAULT 0, -- Seneca
  c50 INTEGER NOT NULL DEFAULT 0, -- Steuben
  c51 INTEGER NOT NULL DEFAULT 0, -- Suffolk
  c52 INTEGER NOT NULL DEFAULT 0, -- Sullivan
  c53 INTEGER NOT NULL DEFAULT 0, -- Tioga
  c54 INTEGER NOT NULL DEFAULT 0, -- Tompkins
  c55 INTEGER NOT NULL DEFAULT 0, -- Ulster
  c56 INTEGER NOT NULL DEFAULT 0, -- Warren
  c57 INTEGER NOT NULL DEFAULT 0, -- Washington
  c58 INTEGER NOT NULL DEFAULT 0, -- Wayne
  c59 INTEGER NOT NULL DEFAULT 0, -- Westchester
  c60 INTEGER NOT NULL DEFAULT 0, -- Wyoming
  c61 INTEGER NOT NULL DEFAULT 0  -- Yates
);

-- Create all 63 rows up front, with every count at 0.
-- (This "recursive CTE" just counts from 0 to 62 and inserts a row for each.)
WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 62)
INSERT INTO tallies (origin) SELECT i FROM n;
