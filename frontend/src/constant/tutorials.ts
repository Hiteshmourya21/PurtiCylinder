import type { Locale } from "@/types";

// Short videos in their own repository, served by GitHub Pages:
// <base>/<language>/<video>.mp4. Until a video is there, people see the steps.
const TUTORIAL_VIDEOS_URL = "https://hiteshmourya21.github.io/Cylinderkhata-tutorial";

export interface Tutorial {
  title: string;
  /** The file's name in both language folders, without .mp4. */
  video: string;
  steps: string[];
  /** Managers don't have this page. */
  ownerOnly?: boolean;
}

/** What each role can learn. A new one also needs its texts in translations/hi.ts. */
export const TUTORIALS = {
  admin: {
    orders: {
      title: "Take an order and send it out",
      video: "admin-orders",
      steps: [
        "Open Orders and tap Place Order.",
        "Choose the customer and the cylinders, then save.",
        "Tap Assign and choose a delivery agent.",
        "The agent gets a message. Follow the order here until it is delivered.",
      ],
    },
    customers: {
      title: "Customers and their udhar",
      video: "admin-customers",
      steps: [
        "Open Customers and tap a customer.",
        "Open the Khata tab to see what they owe.",
        "Tap Record Repayment when they pay.",
        "Enter the amount, choose how they paid, and save.",
      ],
    },
    location: {
      title: "Set a customer's place on the map",
      video: "admin-location",
      steps: [
        "Open the customer's form and go to Delivery location.",
        "In Google Maps, press and hold the place, then tap Share.",
        "Tap Copy.",
        "Come back and paste the link.",
        "Tap Find. The pin moves to the place. Then save.",
      ],
    },
    stock: {
      title: "Know where your cylinders are",
      video: "admin-stock",
      steps: [
        "Open Stock. The first tab shows how many cylinders are in warehouses, on trucks, with customers and at the factory.",
        "Open Movements to see what moved, when, and who did it.",
        "Open Warehouses to send empties to the factory and take filled ones in.",
        "Tap Buy cylinders when you buy new ones. To give some back, open More.",
      ],
    },
    dayClose: {
      title: "Collect cash and close the day",
      video: "admin-day-close",
      ownerOnly: true,
      steps: [
        "Open Day close. Each agent shows the cash they hold.",
        "Take the cash from the agent and tap Collect.",
        "If the amount is different, change it and write the reason.",
        "When no agent holds cash, tap Close the day.",
      ],
    },
    settings: {
      title: "Choose what agents can do",
      video: "admin-settings",
      ownerOnly: true,
      steps: [
        "Open Settings, then What agents can do.",
        "Switch each permission on or off. It is saved at once.",
        "For a different rule for one agent, open that agent and tap Profile.",
      ],
    },
  },
  delivery: {
    deliver: {
      title: "Deliver an order",
      video: "delivery-deliver",
      steps: [
        "At the warehouse tap Start Pickup, then Start Delivery.",
        "At the customer's door tap Complete Delivery and enter the customer's code.",
        "Enter how many cylinders you gave.",
        "Enter how many empties you got.",
        "Enter the money you got and save.",
      ],
    },
    truck: {
      title: "Your truck and udhar",
      video: "delivery-truck",
      steps: [
        "Open Truck to see the filled and empty cylinders you carry.",
        "Tap Collect udhar when a customer pays old udhar. Choose the customer and enter the amount.",
        "Tap Return Empties when you are back at the warehouse.",
        "Choose the warehouse, check the numbers and save.",
      ],
    },
    handover: {
      title: "End your day",
      video: "delivery-end-of-day",
      steps: [
        "Open Truck and tap Cash with you.",
        "Check the amount and tap Hand over.",
        "Give the cash to your agency.",
        "Return your empties to the warehouse.",
      ],
    },
  },
  user: {
    order: {
      title: "Order cylinders",
      video: "customer-order",
      steps: [
        "Tap Book.",
        "Choose how many cylinders you need.",
        "Check the total and tap Place Order.",
      ],
    },
    track: {
      title: "Follow your order",
      video: "customer-track",
      steps: [
        "Open My Orders and tap your order.",
        "See where it is, and who is bringing it.",
        "When the cylinders arrive, give the code to the agent. Don't share it before that.",
      ],
    },
    udhar: {
      title: "See your udhar",
      video: "customer-udhar",
      steps: [
        "Open Udhar to see how much you owe.",
        "Every order and payment is listed below, newest first.",
        "If something looks wrong, call your agency.",
      ],
    },
  },
} satisfies Record<string, Record<string, Tutorial>>;

export const tutorialVideoUrl = (video: string, locale: Locale) => `${TUTORIAL_VIDEOS_URL}/${locale}/${video}.mp4`;
