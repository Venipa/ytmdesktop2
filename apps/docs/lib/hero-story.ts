export type StoryId = "tint" | "tray" | "lyrics";
/** What the mouse points at; the scene looks the element up by this name. */
export type CursorTarget = "rest" | "gear" | "select" | "tint" | "close" | "next" | "minimize" | "tray" | "trayNext" | "hidden";

export interface SceneState {
  song: number;
  tint: boolean;
  settingsOpen: boolean;
  /** The theme dropdown in the settings. */
  selectOpen: boolean;
  minimized: boolean;
  /** The small player above the clock. */
  trayOpen: boolean;
  cursor: CursorTarget;
  click: boolean;
  /** Lyric line on the desktop, or null while the overlay is hidden. */
  line: number | null;
}

/** Phase name and how long it stays, in ms. */
type Phase = readonly [name: string, ms: number];

export const stories: Record<StoryId, { label: string; phases: readonly Phase[] }> = {
  tint: {
    label: "Album tint",
    phases: [
      ["start", 1500],
      ["toGear", 900],
      ["openSettings", 900],
      ["toSelect", 1000],
      ["openSelect", 700],
      ["toTint", 800],
      ["pickTint", 1500],
      ["toClose", 800],
      ["closeSettings", 500],
      ["toNext", 1000],
      ["skip1", 2200],
      ["skip2", 2200],
      ["skip3", 2000],
    ],
  },
  tray: {
    label: "Tray player",
    phases: [
      ["start", 700],
      ["toMinimize", 900],
      ["minimize", 900],
      ["toTray", 900],
      ["openTray", 1300],
      ["toTrayNext", 1000],
      ["skip1", 2200],
      ["skip2", 2200],
      ["skip3", 2000],
    ],
  },
  lyrics: {
    label: "Desktop lyrics",
    phases: [
      ["start", 700],
      ["toMinimize", 900],
      ["minimize", 700],
      ["line1", 2400],
      ["line2", 2400],
      ["line3", 2600],
    ],
  },
};

export const storyOrder: readonly StoryId[] = ["tint", "tray", "lyrics"];

export function sceneAt(story: StoryId, index: number): SceneState {
  const { phases } = stories[story];
  const reached = (name: string) => phases.slice(0, index + 1).some(([phase]) => phase === name);
  const phase = phases[index]?.[0] ?? "start";

  const song = reached("skip3") ? 0 : reached("skip2") ? 2 : reached("skip1") ? 1 : 0;

  if (story === "tray") {
    return {
      song,
      tint: true,
      settingsOpen: false,
      selectOpen: false,
      minimized: reached("minimize"),
      trayOpen: reached("openTray"),
      cursor: reached("toTrayNext") ? "trayNext" : reached("toTray") ? "tray" : reached("toMinimize") ? "minimize" : "rest",
      click: ["minimize", "openTray", "skip1", "skip2", "skip3"].includes(phase),
      line: null,
    };
  }
  if (story === "lyrics") {
    return {
      song: 0,
      tint: true,
      settingsOpen: false,
      selectOpen: false,
      minimized: reached("minimize"),
      trayOpen: false,
      cursor: reached("line1") ? "hidden" : reached("toMinimize") ? "minimize" : "rest",
      click: phase === "minimize",
      line: reached("line3") ? 2 : reached("line2") ? 1 : reached("line1") ? 0 : null,
    };
  }
  return {
    song,
    tint: reached("pickTint"),
    settingsOpen: reached("openSettings") && !reached("closeSettings"),
    selectOpen: reached("openSelect") && !reached("pickTint"),
    minimized: false,
    trayOpen: false,
    cursor: reached("toNext") ? "next" : reached("toClose") ? "close" : reached("toTint") ? "tint" : reached("toSelect") ? "select" : reached("toGear") ? "gear" : "rest",
    click: ["openSettings", "openSelect", "pickTint", "closeSettings", "skip1", "skip2", "skip3"].includes(phase),
    line: null,
  };
}

export interface PlayerState {
  story: StoryId;
  index: number;
  playing: boolean;
  /** Song the visitor picked; it stays until the story plays again. */
  picked: number | null;
}

export type PlayerAction = { type: "tick" } | { type: "toggle" } | { type: "story"; id: StoryId } | { type: "song"; song: number };

export const initialPlayer: PlayerState = { story: "tint", index: 0, playing: true, picked: null };

export function playerReducer(state: PlayerState, action: PlayerAction): PlayerState {
  switch (action.type) {
    case "tick": {
      if (state.index < stories[state.story].phases.length - 1) return { ...state, index: state.index + 1 };
      return { ...state, story: storyOrder[(storyOrder.indexOf(state.story) + 1) % storyOrder.length] ?? "tint", index: 0 };
    }
    case "toggle":
      if (state.playing) return { ...state, playing: false };
      return state.picked === null ? { ...state, playing: true } : initialPlayer;
    case "story":
      return { story: action.id, index: 0, playing: true, picked: null };
    case "song":
      return { story: "tint", index: 0, playing: false, picked: action.song };
  }
}

export function currentScene({ story, index, picked }: PlayerState): SceneState {
  if (picked === null) return sceneAt(story, index);
  return { ...sceneAt("tint", 0), song: picked, tint: true, cursor: "hidden" };
}
