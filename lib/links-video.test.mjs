import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
registerHooks({ resolve(s, c, next) { if (s.startsWith('.')) { const u = new URL(s + '.ts', c.parentURL); if (existsSync(u)) return next(u.href, c); } return next(s, c); } });
const { reconhecerVideo, separarLinks, numeroDoNome, qualidadeDoNome } = await import('./links-video.ts');
const url = t => reconhecerVideo(t).video?.url;
test('links comuns viram o endereço que toca dentro do player', () => {
 for (const [de, para] of [
  ['youtu.be/70NhEBzLKU8', 'https://www.youtube.com/embed/70NhEBzLKU8'],
  ['<iframe width="560" src="https://www.youtube.com/embed/70NhEBzLKU8?si=a&amp;b=1" allowfullscreen></iframe>', 'https://www.youtube.com/embed/70NhEBzLKU8'],
  ['https://drive.google.com/file/d/ABcdef0123_-456/view?usp=sharing', 'https://drive.google.com/file/d/ABcdef0123_-456/preview'],
  ['https://drive.google.com/open?id=ABcdef0123_-456', 'https://drive.google.com/file/d/ABcdef0123_-456/preview'],
  ['https://vimeo.com/76979871', 'https://player.vimeo.com/video/76979871'],
  ['https://vimeo.com/76979871/abcdef1234', 'https://player.vimeo.com/video/76979871?h=abcdef1234'],
  ['https://www.dailymotion.com/video/x8abcde_titulo', 'https://geo.dailymotion.com/player.html?video=x8abcde'],
  ['https://dai.ly/x8abcde', 'https://geo.dailymotion.com/player.html?video=x8abcde'],
  ['https://streamable.com/moo12', 'https://streamable.com/e/moo12'], ['https://ok.ru/video/1234567890', 'https://ok.ru/videoembed/1234567890'],
  ['https://archive.org/details/BigBuckBunny_124', 'https://archive.org/embed/BigBuckBunny_124'],
  ['https://www.dropbox.com/s/abc/ep1.mp4?dl=0', 'https://www.dropbox.com/s/abc/ep1.mp4?raw=1'],
  ['http://meuservidor.com/ep1.m3u8', 'https://meuservidor.com/ep1.m3u8'], ['https://player.outro.com/e/9', 'https://player.outro.com/e/9'],
 ]) assert.equal(url(de), para, de);
 assert.equal(reconhecerVideo('https://a.com/v.mkv').video.tipo, 'direto');
});
test('o que não é vídeo recebe explicação', () => { for (const t of ['https://youtube.com/@canal', 'https://www.twitch.tv/videos/1', 'javascript:alert(1)', 'oi', 'https://a.com/v.avi', 'https://drive.google.com/drive/my-drive']) assert.ok(reconhecerVideo(t).erro, t); });
test('vários links de uma vez, sem repetir', () => assert.equal(separarLinks('https://a.com/1\nhttps://a.com/2  https://a.com/1\n<iframe src="https://b.com/x" width="1"></iframe>').length, 3));
test('número e qualidade pelo nome do arquivo', () => {
 for (const [n, x] of [['Naruto S01E05 1080p.mkv', 5], ['[Fan] Bleach - 12 [720p].mp4', 12], ['Episódio 07.mp4', 7], ['ep_3.webm', 3], ['frieren 2023 1080p x264.mp4', null], ['01.mp4', 1], ['abertura.mp4', null]]) assert.equal(numeroDoNome(n), x, n);
 assert.equal(qualidadeDoNome('a 1080p.mp4'), '1080p'); assert.equal(qualidadeDoNome('a.mp4'), null);
});
