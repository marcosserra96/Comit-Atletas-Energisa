import { test } from "node:test";
import assert from "node:assert/strict";
import { enderecoDoPlayer, lerLinkDeVideo, lerTempo, linkParaAbrir } from "../src/lib/videoNoSlide";
import { gradeDeFotos, imagensDoElemento, novoElemento, validarElemento, type ElementoSlide } from "../src/lib/slidePersonalizado";

test("links do YouTube em todos os formatos", () => {
  const id = "dQw4w9WgXcQ";
  for (const u of [`https://www.youtube.com/watch?v=${id}`, `https://youtu.be/${id}`, `https://m.youtube.com/watch?v=${id}&feature=share`, `https://www.youtube.com/shorts/${id}`, `https://www.youtube.com/embed/${id}`, `https://www.youtube.com/live/${id}?si=x`])
    assert.deepEqual(lerLinkDeVideo(u), { fonte: "youtube", videoId: id, inicio: 0 }, u);
  assert.equal(lerLinkDeVideo(`https://youtu.be/${id}?t=95`)?.inicio, 95);
  assert.equal(lerLinkDeVideo(`https://www.youtube.com/watch?v=${id}&t=1m30s`)?.inicio, 90);
  assert.equal(lerLinkDeVideo("https://www.youtube.com/@canal"), null);
  assert.equal(lerTempo("1h2m3s"), 3723);
});

test("Vimeo, Drive, arquivo, vídeo do computador e o que não é vídeo", () => {
  assert.deepEqual(lerLinkDeVideo("local:vl-abc123xyz"), { fonte: "local", videoId: "vl-abc123xyz", inicio: 0 });
  assert.equal(lerLinkDeVideo("local:../x"), null);
  assert.deepEqual(lerLinkDeVideo("https://vimeo.com/123456789"), { fonte: "vimeo", videoId: "123456789", inicio: 0 });
  assert.deepEqual(lerLinkDeVideo("https://vimeo.com/123456789/abcdef1234"), { fonte: "vimeo", videoId: "123456789", hash: "abcdef1234", inicio: 0 });
  assert.equal(lerLinkDeVideo("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing")?.videoId, "1AbCdEfGhIjKlMnOp");
  assert.equal(lerLinkDeVideo("https://exemplo.com/videos/treino.mp4")?.fonte, "arquivo");
  assert.equal(lerLinkDeVideo("http://exemplo.com/treino.mp4"), null);
  assert.equal(lerLinkDeVideo("javascript:alert(1)"), null);
  assert.equal(lerLinkDeVideo("não é link"), null);
});

test("endereço do player e link para abrir", () => {
  const v = lerLinkDeVideo("https://youtu.be/dQw4w9WgXcQ?t=10")!;
  const p = enderecoDoPlayer(v, { autoplay: true, mudo: true });
  assert.match(p, /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
  assert.match(p, /start=10/);
  assert.match(p, /autoplay=1/);
  assert.match(p, /mute=1/);
  assert.equal(linkParaAbrir(v), "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s");
  assert.equal(enderecoDoPlayer(lerLinkDeVideo("https://drive.google.com/open?id=1AbCdEfGhIjKlMnOp")!, { autoplay: false, mudo: false }), "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/preview");
});

test("elemento de vídeo: o id sai do link (não do que veio), e a capa conta como imagem", () => {
  const v = lerLinkDeVideo("https://youtu.be/dQw4w9WgXcQ")!;
  const el = novoElemento("video", { video: { ...v, url: "https://youtu.be/dQw4w9WgXcQ", titulo: "Treino", capaId: "img_1" } });
  const volta = validarElemento(JSON.parse(JSON.stringify(el)));
  assert.deepEqual(volta, el);
  const forjado = validarElemento({ ...el, videoId: "outro-video" }) as Extract<ElementoSlide, { tipo: "video" }>;
  assert.equal(forjado.videoId, "dQw4w9WgXcQ");
  assert.deepEqual(imagensDoElemento(el), ["img_1"]);
});

test("várias fotos viram uma grade dentro do slide, sem sobrepor", () => {
  for (const n of [2, 3, 4, 5, 7, 12]) {
    const g = gradeDeFotos(Array.from({ length: n }, (_, i) => `f${i}`));
    assert.equal(g.length, n);
    for (const e of g) assert.ok(e.x >= 100 && e.y >= 100 && e.x + e.l <= 1820 && e.y + e.a <= 980, `${n}: ${JSON.stringify(e)}`);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const a = g[i], b = g[j];
        assert.ok(a.x + a.l <= b.x || b.x + b.l <= a.x || a.y + a.a <= b.y || b.y + b.a <= a.y, `${n}: ${i} e ${j} se cruzam`);
      }
  }
});
