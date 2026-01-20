import {
  getCollection,
  getEntry,
  render,
  type CollectionEntry,
} from 'astro:content';
import { readingTime, calculateWordCountFromHtml } from '@/lib/utils';
import {
  type CollectionName,
  CollectionNames,
  type PostData,
} from '@/content.config';
import type { MarkdownHeading } from 'astro';
import type { AstroComponentFactory } from 'astro/runtime/server/index.js';

// Helper to safely access post data
function getPostData(post: CollectionEntry<CollectionName>): PostData {
  return post.data as unknown as PostData;
}

/**
 * Parse authors array and return the first author with capitalized first letter
 * @param authors - Array of author names
 * @returns First author with capitalized first letter, or empty string if no authors
 */
export function parseAuthors(authors?: string[]): string {
  if (!authors || authors.length === 0) {
    return '';
  }

  const firstAuthor = authors[0].trim();
  if (firstAuthor.length === 0) {
    return '';
  }

  return firstAuthor.charAt(0).toUpperCase() + firstAuthor.slice(1);
}

/**
 * Group posts by year
 * @param posts - Array of posts to group
 * @returns Object with years as keys and arrays of posts as values
 */
export function groupPostsByYear(
  posts: CollectionEntry<CollectionName>[],
): Record<string, CollectionEntry<CollectionName>[]> {
  const grouped: Record<string, CollectionEntry<CollectionName>[]> = {};

  posts.forEach((post) => {
    const postData = getPostData(post);
    const year = postData.date.getFullYear().toString();

    if (!grouped[year]) {
      grouped[year] = [];
    }

    grouped[year].push(post);
  });

  return grouped;
}

/**
 * Get adjacent posts (previous and next) for navigation
 * @param collection - The collection name
 * @param currentPostId - The ID of the current post
 * @param options - Optional filtering and sorting options
 * @returns Object with previous and next posts
 */
export async function getAdjacentPosts(
  collection: CollectionName,
  currentPostId: string,
  options?: {
    includeDrafts?: boolean;
    sortBy?: 'date' | 'title' | 'order';
    sortOrder?: 'asc' | 'desc';
  },
): Promise<{
  older: CollectionEntry<CollectionName> | null;
  newer: CollectionEntry<CollectionName> | null;
}> {
  const posts = await getPosts(collection, options);
  const currentIndex = posts.findIndex((post) => post.id === currentPostId);

  if (currentIndex === -1) {
    return { older: null, newer: null };
  }

  return {
    older: currentIndex > 0 ? posts[currentIndex - 1] : null,
    newer: currentIndex < posts.length - 1 ? posts[currentIndex + 1] : null,
  };
}

/**
 * Get all posts from all collections
 * @param options - Optional filtering and sorting options
 * @returns Array of posts from all collections
 */
export async function getAllPosts(options?: {
  includeDrafts?: boolean;
  sortBy?: 'date' | 'title';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
}): Promise<CollectionEntry<CollectionName>[]> {
  const {
    includeDrafts = false,
    sortBy = 'date',
    sortOrder = 'desc',
    limit,
  } = options || {};

  const allPosts: CollectionEntry<CollectionName>[] = [];

  for (const collection of CollectionNames) {
    const posts = await getPosts(collection, { includeDrafts, sortBy: 'date' });
    allPosts.push(...posts);
  }

  // Sort all posts together
  allPosts.sort((a, b) => {
    const dataA = getPostData(a);
    const dataB = getPostData(b);
    let comparison = 0;

    if (sortBy === 'date') {
      comparison = dataB.date.getTime() - dataA.date.getTime();
    } else if (sortBy === 'title') {
      comparison = dataA.title
        .toLowerCase()
        .localeCompare(dataB.title.toLowerCase());
    }

    return sortOrder === 'asc' ? -comparison : comparison;
  });

  // Apply limit if specified
  if (limit && limit > 0) {
    return allPosts.slice(0, limit);
  }

  return allPosts;
}

/**
 * Get posts from all collections filtered by tag
 * @param tag - The tag to filter by
 * @returns Array of posts from all collections that have the specified tag
 */
export async function getAllPostsByTag(
  tag: string,
): Promise<CollectionEntry<CollectionName>[]> {
  const allPosts: CollectionEntry<CollectionName>[] = [];

  for (const collection of CollectionNames) {
    const posts = await getPostsByTag(tag, collection);
    allPosts.push(...posts);
  }

  // Sort by date (newest first)
  return allPosts.sort((a, b) => {
    const dateA = getPostData(a).date;
    const dateB = getPostData(b).date;
    return dateB.getTime() - dateA.getTime();
  });
}

/**
 * Get tag counts for all collections
 * @returns Object with tag names as keys and count as values
 */
export async function getAllPostTagCounts(): Promise<Record<string, number>> {
  const tagCounts: Record<string, number> = {};

  for (const collection of CollectionNames) {
    const counts = await getPostTagCounts(collection);
    Object.entries(counts).forEach(([tag, count]) => {
      tagCounts[tag] = (tagCounts[tag] || 0) + count;
    });
  }

  return tagCounts;
}

/**
 * Get all unique tags from all collections
 * @returns Array of unique tag strings from all posts
 */
export async function getAllTags(): Promise<Map<string, number>> {
  const posts = await getAllPosts();
  return posts.reduce((acc, post) => {
    post.data.tags?.forEach((tag: string) => {
      acc.set(tag, (acc.get(tag) || 0) + 1);
    });
    return acc;
  }, new Map<string, number>());
}

/**
 * Get posts with pagination
 * @param collection - The collection name
 * @param page - Page number (1-indexed)
 * @param pageSize - Number of posts per page
 * @param options - Optional filtering and sorting options
 * @returns Paginated posts with metadata
 */
export async function getPaginatedPosts(
  collection: CollectionName,
  page: number = 1,
  pageSize: number = 10,
  options?: {
    includeDrafts?: boolean;
    sortBy?: 'date' | 'title' | 'order';
    sortOrder?: 'asc' | 'desc';
  },
): Promise<{
  posts: CollectionEntry<CollectionName>[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}> {
  // Validate inputs
  const validPage = Math.max(1, Math.floor(page));
  const validPageSize = Math.max(1, Math.min(100, Math.floor(pageSize)));

  const allPosts = await getPosts(collection, options);
  const total = allPosts.length;
  const totalPages = Math.ceil(total / validPageSize);
  const start = (validPage - 1) * validPageSize;
  const end = start + validPageSize;
  const posts = allPosts.slice(start, end);

  return {
    posts,
    total,
    page: validPage,
    pageSize: validPageSize,
    totalPages,
    hasNext: validPage < totalPages,
    hasPrev: validPage > 1,
  };
}

/**
 * Get rendered post content with reading time
 * @param post - The post entry
 * @returns Rendered content with metadata
 */
export async function getPostContent(
  post: CollectionEntry<CollectionName>,
): Promise<{
  Content: AstroComponentFactory;
  headings: MarkdownHeading[];
  readingTime: string;
  wordCount: number;
}> {
  const { Content, headings } = await render(post);
  const contentString = Content.toString();
  const wordCount = calculateWordCountFromHtml(contentString);
  const readingTimeValue = readingTime(wordCount);

  return {
    Content,
    headings,
    readingTime: readingTimeValue,
    wordCount,
  };
}

/**
 * Get a single post by its ID
 * @param collection - The collection name
 * @param id - The post ID (slug)
 * @returns The post entry or undefined
 */
export async function getPostById(
  collection: CollectionName,
  id: string,
): Promise<CollectionEntry<CollectionName> | undefined> {
  try {
    const entry = await getEntry(collection, id);
    return entry as CollectionEntry<CollectionName> | undefined;
  } catch {
    return undefined;
  }
}

/**
 * Get all posts from a collection
 * @param collection - The collection name
 * @param options - Optional filtering and sorting options
 * @returns Array of posts
 */
export async function getPosts(
  collection: CollectionName,
  options?: {
    includeDrafts?: boolean;
    sortBy?: 'date' | 'title' | 'order';
    sortOrder?: 'asc' | 'desc';
    limit?: number;
  },
): Promise<CollectionEntry<CollectionName>[]> {
  const {
    includeDrafts = false,
    sortBy = 'date',
    sortOrder = 'desc',
    limit,
  } = options || {};

  let posts = (await getCollection(
    collection,
  )) as CollectionEntry<CollectionName>[];

  // Filter out drafts if needed
  if (!includeDrafts) {
    posts = posts.filter((post) => !getPostData(post).draft);
  }

  // Sort posts
  posts.sort((a, b) => {
    const dataA = getPostData(a);
    const dataB = getPostData(b);
    let comparison = 0;

    if (sortBy === 'date') {
      comparison = dataB.date.getTime() - dataA.date.getTime();
    } else if (sortBy === 'title') {
      comparison = dataA.title
        .toLowerCase()
        .localeCompare(dataB.title.toLowerCase());
    } else if (sortBy === 'order') {
      const orderA = dataA.order ?? 999;
      const orderB = dataB.order ?? 999;
      comparison = orderA - orderB;
    }

    return sortOrder === 'asc' ? -comparison : comparison;
  });

  // Apply limit if specified
  if (limit && limit > 0) {
    posts = posts.slice(0, limit);
  }

  return posts;
}

/**
 * Get posts by author
 * @param collection - The collection name
 * @param author - The author name to filter by
 * @returns Array of posts by the specified author
 */
export async function getPostsByAuthor(
  collection: CollectionName,
  author: string,
): Promise<CollectionEntry<CollectionName>[]> {
  const posts = await getPosts(collection);
  return posts.filter((post) => {
    const postData = getPostData(post);
    return postData.authors?.includes(author) ?? false;
  });
}

/**
 * Get posts filtered by tag
 * @param collection - The collection name to filter
 * @param tag - The tag to filter by
 * @returns Array of posts that have the specified tag
 */
export async function getPostsByTag(
  tag: string,
  collection?: CollectionName,
): Promise<CollectionEntry<CollectionName>[]> {
  if (collection) {
    const posts = (await getCollection(
      collection,
    )) as CollectionEntry<CollectionName>[];
    return posts.filter((post) => {
      const postData = getPostData(post);
      return postData.tags?.includes(tag) ?? false;
    });
  } else {
    const allPosts = await getAllPosts();
    return allPosts.filter((post) => {
      const postData = getPostData(post);
      return postData.tags?.includes(tag) ?? false;
    });
  }
}

/**
 * Get tag counts for a collection
 * @param collection - The collection name to analyze
 * @returns Object with tag names as keys and count as values
 */
export async function getPostTagCounts(
  collection: CollectionName,
): Promise<Record<string, number>> {
  const posts = (await getCollection(
    collection,
  )) as CollectionEntry<CollectionName>[];
  const tagCounts: Record<string, number> = {};

  posts.forEach((post) => {
    const postData = getPostData(post);
    if (postData.tags) {
      postData.tags.forEach((tag) => {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    }
  });

  return tagCounts;
}

/**
 * Get all unique tags from posts in a collection
 * @param collection - The collection name to get tags from
 * @returns Array of unique tag strings
 */
export async function getPostTags(
  collection: CollectionName,
): Promise<string[]> {
  const posts = (await getCollection(
    collection,
  )) as CollectionEntry<CollectionName>[];
  const tags = new Set<string>();

  posts.forEach((post) => {
    const postData = getPostData(post);
    if (postData.tags) {
      postData.tags.forEach((tag) => tags.add(tag));
    }
  });

  return Array.from(tags).sort();
}

/**
 * Get recent posts from a collection
 * @param collection - The collection name
 * @param limit - Number of posts to return (default: 5)
 * @param excludeDrafts - Whether to exclude draft posts (default: true)
 * @returns Array of recent posts
 */
export async function getRecentPosts(
  limit: number = 5,
  collection?: CollectionName,
): Promise<CollectionEntry<CollectionName>[]> {
  if (collection) {
    return getPosts(collection, {
      includeDrafts: false,
      sortBy: 'date',
      sortOrder: 'desc',
      limit,
    });
  } else {
    const allPosts = await getAllPosts({
      includeDrafts: false,
      sortBy: 'date',
      sortOrder: 'desc',
      limit,
    });
    return allPosts;
  }
}

export async function getSortedTags(): Promise<
  { tag: string; count: number }[]
> {
  const tagCounts = await getAllTags();
  return [...tagCounts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => {
      const countDiff = b.count - a.count;
      return countDiff !== 0 ? countDiff : a.tag.localeCompare(b.tag);
    });
}

/**
 * Search posts by title or description
 * @param collection - The collection name
 * @param query - Search query string
 * @returns Array of matching posts
 */
export async function searchPosts(
  collection: CollectionName,
  query: string,
): Promise<CollectionEntry<CollectionName>[]> {
  if (!query || query.trim().length === 0) {
    return [];
  }

  const posts = await getPosts(collection);
  const searchLower = query.toLowerCase().trim();

  return posts.filter((post) => {
    const postData = getPostData(post);
    const title = postData.title.toLowerCase();
    const description = postData.description.toLowerCase();
    return title.includes(searchLower) || description.includes(searchLower);
  });
}

export type TOCHeading = {
  slug: string;
  text: string;
  depth: number;
  isSubpostTitle?: boolean;
};

export type TOCSection = {
  title: string;
  headings: TOCHeading[];
  subpostId?: string;
};

export async function getTOCSections(
  headings: MarkdownHeading[],
): Promise<TOCSection[]> {
  if (headings.length === 0) return [];

  const sections: TOCSection[] = [];

  sections.push({
    title: 'Overview',
    headings: headings.map((heading) => ({
      slug: heading.slug,
      text: heading.text,
      depth: heading.depth,
    })),
  });

  return sections;
}
