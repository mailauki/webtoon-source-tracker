"use client";

import { Page } from "konsta/react";
import { useRef, useState } from "react";

import Header from "@/components/header";

/** The page's scroller. Hides the header while scrolling down. */
export default function Main({ children }: { children: React.ReactNode }) {
  const [hideToolbar, setHideToolbar] = useState(false);
  const lastScrollTop = useRef(0);

  const handleScroll = (e: React.UIEvent<HTMLElement>) => {
    const scrollTop = e.currentTarget.scrollTop;

    // Ignore the rubber-band bounce at the very top (iOS).
    if (scrollTop <= 0) {
      setHideToolbar(false);
      lastScrollTop.current = 0;
      return;
    }

    // A 10px dead zone keeps it from jittering.
    if (Math.abs(scrollTop - lastScrollTop.current) < 10) return;

    setHideToolbar(scrollTop > lastScrollTop.current && scrollTop > 50);
    lastScrollTop.current = scrollTop;
  };

  return (
    <Page component="main" onScroll={handleScroll} className="
		pb-20">
      <Header hideToolbar={hideToolbar} />
      {children}
    </Page>
  );
}
