import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { YouTubeEmbed } from "../components/YouTubeEmbed";

const video = { youtubeId: "abcdefghijk", title: "A final", channel: "A channel" };

describe("YouTubeEmbed before it is pressed", () => {
  const html = renderToStaticMarkup(createElement(YouTubeEmbed, { ...video, picture: null }));

  it("loads nothing from YouTube or Google", () => {
    expect(html).not.toMatch(/<(iframe|img|script|link)\b/);
    expect(html).not.toMatch(/src=|url\(|youtube-nocookie|ytimg|google/);
  });

  it("offers a button that names the video", () => {
    expect(html).toMatch(/<button[^>]*>.*Play .*A final.*A channel.*<\/button>/);
  });
});
