"use client";

import { useEffect, useRef, type ComponentProps } from "react";

/** An uncontrolled search box that follows the URL's query, which changes without the page reloading. */
export function SearchInput({ query, ...props }: ComponentProps<"input"> & { query: string }) {
  const ref = useRef<HTMLInputElement>(null);
  // Setting the value, rather than remounting the input, keeps keyboard focus in it after a search.
  useEffect(() => {
    if (ref.current) ref.current.value = query;
  }, [query]);
  return <input {...props} ref={ref} type="search" defaultValue={query} />;
}
