import type { Frontmatter } from "../lib/schema.ts";

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function TitleSlide({ frontmatter }: { frontmatter: Frontmatter }) {
  const meta = [
    frontmatter.conference,
    frontmatter.date === undefined ? undefined : formatDate(frontmatter.date),
  ].filter(isText);

  return (
    <>
      <h1 class="title-heading">{frontmatter.title}</h1>
      {isText(frontmatter.description) ? (
        <p class="title-description">{frontmatter.description}</p>
      ) : null}
      {isText(frontmatter.author) ? <p class="title-author">{frontmatter.author}</p> : null}
      {meta.length > 0 ? <p class="title-meta">{meta.join(" / ")}</p> : null}
    </>
  );
}

export function TitleImage({ image }: { image: string | undefined }) {
  return isText(image) ? <img class="title-image" src={image} alt="" /> : null;
}

function formatDate(value: string): string {
  const [, year, month, day] = DATE_PATTERN.exec(value) ?? [];
  if (year === undefined || month === undefined || day === undefined) {
    return value;
  }

  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const isValid =
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day);
  if (!isValid) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

const isText = (value: string | undefined): value is string =>
  value !== undefined && value.trim() !== "";
