/**
 * ============================================================================
 *  CASI APPLIANCES - SITE CONFIGURATION  (the one file the owner edits)
 * ============================================================================
 *
 *  You do NOT need to be a programmer to edit this file.
 *    - Change the text between quotation marks "like this".
 *    - Leave a value as "" (empty quotes) or null when you do not have it yet:
 *      the website will then honestly show "not available yet" instead of
 *      inventing anything.
 *    - After editing, rebuild the site (see README.md, section "Editing").
 *
 *  NEVER put secret keys or passwords in this file. This file is public: every
 *  visitor can read it. A Make.com webhook URL is OK because it is designed to
 *  be called from a browser, but treat it like a public form endpoint.
 *
 *  Items marked  >>> OWNER TO SUPPLY <<<  are still empty on purpose.
 * ============================================================================
 */

export const siteConfig = {
  // ---------------------------------------------------------------- COMPANY
  company: {
    name: 'CASI Appliances',
    shortName: 'CASI',
    slogan: 'Break It Virtually. Fix It Professionally.',
    /** Final production domain (used for canonical link, sitemap, share cards). */
    domain: 'casiappliances.ca',
    siteUrl: 'https://casiappliances.ca/',
    /**
     * Logo image. Leave "" to use the built-in generated CASI logo.
     * To use your own: put a PNG/SVG in the `public/` folder and write its
     * relative path here, for example "./logo.svg".
     */
    logoUrl: '',
    /** Brand colours (used by the UI, the van, and the share cards). */
    brand: {
      primary: '#0f7c8a',
      accent: '#ff8a3d',
      dark: '#14323a',
      light: '#fff8ee',
    },
    description:
      'CASI Appliances - a living 3D house where you can break appliances virtually and book real appliance repair.',
  },

  // ---------------------------------------------------------------- CONTACT
  //  >>> OWNER TO SUPPLY <<<  Nothing below was invented. Empty = not shown.
  contact: {
    phone: '', // e.g. "+1 555 000 0000"
    email: '', // e.g. "service@casiappliances.ca"
    address: '', // street address (leave empty if you work from a van/home)
    city: '',
    province: '', // e.g. "AB"
    postalCode: '',
    hours: [] as string[], // e.g. ["Mon-Fri 8:00-17:00", "Sat 9:00-13:00"]
    /** Areas you serve, e.g. ["Calgary", "Airdrie"]. Empty = not published. */
    serviceAreas: [] as string[],
  },

  // ------------------------------------------------------------ SOCIAL LINKS
  social: {
    facebook: '', // full page URL, e.g. "https://facebook.com/yourpage"
    instagram: '',
    youtube: '',
    google: '', // Google Business profile link
  },

  // ------------------------------------------------------ BOOKING / BACKEND
  integrations: {
    /**
     * Make.com (or any) webhook that receives booking requests (POST,
     * multipart/form-data: name, phone, email, city, postalCode, applianceType,
     * brand, model, problem, preferredDate, source, photo1..photo3).
     * Leave "" until it is set up. While empty, the booking form will NOT
     * pretend to send anything - it shows your phone/email instead.
     */
    bookingWebhookUrl: '',
    /**
     * Statistics API base URL for global counters (online visitors, totals).
     * Expected endpoints are described in README.md ("Statistics API").
     * Leave "" to show "-" / "not connected" for global numbers.
     */
    statsApiUrl: '',
    /** Buy Me a Coffee page. >>> OWNER TO SUPPLY <<< Leave "" to hide the button. */
    buyMeACoffeeUrl: '',
    /** Credit line shown at the bottom of the site. */
    creditText: 'Designed & Developed by Denis Lop',
  },

  // ------------------------------------------------------------- GAME TUNING
  game: {
    /** How many game minutes pass per real second at "Normal" speed. */
    minutesPerSecond: 3,
    /** Multiplier used by the "Fast Forward" button. */
    fastMultiplier: 4,
    /** Time of day when the visitor arrives (hour 0-24). 10 = 10:00 morning. */
    startHour: 10,
    /**
     * How often appliances break by themselves:
     * "off" | "rare" | "normal" | "often".
     */
    breakdownFrequency: 'normal' as 'off' | 'rare' | 'normal' | 'often',
    /** Which family members live in the house (remove a name to remove them). */
    characters: ['man', 'woman', 'child', 'dog', 'cat'] as Array<'man' | 'woman' | 'child' | 'dog' | 'cat'>,
    /** Maximum appliances shown with full effects at once (performance). */
    maxActiveEffects: 6,
    /** How many appliances Disaster Mode breaks at once. */
    disasterCount: 5,
    /** Wall mode when the page opens: "off" | "half" | "full". */
    startWallMode: 'half' as 'off' | 'half' | 'full',
  },

  // -------------------------------------------------------------- SEO / LANG
  seo: {
    title: 'CASI Appliances - Interactive House | Break It Virtually. Fix It Professionally.',
    description:
      'Explore the CASI Interactive House: watch a virtual family, break appliances for fun, call the virtual CASI technician and book a real appliance repair technician.',
    keywords: 'appliance repair, washer repair, dryer repair, fridge repair, dishwasher repair, interactive house, CASI Appliances',
    /** Relative path of the social sharing image (1200x630) inside public/. */
    ogImage: './og-image.png',
    locale: 'en_CA',
    /** UI language. Add more languages in src/i18n (see README). */
    language: 'en',
    /** Business type for Schema.org. */
    schemaType: 'HomeAndConstructionBusiness',
  },

  // --------------------------------------------------------------- ANALYTICS
  analytics: {
    /**
     * Owner statistics module: paste your standard snippet into
     * `public/owner-stats.js` (no <script> tags). It is loaded on every page.
     * The site also fires browser events named "casi:event" that your code can
     * listen to (see README, "Analytics hook").
     */
    ownerStatsScript: './owner-stats.js',
  },
};

export type SiteConfig = typeof siteConfig;
