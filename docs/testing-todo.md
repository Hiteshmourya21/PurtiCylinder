# Testing to-do: flows to try before `v2-new-feature` goes to `main`
_Each pull request adds its own section. Tick a line when it works; write what went wrong next to it when it doesn't. "Phone" means the real Android app._

## Before you start
- [ ] Load the demo agency (`npm run demo:seed` in `backend/`) and sign in as owner, agent1 and customer1.

## Khata safety (fix/ledger tenancy)
- [ ] Give udhar and record a repayment for one of your own customers: both still work.
- [ ] Deliver an order on udhar: the customer's balance goes up.

## V2-01 WhatsApp buttons
- [ ] Phone: the udhar reminder on a customer page opens WhatsApp with the right number and text.
- [ ] Phone: order confirmation, delivered receipt and the agent's done screen do the same.
- [ ] Change the language to Hindi: the message is in Hindi.

## V2-04 Refill due
- [ ] Today shows customers who are due. The WhatsApp button opens the right chat.
- [ ] A customer who orders leaves the list.

## V2-02 UPI QR
- [ ] Settings: save your UPI ID and name. A wrong ID is refused.
- [ ] Phone: the agent's payment step shows a QR. Scan it with another phone: name and amount are right. **Pay ₹1 for real.**
- [ ] Customer udhar page: the pay button opens a UPI app.

## V2-14 GST invoice
- [ ] Settings: turn GST on, enter GSTIN, HSN and rates.
- [ ] Complete an order: the invoice has a number, and CGST/SGST (same state) or IGST (other state).
- [ ] Print it. **Show a sample to your accountant.**
- [ ] Turn GST off: old invoices stay.

## V2-06 Demo agency
- [ ] Run it, look through owner, agent and customer screens, then run it again with `-- --reset`.

## Database setup script
- [ ] `npm run db:setup` in `backend/` with the live URL: add your platform admin, then sign in at `/utility`.
- [ ] Turn off `hitesh@cylinderkhata.internal` and `admin@demo-agency.test` when it offers.
- [ ] Say yes to the demo agency only if you want it in that database.

## V2-15 Import customers
- [ ] Customers, Import list: import a real list saved from Excel as "CSV UTF-8". Try Hindi names.
- [ ] Lines with a problem are explained; fix the file and choose it again: only the new ones are added.
- [ ] A customer imported with udhar shows it on their page and in Khata as "Opening balance".
- [ ] Phone: the file button in the Android app opens the phone's files.

## V2-12 Invite customers
- [ ] Phone: open a customer, Invite, Make the password, Send on WhatsApp. The message reaches them with a working link.
- [ ] Sign in at `/user/login` with that phone number and password, then change the password.
- [ ] Signing in with an email still works for customers, agents and owners.

## V2-26 Limits on passwords and OTP
- [ ] Type a wrong password 11 times: "Too many tries". Signing in works again after 15 minutes.
- [ ] A normal delivery with one or two wrong OTPs still goes through.

## V2-03 Share an invoice as a picture
- [ ] Phone browser (Chrome): order page, Share as picture, choose WhatsApp. The picture is readable.
- [ ] Computer: Download as picture saves a PNG.
- [ ] Not in the Android app yet: the button is hidden there until V2-62.

## V2-13 Udhar statement to share
- [ ] Customer page, Khata tab, Share statement: change the dates and check that the opening and closing balances are right.
- [ ] Share or print it from a phone browser.
- [ ] A customer can do the same for their own udhar at `/user/udhar`.

## V2-05 Order link and QR
- [ ] Settings, Order QR and link: print a sheet from the live site and scan a sticker with a phone.
- [ ] A signed-out customer signs in and lands on the order page with their last order filled in. A signed-in one lands there at once.
- [ ] Customer home: "Order the same again".

## V2-11 Hindi
- [ ] In Hindi, make an error happen (wrong password, wrong OTP): the message is in Hindi.
- [ ] Someone who speaks Hindi well reads through the reports and error messages.

## V2-08 Website prices
- [ ] Platform portal: edit each plan and add-on you sell, tick "Show on the website". Within about an hour the website shows them.
- [ ] A plan without the tick is not on the website.

## V2-09 Install the website as an app
- [ ] Android Chrome: open the website, menu, "Install app" or "Add to Home screen". It opens without the browser bar, in the person's own portal.
- [ ] iPhone Safari: Share, "Add to Home Screen".

## V2-18 Customer rating
- [ ] Customer: open a delivered order, confirm it, rate it. Change the rating.
- [ ] Owner: agent page, Performance tab, shows the average and the comment. The order page shows it too.
- [ ] Agent: the rating is nowhere in their app.

## V2-19 Money history
- [ ] Owner: menu, Money history. Take a payment, give udhar, count an agent's cash with a difference: each shows with the right name and amount.
- [ ] Filter by one agent and by dates. Go to older pages and back.

## V2-16 Expenses and what is left
- [ ] Owner: menu, Expenses. Add cylinders bought, fuel, a salary. "Left over" is money in minus money out. Delete one.
- [ ] Compare one real month with the owner's own notebook.
- [ ] Look at an earlier month and back.

## V2-17 Nearest next stop
- [ ] Agent with Delivery Pro and several assigned orders, location on: each stop is the nearest to the one before, with its distance. Customers need a saved location.
- [ ] Change order: move a stop up, Done, close and open the app. The order stays. "Nearest first" undoes it.
- [ ] Agency without Delivery Pro: oldest order first, no distances, Change order still works.

## V2-07 Setup guide
- [ ] Make a new agency in the platform portal and sign in as its owner: Today shows "Set up your agency". Go through prices, stock, agent and UPI, then place and deliver one order.
- [ ] Skip a step, leave, come back: it opens at the first step that isn't done.
- [ ] Settings, Setup guide opens it again. Agencies already working don't see the card.

## V2-10 Daily summary email
- [ ] With `MAIL_PROVIDER=brevo` set on the server: Settings, Daily summary by email, choose a language. After 7 AM the owner gets yesterday's numbers (within 10 minutes if it's already later). Compare them with Day close for that day.
- [ ] Turned off, or after a day without work: no email. A second email never comes for the same day.
- [ ] Check it isn't in spam, and reads well on a phone.

## V2-21 Payment required at delivery
- [ ] Deliver as an agent with money, and once on udhar: both work as before. The app already blocked ₹0; the server now does too.

## V2-22 Udhar really off
- [ ] Untick "Udhar Management" on a test plan: agents see only cash, UPI and card, and giving udhar is refused. Recording a repayment still works.

## V2-23 Push follows the plan
- [ ] In the platform portal, tick "Push Notifications" on every plan that should have it (the Free plan has it off).
- [ ] With it on, a phone gets the push. With it off, only the bell in the app shows it.

## V2-27 Owner hears about approval requests
- [ ] As a manager whose permission needs approval, cancel an order. The owner's bell (and phone, if push is on) says "A manager needs your approval"; tapping it opens Today, where the request already waits.

## V2-28 Download my data
- [ ] As a customer, an agent, a manager and the owner: Account, Download my data. The file holds your own details and records, and nobody else's.
- [ ] In the Android app the card says to use the browser (until V2-62).

## V2-29 Copy of the database
- [ ] On your computer, in `backend/`: `npm run db:export` with the live URL. Check the size it shows, and that the files are there.
- [ ] Once: put a copy back into an empty test database with `mongoimport`, and start the backend on it.

## V2-25 Waking up
- [ ] Leave the live site alone for 20 minutes, then sign in: "Getting things ready" shows, and the sign-in finishes by itself without an error.
- [ ] Turn the internet off and open a list: an error comes, not an endless wait.

## V2-24 Error reports
- [ ] After setting both DSNs (`manualSetup.md`), look at Sentry after a day of testing: errors show there without any email or phone number.

## V2-40 Faster lists
- [ ] After the first start on the live database: Orders, Payments, Day close and an agent's page open as before, with the same rows.

## V2-42a Fast order search
- [ ] Orders and the search box at the top: find an order by part of a name, a whole phone number, and an order number ("42" and "#000042").

## V2-42b Intelligence
- [ ] Intelligence > business report: quiet customers are listed, longest first.
- [ ] After v2 is live: run `npm run db:setup` and say yes to removing the old indexes.

## V2-42c Attendance
- [ ] With Managing Pro and Delivery Pro on: open "Assign agent" on an order. Agents who are clocked in rank above those who are not.
- [ ] The morning after: agents with a shift who never clocked in show as absent.

## V2-41 Plan cache
- [ ] In `/utility`, remove an add-on from a test agency. The agency loses it on its next action, and gets it back when you add it again.

## V2-44 Live updates
- [ ] Two phones: agent's Deliveries open on one. Assign an order from the other: it appears without a reload.
- [ ] Customer's Orders open: the status changes by itself when the agent starts the trip and delivers.
- [ ] Leave the app in the background for 20 minutes, open it again, and assign another order: it still appears.

## V2-45 Charts
- [ ] Charts show on Reports, Intelligence, a customer's Trends tab and an agent's Performance tab.

## V2-43 Customer search in forms
- [ ] Place an order, request a pickup (agent) and make a customer report: find the customer by name and by whole phone number.
- [ ] On a phone: the list stays usable with the keyboard open.

## V2-50 Error and loading pages
- [ ] Open `/admin/zzz`: "This page does not exist", and the button leads to the dashboard.
- [ ] Open `/admin`, `/utility`, `/user` and `/delivery`, signed in and signed out.
- [ ] On slow internet, a tap in the menu shows grey placeholders at once.

## V2-51 Lists that could not load
- [ ] Open Orders, turn the internet off, change a filter: "This could not load", not "No orders found". Internet on, "Try again": the list is back.

## V2-52 Forms on a phone
- [ ] Place an order, receive stock, add an expense, correct attendance, complete a delivery: every field is full width.
- [ ] Orders, "Custom range": both dates can be read.
- [ ] Manual stock adjustment: a minus sign can be typed.

## V2-53 No internet
- [ ] Agent on a phone, aeroplane mode: the yellow bar appears, the stops stay, My Truck opens.
- [ ] Complete a delivery in aeroplane mode, then turn the internet on without closing the app: it is saved once.
- [ ] Tap an order in aeroplane mode: it opens by itself when the internet is back.

## V2-54 Page headers
- [ ] Agent: open an order. The header looks like the other pages.

## V2-55 While loading
- [ ] On slow internet, open a customer: the numbers are grey first, never 0 and then something else.

## V2-56 Tapping and screen readers
- [ ] On a phone: "View" in Customers, "Back to orders", the tabs and the page arrows are easy to hit.
- [ ] Optional: turn on TalkBack and go through Orders. Every filter and button says what it is.

## V2-57 Speed
- [ ] ₹ looks the same everywhere (small text, big numbers, dark mode), and Hindi text looks right.
- [ ] After release: run https://pagespeed.web.dev on the live landing page and write the score down.
- [ ] Add a customer and a manager, send a demo request: wrong input is still explained.

## The Android app (V2-60 to V2-66): build once on the laptop, then test on a phone
Release the website first, then the app. Bump the version (`npm run version:bump`).

### V2-60 No connection
- [ ] Airplane mode, open the app: the logo with "No internet connection" in English and Hindi. "Try again" shows a spinner, then the same message.
- [ ] Turn data on from Android's settings, return to the app: it opens by itself.
- [ ] Look at that screen in light and dark mode, and with large text.
- [ ] A notification tapped while the app is closed still opens the right order.

### V2-61 Links
- [ ] Pay by UPI opens the list of UPI apps, with name and amount filled in. Back returns to the same page.
- [ ] WhatsApp buttons (receipt, reminder, order link) open WhatsApp with the text.
- [ ] Call opens the dialler. Navigate opens Google Maps with the address.
- [ ] Privacy, terms and account deletion open inside the app.
- [ ] On a phone without WhatsApp, the button opens the browser or shows a message.

### V2-62 Files
- [ ] Export orders as CSV: "Saved in Downloads", and the file opens in Excel or Sheets with Hindi names readable.
- [ ] Invoice and khata statement: "Share as picture" opens the share sheet; send one on WhatsApp.
- [ ] Profile, "Download my data" saves a file.
- [ ] Print still works for an invoice and the QR stickers.
- [ ] On an old phone (Android 9 or lower), Export opens the share sheet.
- [ ] With the app version from before this, Export says "Update the app to save files".

### V2-63 Colours and start
- [ ] Light and dark phone: no white flash between the start screen and the first page.
- [ ] The strip behind the clock has the colour of the header, with readable icons; the strip at the bottom matches the menu. Try gesture and three-button navigation.
- [ ] Switch the theme inside the app: both strips follow.

### V2-64 Back button
- [ ] Open "New", then Order, then press back: only the dialog closes.
- [ ] Order page, back: the orders list. Again: Today. Again: "Press back again to exit". Twice quickly: the app closes.
- [ ] Delivery steps: back goes one step back.
- [ ] Open the app from a notification, press back: the start page.
- [ ] The same with the back gesture (swipe from the edge), and with the keyboard open (back closes the keyboard first).

### V2-65 Pull to refresh (works in the old app version too)
- [ ] Orders: pull down at the top. The circle turns, and an order placed on another phone appears.
- [ ] Live map: dragging the map doesn't refresh. Scrolling the filters sideways doesn't either.
- [ ] Without internet: the circle goes away by itself.

### V2-66 About and help
- [ ] Account page: "About and help" shows the right version, the same as in Android's app settings.
- [ ] "Contact support" opens an email (or WhatsApp, once the number is in `legal.ts`) with the version filled in.

## Landing page
- [ ] Open the site on a phone and a computer, in Hindi and English. Read every text: is each one true for what you sell?
- [ ] Send the live link to yourself on WhatsApp: the orange picture appears.
- [ ] Request a demo from a phone: it shows in the platform portal.
- [ ] The Android app still shows one screen, without prices.

## System page
- [ ] Platform portal, menu, System: compare the database size with the one Atlas shows.
- [ ] Place an order in any agency, press "Count again": orders today goes up by one.
- [ ] If you move to a paid database, set `DATABASE_SIZE_LIMIT_MB` on Render to its size in MB (10 GB = 10240).

## Customer location
- [ ] In the Google Maps app, press Share on a shop, copy the link, paste it in a customer's profile. If it says there is no exact place, press and hold on the map and paste the numbers.
- [ ] Customer without a place: deliver an order, press "Yes, save this place" on the last screen. "Navigate" then works for them.
- [ ] Customer profile, "Ask the customer on WhatsApp": send it to your own number, press the button, and check the map. The second time the link must not work.

## Delivery photos (needs the three CLOUDINARY_* settings on Render)
- [ ] In the Android app: finish a delivery, press "Take a photo". The camera opens, and the photo shows up after it.
- [ ] The photo is on the order for the owner and for the customer. Tap it: it opens large.
- [ ] Platform, System, "Photo storage" shows what is left. Compare with the Cloudinary dashboard.
- [ ] "Delete old photos" shows the right count. Try it only when there are old photos you can lose.

## Closing an order with money left
- [ ] Deliver an order of ₹3,600 and take only ₹1,600. As owner press "Verify & Complete Order": it asks about the ₹2,000. Choose "Move it to udhar": the customer's khata goes up by ₹2,000.
- [ ] The same with "The customer has paid now", ₹1,500 cash: ₹500 goes to udhar. Day close does not say that an agent holds the ₹1,500.
- [ ] Then record a repayment on the customer's page: the udhar goes down again.
- [ ] A customer with a low udhar limit: the button stays off until they pay enough or you raise the limit.
- [ ] As a manager who needs approval: the owner's request names the payment, and approving it gives the same result.
- [ ] Order page: tap the customer's and the agent's name. Each opens their profile.

## Agents take orders themselves
- [ ] Settings, General: turn on "Agents can take orders themselves" and save. Place an order and give it to nobody.
- [ ] Agent: Nearby Orders, "Take this order". It moves to My Deliveries, and the owner gets a notification.
- [ ] Two agents with the page open: the second one is told that the order is no longer free.
- [ ] Turn the setting off: the button is gone.
- [ ] Agency without Live Tracking and Delivery Pro: the newest order is first, with its date and time instead of a distance.
- [ ] Phone, with live location on: the nearest order is first and the distances look right.

## Several payments on one order, and advances
- [ ] Order of 10,000: agent enters 3,000 UPI, 2,000 cash and 5,000 udhar. The order, day close and khata agree.
- [ ] Agent enters 3,000 UPI and 2,000 udhar only. 5,000 stays unpaid; completing the order asks: udhar, or paid now.
- [ ] Try more than the order owes: the agent can't save.
- [ ] Give 6 of 10, take the full payment, "I will bring them later". The second visit asks for no payment.
- [ ] Give 6 of 10, take the full payment, "Customer does not need them". Close it as the owner: the customer shows an advance.
- [ ] Same customer, next order: the advance is used first, then udhar.
- [ ] Customer's own app: dashboard and khata show "Advance paid".

## Settings in tabs
- [ ] Agency, Orders and Payments each save, and saving one changes nothing in the others.
- [ ] Reload on a tab: the same tab opens.

## Customer wants more than ordered
- [ ] Setting off: the agent can't count past the order.
- [ ] Setting on, agent has spare cylinders: give 7 on an order of 5. The bill grows, the owner and customer are told.
- [ ] Agent has another loaded order: its cylinders are not offered as spare.
- [ ] Close the order: the invoice shows 7.
- [ ] Give fewer, "Customer does not need them": the Saved screen leads to returning the filled ones.

## Use cylinders on the truck, load the rest later
- [ ] Agent has 4 spare, next order is 10: Start Pickup offers 6 from the godown.
- [ ] Take 0 from the godown, give 4, then "Load 6 more from the godown" and give the rest.
- [ ] Godown stock and truck stock are right after each step.

## Could not deliver
- [ ] Agent out for delivery taps "Could not deliver", nobody at home. Owner and customer are told; the agent can start the next order.
- [ ] Agent can't start that order again until the owner taps "Try again".
- [ ] Same after a part delivery: the part given and its payment stay.
- [ ] Cancel it with the cylinders on the truck: the agent can return them with "Return Filled".

## Move a loaded order to another agent
- [ ] Loaded order of 10, reassign: the first agent still has 10 on the truck and can return them.
- [ ] Part-delivered order: the new agent loads only the rest; the first agent's cash stays in their day close.

## Customer cancels an order
- [ ] Add your phone number in Settings, Orders.
- [ ] Customer cancels before loading: owner and agent are told, and the agent can't load it.
- [ ] After loading the customer sees "call your agency" with a call button.
- [ ] Turn the setting off: no Cancel button.

## Faulty cylinder
- [ ] Customer reports a leak on a delivered order: the safety steps and the 1906 call button come first.
- [ ] Owner chooses an agent. The customer sees an OTP; the agent does not.
- [ ] Agent loads one, finishes with the OTP: faulty 1 on the truck, the bill unchanged.
- [ ] Money back: the khata shows the price as an advance.
- [ ] Return Faulty to the godown, then Send Faulty to Factory: filled and empty counts don't change.
- [ ] After 7 days the customer has no button, but the office can still enter it.

## Load truck for all orders
- [ ] Assign 3 orders to one agent. Home shows the total. Untick one, load fewer than needed.
- [ ] Give one in full and one in part from the same truck. The card then shows what is still needed.
- [ ] The customer of the unticked order can still cancel. The others can't.
- [ ] My Truck: Return Filled is greyed out and lists the orders that need the cylinders.

## Agents complete orders
- [ ] Settings, Orders: choose "Agent completes". Deliver all, then complete on the last screen. The unpaid part is in the customer's udhar.
- [ ] Deliver a part, complete it. The bill is for what was given, and the rest shows as spare on My Truck. Return it.
- [ ] Choose "Agent asks, you approve". The agent asks and takes some cash. You see it on Today. Say no once, then complete it.
- [ ] Day close: cash taken while completing is in the agent's total.

## Collect empties from customer
- [ ] My Truck: ask a customer for 2 of their 5 empties. The customer approves. Only 2 move.

## Settings like a phone's
- [ ] Open each row in Settings and go back with the phone's back button.
- [ ] Switch something, close the app, open it again: it stayed.
- [ ] Turn data off and switch something: it goes back, with an error.
- [ ] Add a cylinder size with a price, change the price, remove the size.

## Rules for one person
- [ ] Settings: agents may not take orders. On one agent's profile, allow it. Only that agent can take one.
- [ ] Settings: customers may cancel. On one customer's profile, choose "Not allowed". That customer sees "call your agency", others can still cancel.
- [ ] Change the setting: people with "Same as Settings" change, the one with "Own rule" does not.
- [ ] Choose "Same as Settings" again: the person follows Settings.

## Approvals in the bell
- [ ] An agent asks to complete an order and another asks for extra cylinders. Open the bell: both are on top under "Pending approvals", newest first, with the right number.
- [ ] Approve one there. It leaves the top at once and its message is below, under "Other notifications".
- [ ] Open a pending order from the bell and go back: it is still on top.
- [ ] Two phones: owner and manager answer the same request. The second one gets "already decided".
- [ ] A manager without a permission doesn't see that request on top.
- [ ] Customer: an agent asks for empties. Approve from the bell.
- [ ] Agent: the bell looks as before.

## Google Maps link of a named place
- [ ] Customer form: paste the link of a shop or school. The map opens in that area and asks for the exact spot. Tap it and save.
- [ ] In Google Maps, press and hold on a house, Share, paste the link: the pin is exactly there.

## Stock: where cylinders are
- [ ] Stock opens on "Where they are": for each size, warehouses + trucks + customers + factory = the total.
- [ ] First use: Warehouses, More, Manual Adjustment: enter how many are at the factory today.
- [ ] Buy cylinders (filled, with price, gas, other). The total goes up. Expenses shows the amount once, without adding it there.
- [ ] Send for refill: empties go down, "At the factory" goes up, the total stays.
- [ ] Receive filled: the other way round. Receive more than was sent: a yellow note, and the total goes up.
- [ ] Give cylinders back with a refund: the total goes down, the refund is money in on Expenses.
- [ ] Movements: each row reads from → to. Try every chip, a warehouse, dates, Older and Newer.
- [ ] A manager sees no amounts and no "Buy cylinders".

## Load spare cylinders without an order
- [ ] Setting off: My Truck has no "Load spare".
- [ ] Setting on: load 5. The truck shows 5 spare, the warehouse has 5 fewer, Movements shows who took them.
- [ ] Try to take more than the warehouse has: refused.
- [ ] Return what is left with Return Filled.
- [ ] One agent's profile: "Not allowed". Only that agent loses the button.

## How a repayment was paid
- [ ] Customer profile, Record Repayment: choose UPI. The khata there and in the customer's app says "Payment Received · UPI".
- [ ] Money history shows the same. The printed statement too.
- [ ] Turn data off and save: an error, and the amount is still there.

## Agents collect udhar
- [ ] Agent, My Truck, Collect udhar: ₹500 cash. "Cash with you" goes up by 500, the customer's udhar goes down by 500 and they get a message.
- [ ] The same with UPI: a QR shows, and "Cash with you" stays.
- [ ] Enter more than the customer owes: it can't be saved.
- [ ] Day close: the agent's cash includes the udhar. Settle: it goes to zero.
- [ ] Expenses and the daily email show the udhar once.
- [ ] Setting off: the button is gone.

## Simpler day close
- [ ] Day close: each agent shows one amount. Tap Collect, Collect: it goes to ₹0 and Close day works.
- [ ] Change the amount: a reason is needed, and Earlier days shows short or extra.
- [ ] Agent, End of day: tap Hand over. The owner gets a message and sees "Handing over".
- [ ] Agent, End of day: empties show with Return Empties.
- [ ] Earlier days from before this change still open.

## How to use videos
- [ ] Owner: Today, Orders, Customers, Stock, Day close and Settings show "How to use". The video plays and the steps are below.
- [ ] Agent: My Deliveries, an order, My Truck, End of day. Customer: Home, Book, Orders, an order, Udhar.
- [ ] Account page lists the tutorials of that role. A manager does not see Day close or Settings.
- [ ] Switch to Hindi: video and steps are Hindi.
- [ ] Airplane mode: the steps still show.
- [ ] Phone: the video plays in the sheet. Full screen needs the next app release.

## Customers without a phone
- [ ] Agent, My Truck, Collect empties from customer: choose a customer, turn on "Customer has no phone", Ask the agency. The truck does not change yet.
- [ ] Owner: the request is in the bell and on Today. Review, lower the number, Approve. The agent's truck goes up, the customer's cylinders go down.
- [ ] My Truck shows who answered. Stock, Movements shows "Approved by".
- [ ] Reject another one: nothing moves and the agent gets a message.
- [ ] Settings, What agents can do: "Allowed" collects at once. "Not allowed" hides the switch.
- [ ] One agent's profile: a different rule. Only that agent changes.
- [ ] A manager with "Complete delivery" can answer, one without it sees nothing.
- [ ] Day close: an agent who took udhar shows each customer and amount. A customer without a phone number, or who never used the app, is marked.

## Video: set a customer's place on the map
- [ ] Customers, add a customer: "How to use" is above the Google Maps link field. The video plays in English and in Hindi.
- [ ] Type a name first, open and close the video: the name is still there.
- [ ] Customer, Profile: the same button. The account page lists the video too.
