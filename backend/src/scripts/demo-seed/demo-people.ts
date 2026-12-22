// Made-up names. Nobody here is a real customer.
export const AGENT_NAMES = ['Raju Yadav', 'Salim Shaikh', 'Vikas Pawar', 'Deepak Kumar'];

const FIRST = ['Sunita', 'Ramesh', 'Farida', 'Anil', 'Kavita', 'Suresh', 'Meena', 'Imran', 'Pooja', 'Mahesh'];
const LAST = ['Sharma', 'Patil', 'Khan', 'Verma', 'Joshi', 'Gupta'];
/** 60 homes, each with a different name. */
export const HOME_NAMES = LAST.flatMap((last) => FIRST.map((first) => `${first} ${last}`));

/** 20 businesses. */
export const BUSINESS_NAMES = [
  'Annapurna Bhojanalay',
  'Hotel Sai Palace',
  'Shree Krishna Sweets',
  'Royal Biryani House',
  'Udupi Corner',
  'Punjabi Rasoi',
  'Green Leaf Restaurant',
  'Maa Tiffin Service',
  'City Bakery',
  'Chai Point Canteen',
  'Balaji Caterers',
  'New Star Dhaba',
  'Spice Garden',
  'Laxmi Farsan',
  'Hostel Mess No. 2',
  'Hill View Hotel',
  'Gurukul School Kitchen',
  'Rajwada Thali',
  'Momo Junction',
  'Coastal Kitchen',
];

/** Two areas for each agent, in the same order as AGENT_NAMES. */
export const AREAS = [
  'Station Road',
  'Market Yard',
  'Sector 4',
  'Sector 9',
  'Lake View',
  'Old Town',
  'Tilak Nagar',
  'Industrial Area',
];
