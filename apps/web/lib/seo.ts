import type { Metadata } from "next";
import config from "./seo-routes.json";
export const SITE_ORIGIN = config.origin;
type Route = keyof typeof config.routes;
type Policy = { title: string; description?: string; index: boolean; follow?: boolean; canonical?: string };
const routes: Record<Route, Policy> = config.routes;
export function routeMetadata(route: Route): Metadata {
  const policy = routes[route];
  const canonical = new URL(policy.canonical ?? route, SITE_ORIGIN).href;
  if (!policy.index) return {
    title: policy.title, robots: { index: false, follow: policy.follow ?? false },
    alternates: policy.canonical ? { canonical } : undefined,
    openGraph: null, twitter: null,
  };
  if (!policy.description) throw Error("Missing public description: " + route);
  const image = new URL(config.socialImage, SITE_ORIGIN).href;
  return {
    title: policy.title, description: policy.description,
    alternates: { canonical }, robots: { index: true, follow: true },
    openGraph: {
      type: "website", siteName: "PILEHEADS", locale: "en_US",
      title: policy.title, description: policy.description, url: canonical,
      images: [{ url: image, width: 1200, height: 630, alt: "Illustrated PILEHEADS cards and official logo" }],
    },
    twitter: { card: "summary_large_image", title: policy.title, description: policy.description, images: [image] },
  };
}
export const websiteSchema = {
  "@context": "https://schema.org", "@type": "WebSite",
  "@id": SITE_ORIGIN + "/#website", url: SITE_ORIGIN + "/", name: "PILEHEADS", inLanguage: "en",
  description: routes["/"].description,
};
export const gameSchema = {
  "@context": "https://schema.org", "@type": "VideoGame",
  "@id": SITE_ORIGIN + "/play#game", name: "PILEHEADS", url: SITE_ORIGIN + "/play",
  description: routes["/play"].description, inLanguage: "en", gamePlatform: "Web browser",
  applicationCategory: "GameApplication", genre: ["Card game", "Party game", "Shedding game"],
  playMode: ["SinglePlayer", "MultiPlayer"],
  audience: { "@type": "PeopleAudience", suggestedMinAge: 8 },
  sameAs: ["https://www.instagram.com/pile.heads/"],
  image: new URL(config.socialImage, SITE_ORIGIN).href,
  isAccessibleForFree: true, isPartOf: { "@id": SITE_ORIGIN + "/#website" },
  numberOfPlayers: { "@type": "QuantitativeValue", minValue: 2, maxValue: 5 },
};
// Honest AboutPage schema for /our-story: a person made this edition of a
// traditional game. No invented-mechanics or retail claims in structured data.
export const storySchema = {
  "@context": "https://schema.org", "@type": "AboutPage",
  "@id": SITE_ORIGIN + "/our-story#story", url: SITE_ORIGIN + "/our-story",
  name: routes["/our-story"].title, description: routes["/our-story"].description, inLanguage: "en",
  isPartOf: { "@id": SITE_ORIGIN + "/#website" },
  about: { "@id": SITE_ORIGIN + "/play#game" },
  creator: { "@type": "Person", name: "Yotam" },
};

// FAQ schema for /play-with-friends. Answers mirror the visible FAQ on that
// page and state only verified facts: no price, launch date or reviews.
export const friendsFaqSchema = {
  "@context": "https://schema.org", "@type": "FAQPage",
  "@id": SITE_ORIGIN + "/play-with-friends#faq",
  url: SITE_ORIGIN + "/play-with-friends", inLanguage: "en",
  isPartOf: { "@id": SITE_ORIGIN + "/#website" },
  about: { "@id": SITE_ORIGIN + "/play#game" },
  mainEntity: [
    ["What is PILEHEADS?", "A tactical shedding card game inspired by Shithead and Palace, with a custom illustrated 58-card deck, five action types and 5 DOWN. The last player still holding cards loses."],
    ["How many players can play PILEHEADS?", "2 to 5 players. You can play solo against bots or open a private room and invite friends. SKIP is not used in two-player games."],
    ["Is PILEHEADS free to play online?", "Yes. The online game is free in the browser, with no download and no account needed to start a solo or friends game."],
    ["How long does a game of PILEHEADS take?", "A round takes about 10 to 20 minutes. The game is for ages 8 and up."],
    ["How is PILEHEADS different from Shithead?", "A purpose-built 58-card deck instead of a standard deck, five named actions, 5 DOWN restricts the next number to 1-5, DUMP sends the pile to a chosen opponent who can counter, plus SNAP and SLAM interrupts. A single 10 is an ordinary number, not a burn card."],
    ["Can I buy the physical PILEHEADS deck?", "Not yet. The physical edition, with 58 playing cards and 2 rule cards, is in playtesting. Pricing, shipping and the release date have not been announced, and joining the update list is not a preorder."],
  ].map(([name, text]) => ({
    "@type": "Question", name,
    acceptedAnswer: { "@type": "Answer", text },
  })),
};
