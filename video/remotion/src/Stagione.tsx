import { AbsoluteFill, Img, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { useEffect, useState } from "react";

export type Dati = { nome: string; telefono: string; indirizzo: string; foto: { file: string; testo: string }[] };

const NERO = "#0b0907", CREMA = "#f2ece1", LIME = "#8cc63e", BRACE = "#ff7a2e";
const APERTURA = 50, FOTO = 66, INCROCIO = 12, CHIUSURA = 75;
export const durata = (n: number) => APERTURA + n * (FOTO - INCROCIO) + INCROCIO + CHIUSURA;

// i caratteri del sito (Fraunces corsivo e Archivo), caricati prima del primo fotogramma
const useCaratteri = () => {
  const [attesa] = useState(() => delayRender("caratteri"));
  useEffect(() => {
    const f = [new FontFace("Fraunces", `url(${staticFile("font/fraunces-corsivo-latin.woff2")})`, { style: "italic" }),
      new FontFace("Archivo", `url(${staticFile("font/archivo-latin.woff2")})`)];
    Promise.all(f.map((x) => x.load())).then((c) => { c.forEach((x) => document.fonts.add(x)); continueRender(attesa); });
  }, [attesa]);
};

const Titolo = ({ children, da, size, color = CREMA }: { children: string; da: number; size: number; color?: string }) => {
  const t = useCurrentFrame(), { fps } = useVideoConfig();
  const s = spring({ frame: t - da, fps, config: { damping: 18, mass: 0.8 } });
  return <div style={{ fontFamily: "Fraunces", fontStyle: "italic", fontSize: size, lineHeight: 1.02, color,
    transform: `translateY(${(1 - s) * 40}px)`, opacity: s }}>{children}</div>;
};

const Foto = ({ file, testo, i }: { file: string; testo: string; i: number }) => {
  const t = useCurrentFrame();
  const entra = interpolate(t, [0, INCROCIO], [0, 1], { extrapolateRight: "clamp" });
  const zoom = interpolate(t, [0, FOTO], [1.14, 1.02], { easing: Easing.out(Easing.quad) });
  const sposta = interpolate(t, [0, FOTO], [i % 2 ? -18 : 18, 0]);
  const scritta = interpolate(t, [10, 26], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill style={{ opacity: entra }}>
      <Img src={staticFile(file)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom}) translateX(${sposta}px)` }} />
      <AbsoluteFill style={{ background: "linear-gradient(transparent 45%, rgba(11,9,7,.88) 85%)" }} />
      <div style={{ position: "absolute", left: 56, right: 56, bottom: 150, opacity: scritta, transform: `translateY(${(1 - scritta) * 30}px)` }}>
        <div style={{ fontFamily: "Archivo", fontSize: 22, letterSpacing: ".08em", color: BRACE, marginBottom: 14 }}>{String(i + 1).padStart(2, "0")} · di stagione</div>
        <div style={{ fontFamily: "Fraunces", fontStyle: "italic", fontSize: 54, lineHeight: 1.05, color: CREMA }}>{testo}</div>
      </div>
    </AbsoluteFill>
  );
};

export const Stagione = ({ nome, telefono, indirizzo, foto }: Dati) => {
  useCaratteri();
  const t = useCurrentFrame(), { durationInFrames } = useVideoConfig();
  const fine = durationInFrames - CHIUSURA;
  const fuoco = interpolate(t, [0, APERTURA + INCROCIO], [1.2, 1.05]);
  return (
    <AbsoluteFill style={{ background: NERO }}>
      <Sequence durationInFrames={APERTURA + INCROCIO}>
        <AbsoluteFill>
          <Img src={staticFile("forno.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${fuoco})`, opacity: 0.55 }} />
          <AbsoluteFill style={{ padding: 56, justifyContent: "flex-end", paddingBottom: 200 }}>
            <Titolo da={4} size={40} color={BRACE}>{nome}</Titolo>
            <Titolo da={10} size={118}>Di stagione</Titolo>
          </AbsoluteFill>
        </AbsoluteFill>
      </Sequence>
      {foto.map((f, i) => (
        <Sequence key={f.file} from={APERTURA + i * (FOTO - INCROCIO)} durationInFrames={FOTO}>
          <Foto {...f} i={i} />
        </Sequence>
      ))}
      <Sequence from={fine} durationInFrames={CHIUSURA}>
        <AbsoluteFill style={{ background: NERO, padding: 56, justifyContent: "center", alignItems: "center", textAlign: "center",
          opacity: interpolate(t - fine, [0, INCROCIO], [0, 1], { extrapolateRight: "clamp" }) }}>
          <Img src={staticFile("mascotte.png")} style={{ width: 170, marginBottom: 36 }} />
          <Titolo da={6} size={92}>Hai scelto?</Titolo>
          <Titolo da={12} size={92} color={BRACE}>Chiama.</Titolo>
          <div style={{ marginTop: 48, padding: "22px 44px", borderRadius: 999, background: LIME, color: "#10140a", fontFamily: "Archivo", fontWeight: 700, fontSize: 44,
            transform: `scale(${spring({ frame: t - fine - 20, fps: 30, config: { damping: 12 } })})` }}>{telefono}</div>
          <div style={{ marginTop: 28, fontFamily: "Archivo", fontSize: 24, color: "#8f877b" }}>{indirizzo}</div>
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
};
