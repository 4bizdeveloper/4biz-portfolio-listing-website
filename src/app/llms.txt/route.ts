export const dynamic = "force-static";
export async function GET() {
  const app = process.env.NEXT_PUBLIC_APP_NAME ?? "Neighbourhood";
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const body = "# " + app + "\n\n" +
    "> A public guide to independent local businesses and their services.\n\n" +
    "## Directory\n\n" +
    "- Search approved listings by name, category, and city: " + origin + "/directory\n" +
    "- Browse city pages: " + origin + "/directory/{city}\n" +
    "- Browse city and category pages: " + origin + "/directory/{city}/{category}\n" +
    "- Each public business profile includes contact details, services, FAQs, and customer reviews: " + origin + "/business/{slug}\n\n" +
    "## Trust and data\n\n" +
    "Listings marked verified have been reviewed by the platform. Reviews are moderated before publication. Contact a business directly through its public profile.\n\n" +
    "## Business owners\n\n" +
    "Create a listing or manage a portfolio: " + origin + "/dashboard\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
