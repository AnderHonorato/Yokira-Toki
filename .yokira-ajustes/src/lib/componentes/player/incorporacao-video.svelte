<!-- Arquivo: src/lib/componentes/player/incorporacao-video.svelte -->
<!-- Quadro para vídeo que mora no provedor. A moldura é a nossa, para a página não mudar
     de cara conforme a origem; os controles são os dele, e a legenda embaixo diz isso em
     vez de fingir que a barra roxa do Yōkira manda no player do YouTube.

     Nada de HTML de terceiro: o endereço é remontado no servidor a partir do id, e este
     componente só recebe a URL pronta. Também não escutamos postMessage nenhum do
     iframe — sem escuta não há mensagem forjada para validar. -->
<script lang="ts">
  import './incorporacao-video.css';
  import { nomeDoProvedorNoCliente } from './nome-do-provedor';
  import { enderecoOriginalDoProvedor } from './endereco-original-do-provedor';

  export let url: string;
  export let tipo: string;
  export let episodio: string;
  export let embedId: string | undefined = undefined;

  let tentativa = 0;
  $: provedor = nomeDoProvedorNoCliente(tipo);
  $: linkOriginal = enderecoOriginalDoProvedor(tipo, embedId);

  function recarregar() {
    tentativa += 1;
  }
</script>

<div class="incorporacao">
  <div class="incorporacao-quadro">
    {#key tentativa}
      <iframe
        class="incorporacao-iframe"
        src={url}
        title={`${episodio} — player do ${provedor}`}
        loading="lazy"
        referrerpolicy="strict-origin-when-cross-origin"
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowfullscreen
      ></iframe>
    {/key}
  </div>
  <p class="incorporacao-nota">
    Este episódio toca no player do {provedor}. Os controles, a qualidade e a retomada seguem as
    regras dele. Se o vídeo não carregar aqui, tente recarregar ou abrir no site oficial.
  </p>
  <div class="incorporacao-acoes">
    <button class="incorporacao-botao" type="button" on:click={recarregar}>
      Recarregar player
    </button>
    {#if linkOriginal}
      <a class="incorporacao-link" href={linkOriginal} target="_blank" rel="noopener noreferrer">
        Abrir no {provedor}<span aria-hidden="true"> ↗</span>
      </a>
    {/if}
  </div>
</div>
