import type { LegalContent } from "./types";

// Describes what the code really does. Change it together with the code: a new
// field, a new outside service or a new use of data belongs here.
export const PRIVACY: LegalContent = {
  en: {
    title: "Privacy Policy",
    intro:
      "CylinderKhata is an app and website that LPG cylinder agencies use to run orders, deliveries, stock and credit. This page says what personal data it holds, why, and what you can do about it.",
    sections: [
      {
        heading: "Who is responsible",
        blocks: [
          "CylinderKhata is run by {{company}}, {{address}} (“we”).",
          "If you are a customer, delivery agent or manager, your agency added you. The agency decides what is recorded about you and why. We store and process it for the agency.",
          "For agency owners, and for people who ask us for a demo, we decide ourselves how the data is used.",
        ],
      },
      {
        heading: "What we hold",
        blocks: [
          {
            rows: [
              [
                "Everyone with an account",
                "Name, email address, phone number, role, language, and a scrambled form of your password that we can't read.",
              ],
              [
                "Customers",
                "Delivery address, area, delivery location if you, your agency or the delivery agent at your door saves it, GST number if you gave one, prices, orders, payments, udhar, the cylinders you hold, the ratings you give, and photos the delivery agent takes of a delivery.",
              ],
              [
                "Delivery agents",
                "Current location while location sharing is on and the app is open, duty status, deliveries, cash collected, cylinders on the truck, targets, and the ratings customers give your deliveries (only the agency sees them). If the agency uses attendance: when and where you clock in and out, and when you open or close the app.",
              ],
              [
                "Managers",
                "The warehouse you look after, what you are allowed to do, and a record of the actions you take.",
              ],
              ["Phones with the app", "A notification code from Google, so that we can send you alerts."],
              [
                "People who ask for a demo",
                "Name, agency name, phone number, and roughly how many orders you handle in a day.",
              ],
            ],
          },
          "We keep only a delivery agent's latest location, not the route they took. Location is never collected while the app is closed.",
          "We record how a payment was made and how much it was. We never ask for card numbers, UPI PINs or bank passwords.",
        ],
      },
      {
        heading: "Why we use it",
        blocks: [
          {
            list: [
              "To take, deliver and bill cylinder orders.",
              "To show the agency and the customer the same khata.",
              "To let the agency see where its agents are during deliveries, and pick the nearest one.",
              "To keep count of stock, cash and attendance.",
              "To send alerts about orders, payments and your account.",
              "To keep accounts secure, and to answer you when you contact us.",
            ],
          },
          "We don't sell personal data, show advertisements, or use advertising or tracking tools.",
        ],
      },
      {
        heading: "Who can see it",
        blocks: [
          "Your agency's owner and the managers they allow can see your records. A delivery agent sees the name, phone, address and location of customers they deliver to. A customer sees the name and phone of their delivery agent and, if the agency uses live tracking, where the agent is during the delivery. One agency can never see another agency's data.",
          "A few companies handle data so that the service works:",
          {
            rows: [
              ["{{serverHost}}", "Runs our server."],
              ["Vercel", "Serves the website and the app's screens."],
              ["MongoDB Atlas", "Keeps the database. Region: {{databaseRegion}}."],
              [
                "Google Firebase",
                "Delivers notifications to phones. A notification can contain a name and an order detail.",
              ],
              ["Cloudinary", "Keeps the delivery photos. Only your agency, you and your delivery agent can open them."],
              ["Brevo", "Sends our emails: the first sign-in details, and the daily summary an owner can turn on."],
              ["Sentry", "Gets a technical report when something breaks. We remove emails, phone numbers and locations first."],
              ["OpenStreetMap", "Supplies the map pictures. It receives the area of the map you look at."],
              ["Google Maps", "Only when an agent taps Navigate. It receives the destination."],
            ],
          },
          "Some of these companies may store or handle data outside India. We may also share data when the law requires it.",
        ],
      },
      {
        heading: "How long we keep it",
        blocks: [
          {
            list: [
              "Your account details: until your account is deleted.",
              "Orders, payments, khata and stock counts: the agency keeps these as its business records. After an account is deleted they no longer carry the person's account details.",
              "Delivery photos: until the customer's account is deleted, or earlier when we delete old photos.",
              "Notifications: the latest 200 for each person.",
              "Demo requests: 12 months after we close the request.",
            ],
          },
        ],
      },
      {
        heading: "How we protect it",
        blocks: [
          "Data travels over encrypted connections. Email addresses, phone numbers, addresses and locations are also encrypted inside the database. Passwords are stored in a form that can't be turned back. No system is perfectly safe: if a breach affects you, we will tell you and the authorities as the law requires.",
          "Your browser or app stores your sign-in, language and theme on your device. We don't use advertising cookies.",
        ],
      },
      {
        heading: "Your choices and rights",
        blocks: [
          {
            list: [
              "See and correct your details on the Account page, or ask your agency.",
              "Download a copy of your data on the Account page.",
              "Delete your account: see the link below.",
              "Turn off location or notifications in your phone settings. Deliveries and tracking may then not work fully.",
              "Take back the agreement you gave at your first sign-in by deleting your account. Your agency may still keep records that the law requires or allows.",
              "Name someone to use these rights for you if you die or can't act yourself. Write to us or to your agency.",
            ],
          },
          { links: [{ href: "/delete-account", label: "How to delete your account" }] },
        ],
      },
      {
        heading: "Children",
        blocks: [
          "CylinderKhata is for adults at work and for households ordering gas. Nobody under 18 may have an account.",
        ],
      },
      {
        heading: "Questions and complaints",
        blocks: [
          "Grievance officer: {{grievanceOfficer}}. Email: {{email}}. Address: {{address}}.",
          "If our answer doesn't settle it, you can complain to the Data Protection Board of India.",
        ],
      },
      {
        heading: "Changes",
        blocks: [
          "When this policy changes, we put the new date at the top. If the change is important, the app shows it to you and asks you to agree again. If the English and Hindi versions differ, the English one applies.",
        ],
      },
    ],
  },
  hi: {
    title: "प्राइवेसी पॉलिसी",
    intro:
      "CylinderKhata एक ऐप और वेबसाइट है जिससे LPG सिलेंडर एजेंसियाँ ऑर्डर, डिलीवरी, स्टॉक और उधार संभालती हैं। यहाँ लिखा है कि इसमें आपकी कौन सी निजी जानकारी रहती है, क्यों रहती है, और आप क्या कर सकते हैं।",
    sections: [
      {
        heading: "ज़िम्मेदार कौन है",
        blocks: [
          "CylinderKhata को {{company}}, {{address}} चलाती है (“हम”)।",
          "अगर आप ग्राहक, डिलीवरी एजेंट या मैनेजर हैं, तो आपको आपकी एजेंसी ने जोड़ा है। आपके बारे में क्या और क्यों लिखा जाए, यह एजेंसी तय करती है। हम उसे एजेंसी के लिए रखते और इस्तेमाल करते हैं।",
          "एजेंसी मालिकों और डेमो माँगने वालों की जानकारी का इस्तेमाल हम खुद तय करते हैं।",
        ],
      },
      {
        heading: "हम कौन सी जानकारी रखते हैं",
        blocks: [
          {
            rows: [
              [
                "हर खाते की",
                "नाम, ईमेल, फ़ोन नंबर, भूमिका, भाषा, और आपके पासवर्ड का ऐसा रूप जिसे हम पढ़ नहीं सकते।",
              ],
              [
                "ग्राहक",
                "डिलीवरी का पता, इलाका, आपकी, आपकी एजेंसी की या दरवाज़े पर डिलीवरी एजेंट की सेव की हुई लोकेशन, GST नंबर अगर आपने दिया हो, दाम, ऑर्डर, भुगतान, उधार, आपके पास रखे सिलेंडर, आपकी दी हुई रेटिंग, और डिलीवरी की फ़ोटो जो एजेंट लेता है।",
              ],
              [
                "डिलीवरी एजेंट",
                "ऐप खुला हो और लोकेशन शेयरिंग चालू हो तब की मौजूदा लोकेशन, ड्यूटी की स्थिति, डिलीवरी, लिया हुआ नकद, ट्रक के सिलेंडर, लक्ष्य, और आपकी डिलीवरी पर ग्राहकों की रेटिंग (इसे सिर्फ़ एजेंसी देखती है)। अगर एजेंसी हाज़िरी इस्तेमाल करती है: आपने कब और कहाँ हाज़िरी लगाई, और ऐप कब खोला या बंद किया।",
              ],
              ["मैनेजर", "आप कौन सा गोदाम देखते हैं, आपको क्या करने की अनुमति है, और आपके किए कामों का रिकॉर्ड।"],
              ["ऐप वाले फ़ोन", "Google से मिला एक नोटिफिकेशन कोड, ताकि हम आपको सूचना भेज सकें।"],
              ["डेमो माँगने वाले", "नाम, एजेंसी का नाम, फ़ोन नंबर, और दिन के लगभग कितने ऑर्डर।"],
            ],
          },
          "हम डिलीवरी एजेंट की सिर्फ़ सबसे नई लोकेशन रखते हैं, उसका पूरा रास्ता नहीं। ऐप बंद होने पर लोकेशन कभी नहीं ली जाती।",
          "हम लिखते हैं कि भुगतान कैसे और कितना हुआ। हम कार्ड नंबर, UPI PIN या बैंक पासवर्ड कभी नहीं माँगते।",
        ],
      },
      {
        heading: "हम इसका इस्तेमाल क्यों करते हैं",
        blocks: [
          {
            list: [
              "सिलेंडर के ऑर्डर लेने, पहुँचाने और बिल बनाने के लिए।",
              "एजेंसी और ग्राहक को एक ही खाता दिखाने के लिए।",
              "डिलीवरी के समय एजेंसी को एजेंट की जगह दिखाने और सबसे पास वाला एजेंट चुनने के लिए।",
              "स्टॉक, नकद और हाज़िरी का हिसाब रखने के लिए।",
              "ऑर्डर, भुगतान और आपके खाते की सूचना भेजने के लिए।",
              "खाते सुरक्षित रखने और आपके सवालों के जवाब देने के लिए।",
            ],
          },
          "हम निजी जानकारी नहीं बेचते, विज्ञापन नहीं दिखाते, और विज्ञापन या ट्रैकिंग के टूल इस्तेमाल नहीं करते।",
        ],
      },
      {
        heading: "इसे कौन देख सकता है",
        blocks: [
          "आपकी एजेंसी का मालिक, और जिन मैनेजरों को वह अनुमति दे, आपका रिकॉर्ड देख सकते हैं। डिलीवरी एजेंट अपने ग्राहकों का नाम, फ़ोन, पता और लोकेशन देखता है। ग्राहक अपने डिलीवरी एजेंट का नाम और फ़ोन देखता है और, अगर एजेंसी लाइव ट्रैकिंग इस्तेमाल करती है, तो डिलीवरी के समय उसकी जगह भी। एक एजेंसी दूसरी एजेंसी की जानकारी कभी नहीं देख सकती।",
          "सेवा चलाने के लिए कुछ कंपनियाँ जानकारी संभालती हैं:",
          {
            rows: [
              ["{{serverHost}}", "हमारा सर्वर चलाती है।"],
              ["Vercel", "वेबसाइट और ऐप की स्क्रीन दिखाती है।"],
              ["MongoDB Atlas", "डेटाबेस रखती है। जगह: {{databaseRegion}}."],
              [
                "Google Firebase",
                "फ़ोन पर नोटिफिकेशन पहुँचाती है। नोटिफिकेशन में नाम और ऑर्डर की बात हो सकती है।",
              ],
              ["Cloudinary", "डिलीवरी की फ़ोटो रखती है। इन्हें सिर्फ़ आपकी एजेंसी, आप और आपका डिलीवरी एजेंट खोल सकते हैं।"],
              ["Brevo", "हमारे ईमेल भेजती है: पहली बार लॉग इन की जानकारी, और रोज़ का हिसाब जिसे मालिक चालू कर सकते हैं।"],
              ["Sentry", "कुछ खराब होने पर तकनीकी रिपोर्ट पाती है। हम पहले ईमेल, फ़ोन नंबर और लोकेशन हटा देते हैं।"],
              ["OpenStreetMap", "नक्शे की तस्वीरें देती है। आप नक्शे का जो हिस्सा देखते हैं, वह उसे पता चलता है।"],
              ["Google Maps", "सिर्फ़ जब एजेंट रास्ता देखने का बटन दबाए। उसे पहुँचने की जगह मिलती है।"],
            ],
          },
          "इनमें से कुछ कंपनियाँ जानकारी भारत के बाहर रख या संभाल सकती हैं। कानून माँगे तो भी हमें जानकारी देनी पड़ सकती है।",
        ],
      },
      {
        heading: "हम इसे कब तक रखते हैं",
        blocks: [
          {
            list: [
              "आपके खाते की जानकारी: जब तक आपका खाता डिलीट न हो।",
              "ऑर्डर, भुगतान, खाता और स्टॉक की गिनती: एजेंसी इन्हें अपने कारोबार के रिकॉर्ड के रूप में रखती है। खाता डिलीट होने के बाद इनमें उस व्यक्ति के खाते की जानकारी नहीं रहती।",
              "डिलीवरी की फ़ोटो: ग्राहक का अकाउंट मिटने तक, या उससे पहले जब हम पुरानी फ़ोटो मिटाते हैं।",
              "नोटिफिकेशन: हर व्यक्ति के सबसे नए 200।",
              "डेमो के अनुरोध: बंद करने के 12 महीने बाद तक।",
            ],
          },
        ],
      },
      {
        heading: "हम इसे कैसे सुरक्षित रखते हैं",
        blocks: [
          "जानकारी एन्क्रिप्टेड कनेक्शन से भेजी जाती है। ईमेल, फ़ोन नंबर, पते और लोकेशन डेटाबेस के अंदर भी एन्क्रिप्ट रहते हैं। पासवर्ड ऐसे रूप में रहते हैं जिसे वापस पढ़ा नहीं जा सकता। कोई भी सिस्टम पूरी तरह सुरक्षित नहीं होता: अगर किसी गड़बड़ी का असर आप पर पड़े, तो हम कानून के अनुसार आपको और अधिकारियों को बताएँगे।",
          "आपका लॉग इन, भाषा और थीम आपके ही फ़ोन या ब्राउज़र में सेव रहते हैं। हम विज्ञापन वाली कुकी इस्तेमाल नहीं करते।",
        ],
      },
      {
        heading: "आपके विकल्प और अधिकार",
        blocks: [
          {
            list: [
              "अकाउंट पेज पर अपनी जानकारी देखें और ठीक करें, या अपनी एजेंसी से कहें।",
              "अकाउंट पेज से अपनी जानकारी की कॉपी डाउनलोड करें।",
              "अपना खाता डिलीट करें: नीचे का लिंक देखें।",
              "फ़ोन की सेटिंग में लोकेशन या नोटिफिकेशन बंद करें। तब हो सकता है कि डिलीवरी और ट्रैकिंग पूरी तरह काम न करे।",
              "पहली बार लॉग इन करते समय दी गई सहमति वापस लेने के लिए अपना खाता डिलीट करें। जो रिकॉर्ड रखना कानून ज़रूरी मानता है या जिसकी अनुमति देता है, एजेंसी उन्हें रख सकती है।",
              "किसी को नामित करें जो आपकी मृत्यु के बाद या आपके असमर्थ होने पर ये अधिकार इस्तेमाल करे। हमें या अपनी एजेंसी को लिखें।",
            ],
          },
          { links: [{ href: "/delete-account", label: "खाता कैसे डिलीट करें" }] },
        ],
      },
      {
        heading: "बच्चे",
        blocks: [
          "CylinderKhata काम करने वाले वयस्कों और गैस मँगाने वाले परिवारों के लिए है। 18 साल से कम उम्र का कोई व्यक्ति खाता नहीं रख सकता।",
        ],
      },
      {
        heading: "सवाल और शिकायत",
        blocks: [
          "शिकायत अधिकारी: {{grievanceOfficer}}। ईमेल: {{email}}। पता: {{address}}।",
          "अगर हमारे जवाब से बात न बने, तो आप भारत के डेटा प्रोटेक्शन बोर्ड में शिकायत कर सकते हैं।",
        ],
      },
      {
        heading: "बदलाव",
        blocks: [
          "यह पॉलिसी बदलने पर हम ऊपर नई तारीख डालते हैं। बड़ा बदलाव हो तो ऐप आपको दिखाकर दोबारा सहमति माँगता है। अंग्रेज़ी और हिंदी में फ़र्क हो, तो अंग्रेज़ी वाला मान्य होगा।",
        ],
      },
    ],
  },
};
