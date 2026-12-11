/**
 * Privacy and Terms copy.
 *
 * TODO(owner): these are plain-language drafts describing how the site
 * actually behaves — they are NOT legal advice and have not been reviewed by
 * a lawyer. Have them reviewed as soon as possible, and
 * fill the TODO(owner) gaps flagged inline (Formspree's copy, insurance
 * wording, registered business name).
 *
 * Accuracy rule: every statement here must match what the code really does.
 * If the data pipeline changes (new field, new processor, new analytics),
 * update this file in the same commit.
 */

import { BUSINESS_NAME, CONTACT_EMAIL } from "@/lib/content/site";

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

/** Keep both in sync — ISO drives <time dateTime>, display drives the text. */
export const LEGAL_LAST_UPDATED_ISO = "2026-12-11";
export const LEGAL_LAST_UPDATED_DISPLAY = "December 11, 2026";

const privacySections: LegalSection[] = [
  {
    heading: "What this policy covers",
    paragraphs: [
      `This policy explains what ${BUSINESS_NAME} collects when you use this website, why it is collected, and what happens to it afterward. It covers this site only — not any third-party site you reach by following a link from here.`,
    ],
  },
  {
    heading: "What you give us",
    paragraphs: [
      "This site asks for personal information in two places, both on the Contact page: the booking form and the “Questions first?” contact form.",
      "The contact form collects your name, your email address, and your question. The booking form collects:",
    ],
    bullets: [
      "Your name",
      "Your email address and phone number",
      "Your vehicle (year, make, and model) and its size category",
      "The service you selected and your preferred drop-off day",
      "Anything you choose to write in the notes field",
    ],
  },
  {
    heading: "Why it is collected",
    paragraphs: [
      "Solely to answer your booking request or question: to reply to you, confirm or propose a drop-off day, share the drop-off address once a booking is confirmed, and reach you about your vehicle while it is in the bay.",
      "Your details are not sold, rented, or traded. They are not used for advertising, and you will not be added to a marketing list because you asked a question or booked a detail.",
    ],
  },
  {
    heading: "Where it goes",
    paragraphs: [
      "Both forms send your details over an encrypted connection to Formspree (Formspree, Inc.), a form-handling service that emails each submission to the inbox used to manage appointments and questions. Formspree also keeps a copy of each submission for as long as the business's Formspree account is active. It runs on infrastructure in the United States, so your details are stored and processed outside Canada. Formspree's own privacy policy is at formspree.io/legal/privacy-policy.",
      "If Formspree can't take a submission, your details are sent to a private Slack channel instead, so that the business can still reply to you. Slack is a messaging service, and it may store your details outside Canada. Slack's own privacy policy is at slack.com/privacy-policy.",
      "This site is hosted on Vercel, which processes requests and stores operational logs on our behalf. Your details may appear in those logs as part of normal operation. Each notification email also passes through the email forwarding and mailbox services the business uses to receive it.",
      "These service providers handle your details on the business's behalf, and some rely on providers of their own, as their privacy policies explain. Beyond them, the business does not share your details with anyone.",
    ],
  },
  {
    heading: "Analytics",
    paragraphs: [
      "This site uses Vercel Analytics and Vercel Speed Insights to count page views and measure loading performance. Both are aggregate and privacy-oriented: they do not set advertising cookies, do not build a profile of you, and are not used to identify individual visitors.",
      "There is no advertising network, no social media tracking pixel, and no cross-site tracking on this site.",
    ],
  },
  {
    heading: "How long it is kept",
    paragraphs: [
      "Questions, and booking requests that don't lead to work on your vehicle, are kept for at least one year and deleted from the business's inbox within 18 months.",
      "If work is done, the booking and payment records for it are kept for six years after the end of that tax year, which is how long Canadian tax rules generally require business records to be kept.",
      "The copy Formspree keeps is held on Formspree's terms: for as long as the business's Formspree account is active. Details sent to Slack stay there until the business deletes them or Slack's own limits remove them.",
      // TODO(owner): Formspree says submissions are stored until deleted, and
      // that the Free plan shows only the last 30 days. Once deleting one in the
      // dashboard is confirmed, commit to clearing that copy too and say so here.
    ],
  },
  {
    heading: "Your rights",
    paragraphs: [
      `Under British Columbia's Personal Information Protection Act and Canada's PIPEDA, you can ask what personal information is held about you, ask for corrections, and ask for it to be deleted where there is no obligation to keep it.`,
      `Email ${CONTACT_EMAIL} and the request will be handled directly — there is no ticket queue to go through.`,
    ],
  },
  {
    heading: "Security",
    paragraphs: [
      "The site is served over HTTPS and form submissions are encrypted in transit. No system is perfectly secure, so please do not send payment card numbers or government ID through either form — they are never needed to book a detail.",
    ],
  },
  {
    heading: "Changes",
    paragraphs: [
      "If this policy changes, the revised version is posted here with a new date at the top. Material changes to how the information you send is handled will be described rather than quietly edited in.",
      "December 11, 2026: if a submission can't be delivered, its details now go to a private Slack channel (see “Where it goes”). “How long it is kept” now gives specific periods.",
      "September 28, 2026: a contact form was added, and both forms now deliver through Formspree (see “Where it goes”).",
    ],
  },
];

const termsSections: LegalSection[] = [
  {
    heading: "About these terms",
    paragraphs: [
      `These terms cover your use of this website and the detailing services offered by ${BUSINESS_NAME}, operating in Metro Vancouver, British Columbia. Using the site means you accept them.`,
      // TODO(owner): the business isn't registered yet (2026-12-11). Add the
      // registered name here once it is, if it differs from the trading name.
    ],
  },
  {
    heading: "Bookings are requests until confirmed",
    paragraphs: [
      "Submitting the booking form sends a request — it does not reserve a slot on its own. A slot is reserved only once you receive a reply confirming the date, the service, and the drop-off address.",
      "Only one vehicle is taken at a time, so a confirmed booking holds the bay for that visit and will not be bumped for another vehicle.",
    ],
  },
  {
    heading: "Prices and what can change them",
    paragraphs: [
      "Prices on this site are listed by vehicle size and are what most vehicles in that size pay for that service.",
      "Condition can change the work required. Heavy soiling, pet hair, mould, smoke odour, or neglected paint take materially more time. Where that applies, it is raised with you at drop-off and any difference is agreed before work starts. Nothing is added to the price after the fact.",
    ],
  },
  {
    heading: "Payment",
    paragraphs: [
      "Nothing is charged when you book. Half of the agreed price is due when you drop the vehicle off, before work starts, and the rest is due when you pick it up.",
    ],
  },
  {
    heading: "What detailing can and cannot do",
    paragraphs: [
      "Detailing improves the condition of a vehicle; it does not make an older vehicle new. Machine polishing lifts light swirls and restores gloss, but deeper scratches, etched or failing clear coat, dents, and worn or torn upholstery are outside what a detail can correct.",
      "The realistic result for your vehicle is discussed with you at drop-off. No promise is made that every defect will be removed, and no result is guaranteed beyond what the vehicle's condition allows.",
      "Ceramic coating longevity depends on how the vehicle is washed and used afterward. Aftercare guidance is provided with every coating; protection claims assume that guidance is followed.",
    ],
  },
  {
    heading: "Your part",
    paragraphs: [
      "To keep drop-off day straightforward, please:",
    ],
    bullets: [
      "Remove valuables, personal documents, and anything irreplaceable before drop-off — items left in the vehicle remain your responsibility.",
      "Mention existing damage, aftermarket paint or wrap, and any sensitive trim or electronics before work starts.",
      "Give accurate vehicle and contact details so the booking and the quote match the car that arrives.",
      "Collect the vehicle at the arranged time, or let us know in advance if plans change.",
    ],
  },
  {
    heading: "Cancelling or rescheduling",
    paragraphs: [
      `Plans change. To cancel or move your appointment, email ${CONTACT_EMAIL} at least 24 hours before you are due to drop the vehicle off. Only one vehicle is booked at a time, so a late cancellation leaves the bay empty for the day.`,
      "There is no fee for cancelling before drop-off.",
    ],
  },
  {
    heading: "Liability",
    paragraphs: [
      "Work is carried out with reasonable care and skill, using methods appropriate to the vehicle's condition.",
      "Nothing in these terms limits liability for anything that cannot lawfully be limited. Otherwise, liability is limited to the agreed price of the service in question, and does not extend to indirect losses such as lost time or loss of use.",
      // TODO(owner): confirm insurance coverage and state it plainly here.
      // Do not publish a coverage claim until it is verified.
    ],
  },
  {
    heading: "Website content",
    paragraphs: [
      "Text, photography, and branding on this site belong to the business and may not be reproduced as your own work. Service descriptions and prices are kept current, but the site may briefly be out of date — the price and scope confirmed in your booking reply are the ones that apply.",
    ],
  },
  {
    heading: "Governing law",
    paragraphs: [
      "These terms are governed by the laws of the Province of British Columbia and the applicable laws of Canada.",
    ],
  },
  {
    heading: "Questions",
    paragraphs: [
      `Anything here that is unclear, ask before you book: ${CONTACT_EMAIL}.`,
    ],
  },
];

export function getPrivacySections(): LegalSection[] {
  return privacySections;
}

export function getTermsSections(): LegalSection[] {
  return termsSections;
}
