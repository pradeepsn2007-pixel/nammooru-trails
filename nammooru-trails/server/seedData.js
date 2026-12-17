// Sample data used to fill an empty database on first start.
// Replace with real data (see README) or add real listings through the website.
const places = [
  { region: "Coorg", emoji: "☕", hue: 150, tagline: "Coffee estates and misty hills",
    description: "Rolling coffee plantations, waterfalls and Kodava cuisine.", best: "Oct – Mar" },
  { region: "Hampi", emoji: "🏛️", hue: 28, tagline: "Boulder-strewn ruins of Vijayanagara",
    description: "UNESCO World Heritage ruins, temples and river coracle rides around Tungabhadra.", best: "Oct – Feb" },
  { region: "Mysuru", emoji: "👑", hue: 285, tagline: "Palaces, silk and sandalwood",
    description: "The Mysore Palace, Chamundi Hills and the famous Dasara festival.", best: "Sep – Feb" },
  { region: "Gokarna", emoji: "🌊", hue: 200, tagline: "Temple town with quiet beaches",
    description: "Om Beach, Kudle Beach and cliff-side trails between them.", best: "Nov – Mar" },
  { region: "Chikmagalur", emoji: "⛰️", hue: 95, tagline: "Karnataka's highest peaks",
    description: "Mullayanagiri trek, coffee trails and the Hebbe falls.", best: "Sep – Feb" }
];

const L = (type, name, region, host, price, maxGuests, rating, tags, description) =>
  ({ type, name, region, host, price, maxGuests, rating, tags, description });

const listings = [
  L("homestay", "Kodava Heritage Homestay", "Coorg", "Ponnappa family", 2800, 6, 4.8, ["Breakfast included", "Estate walk", "Kodava food"],
    "A 100-year-old ancestral house inside a coffee estate. Wake up to estate walks and a traditional Kodava breakfast."),
  L("homestay", "Boulder View Guesthouse", "Hampi", "Lakshmi & Ravi", 1800, 4, 4.6, ["Rooftop", "Home-cooked meals", "Bicycles"],
    "Family-run stay across the river with rooftop views of the boulders. Bicycles available for ruin hopping."),
  L("homestay", "Agrahara Heritage Home", "Mysuru", "Srinivas Rao", 2200, 5, 4.7, ["Heritage house", "Veg meals", "Near palace"],
    "Traditional tiled-roof home in the old agrahara quarter, 10 minutes' walk from the Devaraja market."),
  L("homestay", "Coastal Coconut Cottage", "Gokarna", "Gouda family", 1500, 3, 4.5, ["Near beach", "Seafood", "Scooter rental"],
    "Simple cottage in a coconut grove, 5 minutes from Kudle beach, with fresh Konkani meals on request."),
  L("homestay", "Peakside Plantation Stay", "Chikmagalur", "Naveen Gowda", 3200, 8, 4.9, ["Plantation tour", "Bonfire", "Trek start point"],
    "Stay inside a working coffee and pepper plantation with guided picking, tasting and an evening bonfire."),

  L("guide", "Mahesh – Heritage Guide", "Hampi", "Licensed, 12 yrs experience", 1500, 10, 4.9, ["English", "Kannada", "Hindi"],
    "Full-day walking tour of the Royal Centre, Virupaksha Temple and Vittala Temple with historical stories."),
  L("guide", "Anitha – Palace & Market Walk", "Mysuru", "Local historian", 1200, 8, 4.7, ["English", "Kannada", "Tamil"],
    "Palace, Devaraja market and silk weaving unit visit with a local historian who grew up in the old city."),
  L("guide", "Suresh – Trek Leader", "Chikmagalur", "Certified trek guide", 1800, 12, 4.8, ["Sunrise trek", "First-aid trained", "English", "Kannada"],
    "Sunrise trek to Mullayanagiri with safety briefing and a packed breakfast at the summit."),
  L("guide", "Ganapathi – Coastal Trails", "Gokarna", "Local fisherman-turned-guide", 1000, 8, 4.6, ["Beach trek", "Kannada", "Hindi"],
    "Five-beach trek from Kudle to Paradise beach, with boat ride and snack stops at local shacks."),

  L("experience", "Coffee Estate Tasting", "Coorg", "Coorg Coffee Cooperative", 600, 15, 4.7, ["2 hours", "Tasting", "Family friendly"],
    "Walk through the estate, learn about picking and roasting, and taste five freshly brewed varieties."),
  L("experience", "Channapatna Toy Workshop", "Mysuru", "Artisan collective", 750, 10, 4.8, ["3 hours", "Craft", "Take home your toy"],
    "Learn lacquerware wooden toy making from master artisans and take your creation home."),
  L("experience", "Coracle Ride & Village Lunch", "Hampi", "Tungabhadra boatmen's association", 900, 12, 4.6, ["Half day", "Lunch included", "Photography"],
    "Ride a traditional round coracle on the river followed by a home-cooked village lunch."),
  L("experience", "Yakshagana Evening Show", "Gokarna", "Local Yakshagana troupe", 400, 30, 4.9, ["Evening", "Folk theatre", "English intro"],
    "Traditional coastal Karnataka dance-drama with costume and makeup demo before the show."),
  L("experience", "Silk Weaving Visit", "Mysuru", "Weavers' cooperative", 300, 20, 4.4, ["1 hour", "Shopping", "Family friendly"],
    "See the Mysore silk saree process from cocoon to loom and buy directly from weavers.")
];

module.exports = { places, listings };
