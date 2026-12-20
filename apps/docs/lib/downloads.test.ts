import assert from "node:assert/strict";
import test from "node:test";
import { groupDownloadsByPlatform, pickPreferredDownload } from "./downloads.ts";

const names = ["app-1.0.0-arm64-mac.zip", "app-1.0.0-arm64.AppImage", "app-1.0.0-arm64.dmg", "app-1.0.0-setup.exe", "app-1.0.0.AppImage", "app-1.0.0.dmg", "app_1.0.0_amd64.deb", "latest.yml"];
const groups = groupDownloadsByPlatform(names.map((name) => ({ name, browser_download_url: name, size: 1, content_type: "" })));

test("every system gets the file for its processor", () => {
  assert.equal(pickPreferredDownload(groups.windows, "x64")?.name, "app-1.0.0-setup.exe");
  assert.equal(pickPreferredDownload(groups.macos, "arm64")?.name, "app-1.0.0-arm64.dmg");
  assert.equal(pickPreferredDownload(groups.macos, "x64")?.name, "app-1.0.0.dmg");
  assert.equal(pickPreferredDownload(groups.linux, "arm64")?.name, "app-1.0.0-arm64.AppImage");
  assert.equal(pickPreferredDownload(groups.linux, "x64")?.name, "app-1.0.0.AppImage");
  assert.equal(pickPreferredDownload([], "x64"), undefined);
});
