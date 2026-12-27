"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { arrivalChannel } from "../lib/ga4-events";
import { beginSceneNavigation } from "./scene-motion";

type Props = Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & { href: string };

/** Keep Next Link semantics, modified clicks and accessibility. Cold public
 * routes should not prefetch every visible destination; callers can opt in.
 * Only explicitly selected public navigations opt into the bounded native cut. */
export default function SceneLink({ href, replace, scroll, prefetch = false, ...props }: Props) {
  const router = useRouter();
  return <Link {...props} href={href} replace={replace} scroll={scroll} prefetch={prefetch} onNavigate={event => {
    arrivalChannel();
    const handled = beginSceneNavigation(href, () => {
      if (replace) router.replace(href, { scroll });
      else router.push(href, { scroll });
    });
    if (handled) event.preventDefault();
  }} />;
}
