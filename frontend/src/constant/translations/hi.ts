// Flat dictionary keyed by the literal English source string (not namespaced
// keys like "nav.dashboard") — see useTranslation.ts. t() falls back to the
// English literal whenever a key is missing here, so there is never a raw
// "missing key" string shown to a user.
//
// Style: business/UI nouns generally stay in English transliteration since
// that's how Indian users actually say them (e.g. "डैशबोर्ड" not a purist
// Hindi coinage). Grow this file incrementally as new screens are built —
// it does not need to be complete before shipping a screen.
export const HI_TRANSLATIONS: Record<string, string> = {
  Dashboard: "डैशबोर्ड",
  "Log in": "लॉग इन करें",
  Login: "लॉगिन",
  Logout: "लॉगआउट",
  Email: "ईमेल",
  Password: "पासवर्ड",
  "Email address": "ईमेल पता",
  "Log in to your agency": "अपनी एजेंसी में लॉग इन करें",
  "Invalid email or password.": "गलत ईमेल या पासवर्ड।",
  "Something went wrong. Please try again.": "कुछ गड़बड़ हो गई। कृपया दोबारा कोशिश करें।",
  Orders: "ऑर्डर",
  Customers: "ग्राहक",
  "Delivery Agents": "डिलीवरी एजेंट",
  Warehouses: "वेयरहाउस",
  Inventory: "इन्वेंटरी",
  "Total Orders": "कुल ऑर्डर",
  "Pending Orders": "लंबित ऑर्डर",
  "Delivered Orders": "डिलीवर किए गए ऑर्डर",
  "Udhar Outstanding": "बकाया उधार",
  "Total Collected": "कुल वसूली",
  Warehouse: "वेयरहाउस",
  "Delivery Agent": "डिलीवरी एजेंट",
  Consumer: "उपभोक्ता",
  Welcome: "स्वागत है",
  Settings: "सेटिंग्स",
  Language: "भाषा",
  Theme: "थीम",
  Light: "लाइट",
  Dark: "डार्क",
  Loading: "लोड हो रहा है",
  "Loading...": "लोड हो रहा है...",
};
