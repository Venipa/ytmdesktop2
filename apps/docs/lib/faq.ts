/** Shared by the home page and its FAQPage data for search engines, so the two can't drift apart. */
export interface Faq {
  q: string;
  a: string;
  /** Part of `a` that links to a docs page. */
  link?: { text: string; href: string };
}

export const faqs: Faq[] = [
  { q: "Is it free?", a: "Yes. It is free and open source under the CC0 license." },
  {
    q: "Which systems does it run on?",
    a: "Windows, macOS and Linux. The Install page lists the files for each one.",
    link: { text: "Install page", href: "/docs/install/" },
  },
  {
    q: "Do I need YouTube Premium?",
    a: "No. The app opens the YouTube Music website, so you get what your account has there. Without Premium you still hear ads.",
  },
  {
    q: "Can it scrobble to Last.fm and ListenBrainz at the same time?",
    a: "Yes. Connect one or both under Settings → Scrobbling. See ListenBrainz in the docs for the token.",
    link: { text: "ListenBrainz in the docs", href: "/docs/features/listenbrainz/" },
  },
  {
    q: "How do I keep the music playing after I close the window?",
    a: "Turn on Minimize to tray on close under Settings → Generic. The music keeps playing and the tray player has the controls.",
    link: { text: "tray player", href: "/docs/features/tray-view/" },
  },
  { q: "Is it made by Google?", a: "No. It is a community project and not affiliated with Google, YouTube or YouTube Music." },
];
