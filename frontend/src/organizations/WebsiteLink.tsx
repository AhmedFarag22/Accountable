export function WebsiteLink({ address }: { address: string | null }) {
  // The backend saves only web addresses. This keeps anything else from ever becoming a link.
  if (!address || !/^https?:\/\//i.test(address)) return address
  return (
    <a
      href={address}
      target="_blank"
      rel="noreferrer"
      className="rounded text-cerulean-ink underline-offset-2 hover:underline"
    >
      {address.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')}
    </a>
  )
}
