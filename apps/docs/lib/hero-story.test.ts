import assert from "node:assert/strict";
import test from "node:test";
import { currentScene, initialPlayer, type PlayerState, playerReducer, sceneAt, stories, storyOrder } from "./hero-story.ts";

test("the hero plays every story and starts over", () => {
  let state: PlayerState = initialPlayer;
  const songs: number[] = [];
  const ticks = storyOrder.reduce((sum, id) => sum + stories[id].phases.length, 0);
  for (let i = 0; i < ticks; i++) {
    const scene = currentScene(state);
    if (scene.tint && scene.song !== songs.at(-1)) songs.push(scene.song);
    // The app has to be out of the way while the desktop shows lyrics or the tray player.
    if (scene.line !== null || scene.trayOpen) assert.equal(scene.minimized, true);
    state = playerReducer(state, { type: "tick" });
  }
  assert.deepEqual(songs, [0, 1, 2, 0, 1, 2, 0]);
  assert.deepEqual(state, initialPlayer);
});

test("a picked song stays, tinted, until play is pressed", () => {
  const picked = playerReducer(initialPlayer, { type: "song", song: 2 });
  assert.equal(picked.playing, false);
  assert.deepEqual([currentScene(picked).song, currentScene(picked).tint], [2, true]);
  assert.deepEqual(playerReducer(picked, { type: "toggle" }), initialPlayer);
  assert.equal(sceneAt("tint", 0).tint, false);
});
