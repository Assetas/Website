// The /about team grid ("Meet the team") and team quotes ("Why we're here").
//
// people: one tile each, in the order listed. name and role show on the tile; initials (two letters, first one
//   capital) are the tile's big mark; discipline is a key from `disciplines` and sets the tile's color.
// quotes: one quote-rail slide each. text may wrap its key phrase in <em> (shown in navy); name and role sit under it,
//   and the name is also the slide's tab.
//
// Entries marked placeholder: true show only in preview builds (npm run build / npm run dev), never with
// SITE_ENV=production, so the design can be reviewed before real content exists. A section with no real entries is
// left out of the production page. Add only real people who have agreed to appear, with their own words.
export default {
  disciplines: [
    { key: "field", label: "Field & compliance" },
    { key: "engineering", label: "Engineering" },
    { key: "clients", label: "Client success" },
    { key: "leadership", label: "Leadership" },
  ],
  people: [
    { name: "Placeholder", initials: "Ab", role: "Role", discipline: "leadership", placeholder: true },
    { name: "Placeholder", initials: "Cd", role: "Role", discipline: "leadership", placeholder: true },
    { name: "Placeholder", initials: "Ef", role: "Role", discipline: "field", placeholder: true },
    { name: "Placeholder", initials: "Gh", role: "Role", discipline: "field", placeholder: true },
    { name: "Placeholder", initials: "Ij", role: "Role", discipline: "field", placeholder: true },
    { name: "Placeholder", initials: "Kl", role: "Role", discipline: "field", placeholder: true },
    { name: "Placeholder", initials: "Mn", role: "Role", discipline: "engineering", placeholder: true },
    { name: "Placeholder", initials: "Op", role: "Role", discipline: "engineering", placeholder: true },
    { name: "Placeholder", initials: "Qr", role: "Role", discipline: "engineering", placeholder: true },
    { name: "Placeholder", initials: "St", role: "Role", discipline: "engineering", placeholder: true },
    { name: "Placeholder", initials: "Uv", role: "Role", discipline: "clients", placeholder: true },
    { name: "Placeholder", initials: "Wx", role: "Role", discipline: "clients", placeholder: true },
  ],
  quotes: [
    { text: "Placeholder: a team member on <em>why they joined Assetas</em> and what keeps them here.", name: "Placeholder 1", role: "Role", placeholder: true },
    { text: "Placeholder: a team member on <em>a hard problem they helped solve</em> for a client.", name: "Placeholder 2", role: "Role", placeholder: true },
    { text: "Placeholder: a team member on <em>working with this team.</em>", name: "Placeholder 3", role: "Role", placeholder: true },
  ],
};
