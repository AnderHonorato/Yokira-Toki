import test from 'node:test';
import assert from 'node:assert/strict';
import { enderecoLoja, lojaValida, pixValido, temAmazon } from '../lojas.ts';

test('Pix aceita só chave aleatória ou e-mail', () => {
 for (const v of ['123e4567-e89b-12d3-a456-426614174000', 'apoio@yokira.com.br']) assert.equal(pixValido(v), true, v);
 for (const v of ['123.456.789-09', '12345678909', '+5511999999999', '', null, 'a@b', '<b>@x.com']) assert.equal(pixValido(v), false, String(v));
});
test('lojas: nome do anime entra codificado e endereço perigoso fica de fora', () => {
 assert.equal(enderecoLoja('https://loja.com/s?q={anime}&tag=x', 'A & B?'), 'https://loja.com/s?q=A%20%26%20B%3F&tag=x');
 for (const url of ['http://loja.com', 'javascript:alert(1)', 'https://a:b@loja.com', 'https://localhost', '']) assert.equal(enderecoLoja(url, 'x'), null, url);
 assert.equal(lojaValida({ nome: 'Amazon', url: 'https://www.amazon.com.br/s?k={anime}&tag=SEU-CODIGO-20' }), false);
 assert.equal(lojaValida({ nome: 'Amazon', url: 'https://www.amazon.com.br/s?k={anime}&tag=ander-20' }), true);
 assert.equal(temAmazon([{ nome: 'A', url: 'https://www.amazon.com.br/x' }]), true); assert.equal(temAmazon([{ nome: 'A', url: 'https://notamazon.com.br/x' }]), false);
});
