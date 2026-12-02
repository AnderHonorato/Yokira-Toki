// Links de contingência: só destinos oficiais e IDs validados podem sair da aplicação.
import { describe, expect, it } from 'vitest';
import { enderecoOriginalDoProvedor } from '../../src/lib/componentes/player/endereco-original-do-provedor';

describe('enderecoOriginalDoProvedor', () => {
  it('gera a página oficial do YouTube para um ID válido', () => {
    expect(enderecoOriginalDoProvedor('YOUTUBE', 'dQw4w9WgXcQ')).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    );
  });

  it('gera a página oficial do Vimeo para um ID numérico válido', () => {
    expect(enderecoOriginalDoProvedor('VIMEO', '123456789')).toBe('https://vimeo.com/123456789');
  });

  it('não cria destinos com ID ausente/adulterado ou provedor desconhecido', () => {
    expect(enderecoOriginalDoProvedor('YOUTUBE')).toBeNull();
    expect(enderecoOriginalDoProvedor('YOUTUBE', 'https://evil.example')).toBeNull();
    expect(enderecoOriginalDoProvedor('VIMEO', '123')).toBeNull();
    expect(enderecoOriginalDoProvedor('SUPERANIMES', '123456789')).toBeNull();
  });
});
