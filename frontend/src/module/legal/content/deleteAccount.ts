import type { LegalContent } from "./types";

// Google Play asks for this page: how to delete, what goes, what stays.
// It must match the account-deletion module in the backend.
export const DELETE_ACCOUNT: LegalContent = {
  en: {
    title: "Delete your CylinderKhata account",
    intro:
      "You can delete your account and your personal data yourself, in the CylinderKhata app by {{company}} or on this website.",
    sections: [
      {
        heading: "How to delete it",
        blocks: [
          {
            steps: [
              "Open the Account page with the link below that fits you, and sign in if you are asked to.",
              "Go to “Delete my account” at the bottom of the page.",
              "Enter your password and confirm.",
            ],
          },
          {
            links: [
              { href: "/user/account", label: "I am a customer" },
              { href: "/delivery/account", label: "I am a delivery agent" },
              { href: "/admin/account", label: "I am an agency owner or manager" },
            ],
          },
          "If you can't sign in, ask your agency to delete your data, or write to us from the email address on your account: {{email}}",
        ],
      },
      {
        heading: "When it happens",
        blocks: [
          "If nothing is open, your account is deleted at once. It can't be undone.",
          "If something is still open, your request waits and finishes by itself within a day after it is settled. You can cancel it until then. For a customer this means open orders, udhar, or cylinders to return. For a delivery agent it means open deliveries, cash, or cylinders on the truck.",
          "An agency owner's request comes to us, because it closes the whole agency and deletes the personal data of everyone in it. We contact the owner first.",
        ],
      },
      {
        heading: "What is deleted",
        blocks: [
          {
            list: [
              "Your name, email address, phone number, address and area.",
              "Your saved delivery location and your latest live location.",
              "Where you clocked in and out, and when you opened the app.",
              "Your notifications, and the notifications other people got that are linked to you.",
              "Your phone's notification code and your password. Every device is signed out.",
            ],
          },
        ],
      },
      {
        heading: "What stays",
        blocks: [
          "The agency keeps its orders, invoices, payments, khata, stock, cash and attendance days, because they are its business records. They show “Deleted user” instead of your name.",
          "A few older notes and messages, such as a reason written on an order or a line in a manager's activity record, may still contain a name. Ask the agency or us to remove one.",
          "We also keep a note that a deletion was asked for and done, without your name or contact details.",
          "Copies in backups go when those backups expire.",
        ],
      },
      {
        heading: "Only want some of it removed?",
        blocks: [
          "You can change your details on the Account page, or ask your agency or us to remove something without deleting the account: {{email}}",
        ],
      },
    ],
  },
  hi: {
    title: "अपना CylinderKhata खाता डिलीट करें",
    intro:
      "आप अपना खाता और अपनी निजी जानकारी खुद डिलीट कर सकते हैं, {{company}} के CylinderKhata ऐप में या इस वेबसाइट पर।",
    sections: [
      {
        heading: "कैसे डिलीट करें",
        blocks: [
          {
            steps: [
              "नीचे अपने लिए सही लिंक से अकाउंट पेज खोलें, और कहा जाए तो लॉग इन करें।",
              "पेज में सबसे नीचे “मेरा खाता डिलीट करें” पर जाएँ।",
              "अपना पासवर्ड डालें और पक्का करें।",
            ],
          },
          {
            links: [
              { href: "/user/account", label: "मैं ग्राहक हूँ" },
              { href: "/delivery/account", label: "मैं डिलीवरी एजेंट हूँ" },
              { href: "/admin/account", label: "मैं एजेंसी का मालिक या मैनेजर हूँ" },
            ],
          },
          "अगर लॉग इन नहीं हो पा रहा, तो अपनी एजेंसी से जानकारी डिलीट करने को कहें, या अपने खाते वाले ईमेल से हमें लिखें: {{email}}",
        ],
      },
      {
        heading: "यह कब होगा",
        blocks: [
          "अगर कुछ बाकी नहीं है, तो खाता तुरंत डिलीट हो जाता है। इसे वापस नहीं लाया जा सकता।",
          "अगर कुछ बाकी है, तो अनुरोध रुका रहता है और हिसाब पूरा होने के एक दिन के अंदर अपने आप पूरा हो जाता है। तब तक आप उसे रद्द कर सकते हैं। ग्राहक के लिए बाकी का मतलब है चालू ऑर्डर, उधार, या लौटाने वाले सिलेंडर। डिलीवरी एजेंट के लिए इसका मतलब है चालू डिलीवरी, नकद, या ट्रक में रखे सिलेंडर।",
          "एजेंसी मालिक का अनुरोध हमारे पास आता है, क्योंकि उससे पूरी एजेंसी बंद होती है और उसके सभी लोगों की निजी जानकारी डिलीट होती है। हम पहले मालिक से संपर्क करते हैं।",
        ],
      },
      {
        heading: "क्या डिलीट होता है",
        blocks: [
          {
            list: [
              "आपका नाम, ईमेल, फ़ोन नंबर, पता और इलाका।",
              "सेव की हुई डिलीवरी लोकेशन और आपकी सबसे नई लाइव लोकेशन।",
              "आपने कहाँ हाज़िरी लगाई, और ऐप कब खोला।",
              "आपके नोटिफिकेशन, और आपसे जुड़े वे नोटिफिकेशन जो दूसरों को मिले।",
              "आपके फ़ोन का नोटिफिकेशन कोड और पासवर्ड। हर डिवाइस से लॉग आउट हो जाता है।",
            ],
          },
        ],
      },
      {
        heading: "क्या रहता है",
        blocks: [
          "एजेंसी अपने ऑर्डर, बिल, भुगतान, खाता, स्टॉक, नकद और हाज़िरी के दिन रखती है, क्योंकि ये उसके कारोबार के रिकॉर्ड हैं। उनमें आपके नाम की जगह “Deleted user” दिखता है।",
          "कुछ पुराने नोट और मैसेज, जैसे ऑर्डर पर लिखा कारण या मैनेजर के काम के रिकॉर्ड की कोई लाइन, में नाम रह सकता है। उसे हटाने के लिए एजेंसी से या हमसे कहें।",
          "हम यह भी लिखकर रखते हैं कि डिलीट करने को कहा गया और वह पूरा हुआ, बिना आपके नाम या संपर्क की जानकारी के।",
          "बैकअप की कॉपी तब हटती है जब वह बैकअप खत्म होता है।",
        ],
      },
      {
        heading: "सिर्फ़ कुछ जानकारी हटानी है?",
        blocks: [
          "आप अकाउंट पेज पर अपनी जानकारी बदल सकते हैं, या खाता डिलीट किए बिना कुछ हटाने के लिए अपनी एजेंसी से या हमसे कहें: {{email}}",
        ],
      },
    ],
  },
};
