import type { LegalContent } from "./types";

// No prices here: this page also opens inside the Android app (register D-13).
export const TERMS: LegalContent = {
  en: {
    title: "Terms of Use",
    intro:
      "These terms apply when you use CylinderKhata, on the website or in the app. By using it you accept them. If you use it for an agency, you accept them for the agency as well.",
    sections: [
      {
        heading: "What CylinderKhata is",
        blocks: [
          "CylinderKhata is software for LPG cylinder agencies, run by {{company}}, {{address}} (“we”). It keeps track of orders, deliveries, stock, payments and udhar.",
          "We don't sell, deliver or refill gas, and we don't lend money. Your gas, its price and quality, the delivery and any udhar are between the agency and the customer.",
          "Never use the app to report a gas leak. Close the valve, leave the place, and call the LPG emergency number 1906.",
        ],
      },
      {
        heading: "Your account",
        blocks: [
          {
            list: [
              "You must be 18 or older.",
              "Give correct details and keep them up to date.",
              "Keep your password to yourself and change the first one you were given. Tell your agency or us if someone else may know it.",
              "You are responsible for what is done from your account until you tell us it was misused.",
            ],
          },
        ],
      },
      {
        heading: "If you run an agency",
        blocks: [
          {
            list: [
              "You own the records you enter. You let us store and process them to run the service for you.",
              "You need a proper reason, and consent where the law asks for it, to add customers and staff. Tell your delivery agents before you turn on live tracking or attendance.",
              "You hold the licences your business needs, and you follow the rules on gas, tax, labour and personal data.",
              "You decide what your managers may do, and you are responsible for it.",
              "Check important figures. CylinderKhata shows what people entered; it doesn't replace your accountant.",
            ],
          },
        ],
      },
      {
        heading: "Plans and payment",
        blocks: [
          "The plan, add-ons, yearly maintenance and their prices are the ones agreed with you when you buy. Taxes are added where they apply.",
          "Each plan has limits, such as the number of customers or orders. When you reach one, existing records stay and new ones are refused until you upgrade.",
          "If a payment is late, we may suspend the agency after reminding you. Nobody in the agency can sign in while it is suspended. The records are kept.",
          "Refunds: {{refundTerms}}",
        ],
      },
      {
        heading: "What you must not do",
        blocks: [
          {
            list: [
              "Break the law, cheat someone, or enter records you know are false.",
              "Try to see another person's or agency's data, or get around a limit or a security check.",
              "Copy, resell or take apart the software, or overload it.",
              "Upload anything harmful, or use another person's details without the right to.",
            ],
          },
          "We may suspend an account that does any of this.",
        ],
      },
      {
        heading: "The service itself",
        blocks: [
          "We work to keep CylinderKhata running, but it can stop for maintenance, a fault, or because of a service we depend on. Maps, locations and delivery times are estimates. We may add, change or remove features, and we will tell you before removing something important that you pay for.",
          "CylinderKhata, its name and its design belong to us. You get the right to use it, not to own it.",
        ],
      },
      {
        heading: "Responsibility for losses",
        blocks: [
          "As far as the law allows, we are not responsible for indirect losses, such as lost profit, or for what happens between an agency and its customers or staff. Our total responsibility to an agency is limited to what it paid us in the 12 months before the problem.",
          "Nothing here takes away a right that the law doesn't let anyone take away.",
        ],
      },
      {
        heading: "Ending",
        blocks: [
          "You can stop using CylinderKhata and delete your account at any time. When an agency's owner does this, the whole agency is closed. Take the records you need first.",
          { links: [{ href: "/delete-account", label: "How to delete your account" }] },
        ],
      },
      {
        heading: "Law, changes and contact",
        blocks: [
          "Indian law applies. Disputes go to the courts of {{courtCity}}.",
          "When these terms change, we put the new date at the top and tell you about important changes before they start. If the English and Hindi versions differ, the English one applies.",
          "Contact: {{email}}",
          { links: [{ href: "/privacy", label: "Privacy Policy" }] },
        ],
      },
    ],
  },
  hi: {
    title: "इस्तेमाल की शर्तें",
    intro:
      "वेबसाइट या ऐप पर CylinderKhata इस्तेमाल करने पर ये शर्तें लागू होती हैं। इस्तेमाल करने का मतलब है कि आप इन्हें मानते हैं। अगर आप किसी एजेंसी के लिए इस्तेमाल करते हैं, तो एजेंसी की ओर से भी मानते हैं।",
    sections: [
      {
        heading: "CylinderKhata क्या है",
        blocks: [
          "CylinderKhata, LPG सिलेंडर एजेंसियों का सॉफ़्टवेयर है, जिसे {{company}}, {{address}} चलाती है (“हम”)। इसमें ऑर्डर, डिलीवरी, स्टॉक, भुगतान और उधार का हिसाब रहता है।",
          "हम गैस बेचते, पहुँचाते या भरते नहीं हैं, और पैसा उधार नहीं देते। गैस, उसका दाम और गुणवत्ता, डिलीवरी और उधार एजेंसी और ग्राहक के बीच की बात है।",
          "गैस लीक की खबर ऐप से कभी न दें। वाल्व बंद करें, वहाँ से निकलें, और LPG इमरजेंसी नंबर 1906 पर कॉल करें।",
        ],
      },
      {
        heading: "आपका खाता",
        blocks: [
          {
            list: [
              "आपकी उम्र 18 साल या उससे ज़्यादा होनी चाहिए।",
              "सही जानकारी दें और उसे अपडेट रखें।",
              "पासवर्ड किसी को न बताएँ और पहला मिला हुआ पासवर्ड बदल दें। अगर किसी और को पता चल गया हो, तो एजेंसी को या हमें बताएँ।",
              "जब तक आप गलत इस्तेमाल की खबर न दें, आपके खाते से हुए काम की ज़िम्मेदारी आपकी है।",
            ],
          },
        ],
      },
      {
        heading: "अगर आप एजेंसी चलाते हैं",
        blocks: [
          {
            list: [
              "आपके डाले हुए रिकॉर्ड आपके हैं। आप हमें सेवा चलाने के लिए उन्हें रखने और इस्तेमाल करने देते हैं।",
              "ग्राहक और स्टाफ जोड़ने के लिए सही कारण होना चाहिए, और जहाँ कानून माँगे वहाँ उनकी सहमति भी। लाइव ट्रैकिंग या हाज़िरी चालू करने से पहले डिलीवरी एजेंटों को बताएँ।",
              "कारोबार के ज़रूरी लाइसेंस आपके पास हों, और गैस, टैक्स, मज़दूरी और निजी जानकारी के नियम आप मानें।",
              "मैनेजर क्या कर सकते हैं यह आप तय करते हैं, और उसकी ज़िम्मेदारी आपकी है।",
              "ज़रूरी आँकड़े जाँच लें। CylinderKhata वही दिखाता है जो लोगों ने डाला; यह आपके अकाउंटेंट की जगह नहीं लेता।",
            ],
          },
        ],
      },
      {
        heading: "प्लान और भुगतान",
        blocks: [
          "प्लान, ऐड-ऑन, सालाना मेंटेनेंस और उनके दाम वही हैं जो खरीदते समय आपसे तय हुए। जहाँ टैक्स लगता है, वहाँ अलग से जुड़ेगा।",
          "हर प्लान की सीमा होती है, जैसे ग्राहकों या ऑर्डर की संख्या। सीमा पूरी होने पर पुराने रिकॉर्ड रहते हैं और अपग्रेड करने तक नए नहीं जुड़ते।",
          "भुगतान में देर होने पर हम याद दिलाने के बाद एजेंसी को रोक सकते हैं। तब एजेंसी का कोई भी व्यक्ति लॉग इन नहीं कर सकता। रिकॉर्ड सुरक्षित रहते हैं।",
          "रिफ़ंड: {{refundTermsHi}}",
        ],
      },
      {
        heading: "क्या न करें",
        blocks: [
          {
            list: [
              "कानून न तोड़ें, किसी को धोखा न दें, और जानबूझकर गलत रिकॉर्ड न डालें।",
              "किसी दूसरे व्यक्ति या एजेंसी की जानकारी देखने की, या किसी सीमा या सुरक्षा जाँच से बचने की कोशिश न करें।",
              "सॉफ़्टवेयर की नकल न करें, उसे दोबारा न बेचें, उसे खोलकर न देखें, और उस पर बेवजह भार न डालें।",
              "नुकसान पहुँचाने वाली चीज़ अपलोड न करें, और बिना अधिकार किसी की जानकारी इस्तेमाल न करें।",
            ],
          },
          "ऐसा करने वाले खाते को हम रोक सकते हैं।",
        ],
      },
      {
        heading: "सेवा के बारे में",
        blocks: [
          "हम CylinderKhata को चालू रखने की कोशिश करते हैं, पर मेंटेनेंस, खराबी या किसी दूसरी सेवा की वजह से यह रुक सकता है। नक्शा, लोकेशन और डिलीवरी का समय अंदाज़े से होता है। हम फ़ीचर जोड़, बदल या हटा सकते हैं, और जिस ज़रूरी फ़ीचर का आप पैसा देते हैं उसे हटाने से पहले बताएँगे।",
          "CylinderKhata, इसका नाम और डिज़ाइन हमारा है। आपको इसे इस्तेमाल करने का अधिकार मिलता है, मालिकाना हक़ नहीं।",
        ],
      },
      {
        heading: "नुकसान की ज़िम्मेदारी",
        blocks: [
          "कानून जहाँ तक अनुमति दे, हम अप्रत्यक्ष नुकसान, जैसे मुनाफ़े का नुकसान, या एजेंसी और उसके ग्राहकों या स्टाफ के बीच की बातों के ज़िम्मेदार नहीं हैं। एजेंसी के प्रति हमारी कुल ज़िम्मेदारी उतनी ही है जितना उसने समस्या से पहले के 12 महीनों में हमें दिया।",
          "जो अधिकार कानून किसी को छीनने नहीं देता, वह यहाँ भी नहीं छीना जाता।",
        ],
      },
      {
        heading: "बंद करना",
        blocks: [
          "आप कभी भी CylinderKhata इस्तेमाल करना बंद कर सकते हैं और अपना खाता डिलीट कर सकते हैं। एजेंसी का मालिक ऐसा करे, तो पूरी एजेंसी बंद हो जाती है। पहले अपने ज़रूरी रिकॉर्ड ले लें।",
          { links: [{ href: "/delete-account", label: "खाता कैसे डिलीट करें" }] },
        ],
      },
      {
        heading: "कानून, बदलाव और संपर्क",
        blocks: [
          "भारत का कानून लागू होगा। विवाद {{courtCity}} की अदालतों में जाएँगे।",
          "शर्तें बदलने पर हम ऊपर नई तारीख डालते हैं और बड़े बदलाव लागू होने से पहले बताते हैं। अंग्रेज़ी और हिंदी में फ़र्क हो, तो अंग्रेज़ी वाला मान्य होगा।",
          "संपर्क: {{email}}",
          { links: [{ href: "/privacy", label: "प्राइवेसी पॉलिसी" }] },
        ],
      },
    ],
  },
};
