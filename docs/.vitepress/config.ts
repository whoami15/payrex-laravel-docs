import { defineConfig, type MarkdownRenderer } from "vitepress";
import { apiColumns } from "./markdown/apiColumns";
import { labelTableCells } from "./markdown/tables";

const logo = "/payrex-laravel.svg";
const siteUrl = "https://payrexlaravel.com";
const siteTitle = "PayRex for Laravel";
const siteDescription =
  "An unofficial Laravel package for the PayRex payment platform: cards, GCash, Maya, BillEase, QR Ph, BDO Installment and ShopeePay.";
const ogImage = `${siteUrl}/og-image.png`;

/** Let code in a table cell wrap after a space, _ . | or ::, and nowhere else. */
function wrapTableCode(md: MarkdownRenderer) {
  md.core.ruler.after("inline", "wrap_table_code", (state) => {
    let inCell = false;

    for (const token of state.tokens) {
      if (token.type === "td_open" || token.type === "td_close") {
        inCell = token.type === "td_open";
      }

      for (const child of token.children ?? []) {
        if (inCell && child.type === "code_inline") {
          child.meta = { ...child.meta, inTableCell: true };
        }
      }
    }
  });

  const renderCode = md.renderer.rules.code_inline!;

  md.renderer.rules.code_inline = (tokens, index, options, env, self) => {
    const html = renderCode(tokens, index, options, env, self);

    if (!tokens[index].meta?.inTableCell) {
      return html;
    }

    return html.replace(/>([^<]+)</, (_, code: string) => {
      const parts = code.split(/(?<=[\s_|(]|::|\.(?!\.))/);

      return `>${parts.map((part) => `<span>${part}</span>`).join("<wbr>")}<`;
    });
  };
}

export default defineConfig({
  title: siteTitle,
  description: siteDescription,
  lang: "en-US",
  srcExclude: ["parts/**"],

  markdown: {
    theme: {
      dark: "material-theme-palenight",
      light: "github-light",
    },
    lineNumbers: false,
    config(md) {
      wrapTableCode(md);
      labelTableCells(md);
      apiColumns(md);
    },
  },

  vite: {
    build: {
      chunkSizeWarningLimit: 1000,
    },
  },

  sitemap: {
    hostname: siteUrl,
  },

  transformPageData(pageData) {
    if (pageData.relativePath.startsWith("api/")) {
      pageData.frontmatter.pageClass = "api-page";
      pageData.frontmatter.aside = false;
    }

    const path = pageData.relativePath
      .replace(/(^|\/)index\.md$/, "$1")
      .replace(/\.md$/, "");
    const canonicalUrl = `${siteUrl}/${path}`;
    const isHome = pageData.relativePath === "index.md";
    const pageTitle = isHome
      ? pageData.frontmatter.title || siteTitle
      : `${pageData.title || siteTitle} | ${siteTitle}`;
    const pageDescription =
      pageData.frontmatter.description ||
      pageData.description ||
      siteDescription;

    pageData.frontmatter.head ??= [];
    pageData.frontmatter.head.push(
      ["link", { rel: "canonical", href: canonicalUrl }],
      ["meta", { property: "og:title", content: pageTitle }],
      ["meta", { property: "og:description", content: pageDescription }],
      [
        "meta",
        { property: "og:type", content: isHome ? "website" : "article" },
      ],
      ["meta", { property: "og:url", content: canonicalUrl }],
      ["meta", { name: "twitter:title", content: pageTitle }],
      ["meta", { name: "twitter:description", content: pageDescription }],
    );
  },

  head: [
    ["link", { rel: "icon", type: "image/svg+xml", href: logo }],
    ["link", { rel: "apple-touch-icon", href: "/payrex-laravel.png" }],
    // Without JavaScript, show every step and event instead of the first one
    [
      "noscript",
      {},
      "<style>.flow .stack,.flow .content,.flow .step-name,.flow .blocks>div,.events section[hidden]{display:block!important}.flow .content{opacity:1!important;visibility:visible!important}.flow .step-scenario{display:inline!important}.flow .frame,.flow .moves{display:none!important}</style>",
    ],
    ["meta", { name: "theme-color", content: "#0f172a" }],
    ["meta", { name: "author", content: "Daryl Legion" }],
    ["meta", { property: "og:site_name", content: siteTitle }],
    ["meta", { property: "og:image", content: ogImage }],
    ["meta", { property: "og:image:width", content: "1200" }],
    ["meta", { property: "og:image:height", content: "630" }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
    ["meta", { name: "twitter:image", content: ogImage }],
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
            "@id": `${siteUrl}/#software`,
            name: siteTitle,
            description: siteDescription,
            url: "https://github.com/whoami15/payrex-laravel",
            codeRepository: "https://github.com/whoami15/payrex-laravel",
            documentation: siteUrl,
            programmingLanguage: "PHP",
            runtimePlatform: "PHP 8.3+",
            license: "https://opensource.org/license/MIT",
            author: {
              "@type": "Person",
              "@id": "https://daryllegion.com/#person",
              name: "Daryl Legion",
              url: "https://daryllegion.com",
              sameAs: [
                "https://github.com/whoami15",
                "https://x.com/Annevigoss",
                "https://bsky.app/profile/daryllegion.com",
              ],
            },
          },
          {
            "@type": "WebSite",
            "@id": `${siteUrl}/#website`,
            url: siteUrl,
            name: siteTitle,
            description: siteDescription,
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
      {
        text: "Guide",
        link: "/guide/getting-started",
        activeMatch: "^/guide/",
      },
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
            {
              text: "Step Through a Payment",
              link: "/guide/payment-walkthrough",
            },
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
            { text: "Queues and Retries", link: "/guide/webhook-delivery" },
            { text: "Signatures and Routes", link: "/guide/webhook-routes" },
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
          text: "Production",
          collapsed: false,
          items: [
            {
              text: "Production & Scaling",
              link: "/guide/production-and-scaling",
            },
            { text: "Multi-Tenancy", link: "/guide/multi-tenancy" },
            {
              text: "Security & Troubleshooting",
              link: "/guide/security-and-troubleshooting",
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
        { text: "← Back to Guides", link: "/guide/getting-started" },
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
