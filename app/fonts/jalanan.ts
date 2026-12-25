import { Archivo } from "next/font/google";
import localFont from "next/font/local";

const pirata = localFont({
  src: "./font-pirata-one.woff2",
  variable: "--font-pirata",
  display: "swap",
});

const tag = localFont({
  src: "./font-sedgwick-ave-display.woff2",
  variable: "--font-tag",
  display: "swap",
});

const anton = localFont({
  src: "./font-anton.woff2",
  variable: "--font-anton",
  display: "swap",
});

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

/** Font variables for the "poster jalanan" storefront design. */
export const jalananFontVariables = [
  pirata.variable,
  tag.variable,
  anton.variable,
  archivo.variable,
].join(" ");
