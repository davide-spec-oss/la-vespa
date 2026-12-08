/* Foto delle pagine Storia e Contatti: la miniatura (img/.../mini/, stesso nome) e la foto grande nel srcset.
   Solo in build (usa url() di lib/dati, che legge i file con node): non importarlo negli <script> delle pagine. */
import { url } from "../../lib/dati";
import { misura } from "../novita/aiuti";   // larghezza vera dei JPEG, letta in build

export const mini = (file: string) => file.replace(/\/([^/]+)$/, "/mini/$1");

/* larghezze vere in pixel: miniatura e foto grande */
export const srcset = (file: string, wMini: number, wGrande: number) => `${url(mini(file))} ${wMini}w, ${url(file)} ${wGrande}w`;

/* le pizze della galleria: misure lette dai file (orizzontali o verticali), 640/1400 px se non si leggono */
export const srcsetPizza = (file: string) => srcset(file, misura(mini(file))?.w ?? 640, misura(file)?.w ?? 1400);
