/** The CSS background is the measured LCP candidate on these routes.
 * Match the exact CSS breakpoint; other sizes retain native discovery.
 * Homepage has its own responsive picture and must not use this hint. */
export default function MobileScenePreload(){
  return <link rel="preload" as="image"
    href="/stack-media/pile-city/environment-mobile-420.webp"
    media="(max-width: 420px) and (max-resolution: 1.25dppx)"
    fetchPriority="high"/>;
}
