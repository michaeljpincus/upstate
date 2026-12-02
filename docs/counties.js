// counties.js
// The 62 NY counties in alphabetical order. A county's position in this list
// is its ID everywhere in the app (database column cN, map, results).
// Handy fact: position = (county FIPS code - 1) / 2, e.g. Albany 36001 -> 0, Yates 36123 -> 61.

export const COUNTIES = [
  "Albany",  // 0
  "Allegany",  // 1
  "Bronx",  // 2
  "Broome",  // 3
  "Cattaraugus",  // 4
  "Cayuga",  // 5
  "Chautauqua",  // 6
  "Chemung",  // 7
  "Chenango",  // 8
  "Clinton",  // 9
  "Columbia",  // 10
  "Cortland",  // 11
  "Delaware",  // 12
  "Dutchess",  // 13
  "Erie",  // 14
  "Essex",  // 15
  "Franklin",  // 16
  "Fulton",  // 17
  "Genesee",  // 18
  "Greene",  // 19
  "Hamilton",  // 20
  "Herkimer",  // 21
  "Jefferson",  // 22
  "Kings",  // 23
  "Lewis",  // 24
  "Livingston",  // 25
  "Madison",  // 26
  "Monroe",  // 27
  "Montgomery",  // 28
  "Nassau",  // 29
  "New York",  // 30
  "Niagara",  // 31
  "Oneida",  // 32
  "Onondaga",  // 33
  "Ontario",  // 34
  "Orange",  // 35
  "Orleans",  // 36
  "Oswego",  // 37
  "Otsego",  // 38
  "Putnam",  // 39
  "Queens",  // 40
  "Rensselaer",  // 41
  "Richmond",  // 42
  "Rockland",  // 43
  "St. Lawrence",  // 44
  "Saratoga",  // 45
  "Schenectady",  // 46
  "Schoharie",  // 47
  "Schuyler",  // 48
  "Seneca",  // 49
  "Steuben",  // 50
  "Suffolk",  // 51
  "Sullivan",  // 52
  "Tioga",  // 53
  "Tompkins",  // 54
  "Ulster",  // 55
  "Warren",  // 56
  "Washington",  // 57
  "Wayne",  // 58
  "Westchester",  // 59
  "Wyoming",  // 60
  "Yates",  // 61
];

export const OUTSIDE_NY = 62; // origin ID for voters from outside New York
