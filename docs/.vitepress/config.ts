import { defineConfig } from "vitepress";

const logo = "/payrex-laravel.svg";

export default defineConfig({
  title: "PayRex for Laravel",
  description:
    "An unofficial Laravel package for the PayRex payment platform: cards, GCash, Maya, QR Ph and more.",
  lang: "en-US",

  markdown: {
    theme: {
      dark: "material-theme-palenight",
      light: "github-light",
    },
    lineNumbers: false,
  },

  vite: {
    build: {
      chunkSizeWarningLimit: 1000,
    },
  },

  sitemap: {
    hostname: "https://payrexlaravel.com",
  },

  transformPageData(pageData) {
    const path = pageData.relativePath
      .replace(/(^|\/)index\.md$/, "$1")
      .replace(/\.md$/, "");

    pageData.frontmatter.head ??= [];
    pageData.frontmatter.head.push([
      "link",
      { rel: "canonical", href: `https://payrexlaravel.com/${path}` },
    ]);
  },

  head: [
    ["link", { rel: "icon", type: "image/svg+xml", href: logo }],
    ["meta", { name: "author", content: "Daryl Legion" }],
    [
      "meta",
      {
        name: "keywords",
        content:
          "payrex, laravel, payrex php, philippines payment gateway laravel, gcash laravel, payment gateway, philippines, gcash, maya, card payments, checkout, webhooks",
      },
    ],
    [
      "meta",
      {
        name: "google-site-verification",
        content: "Jn6dpnjqp02Ac7uB_87bHBtwL1ebmt-vQP14J5GqiRA",
      },
    ],
    [
      "script",
      { type: "application/ld+json" },
      JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "SoftwareSourceCode",
            "@id": "https://payrexlaravel.com/#software",
            name: "PayRex for Laravel",
            description:
              "An unofficial Laravel package for the PayRex payment platform: cards, GCash, Maya, BillEase, QR Ph, ShopeePay and more.",
            url: "https://github.com/whoami15/payrex-laravel",
            codeRepository: "https://github.com/whoami15/payrex-laravel",
            documentation: "https://payrexlaravel.com",
            programmingLanguage: "PHP",
            runtimePlatform: "PHP 8.3+",
            license: "https://opensource.org/licenses/MIT",
            author: {
              "@type": "Person",
              "@id": "https://daryllegion.com/#person",
              name: "Daryl Legion",
              url: "https://daryllegion.com",
              sameAs: [
                "https://github.com/whoami15",
                "https://x.com/Annevigoss",
              ],
            },
          },
          {
            "@type": "WebSite",
            "@id": "https://payrexlaravel.com/#website",
            url: "https://payrexlaravel.com",
            name: "PayRex for Laravel",
            description:
              "An unofficial Laravel package for the PayRex payment platform",
            publisher: {
              "@id": "https://daryllegion.com/#person",
            },
          },
        ],
      }),
    ],
  ],

  themeConfig: {
    logo,
    nav: [
      { text: "Guide", link: "/guide/getting-started", activeMatch: "^/guide/" },
      { text: "API Reference", link: "/api/", activeMatch: "^/api/" },
      {
        text: "v1.x",
        items: [
          {
            text: "Changelog",
            link: "https://github.com/whoami15/payrex-laravel/blob/main/CHANGELOG.md",
          },
          {
            text: "Contributing",
            link: "https://github.com/whoami15/payrex-laravel/blob/main/CONTRIBUTING.md",
          },
        ],
      },
      {
        text: "Links",
        items: [
          {
            text: "PayRex Dashboard",
            link: "https://dashboard.payrexhq.com/signin",
          },
          {
            text: "PayRex API Docs",
            link: "https://docs.payrex.com",
          },
          {
            text: "GitHub",
            link: "https://github.com/whoami15/payrex-laravel",
          },
          {
            text: "Packagist",
            link: "https://packagist.org/packages/legionhq/laravel-payrex",
          },
        ],
      },
    ],

    sidebar: {
      "/guide/": [
        {
          text: "Prologue",
          collapsed: false,
          items: [
            {
              text: "Changelog",
              link: "https://github.com/whoami15/payrex-laravel/blob/main/CHANGELOG.md",
            },
            {
              text: "Contributing",
              link: "https://github.com/whoami15/payrex-laravel/blob/main/CONTRIBUTING.md",
            },
          ],
        },
        {
          text: "Introduction",
          collapsed: false,
          items: [
            { text: "Getting Started", link: "/guide/getting-started" },
            { text: "Key Concepts", link: "/guide/concepts" },
            { text: "Configuration", link: "/guide/configuration" },
            { text: "Going Live", link: "/guide/going-live" },
            { text: "Demo Application", link: "/guide/demo-application" },
          ],
        },
        {
          text: "Accepting Payments",
          collapsed: false,
          items: [
            {
              text: "Choosing an Integration",
              link: "/guide/choosing-an-integration",
            },
            {
              text: "Checkout Sessions",
              link: "/guide/checkout-sessions-guide",
            },
            { text: "Elements", link: "/guide/elements" },
            {
              text: "Supported Payment Methods",
              link: "/guide/payment-methods",
            },
            { text: "Hold then Capture", link: "/guide/hold-then-capture" },
            { text: "Refunds", link: "/guide/refunds" },
            { text: "Test Cards", link: "/guide/test-cards" },
          ],
        },
        {
          text: "Webhooks",
          collapsed: false,
          items: [
            { text: "Webhook Handling", link: "/guide/webhooks" },
            { text: "Webhook Payloads", link: "/guide/webhook-payloads" },
            { text: "Artisan Commands", link: "/guide/artisan-commands" },
          ],
        },
        {
          text: "Customers & Billing",
          collapsed: false,
          items: [
            { text: "Billable Customer", link: "/guide/billable-customer" },
            {
              text: "Saved Payment Methods",
              link: "/guide/saved-payment-methods",
            },
            {
              text: "Billing Statements",
              link: "/guide/billing-statements-guide",
            },
          ],
        },
        {
          text: "Digging Deeper",
          collapsed: false,
          items: [
            { text: "Response Data", link: "/guide/response-data" },
            { text: "Error Handling", link: "/guide/error-handling" },
            { text: "Pagination", link: "/guide/pagination" },
            { text: "Raw Requests", link: "/guide/raw-requests" },
            { text: "Enums", link: "/guide/enums" },
            { text: "Testing", link: "/guide/testing" },
          ],
        },
        {
          text: "API Reference",
          items: [
            {
              text: "All Resources →",
              link: "/api/",
            },
          ],
        },
      ],
      "/api/": [
        { text: "Overview", link: "/api/" },
        {
          text: "Payments",
          collapsed: false,
          items: [
            {
              text: "Payment Intents",
              link: "/api/payment-intents",
            },
            { text: "Payments", link: "/api/payments" },
            {
              text: "Checkout Sessions",
              link: "/api/checkout-sessions",
            },
            { text: "Refunds", link: "/api/refunds" },
          ],
        },
        {
          text: "Customers & Billing",
          collapsed: false,
          items: [
            { text: "Customers", link: "/api/customers" },
            {
              text: "Billing Statements",
              link: "/api/billing-statements",
            },
            {
              text: "Billing Statement Line Items",
              link: "/api/billing-statement-line-items",
            },
          ],
        },
        {
          text: "Saved Payment Methods",
          collapsed: false,
          items: [
            { text: "Setup Intents", link: "/api/setup-intents" },
            { text: "Payment Methods", link: "/api/payment-methods" },
            {
              text: "Customer Sessions",
              link: "/api/customer-sessions",
            },
          ],
        },
        {
          text: "Payout Transactions",
          link: "/api/payout-transactions",
        },
        {
          text: "Webhook Endpoints",
          link: "/api/webhooks-resource",
        },
        {
          text: "Deleted Resource",
          link: "/api/deleted-resource",
        },
      ],
    },

    outline: {
      level: [2, 3],
    },

    socialLinks: [
      {
        icon: "github",
        link: "https://github.com/whoami15/payrex-laravel",
      },
      {
        icon: "x",
        link: "https://x.com/Annevigoss",
      },
      {
        icon: "bluesky",
        link: "https://bsky.app/profile/daryllegion.com",
      },
    ],

    footer: {
      message: "Released under the MIT License.",
      copyright: "An unofficial community package. Not affiliated with PayRex.",
    },

    search: {
      provider: "local",
    },

    editLink: {
      pattern:
        "https://github.com/whoami15/payrex-laravel-docs/edit/main/docs/:path",
      text: "Edit this page on GitHub",
    },
  },

  cleanUrls: true,
  lastUpdated: true,
});
