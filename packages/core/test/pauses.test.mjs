import { test } from "node:test";
import assert from "node:assert/strict";
import { domaineDe, enPause, listePause } from "../dist/index.js";

test("domaines normalisés", () => {
  assert.equal(domaineDe("https://www.YouTube.com/watch?v=1"), "youtube.com");
  assert.equal(domaineDe("m.tiktok.com"), "m.tiktok.com");
  assert.equal(domaineDe("pas un site"), null);
  assert.equal(domaineDe("localhost"), null);
  assert.deepEqual(listePause(["youtube.com", "www.youtube.com", "??", "Reddit.com"]), ["youtube.com", "reddit.com"]);
});

test("correspondance avec sous-domaines, sans faux positif", () => {
  const l = ["youtube.com", "x.com"];
  assert.equal(enPause("https://m.youtube.com/shorts/1", l), "youtube.com");
  assert.equal(enPause("https://youtube.com.evil.fr/", l), null);
  assert.equal(enPause("https://notyoutube.com/", l), null);
  assert.equal(enPause("https://x.com/home", l), "x.com");
  assert.equal(enPause("https://fr.wikipedia.org/", l), null);
});
