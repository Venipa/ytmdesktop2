"use client";

import { createContext, useContext } from "react";

/** Made-up songs with covers drawn for this site, so the demos need no real artwork. */
export const SONGS = [
  { title: "Last Ferry", artist: "Harbour Lights", length: "3:12", color: "#0b8f9c" },
  { title: "Paper Volcano", artist: "Mika Sol", length: "2:48", color: "#e8552d" },
  { title: "Moss & Echo", artist: "Fernwell", length: "4:05", color: "#5f9a35" },
] as const;

export const LYRICS = [
  "Street lights draw a line on the water",
  "We were always the last ones to go",
  "Keep the window down a little longer",
  "Sing the part that nobody knows",
  "And the city hums us home",
] as const;

/** Index of the song the demos around it show. */
export const SongContext = createContext(0);

const ART = [
  <>
    <path fill="#12304a" d="M0 0h100v100H0z" />
    <circle cx="68" cy="34" r="17" fill="#f2e3b8" />
    <path fill="#0b8f9c" d="M0 62h100v38H0z" />
    <path stroke="#12304a" strokeWidth="2.5" d="M0 62h100M0 70h100M0 80h100M0 91h100" />
    <path fill="#08202f" d="M14 62V38h8v24zM26 62V30h11v32zM41 62V44h7v18z" />
    <path stroke="#f2e3b8" strokeWidth="3" d="M58 66h20M61 74h14M64 84h8" />
  </>,
  <>
    <path fill="#e8552d" d="M0 0h100v100H0z" />
    <path fill="#8f2413" d="m0 100 50-78 50 78z" />
    <path fill="#ffe4c7" d="m50 22 16 25-10-3-7 8-6-7-9 5z" />
    <circle cx="22" cy="24" r="9" fill="#ffc46b" />
    <path fill="#4a0f0a" d="M0 88h100v12H0z" />
  </>,
  <>
    <path fill="#234a2c" d="M0 0h100v100H0z" />
    <g fill="none" stroke="#9ad05b" strokeWidth="5">
      {[22, 38, 54, 70, 86].map((r) => (
        <circle key={r} cx="50" cy="108" r={r} />
      ))}
    </g>
    <circle cx="76" cy="20" r="8" fill="#f4f0d0" />
  </>,
];

export function CoverArt({ song }: { song: number }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {ART[song]}
    </svg>
  );
}

/** Cover of the current song; all covers stay mounted so a change crossfades. */
export function Cover() {
  const current = useContext(SongContext);
  return (
    <span className="cover">
      {SONGS.map((song, i) => (
        <span key={song.title} className="swap" data-on={i === current}>
          <CoverArt song={i} />
        </span>
      ))}
    </span>
  );
}

/** Title, artist or length of the current song. Takes the width of the longest one, so nothing next to it moves. */
export function SongText({ field }: { field: "title" | "artist" | "length" }) {
  const current = useContext(SongContext);
  return (
    <span className="song-text">
      {SONGS.map((song, i) => (
        <span key={song.title} className="swap" data-on={i === current}>
          {song[field]}
        </span>
      ))}
    </span>
  );
}
