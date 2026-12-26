import { getImageProps } from "next/image";

const STORAGE_PATH = "/storage/v1/object/public/";

/** Smaller versions of a photo uploaded in the admin, for a plain <img> or <source>. */
export function responsivePhoto(src: string, sizes: string): { srcSet: string; sizes?: string } {
  if (!src.includes(STORAGE_PATH)) return { srcSet: src };
  const { props } = getImageProps({ src, alt: "", fill: true, sizes });
  return { srcSet: props.srcSet ?? src, sizes };
}
