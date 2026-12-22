import { defaultUrlTransform, type Options, type UrlTransform } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeSlug from 'rehype-slug';

/** Prefix of every id in rendered Markdown, so documents cannot clash with ids of the app. */
export const ID_PREFIX = 'user-content-';

// GitHub's allow list, plus a few harmless presentational tags
const schema: typeof defaultSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'caption', 'center', 'figcaption', 'figure', 'mark', 'small', 'u'],
  attributes: {
    ...defaultSchema.attributes,
    pre: [...(defaultSchema.attributes?.pre ?? []), 'lang'],
  },
  protocols: { ...defaultSchema.protocols, src: ['http', 'https', 'data'] },
  strip: ['script', 'style'],
};

const isUnknownTag = (html: string): boolean => {
  const name = /^<\/?([a-z][\w-]*)/i.exec(html)?.[1];
  return !!name && (name.includes('-') || document.createElement(name) instanceof HTMLUnknownElement);
};

/** Shows things like List<String> or <your-name> as text instead of dropping them as invalid HTML. */
const remarkUnknownTags = () => (tree: any) => {
  const visit = (node: any) => {
    if (node.type === 'html' && isUnknownTag(node.value)) node.type = 'text';
    node.children?.forEach(visit);
  };
  visit(tree);
};

export const markdownOptions: Options = {
  remarkPlugins: [remarkGfm, remarkUnknownTags],
  // Raw HTML must be sanitized after it is parsed. Slugs come last to keep their prefix.
  rehypePlugins: [rehypeRaw, [rehypeSanitize, schema], [rehypeSlug, { prefix: ID_PREFIX }]],
  // rehype-sanitize already prefixes footnote ids
  remarkRehypeOptions: { clobberPrefix: '' },
  urlTransform: ((url, key) =>
    key === 'src' && /^data:image\//i.test(url) ? url : defaultUrlTransform(url)) as UrlTransform,
};
