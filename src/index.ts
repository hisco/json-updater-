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
  allowComments?: boolean; // Parse and preserve JSONC (JSON with Comments). Default: false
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
  // Step 1: Parse JSON (with optional comment support)
  const cleanedJson = formatOptions.allowComments
    ? stripJsonComments(jsonString)
    : jsonString;
  const originalParsed = JSON.parse(cleanedJson) as T;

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

  // Step 5: Restore comments if JSONC mode is enabled
  if (formatOptions.allowComments) {
    result = restoreJsonComments(jsonString, result);
  }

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

    // Skip empty lines and comment lines
    if (line.trim() === '' || line.trim().startsWith('//') || line.trim().startsWith('/*')) continue;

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

/**
 * Strip comments from JSONC (JSON with Comments) string
 * Supports both single-line (//) and multi-line (/* *\/) comments
 * @internal
 */
function stripJsonComments(jsonString: string): string {
  let result = '';
  let i = 0;
  let inString = false;
  let stringChar = '';

  while (i < jsonString.length) {
    const char = jsonString[i];
    const nextChar = jsonString[i + 1];

    // Handle string boundaries
    if ((char === '"' || char === "'") && (i === 0 || jsonString[i - 1] !== '\\')) {
      if (!inString) {
        inString = true;
        stringChar = char;
      } else if (char === stringChar) {
        inString = false;
        stringChar = '';
      }
      result += char;
      i++;
      continue;
    }

    // Skip comments only if not in a string
    if (!inString) {
      // Single-line comment
      if (char === '/' && nextChar === '/') {
        // Skip until end of line
        i += 2;
        while (i < jsonString.length && jsonString[i] !== '\n') {
          i++;
        }
        // Keep the newline
        if (i < jsonString.length) {
          result += '\n';
          i++;
        }
        continue;
      }

      // Multi-line comment
      if (char === '/' && nextChar === '*') {
        // Skip until */
        i += 2;
        while (i < jsonString.length - 1) {
          if (jsonString[i] === '*' && jsonString[i + 1] === '/') {
            i += 2;
            break;
          }
          // Preserve newlines in multi-line comments
          if (jsonString[i] === '\n') {
            result += '\n';
          }
          i++;
        }
        continue;
      }
    }

    result += char;
    i++;
  }

  return result;
}

/**
 * Restore comments from original JSONC to updated JSON
 * This is a best-effort approach that preserves comments where possible
 * @internal
 */
function restoreJsonComments(originalJson: string, updatedJson: string): string {
  const originalLines = originalJson.split('\n');
  const updatedLines = updatedJson.split('\n');

  // Parse original to identify comment lines and their context
  interface CommentInfo {
    lineIndex: number;
    fullLine: string;
    type: 'standalone-single' | 'inline-single' | 'standalone-multi' | 'inline-multi' | 'empty';
    nextNonCommentKey?: string; // The key that follows this comment
  }

  const originalStructure: CommentInfo[] = [];

  // First pass: identify all lines and their types
  let i = 0;
  while (i < originalLines.length) {
    const line = originalLines[i];
    const trimmed = line.trim();

    if (trimmed === '') {
      originalStructure.push({ lineIndex: i, fullLine: line, type: 'empty' });
      i++;
    } else if (trimmed.startsWith('//')) {
      // Standalone single-line comment
      originalStructure.push({ lineIndex: i, fullLine: line, type: 'standalone-single' });
      i++;
    } else if (trimmed.startsWith('/*')) {
      // Multi-line comment start
      let multiLineContent = line;
      let endLine = i;

      // Find the end of multi-line comment
      if (!line.includes('*/')) {
        i++;
        while (i < originalLines.length) {
          multiLineContent += '\n' + originalLines[i];
          if (originalLines[i].includes('*/')) {
            endLine = i;
            break;
          }
          i++;
        }
      } else {
        endLine = i;
      }

      originalStructure.push({ lineIndex: endLine, fullLine: multiLineContent, type: 'standalone-multi' });
      i++;
    } else {
      // Line with content - check for inline comments
      const inlineCommentMatch = line.match(/^([^"]*(?:"[^"]*"[^"]*)*?)(\s*\/\/.*|\s*\/\*.*\*\/)$/);

      if (inlineCommentMatch) {
        originalStructure.push({ lineIndex: i, fullLine: line, type: 'inline-single' });
      } else {
        originalStructure.push({ lineIndex: i, fullLine: line, type: 'empty' }); // Not really empty, but no comment
      }
      i++;
    }
  }

  // Second pass: associate comments with their following keys
  for (let i = 0; i < originalStructure.length; i++) {
    const item = originalStructure[i];

    if (item.type === 'standalone-single' || item.type === 'standalone-multi' || item.type === 'empty') {
      // Look ahead for the next line with a key
      for (let j = i + 1; j < originalStructure.length; j++) {
        const nextLine = originalStructure[j].fullLine;
        const keyMatch = nextLine.match(/"([^"]+)"\s*:/);

        if (keyMatch) {
          item.nextNonCommentKey = keyMatch[1];
          break;
        }

        // Stop at opening/closing braces without keys
        if (nextLine.trim() === '{' || nextLine.trim() === '}' ||
            nextLine.trim() === '[' || nextLine.trim() === ']') {
          break;
        }
      }
    }
  }

  // Build the result by inserting comments at appropriate locations
  const result: string[] = [];
  const usedCommentIndices = new Set<number>();

  for (let updatedIdx = 0; updatedIdx < updatedLines.length; updatedIdx++) {
    const updatedLine = updatedLines[updatedIdx];
    const updatedTrimmed = updatedLine.trim();

    // Extract key from current updated line
    const keyMatch = updatedLine.match(/"([^"]+)"\s*:/);

    if (keyMatch) {
      const key = keyMatch[1];

      // Find comments that should appear before this key
      for (let i = 0; i < originalStructure.length; i++) {
        const commentInfo = originalStructure[i];

        if (usedCommentIndices.has(i)) continue;

        if ((commentInfo.type === 'standalone-single' || commentInfo.type === 'standalone-multi' || commentInfo.type === 'empty') &&
            commentInfo.nextNonCommentKey === key) {

          // Add the comment/empty line
          if (commentInfo.type !== 'empty' || commentInfo.fullLine.trim() === '') {
            result.push(commentInfo.fullLine);
            usedCommentIndices.add(i);
          }
        }
      }
    }

    // Check if this line had an inline comment in original
    let lineWithCommentAdded = false;

    for (let i = 0; i < originalStructure.length; i++) {
      const commentInfo = originalStructure[i];

      if (usedCommentIndices.has(i)) continue;

      if (commentInfo.type === 'inline-single' || commentInfo.type === 'inline-multi') {
        const originalLineKeyMatch = originalLines[commentInfo.lineIndex].match(/"([^"]+)"\s*:/);

        if (originalLineKeyMatch && keyMatch && originalLineKeyMatch[1] === keyMatch[1]) {
          // Extract the inline comment
          const inlineMatch = originalLines[commentInfo.lineIndex].match(/(\s*\/\/.*)$/);

          if (inlineMatch) {
            // Append inline comment to updated line
            result.push(updatedLine + inlineMatch[1]);
            usedCommentIndices.add(i);
            lineWithCommentAdded = true;
            break;
          }
        }
      }
    }

    // Add the updated line if we haven't already added it with comment
    if (!lineWithCommentAdded) {
      result.push(updatedLine);
    }
  }

  // Add any remaining standalone comments at the end
  for (let i = 0; i < originalStructure.length; i++) {
    if (!usedCommentIndices.has(i)) {
      const commentInfo = originalStructure[i];

      if (commentInfo.type === 'standalone-single' || commentInfo.type === 'standalone-multi') {
        // Check if this comment appears after the last key
        if (!commentInfo.nextNonCommentKey) {
          result.push(commentInfo.fullLine);
        }
      }
    }
  }

  return result.join('\n');
}
