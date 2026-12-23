export type FigureProps = {
  src?: string;
  alt?: string;
  caption?: string;
};

export function Figure({ src, alt = "", caption }: FigureProps) {
  const image = <img src={src} alt={alt} loading="lazy" />;

  if (caption === undefined || caption === "") {
    return image;
  }

  return (
    <figure>
      {image}
      <figcaption>
        <span>{caption}</span>
      </figcaption>
    </figure>
  );
}
