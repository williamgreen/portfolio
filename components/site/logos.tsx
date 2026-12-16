// The tools on the stack page, each by its own logo, in its own colours.
// Marks that are plain black (Next.js, Vercel, Cosmos, Superwhisper) take the text
// colour instead, so they hold up in dark mode. Paths: Simple Icons (Claude,
// Next.js, Vercel, Illustrator, Linear), Figma's own five-part mark, and the
// marks on Cosmos's, Craft's, Agentation's and Superwhisper's sites. Concepts
// and Things are gradients and shading, so they're their app icons as images.

type LogoProps = { className?: string }

function Svg({ viewBox, size = 18, className, children }: LogoProps & { viewBox: string; size?: number; children: React.ReactNode }) {
  return (
    <svg viewBox={viewBox} height={size} aria-hidden="true" className={className}>
      {children}
    </svg>
  )
}

export function FigmaLogo({ className }: LogoProps) {
  return (
    <Svg viewBox="0 0 38 57" className={className}>
      <path fill="#1ABCFE" d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z" />
      <path fill="#0ACF83" d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z" />
      <path fill="#FF7262" d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z" />
      <path fill="#F24E1E" d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z" />
      <path fill="#A259FF" d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z" />
    </Svg>
  )
}

// Six dots in a hexagon, as on its site
export function CosmosLogo({ className }: LogoProps) {
  const dots = [
    [24, 14.2],
    [15.51, 19.1],
    [32.49, 19.1],
    [15.51, 28.91],
    [32.49, 28.9],
    [24, 33.8],
  ]
  return (
    <Svg viewBox="10.5 9.2 27 29.6" size={17} className={className}>
      {dots.map(([cx, cy]) => (
        <circle key={`${cx},${cy}`} cx={cx} cy={cy} r="3.79" fill="currentColor" />
      ))}
    </Svg>
  )
}

export function ClaudeLogo({ className }: LogoProps) {
  return (
    <Svg viewBox="0 0 24 24" className={className}>
      <path fill="#D97757" d="m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z" />
    </Svg>
  )
}

export function NextLogo({ className }: LogoProps) {
  return (
    <Svg viewBox="0 0 24 24" className={className}>
      <path
        fill="currentColor"
        d="M18.665 21.978C16.758 23.255 14.465 24 12 24 5.377 24 0 18.623 0 12S5.377 0 12 0s12 5.377 12 12c0 3.583-1.574 6.801-4.067 9.001L9.219 7.2H7.2v9.596h1.615V9.251l9.85 12.727Zm-3.332-8.533 1.6 2.061V7.2h-1.6v6.245Z"
      />
    </Svg>
  )
}

export function VercelLogo({ className }: LogoProps) {
  return (
    <Svg viewBox="0 0 24 24" size={16} className={className}>
      <path fill="currentColor" d="m12 1.608 12 20.784H0Z" />
    </Svg>
  )
}

export function IllustratorLogo({ className }: LogoProps) {
  return (
    <Svg viewBox="0 0 24 24" className={className}>
      <path fill="#330000" d="M19.75.3H4.25C1.9.3 0 2.2 0 4.55v14.9c0 2.35 1.9 4.25 4.25 4.25h15.5c2.35 0 4.25-1.9 4.25-4.25V4.55C24 2.2 22.1.3 19.75.3z" />
      <path
        fill="#FF9A00"
        fillRule="evenodd"
        d="M10.53 10.73c-.1-.31-.19-.61-.29-.92-.1-.31-.19-.6-.27-.89-.08-.28-.15-.54-.22-.78h-.02c-.09.43-.2.86-.34 1.29-.15.48-.3.98-.46 1.48-.14.51-.29.98-.44 1.4h2.54c-.06-.211-.14-.46-.23-.721-.09-.269-.18-.559-.27-.859zM14.7 16.83h-2.091c-.069.01-.139-.04-.159-.11l-.82-2.38H7.91l-.76 2.35c-.02.09-.1.15-.19.141H5.08c-.11 0-.14-.061-.11-.18L8.19 7.38c.03-.1.06-.21.1-.33.04-.21.06-.43.06-.65-.01-.05.03-.1.08-.11h2.59c.08 0 .12.03.13.08l3.65 10.3c.03.109 0 .16-.1.16zm3.4-.15c0 .11-.039.16-.129.16H16.01c-.1 0-.15-.061-.15-.16v-7.7c0-.1.041-.14.131-.14h1.98c.09 0 .129.05.129.14v7.7zm-.209-9.03c-.231.24-.571.37-.911.35-.33.01-.65-.12-.891-.35-.23-.25-.35-.58-.34-.92-.01-.34.12-.66.359-.89.242-.23.562-.35.892-.35.391 0 .689.12.91.35.22.24.34.56.33.89.01.34-.11.67-.349.92z"
      />
    </Svg>
  )
}

export function ConceptsLogo({ className }: LogoProps) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/images/logos/concepts.png" alt="" width={18} height={18} className={className} />
}

// Its speech bubble with a plus, as on its site
export function AgentationLogo({ className }: LogoProps) {
  return (
    <Svg viewBox="0 0 24 24" className={className}>
      <path fill="#0088FF" d="M12 1a11 11 0 1 1 0 22H1V12A11 11 0 0 1 12 1z" />
      <path fill="#fff" d="M10.75 7h2.5v3.75H17v2.5h-3.75V17h-2.5v-3.75H7v-2.5h3.75z" />
    </Svg>
  )
}

// Its four-part mark: quarter circles turning around the middle
export function CraftLogo({ className }: LogoProps) {
  return (
    <Svg viewBox="0 0 166 166" size={16} className={className}>
      <path fill="#FF62FD" d="M76 0v76H0A76 76 0 0 1 76 0Z" />
      <path fill="#0078FF" d="M90 0h76a76 76 0 0 1-76 76Z" />
      <path className="fill-[#254078] dark:fill-[#3d5fa8]" d="M0 90h76v76A76 76 0 0 1 0 90Z" />
      <path className="fill-[#254078] dark:fill-[#3d5fa8]" d="M90 90a76 76 0 0 1 76 76H90Z" />
    </Svg>
  )
}

export function ThingsLogo({ className }: LogoProps) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/images/logos/things.png" alt="" width={18} height={18} className={className} />
}

export function LinearLogo({ className }: LogoProps) {
  return (
    <Svg viewBox="0 0 24 24" size={17} className={className}>
      <path
        fill="#5E6AD2"
        d="M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z"
      />
    </Svg>
  )
}

// Its bolt, in its green
export function SupabaseLogo({ className }: LogoProps) {
  return (
    <Svg viewBox="0 0 24 24" size={17} className={className}>
      <path
        fill="#3ECF8E"
        d="M11.9 1.036c-.015-.986-1.26-1.41-1.874-.637L.764 12.05C-.33 13.427.65 15.455 2.409 15.455h9.579l.113 7.51c.014.985 1.259 1.408 1.873.636l9.262-11.653c1.093-1.375.113-3.403-1.645-3.403h-9.642z"
      />
    </Svg>
  )
}

// Its rounded triangle, as on its site (mirrored there, so here too)
export function SuperwhisperLogo({ className }: LogoProps) {
  return (
    <Svg viewBox="0 0 828 755" size={15} className={className}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        transform="matrix(-1 0 0 1 828 0)"
        d="M531.147 67.6699C479.376 -22.5565 348.472 -22.5567 296.701 67.6698L17.9125 553.543C-33.3743 642.926 31.5864 754.027 135.135 754.027H692.712C796.261 754.027 861.222 642.926 809.935 553.543L531.147 67.6699ZM413.924 197.368C351.676 234.479 218.218 363.624 182.363 583.318C267.02 620.429 478.163 672.384 645.484 583.318C635.525 496.727 575.269 298.309 413.924 197.368Z"
      />
    </Svg>
  )
}
