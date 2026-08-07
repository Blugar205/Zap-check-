import type { Profile } from '../lib/types'

export function Avatar({
  profile,
  size = 48,
  ring = false,
}: {
  profile: Pick<Profile, 'initials' | 'avatarColor' | 'type'>
  size?: number
  ring?: boolean
}) {
  const rounded = profile.type === 'business' ? 'rounded-xl' : 'rounded-full'
  return (
    <span
      className={`inline-grid shrink-0 place-items-center font-bold text-white ${rounded} ${
        ring ? 'ring-4 ring-white' : ''
      }`}
      style={{
        width: size,
        height: size,
        backgroundColor: profile.avatarColor,
        fontSize: size * 0.38,
      }}
      aria-hidden
    >
      {profile.initials}
    </span>
  )
}
