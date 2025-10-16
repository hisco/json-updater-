import { updateObject, addInstructions as addObjectInstructions, findKeyByProxy } from '@hiscojs/object-updater';

/**
 * Re-export addInstructions for convenience
 */
export const addInstructions = addObjectInstructions;

/**
 * Result of updateJson operation including the JSON string and parsed objects
 */
export interface JsonEdit<T> {
  result: string;           // Updated JSON string
  resultParsed: T;          // Parsed updated object
  originalParsed: T;        // Original parsed object
}

/**
 * Options for JSON formatting
 */
export interface JsonFormatOptions {
  indent?: number | string;  // Number of spaces or string (e.g., '\t') for indentation. Default: 2
  preserveIndentation?: boolean; // Try to preserve original indentation. Default: true
  trailingNewline?: boolean; // Add trailing newline at end of file. Default: true
}

/**
 * Focused JSON updater - mimics focused-object-updater interface but works with JSON strings.
 * Internally uses focused-object-updater for object manipulation and stringifies the result.
 *
 * Type Safety:
 * - Generic T preserves the type of the parsed JSON object
 * - Generic L (inferred from findKey) represents the type at the selected path
 * - The findKey function uses TypeScript's type inference to track nested paths
 * - The merge function receives originalValue with the correct inferred type L
 *
 * Formatting:
 * - Automatically detects and preserves original indentation (spaces or tabs)
 * - Preserves trailing newlines if present in original
 * - Supports custom formatting options
 *
 * @example Basic JSON update
 * ```typescript
 * const jsonString = `{
 *   "config": {
 *     "database": "localhost",
 *     "port": 5432
 *   }
 * }`;
 *
 * const { result, resultParsed } = updateJson({
 *   jsonString,
 *   annotate: ({ change }) => {
 *     change({
 *       findKey: (parsed) => parsed.config,
 *       merge: () => ({
 *         database: 'db.production.com',
 *         port: 5433
 *       })
 *     });
 *   }
 * });
 * ```
 *
 * @example With addInstructions for array merging
 * ```typescript
 * const { result } = updateJson({
 *   jsonString: packageJson,
 *   annotate: ({ change }) => {
 *     change({
 *       findKey: (parsed) => parsed.dependencies,
 *       merge: (originalValue) => ({
 *         ...originalValue,
 *         ...addInstructions({
 *           prop: 'dependencies',
 *           deepMerge: true
 *         }),
 *         'new-package': '^1.0.0'
 *       })
 *     });
 *   }
 * });
 * ```
 *
 * @example Using originalValue to transform
 * ```typescript
 * const { result } = updateJson({
 *   jsonString: configJson,
 *   annotate: ({ change }) => {
 *     change({
 *       findKey: (parsed) => parsed.version,
 *       merge: (originalValue) => {
 *         const [major, minor, patch] = originalValue.split('.').map(Number);
 *         return `${major}.${minor}.${patch + 1}`;
 *       }
 *     });
 *   }
 * });
 * ```
 */
export function updateJson<T extends object = object>({
  jsonString,
  annotate,
  formatOptions = {}
}: {
  jsonString: string;
  annotate?: (annotator: {
    change: <L>(options: {
      findKey: (parsed: T) => L;
      merge: (originalValue: L) => L extends any[]
        ? unknown[]
        : L extends object
          ? { [K in keyof L]?: L[K] } & { [key: string]: unknown }
          : L;
    }) => void;
  }) => void;
  formatOptions?: JsonFormatOptions;
}): JsonEdit<T> {
  // Step 1: Parse JSON
  const originalParsed = JSON.parse(jsonString) as T;

  // Step 2: Detect original formatting
  const detectedIndent = detectIndentation(jsonString);
  const hasTrailingNewline = jsonString.endsWith('\n');

  // Merge format options with detected values
  const indent = formatOptions.indent ?? (formatOptions.preserveIndentation !== false ? detectedIndent : 2);
  const trailingNewline = formatOptions.trailingNewline ?? hasTrailingNewline;

  // Step 3: Use focused-object-updater to perform the object transformation
  const { result: updatedObject } = updateObject({
    sourceObject: originalParsed,
    annotate: annotate ? (objectAnnotator) => {
      annotate({
        change: (options) => {
          // Calculate base path ONCE before any merge operations
          const basePath = findKeyByProxy(originalParsed as T, options.findKey);

          // Cache the merge result to avoid calling options.merge() twice
          let mergeResultCache: any = null;
          let mergeCalled = false;

          const cachedMerge = (originalValue: any) => {
            if (!mergeCalled) {
              mergeResultCache = options.merge(originalValue);
              mergeCalled = true;
            }
            return mergeResultCache;
          };

          objectAnnotator.change({
            findKey: options.findKey,
            merge: cachedMerge
          });
        }
      });
    } : undefined
  });

  // Step 4: Stringify JSON with proper formatting
  let result = JSON.stringify(updatedObject, null, indent);

  // Add trailing newline if needed
  if (trailingNewline && !result.endsWith('\n')) {
    result += '\n';
  }

  return {
    result,
    resultParsed: updatedObject,
    originalParsed
  };
}

/**
 * Helper function to detect indentation from JSON string
 * Returns the detected indentation (number of spaces or '\t'), defaults to 2
 */
function detectIndentation(jsonString: string): number | string {
  // Look for first occurrence of indentation after opening brace/bracket
  const lines = jsonString.split('\n');

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];

    // Skip empty lines
    if (line.trim() === '') continue;

    // Check for tab indentation
    if (line.startsWith('\t')) {
      return '\t';
    }

    // Check for space indentation
    const spaceMatch = line.match(/^( +)/);
    if (spaceMatch) {
      return spaceMatch[1].length;
    }
  }

  // Default to 2 spaces
  return 2;
}
