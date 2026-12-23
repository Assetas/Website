// Site-wide settings. Build with SITE_ENV=production for www.assetas.com.
const production = process.env.SITE_ENV === "production";

// Trek app packages are published as a GitHub Release (they're too big for the repo). For a new
// version, publish a release and change the tag here; /trek-app-downloads shows the version from it.
// Keep the tag written out in full: the github-pages-usage skill's usage.mjs reads it from this file.
const trekRelease = "https://github.com/Assetas/Website/releases/download/trek-v4.0.3.0";

export default {
  name: "Assetas",
  production,
  // The preview build (npm run dev / npm run build) keeps the old project-site URL and /Website/ prefix.
  // assetas.github.io/Website/ itself now forwards to www.assetas.com.
  url: production ? "https://www.assetas.com/" : "https://assetas.github.io/Website/",
  pathPrefix: production ? "/" : "/Website/",
  // Keep any preview build out of search engines so it can't compete with www.assetas.com.
  noindex: !production,
  // G-HJYFX0NXR6 is the www.assetas.com GA4 property. Preview builds send no analytics.
  gaId: production ? "G-HJYFX0NXR6" : "",
  // LinkedIn Insight Tag partner ID (Campaign Manager > Signals manager). It powers LinkedIn ad
  // conversions, such as "Demo request (site)" on /contact-thanks. Production builds only.
  linkedinPartnerId: production ? "10631516" : "",
  appUrl: "https://app.assetas.com/",
  statusUrl: "https://app.assetas.com/SystemHealth",
  year: new Date().getFullYear(),
  // Where the contact form posts: Web3Forms (https://web3forms.com) emails each submission to the
  // address the access key was created for. The key is meant to be public; it only lets people
  // send to that one address. Set formAction to "" to disable the form (it then shows a notice
  // and a disabled Submit button).
  formAction: "https://api.web3forms.com/submit",
  formAccessKey: "c82ea54f-e7bf-4034-9d9c-912587998e52",
  trekRelease,
  trekVersion: trekRelease.split("/trek-v").pop(),
};
