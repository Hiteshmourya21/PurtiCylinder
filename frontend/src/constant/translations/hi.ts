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

  // Common actions / labels
  Name: "नाम",
  Phone: "फ़ोन",
  Address: "पता",
  Status: "स्टेटस",
  Actions: "एक्शन",
  Active: "एक्टिव",
  Inactive: "इनएक्टिव",
  View: "देखें",
  Save: "सेव करें",
  "Save changes": "बदलाव सेव करें",
  Cancel: "रद्द करें",
  Assign: "असाइन करें",
  Amount: "राशि",
  Note: "नोट",
  Date: "तारीख",
  Type: "टाइप",
  Balance: "बैलेंस",
  Limit: "लिमिट",
  "Not set": "सेट नहीं है",
  Customer: "ग्राहक",
  Agent: "एजेंट",
  Payment: "पेमेंट",
  Placed: "प्लेस किया गया",
  Cylinders: "सिलेंडर",
  Filled: "भरे हुए",
  Empty: "खाली",
  General: "जनरल",
  Branding: "ब्रांडिंग",
  "Created successfully.": "सफलतापूर्वक बनाया गया।",

  // Customers
  "Add Customer": "ग्राहक जोड़ें",
  "Add a new customer": "नया ग्राहक जोड़ें",
  "No customers yet.": "अभी कोई ग्राहक नहीं है।",
  "Udhar Balance": "उधार बैलेंस",
  "Cylinders at Home": "घर पर सिलेंडर",
  "Customer not found.": "ग्राहक नहीं मिला।",
  "Cylinder Price Overrides": "सिलेंडर की विशेष कीमत",
  "Leave a field at 0 to use the agency's default price for that cylinder type.":
    "0 छोड़ने पर एजेंसी की डिफ़ॉल्ट कीमत लागू होगी।",
  "Prices updated.": "कीमतें अपडेट हो गईं।",

  // Delivery agents
  "Add Delivery Agent": "डिलीवरी एजेंट जोड़ें",
  "Add a new delivery agent": "नया डिलीवरी एजेंट जोड़ें",
  "No delivery agents yet.": "अभी कोई डिलीवरी एजेंट नहीं है।",
  "Truck Inventory": "ट्रक इन्वेंटरी",
  "Assigned Orders": "असाइन किए गए ऑर्डर",
  "No orders assigned.": "कोई ऑर्डर असाइन नहीं है।",
  "Delivery agent not found.": "डिलीवरी एजेंट नहीं मिला।",

  // Udhar / ledger
  "Udhar Statement": "उधार स्टेटमेंट",
  "No ledger entries yet.": "अभी कोई एंट्री नहीं है।",
  "Udhar Given": "उधार दिया गया",
  "Payment Received": "पेमेंट मिला",
  "Order (Credit)": "ऑर्डर (उधार)",
  Adjustment: "समायोजन",
  "Give Udhar": "उधार दें",
  "Give udhar to this customer": "इस ग्राहक को उधार दें",
  "Record Repayment": "भुगतान दर्ज करें",
  "Record a repayment": "भुगतान दर्ज करें",
  "Enter an amount greater than zero.": "शून्य से ज़्यादा राशि दर्ज करें।",
  "Udhar recorded.": "उधार दर्ज हो गया।",
  "Repayment recorded.": "भुगतान दर्ज हो गया।",

  // Warehouses
  "Add Warehouse": "वेयरहाउस जोड़ें",
  "Add a new warehouse": "नया वेयरहाउस जोड़ें",
  "Your current plan allows one warehouse. Upgrade to add more.":
    "आपका प्लान एक ही वेयरहाउस की अनुमति देता है। और जोड़ने के लिए अपग्रेड करें।",
  Default: "डिफ़ॉल्ट",
  "Cylinder Type": "सिलेंडर टाइप",
  "No stock recorded yet.": "अभी कोई स्टॉक दर्ज नहीं है।",
  "Warehouse created.": "वेयरहाउस बन गया।",
  "Receive Filled from Factory": "फैक्ट्री से भरे सिलेंडर लें",
  "Send Empties to Factory": "फैक्ट्री को खाली सिलेंडर भेजें",
  "Stock updated.": "स्टॉक अपडेट हो गया।",
  "Transfer Stock": "स्टॉक ट्रांसफर करें",
  "Transfer from": "यहाँ से ट्रांसफर करें",
  "To warehouse": "किस वेयरहाउस में",
  "Select a warehouse": "एक वेयरहाउस चुनें",
  "Stock transferred.": "स्टॉक ट्रांसफर हो गया।",
  Restock: "स्टॉक भरें",
  "Refill from Factory": "फैक्ट्री से भरें",
  "Transfer Between Warehouses": "वेयरहाउसों के बीच ट्रांसफर",
  "From warehouse": "किस वेयरहाउस से",
  "Select both warehouses.": "दोनों वेयरहाउस चुनें।",
  "Enter a quantity greater than zero.": "शून्य से अधिक मात्रा दर्ज करें।",

  // Orders
  "Place Order": "ऑर्डर प्लेस करें",
  "Place a new order": "नया ऑर्डर प्लेस करें",
  "Select a customer": "एक ग्राहक चुनें",
  "Select a customer.": "एक ग्राहक चुनें।",
  "Enter at least one cylinder quantity.": "कम से कम एक सिलेंडर की मात्रा दर्ज करें।",
  "Order placed.": "ऑर्डर प्लेस हो गया।",
  "Order cancelled.": "ऑर्डर रद्द हो गया।",
  "No orders yet.": "अभी कोई ऑर्डर नहीं है।",
  "Assign a delivery agent": "डिलीवरी एजेंट असाइन करें",
  "Select an agent": "एक एजेंट चुनें",
  "Agent assigned.": "एजेंट असाइन हो गया।",

  // Settings
  "Agency Settings": "एजेंसी सेटिंग्स",
  "These apply agency-wide — no code change needed to onboard a different cylinder lineup.":
    "ये पूरी एजेंसी पर लागू होते हैं — नए सिलेंडर टाइप जोड़ने के लिए कोड बदलने की ज़रूरत नहीं।",
  "Cylinder types (kg, comma-separated)": "सिलेंडर टाइप (kg, कॉमा से अलग करें)",
  "Default price per cylinder type": "हर सिलेंडर टाइप की डिफ़ॉल्ट कीमत",
  "Default udhar limit for new customers": "नए ग्राहकों के लिए डिफ़ॉल्ट उधार लिमिट",
  "Settings saved.": "सेटिंग्स सेव हो गईं।",
  "Pick your brand color — it applies across the whole app immediately, for every user in your agency.":
    "अपना ब्रांड कलर चुनें — यह आपकी एजेंसी के हर यूज़र के लिए तुरंत पूरे ऐप पर लागू होगा।",
  "Brand color (light mode)": "ब्रांड कलर (लाइट मोड)",
  "Brand color (dark mode)": "ब्रांड कलर (डार्क मोड)",

  // Order statuses
  Pending: "लंबित",
  Assigned: "असाइन किया गया",
  "Picked Up": "उठा लिया गया",
  "In Transit": "रास्ते में",
  "Partially Delivered": "आंशिक डिलीवर",
  Delivered: "डिलीवर हो गया",
  Cancelled: "रद्द",
  Unpaid: "बकाया",
  "Partially Paid": "आंशिक भुगतान",
  Paid: "भुगतान हो गया",

  // Order detail (shared by admin/user/delivery order-detail pages)
  "Back to orders": "ऑर्डर पर वापस जाएं",
  "Cancel order": "ऑर्डर रद्द करें",
  "Order details": "ऑर्डर की जानकारी",
  "Not assigned": "असाइन नहीं किया गया",
  "Not assigned yet": "अभी असाइन नहीं हुआ",
  "Cylinders ordered": "ऑर्डर किए गए सिलेंडर",
  "Cylinders remaining to deliver": "डिलीवर होना बाकी सिलेंडर",
  "Remaining to deliver": "डिलीवर होना बाकी",
  "Total amount": "कुल राशि",
  "Collected / Remaining": "वसूली / बाकी",
  "Source warehouse": "स्रोत वेयरहाउस",
  "Payment history": "भुगतान इतिहास",
  "Activity timeline": "गतिविधि टाइमलाइन",
  "Order status": "ऑर्डर स्टेटस",
  "No activity recorded yet.": "अभी कोई गतिविधि दर्ज नहीं है।",
  "Live delivery tracking": "लाइव डिलीवरी ट्रैकिंग",
  "Your delivery": "आपकी डिलीवरी",
  "Last known location": "आखिरी ज्ञात लोकेशन",
  "Location updated": "लोकेशन अपडेट हुई",
  Updated: "अपडेट किया गया",
  "Location not shared yet.": "अभी लोकेशन शेयर नहीं हुई।",
  "Waiting for the agent's location...": "एजेंट की लोकेशन का इंतज़ार है...",
  "Order not found.": "ऑर्डर नहीं मिला।",
  "Back to my orders": "मेरे ऑर्डर पर वापस जाएं",
  Order: "ऑर्डर",

  // Order activity event labels
  "Order created": "ऑर्डर बनाया गया",
  "Assigned to delivery agent": "डिलीवरी एजेंट को असाइन किया गया",
  "Picked up from warehouse": "वेयरहाउस से उठाया गया",
  "Out for delivery": "डिलीवरी के लिए निकल गया",
  "Partially delivered": "आंशिक रूप से डिलीवर हुआ",
  "Payment recorded": "भुगतान दर्ज हुआ",

  // Payment methods (raw values, rendered directly via t())
  cash: "नकद",
  upi: "यूपीआई",
  card: "कार्ड",
  credit: "उधार",
  Cash: "नकद",
  UPI: "यूपीआई",
  Card: "कार्ड",
  "Credit (Udhar)": "क्रेडिट (उधार)",
  Method: "तरीका",

  // Invoice / receipt
  "Invoice / Receipt": "इनवॉइस / रसीद",
  Preview: "पूर्वावलोकन",
  "Invoice preview": "इनवॉइस पूर्वावलोकन",
  "Print / Save as PDF": "प्रिंट / PDF के रूप में सेव करें",
  "Billed to": "बिल किसे किया गया",
  "Cylinder type": "सिलेंडर टाइप",
  Qty: "मात्रा",
  "No line items": "कोई आइटम नहीं",
  Total: "कुल",
  Collected: "वसूल",
  Payments: "भुगतान",

  // Pagination (DataTablePagination, shared by every portal's list pages)
  "Showing {{from}}-{{to}} of {{total}}": "{{total}} में से {{from}}-{{to}} दिखाया जा रहा है",
  "No results": "कोई परिणाम नहीं",
  Page: "पेज",

  // Date range / search filters (shared by admin's Orders/Customers/Transactions pages)
  Today: "आज",
  "Last 7 days": "पिछले 7 दिन",
  "Last 30 days": "पिछले 30 दिन",
  "Custom range": "कस्टम रेंज",
  to: "से",
  "Search...": "खोजें...",

  // Notifications
  Notifications: "सूचनाएं",
  "Mark all read": "सभी पढ़ा हुआ मार्क करें",
  "No notifications yet.": "अभी कोई सूचना नहीं है।",

  // Login validation
  "Enter a valid email address": "सही ईमेल पता दर्ज करें",
  "Password is required": "पासवर्ड ज़रूरी है",

  // Customer (/user) portal
  Account: "अकाउंट",
  Profile: "प्रोफ़ाइल",
  "Profile updated.": "प्रोफ़ाइल अपडेट हो गई।",
  "My Orders": "मेरे ऑर्डर",
  "Every order you've placed, and where it stands.": "आपके सभी ऑर्डर और उनकी मौजूदा स्थिति।",
  "All statuses": "सभी स्टेटस",
  "No orders found": "कोई ऑर्डर नहीं मिला",
  "Try a different filter.": "कोई और फ़िल्टर आज़माएं।",
  "Location is not available on this device.": "इस डिवाइस पर लोकेशन उपलब्ध नहीं है।",
  "Delivery location saved.": "डिलीवरी लोकेशन सेव हो गई।",
  "Could not get your location.": "आपकी लोकेशन नहीं मिल सकी।",
  "Manage your profile and delivery address.": "अपनी प्रोफ़ाइल और डिलीवरी पता प्रबंधित करें।",
  "Delivery location": "डिलीवरी लोकेशन",
  "Your delivery location is saved. Update it any time from your current location.":
    "आपकी डिलीवरी लोकेशन सेव है। जब चाहें अपनी मौजूदा लोकेशन से अपडेट करें।",
  "Share your location so delivery agents can find you.": "अपनी लोकेशन शेयर करें ताकि डिलीवरी एजेंट आपको ढूंढ सकें।",
  "Use my current location": "मेरी मौजूदा लोकेशन इस्तेमाल करें",
  "Udhar & Payments": "उधार और भुगतान",
  "Your credit balance and payment history.": "आपका उधार बैलेंस और भुगतान इतिहास।",
  "Current balance": "मौजूदा बैलेंस",
  "Here's what's happening with your cylinders and orders.": "आपके सिलेंडर और ऑर्डर की मौजूदा स्थिति यहाँ है।",
  "Order Cylinders": "सिलेंडर ऑर्डर करें",
  "Active Orders": "चालू ऑर्डर",
  "Recent Orders": "हाल के ऑर्डर",
  "View all": "सभी देखें",
  "You haven't placed any orders yet.": "आपने अभी तक कोई ऑर्डर नहीं दिया है।",
  "Choose the cylinders you need and place your order.": "अपनी ज़रूरत के सिलेंडर चुनें और ऑर्डर दें।",
  "No cylinder types are configured yet.": "अभी कोई सिलेंडर टाइप सेट नहीं है।",
  "Available cylinders": "उपलब्ध सिलेंडर",
  cylinder: "सिलेंडर",
  Quantity: "मात्रा",
  "Estimated total": "अनुमानित कुल",

  // Delivery-agent (/delivery) portal
  "My Deliveries": "मेरी डिलीवरी",
  "Orders assigned to you.": "आपको असाइन किए गए ऑर्डर।",
  All: "सभी",
  "No deliveries": "कोई डिलीवरी नहीं",
  "You have no orders in this view.": "इस व्यू में आपका कोई ऑर्डर नहीं है।",
  "Marked as picked up.": "पिकअप के रूप में मार्क किया गया।",
  "Start Pickup": "पिकअप शुरू करें",
  "Marked as out for delivery.": "डिलीवरी के लिए निकला हुआ मार्क किया गया।",
  "Start Delivery": "डिलीवरी शुरू करें",
  "Manage your profile.": "अपनी प्रोफ़ाइल प्रबंधित करें।",
  "Back to my deliveries": "मेरी डिलीवरी पर वापस जाएं",
  "No contact info on file.": "कोई संपर्क जानकारी दर्ज नहीं है।",
  "Cylinders to deliver": "डिलीवर करने वाले सिलेंडर",
  "Amount remaining": "बकाया राशि",
  "Complete Delivery": "डिलीवरी पूरी करें",
  "Complete delivery": "डिलीवरी पूरी करें",
  "Cylinders delivered": "डिलीवर किए गए सिलेंडर",
  "Empty cylinders collected": "इकट्ठा किए गए खाली सिलेंडर",
  "Record a payment": "भुगतान दर्ज करें",
  "Receipt number (optional)": "रसीद नंबर (वैकल्पिक)",
  "Delivery completed.": "डिलीवरी पूरी हो गई।",
  "Nearby Orders": "आस-पास के ऑर्डर",
  "Unassigned orders near your current location, closest first.":
    "आपकी मौजूदा लोकेशन के पास के असाइन न किए गए ऑर्डर, नज़दीकी सबसे पहले।",
  "No nearby orders": "आस-पास कोई ऑर्डर नहीं",
  "There are no unassigned orders near you right now.": "अभी आपके आस-पास कोई असाइन न किया गया ऑर्डर नहीं है।",
  "Distance unknown": "दूरी अज्ञात",
  Available: "उपलब्ध",
  "On delivery": "डिलीवरी पर",
  "You're now available.": "अब आप उपलब्ध हैं।",
  "You're now off-duty.": "अब आप ऑफ-ड्यूटी हैं।",
  "Log in to your account": "अपने अकाउंट में लॉग इन करें",
  "Log in to your delivery account": "अपने डिलीवरी अकाउंट में लॉग इन करें",

  // Live tracking map (admin)
  "Live Tracking": "लाइव ट्रैकिंग",
  "Live Delivery Tracking": "लाइव डिलीवरी ट्रैकिंग",
  "Current locations of agents who are actively out on a delivery.":
    "जो एजेंट अभी डिलीवरी पर निकले हैं उनकी मौजूदा लोकेशन।",
  "No active deliveries": "कोई चालू डिलीवरी नहीं",
  "Agents will appear here once they're out on a delivery and sharing their location.":
    "जैसे ही एजेंट डिलीवरी पर निकलेंगे और लोकेशन शेयर करेंगे, वे यहाँ दिखेंगे।",
  "Active Agents": "सक्रिय एजेंट",
  Idle: "खाली",
  "Delivering to": "डिलीवर कर रहे हैं",

  // Verification flow (agent -> customer -> admin), completed status
  Completed: "पूरा हुआ",
  Unassigned: "असाइन नहीं",
  Verify: "सत्यापित करें",
  "Verify & Complete Order": "सत्यापित करें और ऑर्डर पूरा करें",
  "Order verified and completed.": "ऑर्डर सत्यापित होकर पूरा हो गया।",
  Verification: "सत्यापन",
  "Customer confirmed receipt": "ग्राहक ने प्राप्ति की पुष्टि की",
  Confirmed: "पुष्टि हुई",
  "Not yet": "अभी नहीं",
  "Overpayment awaiting reconciliation": "अतिरिक्त भुगतान समायोजन के इंतज़ार में",
  "Agent's unreconciled cash": "एजेंट के पास बिना समायोजित नकद",
  "This customer is over their udhar limit — raise their limit or record a repayment before completing.":
    "यह ग्राहक अपनी उधार सीमा से ऊपर है — पूरा करने से पहले सीमा बढ़ाएं या भुगतान दर्ज करें।",
  "View customer": "ग्राहक देखें",
  "This order is fully completed.": "यह ऑर्डर पूरी तरह पूरा हो गया है।",
  "Confirm your delivery": "अपनी डिलीवरी की पुष्टि करें",
  "Please confirm you received your cylinders so we can close out this order.":
    "कृपया पुष्टि करें कि आपको सिलेंडर मिल गए हैं ताकि हम यह ऑर्डर बंद कर सकें।",
  "Confirm Delivery": "डिलीवरी की पुष्टि करें",
  "Thanks for confirming!": "पुष्टि करने के लिए धन्यवाद!",
  "You confirmed this delivery": "आपने इस डिलीवरी की पुष्टि की",
  "Order completed": "ऑर्डर पूरा हुआ",
  "Customer confirmed delivery": "ग्राहक ने डिलीवरी की पुष्टि की",
  "Verified by admin": "एडमिन द्वारा सत्यापित",
  "Delivered — waiting on customer and admin verification.": "डिलीवर हो गया — ग्राहक और एडमिन के सत्यापन का इंतज़ार है।",
  "Partial delivery recorded.": "आंशिक डिलीवरी दर्ज हो गई।",
  "Awaiting Verification": "सत्यापन का इंतज़ार",

  // Truck inventory / location sharing (delivery portal)
  "My Truck": "मेरा ट्रक",
  "{{count}} in your truck": "आपके ट्रक में {{count}}",
  "You only have {{count}} × {{type}}kg in your truck.": "आपके ट्रक में सिर्फ़ {{count}} × {{type}}kg है।",
  "Sharing location": "लोकेशन शेयर हो रही है",
  "Location off": "लोकेशन बंद",
  "Sharing your live location now.": "अब आपकी लाइव लोकेशन शेयर हो रही है।",
  "Unreconciled Cash": "बिना समायोजित नकद",
  "Filled Cylinders in Truck": "ट्रक में भरे सिलेंडर",
  "Recent Activity": "हाल की गतिविधि",
  "No activity in this range.": "इस अवधि में कोई गतिविधि नहीं।",
  "All agents": "सभी एजेंट",

  // Udhar limit (customer detail, admin)
  "Udhar Limit": "उधार सीमा",
  "No limit": "कोई सीमा नहीं",
  "Orders for this customer can't be marked complete once their udhar balance crosses this limit, until it's raised or repaid.":
    "इस ग्राहक का उधार बैलेंस इस सीमा को पार करने पर, जब तक सीमा बढ़ाई न जाए या भुगतान न हो, ऑर्डर पूरे नहीं किए जा सकते।",
  "Current balance {{balance}} is already over this limit.": "मौजूदा बैलेंस {{balance}} पहले से ही इस सीमा से ऊपर है।",
  "Enter a valid limit amount.": "एक सही सीमा राशि दर्ज करें।",
  "Udhar limit updated.": "उधार सीमा अपडेट हो गई।",

  // Empty-cylinder pickup / return (delivery portal), single-active-delivery
  "Collect Empties": "खाली सिलेंडर लें",
  "Collect empties from a customer": "किसी ग्राहक से खाली सिलेंडर लें",
  "This customer has these cylinders on record — you can only collect up to that many.":
    "इस ग्राहक के पास दर्ज इतने सिलेंडर हैं — आप इतने ही ले सकते हैं।",
  "{{count}} at customer": "ग्राहक के पास {{count}}",
  "Empties collected.": "खाली सिलेंडर ले लिए गए।",
  "Return Empties": "खाली सिलेंडर लौटाएं",
  "Return empties to a warehouse": "वेयरहाउस में खाली सिलेंडर लौटाएं",
  "You don't have any empties in your truck.": "आपके ट्रक में कोई खाली सिलेंडर नहीं है।",
  "Empties returned.": "खाली सिलेंडर लौटा दिए गए।",
  "Finish your current delivery before starting another.": "दूसरी डिलीवरी शुरू करने से पहले मौजूदा डिलीवरी पूरी करें।",

  // Live tracking map — updated description + queue view
  "Current agent locations, their order queue, and a route line to whoever they're actively delivering to.":
    "एजेंट की मौजूदा लोकेशन, उनकी ऑर्डर सूची, और वे जिसे डिलीवर कर रहे हैं उसका रूट।",

  // Invoice redesign
  Invoice: "इनवॉइस",
  Receipt: "रसीद",
  "Gas Agency": "गैस एजेंसी",
  "Commercial Cylinder Supply": "कमर्शियल सिलेंडर सप्लाई",
  "Invoice date": "इनवॉइस तारीख",
  Description: "विवरण",
  Rate: "दर",
  Cylinder: "सिलेंडर",
  "Amount Paid": "भुगतान की गई राशि",
  "Balance Due": "बकाया राशि",
  "This is a system-generated invoice and does not require a signature.":
    "यह एक सिस्टम-जनरेटेड इनवॉइस है और इस पर हस्ताक्षर की ज़रूरत नहीं है।",
  "Thank you for your business": "आपके व्यापार के लिए धन्यवाद",

  // Action Center (POS mode)
  "Action Center": "एक्शन सेंटर",
  "Everything that needs your attention right now, in one place.":
    "जिन चीज़ों पर अभी आपका ध्यान चाहिए, वे सब एक जगह पर।",
  "{{count}} pending": "{{count}} लंबित",
  "Needs Assignment": "असाइनमेंट चाहिए",
  "No orders waiting for assignment.": "असाइनमेंट के इंतज़ार में कोई ऑर्डर नहीं है।",
  "Needs Verification": "सत्यापन चाहिए",
  "No orders waiting for verification.": "सत्यापन के इंतज़ार में कोई ऑर्डर नहीं है।",
  "Low Stock": "कम स्टॉक",
  "Stock levels look healthy.": "स्टॉक स्तर ठीक दिख रहे हैं।",

  // Restock dialog polish (Action Center)
  "Currently in this warehouse": "इस वेयरहाउस में अभी",
  "Available to transfer": "ट्रांसफर के लिए उपलब्ध",
  "{{stock}} × {{type}}kg available at the source warehouse.":
    "स्रोत वेयरहाउस में सिर्फ़ {{stock}} × {{type}}kg उपलब्ध है।",

  // Price overrides prefill
  "Prefilled with the agency's default price — change a field to set a custom rate for this customer.":
    "एजेंसी की डिफ़ॉल्ट कीमत से भरा गया है — इस ग्राहक के लिए अलग दर सेट करने हेतु फ़ील्ड बदलें।",

  // Delivery OTP
  "Delivery OTP": "डिलीवरी OTP",
  "Ask the customer for their OTP": "ग्राहक से उनका OTP पूछें",
  "Enter the OTP the customer read out to you.": "ग्राहक द्वारा बताया गया OTP दर्ज करें।",
  "Share this with the delivery agent only when they're at the door.":
    "यह OTP डिलीवरी एजेंट को सिर्फ़ तभी बताएं जब वे दरवाज़े पर हों।",
  "Read this out to the delivery agent when they arrive to confirm your delivery.":
    "जब डिलीवरी एजेंट पहुंचे, तो अपनी डिलीवरी की पुष्टि के लिए यह OTP उन्हें बताएं।",

  // Pickup request/approve flow
  "Request Pickup": "पिकअप का अनुरोध करें",
  "Request cylinder pickup": "सिलेंडर पिकअप का अनुरोध करें",
  "The customer will need to approve this before it's collected.":
    "इसे इकट्ठा करने से पहले ग्राहक को इसे स्वीकृत करना होगा।",
  "Cylinder types to collect": "इकट्ठा करने के लिए सिलेंडर टाइप",
  "Send Request": "अनुरोध भेजें",
  "Pickup request sent — waiting on the customer to approve.":
    "पिकअप अनुरोध भेज दिया गया — ग्राहक की स्वीकृति का इंतज़ार है।",
  "Cylinder Pickup Requests": "सिलेंडर पिकअप अनुरोध",
  "{{agent}} wants to pick up": "{{agent}} पिकअप करना चाहते हैं",
  Decline: "अस्वीकार करें",
  "Request declined.": "अनुरोध अस्वीकार कर दिया गया।",
  Approve: "स्वीकृत करें",
  "Pickup approved.": "पिकअप स्वीकृत हुआ।",
  "Recent Pickup Requests": "हाल के पिकअप अनुरोध",
  Waiting: "इंतज़ार में",
  Approved: "स्वीकृत",
  Declined: "अस्वीकृत",

  // Disable login toggle (customer/agent detail)
  "Disable Login": "लॉगिन बंद करें",
  "Enable Login": "लॉगिन चालू करें",
  "Login disabled.": "लॉगिन बंद कर दिया गया।",
  "Login enabled.": "लॉगिन चालू कर दिया गया।",

  // Customer trends / agent performance tabs
  Overview: "अवलोकन",
  Trends: "रुझान",
  Performance: "प्रदर्शन",
  "No orders yet — trends will appear once this customer starts ordering.":
    "अभी कोई ऑर्डर नहीं — जब यह ग्राहक ऑर्डर करना शुरू करेगा तो रुझान यहाँ दिखेंगे।",
  "Orders Over Time": "समय के साथ ऑर्डर",
  "Spend Over Time": "समय के साथ खर्च",
  Spend: "खर्च",
  "Cylinder Type Breakdown": "सिलेंडर टाइप के अनुसार विवरण",
  "Deliveries Over Time": "समय के साथ डिलीवरी",
  "Cylinders Delivered vs. Collected": "डिलीवर बनाम इकट्ठा किए गए सिलेंडर",
  "Collected (empty)": "इकट्ठा किए गए (खाली)",
  "Cylinders Delivered by Type": "टाइप के अनुसार डिलीवर सिलेंडर",
  "Empty Cylinders Collected by Type": "टाइप के अनुसार इकट्ठा किए गए खाली सिलेंडर",
  Deliveries: "डिलीवरी",

  // Advanced analytics (period-over-period growth)
  "Advanced Analytics": "एडवांस्ड एनालिटिक्स",
  "Growth compared to the same length period immediately before this one.":
    "इससे ठीक पहले की समान अवधि की तुलना में वृद्धि।",
  Revenue: "राजस्व",
  "New Customers": "नए ग्राहक",
  "Cylinders Ordered": "ऑर्डर किए गए सिलेंडर",
  New: "नया",
  "vs previous period": "पिछली अवधि की तुलना में",

  // Utility portal — shared
  Slug: "स्लग",
  Owner: "मालिक",
  Created: "बनाया गया",
  Suspend: "निलंबित करें",
  Reactivate: "फिर से सक्रिय करें",
  Suspended: "निलंबित",
  Archived: "आर्काइव किया गया",
  Delete: "हटाएं",
  Edit: "संपादित करें",
  Deactivate: "निष्क्रिय करें",
  Deactivated: "निष्क्रिय",
  "Platform staff login": "प्लेटफ़ॉर्म स्टाफ़ लॉगिन",
  "This login is for platform staff only.": "यह लॉगिन केवल प्लेटफ़ॉर्म स्टाफ़ के लिए है।",

  // Utility portal — agencies
  Agencies: "एजेंसियां",
  "Every agency on the platform.": "प्लेटफ़ॉर्म पर हर एजेंसी।",
  "No agencies found": "कोई एजेंसी नहीं मिली",
  "Try adjusting your search or filters, or register a new agency.":
    "अपनी खोज या फ़िल्टर बदलें, या एक नई एजेंसी पंजीकृत करें।",
  "No plan": "कोई प्लान नहीं",
  "Register Agency": "एजेंसी पंजीकृत करें",
  "Register a new agency": "एक नई एजेंसी पंजीकृत करें",
  "Agency Name": "एजेंसी का नाम",
  "Admin Name": "एडमिन का नाम",
  "Admin Email": "एडमिन ईमेल",
  "Admin Password": "एडमिन पासवर्ड",
  "Fill in every field — the admin password must be at least 6 characters.":
    "हर फ़ील्ड भरें — एडमिन पासवर्ड कम से कम 6 अक्षर का होना चाहिए।",
  "Agency created.": "एजेंसी बन गई।",
  "Back to agencies": "एजेंसियों पर वापस जाएं",
  "Agency reactivated.": "एजेंसी फिर से सक्रिय हो गई।",
  "Agency suspended.": "एजेंसी निलंबित हो गई।",
  "Agency archived.": "एजेंसी आर्काइव हो गई।",
  "Archive this agency? Its data is kept and nothing is deleted, but it's hidden from the default list and its users stay suspended.":
    "इस एजेंसी को आर्काइव करें? इसका डेटा सुरक्षित रहेगा और कुछ भी हटेगा नहीं, लेकिन यह डिफ़ॉल्ट सूची से छिप जाएगी और इसके यूज़र निलंबित रहेंगे।",
  "Assigned Plan": "असाइन किया गया प्लान",
  "No plan assigned": "कोई प्लान असाइन नहीं है",
  "Plan assigned.": "प्लान असाइन हो गया।",
  "Editing these fields changes the plan for every agency currently on it.":
    "इन फ़ील्ड को बदलने से यह प्लान इस्तेमाल करने वाली हर एजेंसी के लिए बदल जाएगा।",
  "Save Plan Changes": "प्लान में बदलाव सेव करें",
  "No add-ons assigned.": "कोई ऐड-ऑन असाइन नहीं है।",
  "Assign an add-on": "एक ऐड-ऑन असाइन करें",
  "Select an add-on": "एक ऐड-ऑन चुनें",
  "Add-on assigned.": "ऐड-ऑन असाइन हो गया।",
  "Add-on removed.": "ऐड-ऑन हटा दिया गया।",

  // Utility portal — plans
  Plan: "प्लान",
  Plans: "प्लान्स",
  "Subscription tiers agencies can be assigned to.": "सब्सक्रिप्शन स्तर जिन्हें एजेंसियों को असाइन किया जा सकता है।",
  "No plans yet": "अभी कोई प्लान नहीं",
  "Create your first plan to get started.": "शुरू करने के लिए अपना पहला प्लान बनाएं।",
  "Create Plan": "प्लान बनाएं",
  "Edit Plan": "प्लान संपादित करें",
  "Name and slug are required.": "नाम और स्लग ज़रूरी हैं।",
  "Plan updated.": "प्लान अपडेट हो गया।",
  "Plan created.": "प्लान बन गया।",
  "Plan deactivated.": "प्लान निष्क्रिय कर दिया गया।",
  "Billing Period": "बिलिंग अवधि",
  Monthly: "मासिक",
  Quarterly: "त्रैमासिक",
  Annual: "वार्षिक",
  Price: "कीमत",
  "Default Plan": "डिफ़ॉल्ट प्लान",
  Limits: "सीमाएं",
  Unlimited: "असीमित",
  Features: "फीचर्स",
  "Max Warehouses": "अधिकतम वेयरहाउस",
  "Max Delivery Agents": "अधिकतम डिलीवरी एजेंट",
  "Max Consumers": "अधिकतम ग्राहक",
  "Max Orders / Month": "अधिकतम ऑर्डर / माह",
  "Multi-Warehouse": "मल्टी-वेयरहाउस",
  "Analytics Export": "एनालिटिक्स एक्सपोर्ट",
  "White-Label Branding": "व्हाइट-लेबल ब्रांडिंग",
  "Push Notifications": "पुश सूचनाएं",
  "Udhar Management": "उधार प्रबंधन",

  // Utility portal — add-ons
  "Add-ons": "ऐड-ऑन",
  "Paid extras agencies can opt into, independent of their plan.":
    "भुगतान वाले अतिरिक्त फीचर जो एजेंसियां अपने प्लान से अलग चुन सकती हैं।",
  "No add-ons yet": "अभी कोई ऐड-ऑन नहीं",
  "Create your first add-on to get started.": "शुरू करने के लिए अपना पहला ऐड-ऑन बनाएं।",
  "Feature Unlocked": "अनलॉक किया गया फीचर",
  "Create Add-on": "ऐड-ऑन बनाएं",
  "Edit Add-on": "ऐड-ऑन संपादित करें",
  "Add-on created.": "ऐड-ऑन बन गया।",
  "Add-on updated.": "ऐड-ऑन अपडेट हो गया।",
  "Add-on deactivated.": "ऐड-ऑन निष्क्रिय कर दिया गया।",

  // Cross-portal login links
  "Looking for a different login?": "किसी और लॉगिन की तलाश है?",
  "Agency Admin": "एजेंसी एडमिन",

  // Admin "My Plan" page
  "My Plan": "मेरा प्लान",
  "Your current plan, limits, and perks.": "आपका मौजूदा प्लान, सीमाएं, और सुविधाएं।",
  Included: "शामिल",
  "Not included": "शामिल नहीं",
  "Usage & Limits": "उपयोग और सीमाएं",
  "No add-ons active.": "कोई ऐड-ऑन सक्रिय नहीं है।",
  monthly: "मासिक",
  quarterly: "त्रैमासिक",
  annual: "वार्षिक",

  // Feature-gating locked notices
  "Udhar Management isn't included in your current plan": "उधार प्रबंधन आपके मौजूदा प्लान में शामिल नहीं है",
  "Ask your platform administrator to enable it to see transactions here.":
    "यहां लेनदेन देखने के लिए अपने प्लेटफ़ॉर्म एडमिन से इसे चालू करने को कहें।",
  "Udhar isn't available for your account": "आपके खाते के लिए उधार उपलब्ध नहीं है",
  "Your agency hasn't enabled udhar management.": "आपकी एजेंसी ने उधार प्रबंधन चालू नहीं किया है।",

  // Live Tracking add-on gating
  "Live Tracking isn't enabled for your agency": "आपकी एजेंसी के लिए लाइव ट्रैकिंग चालू नहीं है",
  "Ask your platform administrator to add the Live Tracking add-on.":
    "अपने प्लेटफ़ॉर्म एडमिन से लाइव ट्रैकिंग ऐड-ऑन जोड़ने को कहें।",
  "Live tracking isn't enabled for your agency. Ask your admin to add the Live Tracking add-on.":
    "आपकी एजेंसी के लिए लाइव ट्रैकिंग चालू नहीं है। अपने एडमिन से लाइव ट्रैकिंग ऐड-ऑन जोड़ने को कहें।",
};
