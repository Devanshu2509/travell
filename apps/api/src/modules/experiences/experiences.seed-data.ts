import type { ExperienceRow } from './experiences.schema';

/**
 * Seed data for the marketplace. Plain arrays so adding a category or experience
 * later is a one-line change. Categories are keyed by `slug`; experiences
 * reference a category by that slug (resolved to an id at seed time).
 *
 * Images use picsum.photos seeded URLs so they load reliably without bundling
 * assets. Prices are integer minor units (paise) + ISO-4217 currency. Detail
 * fields (fullDescription … galleryImages) power the Experience Details screen.
 */
export interface CategorySeed {
  slug: string;
  name: string;
  icon: string; // Ionicons name
  sortOrder: number;
}

/**
 * A seeded host — the primary marketplace entity. Each seeded host is published
 * so the host-first Home/Discover feeds have content. `specialties` are category
 * slugs; every experience is assigned to the first host whose specialties cover
 * its category (see the seed runner), so hosts own their example experiences.
 */
export interface HostSeed {
  key: string; // stable local key used to derive a demo login email + images
  displayName: string;
  headline: string;
  bio: string;
  primaryCity: string;
  country: string;
  cities: string[];
  languages: string[];
  specialties: string[]; // category slugs → seeded into host_specialties
  fromPriceAmount: number; // minor units
  fromPriceCurrency: string;
  trending: boolean;
}

export interface ExperienceSeed {
  categorySlug: string;
  title: string;
  shortDescription: string;
  fullDescription: string;
  meetingPoint: string;
  whatsIncluded: string[];
  whatToBring: string[];
  cancellationPolicy: string;
  safetyInformation: string;
  city: string;
  country: string;
  durationMinutes: number;
  priceAmount: number; // minor units
  priceCurrency: string;
  language: string;
  maxParticipants: number;
  featured: boolean;
  status: ExperienceRow['status'];
}

export const CATEGORY_SEED: CategorySeed[] = [
  { slug: 'food-walks', name: 'Food Walks', icon: 'restaurant-outline', sortOrder: 1 },
  { slug: 'hidden-gems', name: 'Hidden Gems', icon: 'diamond-outline', sortOrder: 2 },
  { slug: 'nightlife', name: 'Nightlife', icon: 'moon-outline', sortOrder: 3 },
  { slug: 'cafes', name: 'Cafés', icon: 'cafe-outline', sortOrder: 4 },
  { slug: 'culture', name: 'Culture', icon: 'color-palette-outline', sortOrder: 5 },
  { slug: 'adventure', name: 'Adventure', icon: 'trail-sign-outline', sortOrder: 6 },
  { slug: 'photography', name: 'Photography', icon: 'camera-outline', sortOrder: 7 },
  { slug: 'wellness', name: 'Wellness', icon: 'leaf-outline', sortOrder: 8 },
  { slug: 'city-tours', name: 'City Tours', icon: 'map-outline', sortOrder: 9 },
  { slug: 'events', name: 'Events', icon: 'musical-notes-outline', sortOrder: 10 },
];

const INR = 'INR';

/**
 * Seeded hosts. Specialties collectively cover every category slug so each
 * experience maps to exactly one host. Ordered so the newest (last) shows up in
 * the "Recently joined" rail.
 */
export const HOST_SEED: HostSeed[] = [
  {
    key: 'priya',
    displayName: 'Priya Sharma',
    headline: 'Old Delhi food & heritage, one lane at a time',
    bio: 'Born and raised in the lanes of Chandni Chowk, I love showing travellers the Delhi I grew up in — the food, the stories, and the corners guidebooks miss.',
    primaryCity: 'Delhi',
    country: 'India',
    cities: ['Delhi'],
    languages: ['English', 'Hindi'],
    specialties: ['food-walks', 'culture'],
    fromPriceAmount: 90000,
    fromPriceCurrency: INR,
    trending: true,
  },
  {
    key: 'arjun',
    displayName: 'Arjun Mehta',
    headline: 'Photographer chasing Delhi’s light & hidden ruins',
    bio: 'I’m a photographer who knows where the good light falls. Whether it’s sunrise at India Gate or a forgotten haveli, I’ll help you see — and shoot — the city differently.',
    primaryCity: 'Delhi',
    country: 'India',
    cities: ['Delhi'],
    languages: ['English', 'Hindi'],
    specialties: ['photography', 'hidden-gems'],
    fromPriceAmount: 90000,
    fromPriceCurrency: INR,
    trending: true,
  },
  {
    key: 'neha',
    displayName: 'Neha Kapoor',
    headline: 'Café culture, calm mornings & slow days',
    bio: 'From heritage tea houses to rooftop espresso and morning yoga, I curate relaxed days for people who want to feel the city rather than rush through it.',
    primaryCity: 'Delhi',
    country: 'India',
    cities: ['Delhi'],
    languages: ['English', 'Hindi'],
    specialties: ['cafes', 'wellness'],
    fromPriceAmount: 80000,
    fromPriceCurrency: INR,
    trending: false,
  },
  {
    key: 'kabir',
    displayName: 'Kabir Rao',
    headline: 'Art, music & the living history of the capital',
    bio: 'A culture nerd and gig-goer. I’ll take you through galleries, Sufi shrines, indie venues and grand avenues — the creative pulse of Delhi, past and present.',
    primaryCity: 'Delhi',
    country: 'India',
    cities: ['Delhi'],
    languages: ['English', 'Hindi'],
    specialties: ['culture', 'events', 'city-tours'],
    fromPriceAmount: 90000,
    fromPriceCurrency: INR,
    trending: false,
  },
  {
    key: 'rohan',
    displayName: 'Rohan Singh',
    headline: 'Gurgaon nights & Aravalli mornings',
    bio: 'Equal parts night owl and trail runner. I know Gurgaon’s best taprooms and rooftops, and the quiet hill trails just beyond the city for when you want to escape it.',
    primaryCity: 'Gurgaon',
    country: 'India',
    cities: ['Gurgaon'],
    languages: ['English', 'Hindi'],
    specialties: ['nightlife', 'adventure'],
    fromPriceAmount: 175000,
    fromPriceCurrency: INR,
    trending: true,
  },
];

// Shared, standard detail copy so per-experience data stays concise (not excessive).
const CANCELLATION = 'Free cancellation up to 24 hours before the experience starts.';
const SAFE_WALKING =
  'Suitable for all ages. Involves comfortable walking — wear good shoes and stay hydrated.';
const SAFE_EVENING =
  'Recommended for adults and older teens. Stay with your host and mind your belongings in busy areas.';
const SAFE_ACTIVE =
  'Basic fitness recommended. Wear appropriate clothing and follow your host’s guidance throughout.';
const BRING_STANDARD = ['Comfortable shoes', 'Cash for optional purchases'];

export const EXPERIENCE_SEED: ExperienceSeed[] = [
  {
    categorySlug: 'food-walks',
    title: 'Old Delhi Street Food Walk',
    shortDescription: 'Taste your way through Chandni Chowk with a local foodie.',
    fullDescription:
      'Follow a lifelong local through the lanes of Old Delhi, sampling iconic street food from parathas to jalebis. Hear the stories behind each dish and the families who have made them for generations.',
    meetingPoint: 'Chandni Chowk Metro Station, Gate 2',
    whatsIncluded: ['Local food guide', 'All food tastings', 'Bottled water'],
    whatToBring: BRING_STANDARD,
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_WALKING,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 180,
    priceAmount: 150000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 8,
    featured: true,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'hidden-gems',
    title: 'Hidden Delhi: Secret Havelis Tour',
    shortDescription: 'Wander forgotten mansions and courtyards tourists never see.',
    fullDescription:
      'Step off the tourist trail into centuries-old havelis tucked behind Old Delhi’s busy bazaars. Explore hidden courtyards, carved facades, and living history with a host who knows every doorway.',
    meetingPoint: 'Town Hall, Chandni Chowk main road',
    whatsIncluded: ['Local historian guide', 'Haveli entry where applicable', 'Bottled water'],
    whatToBring: BRING_STANDARD,
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_WALKING,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 150,
    priceAmount: 120000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 10,
    featured: true,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'photography',
    title: 'Sunrise Photography Walk at India Gate',
    shortDescription: 'Catch golden-hour light with a photographer who knows the angles.',
    fullDescription:
      'Meet before dawn to capture Delhi’s grandest boulevard in soft morning light. Your host shares composition tips and the best vantage points, whether you shoot on a phone or a DSLR.',
    meetingPoint: 'India Gate, C-Hexagon lawns (near the canopy)',
    whatsIncluded: ['Photography guide', 'Composition tips', 'Bottled water'],
    whatToBring: ['Your camera or phone', 'Comfortable shoes'],
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_WALKING,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 120,
    priceAmount: 90000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 6,
    featured: true,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'cafes',
    title: 'Old Delhi Café Crawl',
    shortDescription: 'Chai, coffee, and stories across timeless neighbourhood cafés.',
    fullDescription:
      'Sip your way through a hand-picked mix of heritage tea houses and modern cafés. Between cups, your host shares the neighbourhood’s coffee culture and its best-kept corners.',
    meetingPoint: 'Kashmere Gate Metro Station, Gate 1',
    whatsIncluded: ['Local host', 'Three café stops with drinks', 'A light snack'],
    whatToBring: BRING_STANDARD,
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_WALKING,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 150,
    priceAmount: 110000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 8,
    featured: false,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'nightlife',
    title: 'Nightlife in Gurgaon',
    shortDescription: 'Hop the best bars and rooftops of Cyber Hub with a local host.',
    fullDescription:
      'Experience Gurgaon after dark with a host who knows the scene. Move between lively bars and rooftop lounges, skipping the queues and finding the spots locals actually love.',
    meetingPoint: 'DLF Cyber Hub, main entrance plaza',
    whatsIncluded: ['Local host', 'Welcome drink', 'Venue entry'],
    whatToBring: ['Valid photo ID', 'Cash or card for drinks'],
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_EVENING,
    city: 'Gurgaon',
    country: 'India',
    durationMinutes: 240,
    priceAmount: 200000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 12,
    featured: true,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'wellness',
    title: 'Yoga in Lodhi Garden',
    shortDescription: 'A calming morning flow surrounded by monuments and greenery.',
    fullDescription:
      'Start your day with a gentle guided yoga session on the lawns of Lodhi Garden. Suitable for all levels, the flow blends breathwork and stretches to leave you refreshed.',
    meetingPoint: 'Lodhi Garden, Gate 1 (India International Centre side)',
    whatsIncluded: ['Certified instructor', 'Yoga mat', 'Bottled water'],
    whatToBring: ['Comfortable clothing', 'A small towel'],
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_ACTIVE,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 90,
    priceAmount: 80000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 15,
    featured: false,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'culture',
    title: 'Chandni Chowk Heritage Walk',
    shortDescription: 'Mughal history, spice markets, and living traditions on foot.',
    fullDescription:
      'Trace the layers of Mughal and colonial history through Old Delhi’s oldest market. Wind past spice lanes, temples, and mosques as your host brings four centuries of stories to life.',
    meetingPoint: 'Red Fort, Lahori Gate ticket counter',
    whatsIncluded: ['Heritage guide', 'Spice market visit', 'Bottled water'],
    whatToBring: BRING_STANDARD,
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_WALKING,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 180,
    priceAmount: 130000,
    priceCurrency: INR,
    language: 'Hindi',
    maxParticipants: 10,
    featured: false,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'adventure',
    title: 'Aravalli Sunrise Trek',
    shortDescription: 'An easy dawn trek into the hills on the edge of the city.',
    fullDescription:
      'Escape the city for a refreshing sunrise trek through the Aravalli hills. Enjoy birdsong, panoramic views, and a rewarding climb at a relaxed, beginner-friendly pace.',
    meetingPoint: 'Aravalli Biodiversity Park, main gate',
    whatsIncluded: ['Trek leader', 'Trail snacks', 'Bottled water'],
    whatToBring: ['Sturdy shoes', 'A light jacket'],
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_ACTIVE,
    city: 'Gurgaon',
    country: 'India',
    durationMinutes: 300,
    priceAmount: 175000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 12,
    featured: true,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'culture',
    title: 'Hauz Khas Village Art Walk',
    shortDescription: 'Galleries, indie boutiques, and a medieval reservoir at sunset.',
    fullDescription:
      'Wander the winding lanes of Hauz Khas Village, from contemporary art galleries to independent design studios, ending at a medieval reservoir as the sun sets.',
    meetingPoint: 'Hauz Khas Village, main entrance arch',
    whatsIncluded: ['Art-scene guide', 'Gallery visits', 'Bottled water'],
    whatToBring: BRING_STANDARD,
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_WALKING,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 120,
    priceAmount: 95000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 8,
    featured: false,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'cafes',
    title: 'Delhi Rooftop Café Evenings',
    shortDescription: 'Sunset views and specialty coffee at hidden rooftop spots.',
    fullDescription:
      'Climb above the streets to a trio of rooftop cafés with the city’s best sunset views. Sip specialty coffee and unwind as your host shares the stories behind each spot.',
    meetingPoint: 'Hauz Khas Village, main entrance arch',
    whatsIncluded: ['Local host', 'Two rooftop café stops', 'A specialty drink'],
    whatToBring: BRING_STANDARD,
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_EVENING,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 120,
    priceAmount: 100000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 10,
    featured: false,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'photography',
    title: 'Street Photography in Paharganj',
    shortDescription: 'Frame the colour and chaos of Delhi’s backpacker quarter.',
    fullDescription:
      'Dive into the vivid streets of Paharganj to practise candid street photography. Your host helps you read light, frame moments, and shoot respectfully in a bustling bazaar.',
    meetingPoint: 'New Delhi Railway Station, Paharganj side exit',
    whatsIncluded: ['Photography guide', 'Framing tips', 'Bottled water'],
    whatToBring: ['Your camera or phone', 'Comfortable shoes'],
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_WALKING,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 150,
    priceAmount: 120000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 6,
    featured: false,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'events',
    title: 'Live Music Night in Connaught Place',
    shortDescription: 'Catch indie gigs and jam sessions with a music-loving local.',
    fullDescription:
      'Spend an evening chasing live music across Connaught Place, from indie gigs to open jams. Your host knows the line-ups and the venues with the best sound and atmosphere.',
    meetingPoint: 'Rajiv Chowk Metro Station, Gate 5',
    whatsIncluded: ['Local host', 'Venue entry', 'Welcome drink'],
    whatToBring: ['Valid photo ID', 'Cash or card for drinks'],
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_EVENING,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 180,
    priceAmount: 140000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 20,
    featured: false,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'hidden-gems',
    title: 'Mehrauli Archaeological Park Walk',
    shortDescription: 'Tombs, stepwells, and ruins hidden inside a leafy forest.',
    fullDescription:
      'Explore a thousand years of history scattered across a quiet forested park — tombs, a stepwell, and crumbling pavilions most visitors never find, with a host who loves them.',
    meetingPoint: 'Qutub Minar Metro Station, Gate 1',
    whatsIncluded: ['Heritage guide', 'Monument visits', 'Bottled water'],
    whatToBring: BRING_STANDARD,
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_WALKING,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 150,
    priceAmount: 110000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 10,
    featured: false,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'food-walks',
    title: 'South Delhi Food Trail',
    shortDescription: 'Regional thalis, chaat, and sweets across buzzing markets.',
    fullDescription:
      'Graze across South Delhi’s markets, sampling regional thalis, tangy chaat, and fresh sweets. Your host curates each stop so you taste the best without the guesswork.',
    meetingPoint: 'INA Market, main gate',
    whatsIncluded: ['Local food guide', 'All food tastings', 'Bottled water'],
    whatToBring: BRING_STANDARD,
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_WALKING,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 180,
    priceAmount: 160000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 8,
    featured: false,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'city-tours',
    title: "Cycling Tour of Lutyens' Delhi",
    shortDescription: 'Pedal past grand avenues and landmarks in the cool morning.',
    fullDescription:
      'Cycle through the wide, tree-lined avenues of Lutyens’ Delhi before the traffic wakes. Pause at landmarks and gardens while your host shares the story of the capital’s design.',
    meetingPoint: 'Central Secretariat Metro Station, Gate 2',
    whatsIncluded: ['Bicycle and helmet', 'Local guide', 'Bottled water'],
    whatToBring: ['Comfortable clothing', 'Sunglasses'],
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_ACTIVE,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 150,
    priceAmount: 130000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 12,
    featured: false,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'culture',
    title: 'Sufi Evening at Nizamuddin',
    shortDescription: 'Experience soulful qawwali at a centuries-old shrine.',
    fullDescription:
      'Join the Thursday-evening qawwali at the Nizamuddin Dargah, where devotional music has echoed for centuries. Your host guides you through the ritual and its living tradition.',
    meetingPoint: 'Nizamuddin West Market, near the main gate',
    whatsIncluded: ['Local host', 'Qawwali seating', 'Bottled water'],
    whatToBring: ['Head covering (scarf)', 'Cash for optional offerings'],
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_EVENING,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 120,
    priceAmount: 90000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 15,
    featured: true,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'nightlife',
    title: 'Craft Beer Trail in Gurgaon',
    shortDescription: 'Sample microbreweries with a host who knows every taproom.',
    fullDescription:
      'Taste your way through Gurgaon’s microbreweries with a host who knows the brewers by name. Compare styles, learn what makes each pour special, and enjoy the buzz of taproom culture.',
    meetingPoint: 'Sector 29 Market, central plaza',
    whatsIncluded: ['Local host', 'Beer tasting flight', 'Venue entry'],
    whatToBring: ['Valid photo ID', 'Cash or card for extras'],
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_EVENING,
    city: 'Gurgaon',
    country: 'India',
    durationMinutes: 210,
    priceAmount: 210000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 12,
    featured: false,
    status: 'PUBLISHED',
  },
  {
    categorySlug: 'wellness',
    title: 'Sound Healing Session',
    shortDescription: 'Unwind with singing bowls and guided breathwork.',
    fullDescription:
      'Relax into a restorative sound bath led by singing bowls and gentle guided breathwork. A calm, grounding session designed to melt away stress in under two hours.',
    meetingPoint: 'Saket, near Select Citywalk main entrance',
    whatsIncluded: ['Certified practitioner', 'Mat and bolster', 'Herbal tea'],
    whatToBring: ['Comfortable clothing', 'A small blanket if you like'],
    cancellationPolicy: CANCELLATION,
    safetyInformation: SAFE_ACTIVE,
    city: 'Delhi',
    country: 'India',
    durationMinutes: 90,
    priceAmount: 85000,
    priceCurrency: INR,
    language: 'English',
    maxParticipants: 12,
    featured: false,
    status: 'PUBLISHED',
  },
];

/** Deterministic, reliably-loading cover image for a seeded experience. */
export function seedCoverImageUrl(index: number): string {
  return `https://picsum.photos/seed/travell-experience-${index + 1}/800/600`;
}

/** 4 deterministic gallery images per experience. */
export function seedGalleryImageUrls(index: number): string[] {
  return [1, 2, 3, 4].map(
    (n) => `https://picsum.photos/seed/travell-experience-${index + 1}-${n}/800/600`,
  );
}

/** Deterministic host portrait/avatar. */
export function seedHostAvatarUrl(key: string): string {
  return `https://i.pravatar.cc/300?u=travell-host-${key}`;
}

/** Deterministic host hero/cover image. */
export function seedHostHeroImageUrl(key: string): string {
  return `https://picsum.photos/seed/travell-host-${key}/1000/700`;
}

/** 5 deterministic gallery images per host. */
export function seedHostGalleryUrls(key: string): string[] {
  return [1, 2, 3, 4, 5].map((n) => `https://picsum.photos/seed/travell-host-${key}-${n}/800/600`);
}
