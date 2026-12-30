import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import { paginaPronta } from "./paginas-prontas";
import { trancarScripts } from "./csp";
import { passouDoLimite, type Limites } from "./limite";
import { bancoDuplo, getDb } from "../db";
import { avisarEpisodios } from "../lib/servidor/aparelho";
import { avisarFalhas } from "../lib/servidor/alerta-falhas";
import { limparTecnico } from "../lib/servidor/painel-equipe";

/** Proteções do navegador em toda resposta: ninguém embute o site em outra página, e só o próprio Yōkira pode pedir a câmera. */
const PROTECAO: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000', 'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()',
  'Content-Security-Policy': "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
};
function proteger(resposta: Response) {
  const nova = new Response(resposta.body, resposta);
  for (const [nome, valor] of Object.entries(PROTECAO)) if (!nova.headers.has(nome)) nova.headers.set(nome, valor);
  return nova;
}

const worker = {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    // O acesso é só pela conta do site. Estes cabeçalhos servem apenas aos testes locais;
    // na internet qualquer visitante poderia forjá-los.
    if ((env as unknown as { IDENTIDADE_TESTE?: string }).IDENTIDADE_TESTE !== '1') {
      const limpo = new Headers(request.headers);
      for (const nome of [...limpo.keys()]) if (nome.startsWith('oai-')) limpo.delete(nome);
      request = new Request(request, { headers: limpo });
    }
    const barrado = await passouDoLimite(request, env as unknown as Limites);
    if (barrado) return proteger(barrado);
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return proteger(await trancarScripts(await paginaPronta(request, env as unknown as { DB?: D1Database; VERSAO?: string }, ctx, async r => runWithConnectorBinding(binding, () => handler.fetch(r, env, ctx)))));
  },
  /** A cada 15 minutos: devolve o que ficou no reserva e avisa no aparelho quem salvou um anime que ganhou episódio. */
  async scheduled(evento: ScheduledController) {
    // Primeiro, o principal recebe o que ficou anotado no reserva durante uma queda.
    await bancoDuplo()?.devolver(40).catch(() => {});
    await avisarEpisodios(getDb(), evento.scheduledTime, 15 * 60_000).catch(() => {});
    await avisarFalhas(getDb(), evento.scheduledTime).catch(() => {});
    const hora = new Date(evento.scheduledTime);
    // Uma vez por dia, de madrugada: contadores e sobras que já não servem.
    if (hora.getUTCHours() === 7 && hora.getUTCMinutes() < 15) await limparTecnico(getDb(), evento.scheduledTime).catch(() => {});
  },
};

export default worker;
