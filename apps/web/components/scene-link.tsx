"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { beginSceneNavigation } from "./scene-motion";

type Props = Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & { href: string };

/** Keep Next Link's semantics, prefetch, modified clicks and accessibility.
 * Only explicitly selected public navigations opt into the bounded native cut. */
export default function SceneLink({ href, replace, scroll, ...props }: Props) {
  const router = useRouter();
  return <Link {...props} href={href} replace={replace} scroll={scroll} onNavigate={event => {
    const handled = beginSceneNavigation(href, () => {
      if (replace) router.replace(href, { scroll });
      else router.push(href, { scroll });
    });
    if (handled) event.preventDefault();
  }} />;
}
