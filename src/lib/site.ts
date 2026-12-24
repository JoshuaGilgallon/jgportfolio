export const site = {
  name: "Josh",
  fullName: "Joshua Gilgallon",
  description:
    "Student programmer who works on cloud architecture and low-level systems, and cares a great deal about design.",
  // when a day starts in the visitor stats
  timeZone: "Australia/Perth",
  url: (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
};
