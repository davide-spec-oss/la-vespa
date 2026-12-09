import { Composition } from "remotion";
import { Stagione, durata, type Dati } from "./Stagione";
import dati from "../public/dati.json";

// Video verticale 9:16 per il telefono, fatto con i dati e le foto vere del sito (vedi ../dati.mjs)
export const Radice = () => (
  <Composition id="Stagione" component={Stagione} fps={30} width={720} height={1280}
    defaultProps={dati as Dati} calculateMetadata={({ props }) => ({ durationInFrames: durata(props.foto.length) })} />
);
