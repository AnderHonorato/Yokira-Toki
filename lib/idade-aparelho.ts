'use client';
/** Leitura de rosto feita inteira no aparelho. Foto e idade estimada nunca saem daqui. */
type Ponto = { x: number; y: number };
type Leitura = { age: number; detection: { score: number }; landmarks: { positions: Ponto[] } } | undefined;
type Cadeia = Promise<Leitura> & { withFaceLandmarks(leve: boolean): Cadeia; withAgeAndGender(): Cadeia };
type Leitor = { nets: Record<string, { loadFromUri(u: string): Promise<void> }>; TinyFaceDetectorOptions: new (o: { inputSize: number; scoreThreshold: number }) => unknown; detectSingleFace(v: HTMLVideoElement, o: unknown): Cadeia };
let pronto: Promise<Leitor> | null = null;
const ENDERECO = '/idade/leitor.js';
export const carregarLeitor = () => pronto ||= (async () => {
 const m = await import(/* @vite-ignore */ /* webpackIgnore: true */ ENDERECO) as unknown as Leitor;
 await Promise.all(['tinyFaceDetector', 'ageGenderNet', 'faceLandmark68TinyNet'].map(n => m.nets[n].loadFromUri('/idade')));
 return m;
})().catch(e => { pronto = null; throw e; });
/** Folga sobre o erro médio do modelo, de quase 5 anos: abaixo disso não afirmamos nada. */
export const IDADE_MINIMA_ESTIMADA = 25;
export async function lerRosto(m: Leitor, video: HTMLVideoElement) {
 const r = await m.detectSingleFace(video, new m.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: .5 })).withFaceLandmarks(true).withAgeAndGender();
 if (!r) return null;
 const p = r.landmarks.positions, esquerda = p[30].x - p[2].x, direita = p[14].x - p[30].x;
 // Perto de 0 olhando para a frente; o sinal muda conforme o lado.
 return { idade: r.age, giro: (esquerda - direita) / Math.max(1, esquerda + direita) };
}
