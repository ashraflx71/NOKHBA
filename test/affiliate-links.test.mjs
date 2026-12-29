import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const read = name => readFileSync(fileURLToPath(new URL(name, root)), "utf8");
const html = read("index.html");
const disclosure = read("disclosure.html");
const css = read("style.css");

test("affiliate partner section uses only the exported active Meshy and Shopify tracking links", () => {
  assert.match(html, /id="partner-tools"/);
  assert.match(html, /https:\/\/meshy\.sjv\.io\/c\/7300646\/4222564\/54581/);
  assert.match(html, /https:\/\/shopify\.pxf\.io\/c\/7300646\/2784851\/13624/);
  assert.match(html, /rel="[^"]*sponsored[^"]*"/);
  assert.match(html, /target="_blank"/);
});

test("the Arabic landing page does not embed Japanese PixVerse creatives before localization", () => {
  const partnerSection = html.match(/<section[^>]+id="partner-tools"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.doesNotMatch(partnerSection, /pixverse|motivaiprivatelimited/i);
});

test("affiliate disclosures identify Meshy and Shopify clearly on the page and policy", () => {
  assert.match(html, /Meshy/);
  assert.match(html, /Shopify/);
  assert.match(disclosure, /Meshy/);
  assert.match(disclosure, /Shopify/);
  assert.match(disclosure, /دون تكلفة إضافية/);
});

test("partner cards have responsive styling", () => {
  assert.match(css, /\.partner-tools-section/);
  assert.match(css, /\.partner-tools-grid/);
  assert.match(css, /@media\s*\(max-width:\s*600px\)/);
});
