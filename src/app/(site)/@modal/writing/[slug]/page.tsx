// clears the modal when navigating here. one per site page rather than a catch-all,
// which next's strict route matching also applies to /admin and drops those pages
export default function NoModal() {
  return null;
}
