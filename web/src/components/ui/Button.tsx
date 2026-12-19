"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from "react";
import styles from "./Button.module.css";

/** primary is navy; pay is the gold fill, kept for the pay action */
type Variant = "primary" | "pay" | "secondary" | "text";
type Common = { variant?: Variant; children: ReactNode };
type LinkProps = Common & { href: string };
type ActionProps = Common &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className"> & {
    href?: undefined;
    /** blocks clicks and form submits, keeps focus on the button */
    pending?: boolean;
    pendingLabel?: string;
  };
export type ButtonProps = LinkProps | ActionProps;

const classFor = (variant: Variant = "primary") => `${styles.button} ${styles[variant]}`;

/** A button, or a link with the same look when `href` is set. */
export function Button(props: ButtonProps) {
  return props.href === undefined ? <ActionButton {...props} /> : <LinkButton {...props} />;
}

function LinkButton({ href, variant, children }: LinkProps) {
  const className = classFor(variant);
  // wallet links such as zcash: are not routes, so the router must not handle them
  return href.startsWith("/") ? (
    <Link href={href} className={className}>{children}</Link>
  ) : (
    <a href={href} className={className}>{children}</a>
  );
}

function ActionButton({ variant, pending = false, pendingLabel, children, onClick, type = "button", ...rest }: ActionProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (pending) event.preventDefault();
    else onClick?.(event);
  }
  return (
    <button {...rest} type={type} className={classFor(variant)} aria-disabled={pending || undefined} aria-busy={pending || undefined} onClick={handleClick}>
      {pending ? (pendingLabel ?? children) : children}
    </button>
  );
}
