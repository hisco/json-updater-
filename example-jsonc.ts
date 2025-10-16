/**
 * Examples demonstrating JSONC (JSON with Comments) support
 */

import { updateJson } from './src/index';

// Example 1: Update tsconfig.json
const example1_TsconfigUpdate = () => {
  console.log('=== Example 1: Update tsconfig.json ===');

  const tsconfig = `{
  // TypeScript Compiler Options
  "compilerOptions": {
    "target": "ES2018", // ECMAScript target version
    "module": "commonjs",
    "strict": true,
    /* Type checking options */
    "noImplicitAny": true,
    "strictNullChecks": true
  },
  // Files to include
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}`;

  const { result } = updateJson({
    jsonString: tsconfig,
    formatOptions: {
      allowComments: true  // Enable JSONC parsing
    },
    annotate: ({ change }) => {
      change({
        findKey: (parsed: any) => parsed.compilerOptions,
        merge: (opts) => ({
          ...opts,
          target: 'ES2022',
          lib: ['ES2022', 'DOM']
        })
      });
    }
  });

  console.log('Updated tsconfig.json:');
  console.log(result);
};

// Example 2: Update VSCode settings.json
const example2_VSCodeSettings = () => {
  console.log('\n=== Example 2: Update VSCode settings.json ===');

  const settings = `{
  // Editor Configuration
  "editor.fontSize": 14,
  "editor.tabSize": 2,
  "editor.formatOnSave": false,

  /* Theme and Appearance
     Customization options */
  "workbench.colorTheme": "Dark+",
  "workbench.iconTheme": "vs-seti",

  // Language-specific settings
  "[typescript]": {
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  }
}`;

  const { result } = updateJson({
    jsonString: settings,
    formatOptions: {
      allowComments: true
    },
    annotate: ({ change }) => {
      change({
        findKey: (parsed: any) => parsed,
        merge: (original) => ({
          ...original,
          'editor.fontSize': 16,
          'editor.formatOnSave': true,
          'editor.minimap.enabled': false
        })
      });
    }
  });

  console.log('Updated settings.json:');
  console.log(result);
};

// Example 3: package.json with comments (some tools support this)
const example3_PackageJsonWithComments = () => {
  console.log('\n=== Example 3: package.json with comments ===');

  const packageJson = `{
  // Package metadata
  "name": "my-app",
  "version": "1.0.0",
  "description": "My application",

  // Dependencies
  "dependencies": {
    "express": "^4.18.0", // Web framework
    "lodash": "^4.17.21"  // Utility library
  },

  "devDependencies": {
    "typescript": "^5.0.0",
    "jest": "^29.0.0" // Testing framework
  },

  // Scripts
  "scripts": {
    "start": "node dist/index.js",
    "build": "tsc", // Compile TypeScript
    "test": "jest"
  }
}`;

  const { result } = updateJson({
    jsonString: packageJson,
    formatOptions: {
      allowComments: true
    },
    annotate: ({ change }) => {
      change({
        findKey: (parsed: any) => parsed.dependencies,
        merge: (deps) => ({
          ...deps,
          express: '^4.19.0',
          axios: '^1.6.0'
        })
      });

      change({
        findKey: (parsed: any) => parsed.scripts,
        merge: (scripts) => ({
          ...scripts,
          dev: 'ts-node src/index.ts'
        })
      });
    }
  });

  console.log('Updated package.json:');
  console.log(result);
};

// Example 4: Configuration file with extensive comments
const example4_ComplexConfig = () => {
  console.log('\n=== Example 4: Complex configuration with comments ===');

  const config = `{
  /*
   * Application Configuration
   * Environment: Production
   */

  // Server settings
  "server": {
    "port": 3000, // Default port
    "host": "localhost",
    /* SSL Configuration
       Enable for production */
    "ssl": {
      "enabled": false,
      "certPath": "/path/to/cert"
    }
  },

  // Database configuration
  "database": {
    "host": "localhost", // DB host
    "port": 5432,
    "name": "mydb"
  },

  // Feature flags
  "features": {
    "newUI": true,     // Enable new UI
    "betaAPI": false,  // Beta API access
    "analytics": true  // Analytics tracking
  }
}`;

  const { result } = updateJson({
    jsonString: config,
    formatOptions: {
      allowComments: true
    },
    annotate: ({ change }) => {
      change({
        findKey: (parsed: any) => parsed.server,
        merge: (server) => ({
          ...server,
          port: 8080
        })
      });

      change({
        findKey: (parsed: any) => parsed.features,
        merge: (features) => ({
          ...features,
          betaAPI: true,
          darkMode: true
        })
      });
    }
  });

  console.log('Updated configuration:');
  console.log(result);
};

// Example 5: Handling comments in various positions
const example5_CommentPositions = () => {
  console.log('\n=== Example 5: Comments in various positions ===');

  const json = `{
  // Top-level comment
  "a": 1,
  "b": {
    // Nested comment
    "c": 2, // Inline comment
    "d": 3
  }, // After object
  "e": [
    // Array comment
    1,
    2, // Array item comment
    3
  ] // After array
  // Final comment
}`;

  const { result } = updateJson({
    jsonString: json,
    formatOptions: {
      allowComments: true
    },
    annotate: ({ change }) => {
      change({
        findKey: (parsed: any) => parsed.b,
        merge: (b) => ({
          ...b,
          c: 5
        })
      });
    }
  });

  console.log('Result with preserved comments:');
  console.log(result);
};

// Example 6: Comment safety with strings
const example6_StringSafety = () => {
  console.log('\n=== Example 6: Comments inside strings are preserved ===');

  const json = `{
  // This is a comment
  "url": "https://example.com//path",
  "message": "Use // for comments",
  "code": "const x = 5; // inline"
}`;

  const { result } = updateJson({
    jsonString: json,
    formatOptions: {
      allowComments: true
    },
    annotate: ({ change }) => {
      change({
        findKey: (parsed: any) => parsed,
        merge: (original) => ({
          ...original,
          newField: 'value'
        })
      });
    }
  });

  console.log('Strings with // preserved correctly:');
  console.log(result);
};

// Run all examples
export const runAllExamples = () => {
  example1_TsconfigUpdate();
  example2_VSCodeSettings();
  example3_PackageJsonWithComments();
  example4_ComplexConfig();
  example5_CommentPositions();
  example6_StringSafety();
};

// Uncomment to run
// runAllExamples();
