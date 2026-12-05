// HMSN-P 調査資料のビューア。content.md を読み、〔S01〕〔L01〕の印を押すと出典をパネルに出す。
const $ = (s) => document.querySelector(s);
let MD = "", EASY = "", SRC = {};

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const slug = (s) => s.replace(/[\s　]+/g, "-").replace(/[^\p{L}\p{N}-]/gu, "");

// 出典の表：「- 〔S01〕名前 URL」と、§4 の「- 〔L01〕書誌 doi:...」から作る
function parseSources(md) {
  const out = {};
  for (const line of md.split("\n")) {
    const m = line.match(/^- 〔([SL]\d{2})〕(.+)$/);
    if (!m) continue;
    const [, id, rest] = m;
    const url = (rest.match(/https?:\/\/\S+/) || [])[0];
    const doi = (rest.match(/doi:(\S+?)(?:\s|$)/) || [])[1];
    const pmid = (rest.match(/PMID:(\d+)/) || [])[1];
    const text = rest.replace(/https?:\/\/\S+/, "").replace(/\s+——\s+/, "\n").trim();
    const [title, note] = text.split("\n");
    out[id] = { id, title: title.replace(/\*/g, "").trim(), note: (note || "").replace(/\*/g, "").trim(), url: url || (doi ? `https://doi.org/${doi}` : pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : "") };
  }
  return out;
}

function decorate(html) {
  return html.replace(/〔([SL]\d{2})〕/g, (_, id) =>
    `<button class="ev ${id[0]}" data-id="${id}" title="${esc(SRC[id]?.title || id)}">${id}</button>`);
}

function showDoc(md = MD) {
  const html = decorate(marked.parse(md));
  $("#app").innerHTML = `<div class="reader"><div class="toc" id="toc"></div><article class="body">${html}</article></div>`;
  const toc = [];
  document.querySelectorAll("article.body h2, article.body h3").forEach((h) => {
    h.id = slug(h.textContent) + "-" + toc.length;
    if (h.tagName === "H2") toc.push(`<a href="#${h.id}">${esc(h.textContent)}</a>`);
  });
  document.querySelectorAll("article.body table").forEach((t) => {
    const w = document.createElement("div"); w.className = "tablewrap"; t.replaceWith(w); w.appendChild(t);
  });
  $("#toc").innerHTML = toc.join("") +
    `<div class="legend"><div><span class="ev S">S</span> 公的資料・団体・報道</div><div><span class="ev L">L</span> 学術論文</div></div>`;
  document.querySelectorAll("#toc a").forEach((a) => a.onclick = (e) => {
    e.preventDefault(); document.getElementById(a.getAttribute("href").slice(1))?.scrollIntoView({ behavior: "smooth" });
  });
  document.querySelectorAll(".ev").forEach((b) => b.onclick = () => openSrc(b.dataset.id, b));
}

function openSrc(id, btn) {
  const s = SRC[id];
  document.querySelectorAll(".ev.sel").forEach((e) => e.classList.remove("sel"));
  btn?.classList.add("sel");
  $("#panelBody").innerHTML = s ? `<div class="card">
      <span class="kind ${id[0]}">${id[0] === "L" ? "学術論文" : "資料・報道"}</span><span class="idtag">${id}</span>
      <h3>${esc(s.title)}</h3>${s.note ? `<p>${esc(s.note)}</p>` : ""}
      ${s.url ? `<a class="btn" href="${esc(s.url)}" target="_blank" rel="noopener">出典を開く</a>` : ""}</div>`
    : `<p>${id} の出典が見つかりません。</p>`;
  $("#panel").hidden = false; $("#backdrop").hidden = false;
  $(".reader")?.classList.add("withpanel");
}
function closePanel() {
  $("#panel").hidden = true; $("#backdrop").hidden = true;
  $(".reader")?.classList.remove("withpanel");
  document.querySelectorAll(".ev.sel").forEach((e) => e.classList.remove("sel"));
}

function showSrc() {
  const row = (s) => `<li><span class="ev ${s.id[0]}">${s.id}</span> ${esc(s.title)}${s.url ? ` — <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a>` : ""}</li>`;
  const all = Object.values(SRC).sort((a, b) => a.id.localeCompare(b.id));
  $("#app").innerHTML = `<div class="srclist"><h2>資料・報道</h2><ul>${all.filter((s) => s.id[0] === "S").map(row).join("")}</ul>
    <h2>学術論文</h2><ul>${all.filter((s) => s.id[0] === "L").map(row).join("")}</ul></div>`;
}

function showAbout() {
  $("#app").innerHTML = `<div class="about"><h2>この資料について</h2>
  <p>HMSN-P（近位筋優位遺伝性運動感覚ニューロパチー／沖縄型神経原性筋萎縮症）について、公開されている統計・行政資料・学術論文・当事者団体の情報を集め、<b>事実（出典つき）</b>と<b>推測・未確認</b>を分けて整理した調査資料です。</p>
  <p>本文中の〔S01〕〔L01〕などの印を押すと、出典が開きます。学術論文は PubMed で書誌を確かめたものだけを載せています。</p>
  <p>患者さん個人の情報は載せていません。医療上の判断には使わず、診断や治療は専門の医療機関にご相談ください。</p>
  <p>「やさしい解説」は一般の方向け、「詳しい資料」は統計・制度・論文を出典つきで整理した調査資料です。</p>
  <p>情報は2026年12月5日時点のものです。署名の数などは日々変わります。</p></div>`;
}

function route() {
  const v = (location.hash.match(/^#\/(\w+)/) || [, "easy"])[1];
  document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("on", a.dataset.v === v));
  closePanel();
  ({ easy: () => showDoc(EASY), doc: () => showDoc(MD), src: showSrc, about: showAbout }[v] || (() => showDoc(EASY)))();
  window.scrollTo(0, 0);
}

(async () => {
  [EASY, MD] = await Promise.all(["easy.md", "content.md"].map(async (f) => (await fetch(f, { cache: "no-cache" })).text()));
  SRC = { ...parseSources(MD), ...parseSources(EASY) };
  $("#panelClose").onclick = closePanel;
  $("#backdrop").onclick = closePanel;
  addEventListener("hashchange", route);
  route();
})();
