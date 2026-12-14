import type { Theme } from "vitepress";
import DefaultTheme from "vitepress/theme";
import BillingStatementStatuses from "./components/diagrams/BillingStatementStatuses.vue";
import CheckoutSessionStatuses from "./components/diagrams/CheckoutSessionStatuses.vue";
import ElementsPaymentFlow from "./components/diagrams/ElementsPaymentFlow.vue";
import HeldPaymentStatuses from "./components/diagrams/HeldPaymentStatuses.vue";
import PaymentIntentStatuses from "./components/diagrams/PaymentIntentStatuses.vue";
import PaymentFlow from "./components/flow/PaymentFlow.vue";
import HomeExamples from "./components/home/HomeExamples.vue";
import HomeFeatures from "./components/home/HomeFeatures.vue";
import HomeFrame from "./components/home/HomeFrame.vue";
import HomeHero from "./components/home/HomeHero.vue";
import HomeNextSteps from "./components/home/HomeNextSteps.vue";
import HomeSteps from "./components/home/HomeSteps.vue";
import WebhookBrowser from "./components/webhooks/WebhookBrowser.vue";
import Layout from "./Layout.vue";
import "./custom.css";
import "./api.css";
import "./home.css";

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component("BillingStatementStatuses", BillingStatementStatuses);
    app.component("CheckoutSessionStatuses", CheckoutSessionStatuses);
    app.component("ElementsPaymentFlow", ElementsPaymentFlow);
    app.component("HeldPaymentStatuses", HeldPaymentStatuses);
    app.component("PaymentFlow", PaymentFlow);
    app.component("PaymentIntentStatuses", PaymentIntentStatuses);
    app.component("HomeExamples", HomeExamples);
    app.component("HomeFeatures", HomeFeatures);
    app.component("HomeFrame", HomeFrame);
    app.component("HomeHero", HomeHero);
    app.component("HomeNextSteps", HomeNextSteps);
    app.component("HomeSteps", HomeSteps);
    app.component("WebhookBrowser", WebhookBrowser);
  },
} satisfies Theme;
