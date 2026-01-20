import { glob } from 'astro/loaders';
import { defineCollection, z, type SchemaContext } from 'astro:content';

// Define your collection names as a union type
export type CollectionName = 'events' | 'news';
export const CollectionNames: readonly CollectionName[] = [
  'events',
  'news',
] as const;

// Define the common post schema
const createPostSchema = ({ image }: SchemaContext) =>
  z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    order: z.number().optional(),
    image: image().optional(),
    tags: z.array(z.string()).optional(),
    authors: z.array(z.string()).optional(),
    draft: z.boolean().optional(),
  });

// Export the inferred type for use in other files
export type PostData = z.infer<ReturnType<typeof createPostSchema>>;

// Define the schema type that all collections will use
type CollectionSchema = ReturnType<typeof defineCollection>;

// Define the accumulator type
type CollectionRecord = Record<CollectionName, CollectionSchema>;

// Partial version for building up the collections object
type PartialCollectionRecord = Partial<CollectionRecord>;

/**
 * Assigns a collection to the accumulator object with type safety
 * @param acc - The accumulator object containing collections
 * @param name - The name of the collection to add
 * @returns The updated accumulator with the new collection
 */
function assignCollection(
  acc: PartialCollectionRecord,
  name: CollectionName,
): PartialCollectionRecord {
  return Object.assign(acc, {
    [name]: defineCollection({
      loader: glob({
        pattern: '**/*.{md,mdx}',
        base: `./src/content/${name}`,
      }),
      schema: createPostSchema,
    }),
  });
}

/**
 * Helper function to create multiple collections at once
 * @param names - Array of collection names to create
 * @returns Object containing all the defined collections
 */
function createCollections(names: readonly CollectionName[]): CollectionRecord {
  return names.reduce<PartialCollectionRecord>(
    (acc, name) => assignCollection(acc, name),
    {},
  ) as CollectionRecord;
}

// Export the collections object
export const collections = createCollections(CollectionNames);
