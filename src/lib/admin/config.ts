// admin content types, shared by server and client

export type FieldType = "text" | "textarea" | "markdown" | "url" | "date" | "toggle" | "select" | "languages" | "cover";

export type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  hint?: string;
  half?: boolean;
  options?: { value: string; label: string }[];
};

export type ContentTypeConfig = {
  label: string;
  singular: string;
  ordered: boolean;
  // set pages, edited here but never created or deleted
  fixed?: boolean;
  fields: Field[];
};

const published: Field = { name: "published", label: "Published", type: "toggle", hint: "Visible on the site." };

export const contentTypes = {
  posts: {
    label: "Posts",
    singular: "post",
    ordered: false,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", placeholder: "Generated from the title", half: true },
      { name: "date", label: "Date", type: "date", required: true, half: true },
      { name: "summary", label: "Summary", type: "textarea", hint: "One or two sentences, shown in lists and previews." },
      { name: "body", label: "Body", type: "markdown" },
      published,
    ],
  },
  projects: {
    label: "Projects",
    singular: "project",
    ordered: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", placeholder: "Generated from the title", half: true },
      { name: "year", label: "Year", type: "text", placeholder: "2025", half: true },
      { name: "summary", label: "Summary", type: "textarea", hint: "One or two sentences for the card." },
      { name: "tags", label: "Stack", type: "text", placeholder: "Rust, eBPF, Linux", hint: "Comma separated." },
      { name: "url", label: "Website", type: "url", placeholder: "https://", half: true },
      { name: "repoUrl", label: "Source", type: "url", placeholder: "https://github.com/…", half: true },
      {
        name: "logoUrl",
        label: "Logo",
        type: "url",
        placeholder: "https://…/logo.png",
        hint: "Link to a square image, shown in a squircle on the card. Leave empty for no logo.",
      },
      {
        name: "cover",
        label: "Cover image",
        type: "cover",
        hint: "Shown behind the logo and title when the project opens.",
      },
      {
        name: "featured",
        label: "Featured",
        type: "toggle",
        hint: "Shown on the home page. Every published project is on the Projects page.",
      },
      {
        name: "body",
        label: "Write-up",
        type: "markdown",
        hint: "Optional. Shown below the summary and links when the project opens.",
      },
      published,
    ],
  },
  publications: {
    label: "Publications",
    singular: "publication",
    ordered: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "authors", label: "Authors", type: "text", placeholder: "J. Gilgallon, A. Author" },
      { name: "venue", label: "Venue", type: "text", placeholder: "Conference or journal", half: true },
      { name: "year", label: "Year", type: "text", placeholder: "2025", half: true },
      { name: "url", label: "Link", type: "url", placeholder: "https://" },
      published,
    ],
  },
  links: {
    label: "Links",
    singular: "link",
    ordered: true,
    fields: [
      {
        name: "kind",
        label: "Type",
        type: "select",
        half: true,
        options: [
          { value: "email", label: "Email" },
          { value: "github", label: "GitHub" },
          { value: "discord", label: "Discord" },
          { value: "linkedin", label: "LinkedIn" },
          { value: "x", label: "X" },
          { value: "website", label: "Website" },
        ],
      },
      { name: "label", label: "Label", type: "text", required: true, placeholder: "GitHub", half: true },
      { name: "value", label: "Shown as", type: "text", required: true, placeholder: "Username or address" },
      {
        name: "href",
        label: "URL",
        type: "url",
        placeholder: "https://",
        hint: "Email fills this in for you. Leave it empty and the row copies its value instead, which suits Discord.",
      },
      { ...published, label: "Visible", hint: "Shown in the Contact section." },
    ],
  },
  pages: {
    label: "Pages",
    singular: "page",
    ordered: false,
    fixed: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "summary", label: "Summary", type: "textarea", hint: "Optional. A line under the title." },
      {
        name: "languages",
        label: "Languages",
        type: "languages",
        hint: "Logos shown above the text. Main ones show larger. Each needs an https:// image link.",
      },
      { name: "body", label: "Body", type: "markdown" },
      { ...published, hint: "Visible on the site, with a link in the header." },
    ],
  },
} satisfies Record<string, ContentTypeConfig>;

export type ContentType = keyof typeof contentTypes;

export const contentTypeKeys = Object.keys(contentTypes) as ContentType[];

export const isContentType = (value: string): value is ContentType => value in contentTypes;

export type EntryValues = Record<string, string | boolean>;

export type SaveState = {
  ok?: boolean;
  savedAt?: number;
  error?: string;
  fieldErrors?: Record<string, string>;
};

// types with a markdown body open in the writing editor, the rest in a plain form
export const writtenTypes = ["posts", "projects", "pages"] as const satisfies ContentType[];
export type WrittenType = (typeof writtenTypes)[number];

export const isWritten = (type: ContentType): type is WrittenType => (writtenTypes as readonly string[]).includes(type);

// a page a slab can link to
export type LinkTarget = { path: string; title: string; section: string; published: boolean };

export type RevisionInfo = { id: number; title: string; words: number; savedAt: number };
export type RevisionText = { title: string; summary: string; body: string };

export type MediaItem = { file: string; name: string; bytes: number };

// id is the entry's own, it keeps it in the trash and after
export type TrashItem = { type: ContentType; id: number; title: string; published: boolean; deleted: string };
export type RestoreResult = { done?: string; error?: string };
