export const plans = {
  FREE: { name: "Free", monthly: 0, yearly: 0, features: ["Public directory listing", "Starter portfolio template", "Up to 3 services", "Neighbourhood branding"], limits: { services: 3, gallery: 3, templates: ["modern"] } },
  GROWTH: { name: "Growth", monthly: 19, yearly: 190, features: ["Everything in Free", "All four portfolio templates", "Priority local search", "Verified business badge", "25 services and gallery items", "Lead inbox and WhatsApp CTA", "Remove platform branding"], limits: { services: 25, gallery: 25, templates: ["modern", "executive", "artisan", "vibrant"] } },
  PRO: { name: "Pro", monthly: 49, yearly: 490, features: ["Everything in Growth", "Featured city and category placement", "Custom domain support", "Advanced SEO and analytics", "Unlimited services and gallery", "Priority indexing"], limits: { services: Infinity, gallery: Infinity, templates: ["modern", "executive", "artisan", "vibrant"] } },
} as const;
export type PlanKey = keyof typeof plans;
