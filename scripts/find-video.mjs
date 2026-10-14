const html = await (
  await fetch("https://gameoverleb.com/", { headers: { "User-Agent": "Mozilla/5.0" } })
).text();
const hits = [];
const re = /mp4|shopify-video|video_tag|poster/gi;
let match;
while ((match = re.exec(html)) && hits.length < 12) {
  hits.push(html.slice(Math.max(0, match.index - 120), match.index + 180).replace(/\s+/g, " "));
}
console.log("html bytes", html.length);
console.log(hits.join("\n---\n") || "no video markers");
