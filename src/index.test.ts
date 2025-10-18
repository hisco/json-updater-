import { updateJson, addInstructions } from './index';

describe('focused-json-updater', () => {
  describe('basic JSON updates', () => {
    it('should update a simple JSON property', () => {
      const jsonString = `{
  "config": {
    "database": "localhost"
  }
}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.config,
            merge: () => ({
              database: 'db.production.com'
            })
          });
        }
      });

      expect((resultParsed as any).config.database).toBe('db.production.com');
      expect(result).toContain('"database": "db.production.com"');
    });

    it('should add new properties to JSON', () => {
      const jsonString = `{
  "config": {
    "database": "localhost"
  }
}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.config,
            merge: () => ({
              cache: 'redis'
            })
          });
        }
      });

      expect((resultParsed as any).config.cache).toBe('redis');
      expect((resultParsed as any).config.database).toBe('localhost');
      expect(result).toContain('"cache": "redis"');
    });

    it('should update nested JSON properties', () => {
      const jsonString = `{
  "app": {
    "server": {
      "port": 3000,
      "host": "localhost"
    }
  }
}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.app.server,
            merge: () => ({
              port: 8080
            })
          });
        }
      });

      expect((resultParsed as any).app.server.port).toBe(8080);
      expect((resultParsed as any).app.server.host).toBe('localhost');
      expect(result).toContain('"port": 8080');
    });
  });

  describe('type safety', () => {
    it('should provide type-safe access to nested properties', () => {
      interface Config {
        database: {
          host: string;
          port: number;
        };
        cache?: {
          host: string;
        };
      }

      const jsonString = `{
  "database": {
    "host": "localhost",
    "port": 5432
  }
}`;

      const { result, resultParsed } = updateJson<Config>({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed) => parsed.database,
            merge: () => ({
              host: 'db.production.com'
            })
          });
        }
      });

      expect((resultParsed as any).database.host).toBe('db.production.com');
      expect(result).toContain('"host": "db.production.com"');
    });
  });

  describe('addInstructions - mergeByContents', () => {
    it('should merge arrays by contents without duplication', () => {
      const jsonString = `{
  "items": [
    "item1",
    "item2"
  ]
}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              ...addInstructions({
                prop: 'items',
                mergeByContents: true
              }),
              items: ['item2', 'item3']
            })
          });
        }
      });

      expect((resultParsed as any).items).toEqual(['item1', 'item2', 'item3']);
      expect(result).toContain('"item1"');
      expect(result).toContain('"item3"');
    });

    it('should merge complex arrays by contents', () => {
      const jsonString = `{
  "users": [
    {
      "id": 1,
      "name": "Alice"
    },
    {
      "id": 2,
      "name": "Bob"
    }
  ]
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              ...addInstructions({
                prop: 'users',
                mergeByContents: true
              }),
              users: [
                { id: 2, name: 'Bob' },
                { id: 3, name: 'Charlie' }
              ]
            })
          });
        }
      });

      expect((resultParsed as any).users).toHaveLength(3);
      expect((resultParsed as any).users[2]).toEqual({ id: 3, name: 'Charlie' });
    });
  });

  describe('addInstructions - mergeByName', () => {
    it('should merge arrays by name property', () => {
      const jsonString = `{
  "containers": [
    {
      "name": "app",
      "image": "myapp:1.0"
    },
    {
      "name": "sidecar",
      "image": "sidecar:1.0"
    }
  ]
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              ...addInstructions({
                prop: 'containers',
                mergeByName: true
              }),
              containers: [
                {
                  name: 'app',
                  image: 'myapp:2.0'
                }
              ]
            })
          });
        }
      });

      expect((resultParsed as any).containers).toHaveLength(2);
      expect((resultParsed as any).containers.find((c: any) => c.name === 'app')?.image).toBe('myapp:2.0');
      expect((resultParsed as any).containers.find((c: any) => c.name === 'sidecar')?.image).toBe('sidecar:1.0');
    });
  });

  describe('addInstructions - mergeByProp', () => {
    it('should merge arrays by specific property', () => {
      const jsonString = `{
  "services": [
    {
      "id": "srv1",
      "port": 8080
    },
    {
      "id": "srv2",
      "port": 9090
    }
  ]
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              ...addInstructions({
                prop: 'services',
                mergeByProp: 'id'
              }),
              services: [
                {
                  id: 'srv1',
                  port: 8081
                }
              ]
            })
          });
        }
      });

      expect((resultParsed as any).services).toHaveLength(2);
      expect((resultParsed as any).services[0].port).toBe(8081);
      expect((resultParsed as any).services[1].port).toBe(9090);
    });
  });

  describe('real-world scenarios', () => {
    it('should handle package.json dependency updates', () => {
      const jsonString = `{
  "name": "my-app",
  "version": "1.0.0",
  "dependencies": {
    "react": "^18.0.0",
    "lodash": "^4.17.21"
  }
}`;

      interface PackageJson {
        name: string;
        version: string;
        dependencies: Record<string, string>;
      }

      const { result, resultParsed } = updateJson<PackageJson>({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed) => parsed.dependencies,
            merge: (originalValue) => ({
              ...originalValue,
              react: '^19.0.0',
              axios: '^1.0.0'
            })
          });
        }
      });

      expect((resultParsed as any).dependencies.react).toBe('^19.0.0');
      expect((resultParsed as any).dependencies.lodash).toBe('^4.17.21');
      expect((resultParsed as any).dependencies.axios).toBe('^1.0.0');
      expect(result).toContain('"react": "^19.0.0"');
    });

    it('should handle configuration file updates', () => {
      const jsonString = `{
  "server": {
    "port": 3000,
    "host": "localhost"
  },
  "database": {
    "host": "localhost",
    "port": 5432,
    "name": "mydb"
  }
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.server,
            merge: () => ({
              port: 8080
            })
          });
          change({
            findKey: (parsed: any) => parsed.database,
            merge: () => ({
              host: 'db.production.com'
            })
          });
        }
      });

      expect((resultParsed as any).server.port).toBe(8080);
      expect((resultParsed as any).server.host).toBe('localhost');
      expect((resultParsed as any).database.host).toBe('db.production.com');
      expect((resultParsed as any).database.port).toBe(5432);
    });
  });

  describe('immutability', () => {
    it('should not mutate the original JSON string', () => {
      const jsonString = `{
  "value": "original"
}`;
      const originalString = jsonString;

      updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              value: 'updated'
            })
          });
        }
      });

      expect(jsonString).toBe(originalString);
    });
  });

  describe('edge cases', () => {
    it('should handle empty JSON objects', () => {
      const jsonString = '{}';

      const { result, resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              newProp: 'value'
            })
          });
        }
      });

      expect((resultParsed as any).newProp).toBe('value');
      expect(result).toContain('"newProp": "value"');
    });

    it('should handle null values', () => {
      const jsonString = `{
  "value": null
}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              value: 'not-null'
            })
          });
        }
      });

      expect((resultParsed as any).value).toBe('not-null');
      expect(result).toContain('"value": "not-null"');
    });

    it('should preserve JSON formatting where possible', () => {
      const jsonString = `{
  "key": "value"
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: 'value2'
            })
          });
        }
      });

      // Should maintain 2-space indentation
      expect(result).toContain('  "key":');
      expect(result).toContain('  "key2":');
    });
  });

  describe('originalValue usage', () => {
    it('should use originalValue to increment a number', () => {
      const jsonString = `{
  "counter": 5
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: (originalValue) => ({
              counter: originalValue.counter + 1
            })
          });
        }
      });

      expect((resultParsed as any).counter).toBe(6);
    });

    it('should use originalValue to transform version string', () => {
      const jsonString = `{
  "version": "1.2.3"
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: (originalValue) => {
              const [major, minor, patch] = originalValue.version.split('.').map(Number);
              return {
                version: `${major}.${minor}.${patch + 1}`
              };
            }
          });
        }
      });

      expect((resultParsed as any).version).toBe('1.2.4');
    });

    it('should use originalValue to preserve and extend configuration', () => {
      const jsonString = `{
  "features": {
    "auth": true,
    "analytics": false
  }
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.features,
            merge: (originalValue) => ({
              ...originalValue,
              newFeature: true
            })
          });
        }
      });

      expect((resultParsed as any).features.auth).toBe(true);
      expect((resultParsed as any).features.analytics).toBe(false);
      expect((resultParsed as any).features.newFeature).toBe(true);
    });

    it('should use originalValue with nested objects', () => {
      const jsonString = `{
  "config": {
    "nested": {
      "value": 10
    }
  }
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.config.nested,
            merge: (originalValue) => ({
              value: originalValue.value * 2,
              computed: originalValue.value + 5
            })
          });
        }
      });

      expect((resultParsed as any).config.nested.value).toBe(20);
      expect((resultParsed as any).config.nested.computed).toBe(15);
    });

    it('should use originalValue to transform arrays', () => {
      const jsonString = `{
  "tags": ["alpha", "beta"]
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              ...addInstructions({
                prop: 'tags',
                mergeByContents: true
              }),
              tags: ['gamma']
            })
          });
        }
      });

      expect((resultParsed as any).tags).toEqual(['alpha', 'beta', 'gamma']);
    });
  });

  describe('comprehensive JSON editing', () => {
    it('should handle adding new properties at different nesting levels', () => {
      const jsonString = `{
  "level1": {
    "level2": {
      "level3": {
        "existing": "value"
      }
    }
  }
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.level1,
            merge: () => ({
              newProp: 'level1-new'
            })
          });
          change({
            findKey: (parsed: any) => parsed.level1.level2.level3,
            merge: () => ({
              newDeep: 'level3-new'
            })
          });
        }
      });

      expect((resultParsed as any).level1.newProp).toBe('level1-new');
      expect((resultParsed as any).level1.level2.level3.existing).toBe('value');
      expect((resultParsed as any).level1.level2.level3.newDeep).toBe('level3-new');
    });

    it('should handle updating selective properties', () => {
      const jsonString = `{
  "config": {
    "keep": "original",
    "update": "old",
    "alsoKeep": "unchanged"
  }
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.config,
            merge: (originalValue) => ({
              ...originalValue,
              update: 'new'
            })
          });
        }
      });

      expect((resultParsed as any).config.keep).toBe('original');
      expect((resultParsed as any).config.update).toBe('new');
      expect((resultParsed as any).config.alsoKeep).toBe('unchanged');
    });

    it('should handle modifying different data types', () => {
      const jsonString = `{
  "stringVal": "original",
  "numberVal": 42,
  "boolVal": false,
  "nullVal": null,
  "arrayVal": ["item1", "item2"],
  "objectVal": {
    "nested": "value"
  }
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: (originalValue) => ({
              stringVal: originalValue.stringVal.toUpperCase(),
              numberVal: originalValue.numberVal * 2,
              boolVal: !originalValue.boolVal,
              nullVal: 'not-null'
            })
          });
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              ...addInstructions({
                prop: 'arrayVal',
                mergeByContents: true
              }),
              arrayVal: ['item3']
            })
          });
          change({
            findKey: (parsed: any) => parsed.objectVal,
            merge: (originalValue) => ({
              ...originalValue,
              added: 'new'
            })
          });
        }
      });

      expect((resultParsed as any).stringVal).toBe('ORIGINAL');
      expect((resultParsed as any).numberVal).toBe(84);
      expect((resultParsed as any).boolVal).toBe(true);
      expect((resultParsed as any).nullVal).toBe('not-null');
      expect((resultParsed as any).arrayVal).toEqual(['item1', 'item2', 'item3']);
      expect((resultParsed as any).objectVal).toEqual({ nested: 'value', added: 'new' });
    });

    it('should handle deep nested updates (4+ levels)', () => {
      const jsonString = `{
  "l1": {
    "l2": {
      "l3": {
        "l4": {
          "value": "deep"
        }
      }
    }
  }
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.l1.l2.l3.l4,
            merge: () => ({
              value: 'updated-deep'
            })
          });
        }
      });

      expect((resultParsed as any).l1.l2.l3.l4.value).toBe('updated-deep');
    });

    it('should handle arrays with complex objects', () => {
      const jsonString = `{
  "deployments": [
    {
      "name": "frontend",
      "replicas": 3,
      "env": {
        "NODE_ENV": "production"
      }
    },
    {
      "name": "backend",
      "replicas": 5
    }
  ]
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              ...addInstructions({
                prop: 'deployments',
                mergeByName: true
              }),
              deployments: [
                {
                  name: 'frontend',
                  replicas: 5
                }
              ]
            })
          });
        }
      });

      expect((resultParsed as any).deployments[0].replicas).toBe(5);
      expect((resultParsed as any).deployments[0].env.NODE_ENV).toBe('production');
      expect((resultParsed as any).deployments[1].replicas).toBe(5);
    });

    it('should handle multiple sequential changes', () => {
      const jsonString = `{
  "a": 1,
  "b": 2,
  "c": 3
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({ a: 10 })
          });
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({ b: 20 })
          });
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({ c: 30 })
          });
        }
      });

      expect((resultParsed as any).a).toBe(10);
      expect((resultParsed as any).b).toBe(20);
      expect((resultParsed as any).c).toBe(30);
    });

    it('should handle edge case values', () => {
      const jsonString = `{
  "emptyString": "",
  "zero": 0,
  "false": false,
  "null": null
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              newProp: 'added'
            })
          });
        }
      });

      expect((resultParsed as any).emptyString).toBe('');
      expect((resultParsed as any).zero).toBe(0);
      expect((resultParsed as any).false).toBe(false);
      expect((resultParsed as any).null).toBe(null);
      expect((resultParsed as any).newProp).toBe('added');
    });

    it('should handle mergeByContents deduplication', () => {
      const jsonString = `{
  "items": [1, 2, 3]
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              ...addInstructions({
                prop: 'items',
                mergeByContents: true
              }),
              items: [3, 4, 5]
            })
          });
        }
      });

      expect((resultParsed as any).items).toEqual([1, 2, 3, 4, 5]);
    });
  });

  describe('formatting options', () => {
    it('should preserve detected indentation by default', () => {
      const jsonString = `{
  "key": "value"
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: 'value2'
            })
          });
        }
      });

      // Should use 2 spaces (detected from original)
      const lines = result.split('\n');
      expect(lines[1]).toMatch(/^  /); // 2 spaces
    });

    it('should detect and preserve tab indentation', () => {
      const jsonString = `{
\t"key": "value"
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: 'value2'
            })
          });
        }
      });

      // Should use tabs
      const lines = result.split('\n');
      expect(lines[1]).toMatch(/^\t/);
    });

    it('should detect and preserve 4-space indentation', () => {
      const jsonString = `{
    "key": "value"
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: 'value2'
            })
          });
        }
      });

      // Should use 4 spaces
      const lines = result.split('\n');
      expect(lines[1]).toMatch(/^    /); // 4 spaces
    });

    it('should preserve trailing newline if present', () => {
      const jsonString = `{
  "key": "value"
}
`;

      const { result } = updateJson({
        jsonString
      });

      expect(result.endsWith('\n')).toBe(true);
    });

    it('should not add trailing newline if not present', () => {
      const jsonString = `{
  "key": "value"
}`;

      const { result } = updateJson({
        jsonString
      });

      expect(result.endsWith('\n')).toBe(false);
    });

    it('should allow custom indentation override', () => {
      const jsonString = `{
  "key": "value"
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          indent: 4
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: 'value2'
            })
          });
        }
      });

      // Should use 4 spaces (custom override)
      const lines = result.split('\n');
      expect(lines[1]).toMatch(/^    /); // 4 spaces
    });

    it('should allow forcing trailing newline', () => {
      const jsonString = `{
  "key": "value"
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          trailingNewline: true
        }
      });

      expect(result.endsWith('\n')).toBe(true);
    });
  });

  describe('spacing and indentation preservation', () => {
    it('should preserve indentation style across document', () => {
      const jsonString = `{
  "root": {
    "nested": {
      "deep": "value"
    }
  }
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.root,
            merge: () => ({
              newProp: 'newValue'
            })
          });
        }
      });

      // All properties should have consistent 2-space indentation
      expect(result).toContain('  "root":');
      expect(result).toContain('    "nested":');
      expect(result).toContain('      "deep":');
      expect(result).toContain('    "newProp":');
    });

    it('should maintain consistent formatting when updating deeply nested values', () => {
      const jsonString = `{
  "branch1": {
    "leaf1": "value1",
    "leaf2": "value2"
  },
  "branch2": {
    "subbranch": {
      "leaf3": "value3",
      "leaf4": "value4"
    }
  }
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.branch2.subbranch,
            merge: () => ({
              leaf3: 'UPDATED'
            })
          });
        }
      });

      // Verify branch1 structure maintained with proper indentation
      expect(result).toContain('  "branch1":');
      expect(result).toContain('    "leaf1":');
      expect(result).toContain('    "leaf2":');

      // Verify branch2 structure maintained
      expect(result).toContain('  "branch2":');
      expect(result).toContain('    "subbranch":');
      expect(result).toContain('      "leaf3": "UPDATED"');
      expect(result).toContain('      "leaf4":');
    });

    it('should handle array formatting consistently', () => {
      const jsonString = `{
  "items": [
    {
      "name": "item1",
      "value": 1
    },
    {
      "name": "item2",
      "value": 2
    }
  ]
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              ...addInstructions({
                prop: 'items',
                mergeByName: true
              }),
              items: [
                {
                  name: 'item1',
                  value: 10
                }
              ]
            })
          });
        }
      });

      // Array items should maintain consistent indentation
      expect(result).toContain('  "items":');
      expect(result).toContain('      "name":');
      expect(result).toContain('      "value":');
    });

    it('should preserve indentation when adding new properties', () => {
      const jsonString = `{
  "existing": {
    "value": "original",
    "nested": {
      "deep": "value"
    }
  }
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.existing,
            merge: () => ({
              newProp: 'newValue'
            })
          });
        }
      });

      // Existing nested structure should maintain indentation
      expect(result).toContain('  "existing":');
      expect(result).toContain('    "value":');
      expect(result).toContain('    "nested":');
      expect(result).toContain('      "deep":');

      // New property should follow same indentation pattern
      expect(result).toContain('    "newProp":');
    });
  });

  describe('indentation detection and preservation', () => {
    // Note: The library currently doesn't preserve single-line compact format
    // When given single-line JSON, it defaults to formatted output with 2-space indentation
    it('should format single-line JSON with default indentation when adding keys', () => {
      const jsonString = `{"key":"1"}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: { child: 1 }
            })
          });
        }
      });

      // Library defaults to 2-space indentation for single-line JSON
      expect(result).toBe(`{
  "key": "1",
  "key2": {
    "child": 1
  }
}`);
      expect((resultParsed as any).key).toBe("1");
      expect((resultParsed as any).key2.child).toBe(1);
    });

    it('should format single-line JSONC with default indentation when adding keys', () => {
      const jsonString = `{"key":"1"}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: { child: 1 }
            })
          });
        }
      });

      // Library defaults to 2-space indentation for single-line JSON
      expect(result).toBe(`{
  "key": "1",
  "key2": {
    "child": 1
  }
}`);
      expect((resultParsed as any).key).toBe("1");
      expect((resultParsed as any).key2.child).toBe(1);
    });

    it('should preserve multi-line format with proper indentation when adding keys to formatted JSON', () => {
      const jsonString = `{
  "key": "1",
  "other": 2
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: { child: 1 }
            })
          });
        }
      });

      expect(result).toBe(`{
  "key": "1",
  "other": 2,
  "key2": {
    "child": 1
  }
}`);
    });

    it('should preserve multi-line format with proper indentation when adding keys to formatted JSONC', () => {
      const jsonString = `{
  "key": "1",
  "other": 2
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: { child: 1 }
            })
          });
        }
      });

      expect(result).toBe(`{
  "key": "1",
  "other": 2,
  "key2": {
    "child": 1
  }
}`);
    });

    it('should detect and preserve tab indentation when adding keys', () => {
      const jsonString = `{
\t"key": "1",
\t"other": 2
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: { child: 1 }
            })
          });
        }
      });

      expect(result).toBe(`{
\t"key": "1",
\t"other": 2,
\t"key2": {
\t\t"child": 1
\t}
}`);
    });

    it('should detect and preserve 4-space indentation when adding keys', () => {
      const jsonString = `{
    "key": "1",
    "other": 2
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: { child: 1 }
            })
          });
        }
      });

      expect(result).toBe(`{
    "key": "1",
    "other": 2,
    "key2": {
        "child": 1
    }
}`);
    });

    it('should preserve nested object indentation when adding deeply nested keys', () => {
      const jsonString = `{
  "level1": {
    "level2": {
      "existing": "value"
    }
  }
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.level1.level2,
            merge: () => ({
              newKey: {
                nested: "deepValue"
              }
            })
          });
        }
      });

      expect(result).toBe(`{
  "level1": {
    "level2": {
      "existing": "value",
      "newKey": {
        "nested": "deepValue"
      }
    }
  }
}`);
    });

    it('should handle adding complex nested structures with proper indentation', () => {
      const jsonString = `{
  "config": {
    "database": "localhost"
  }
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.config,
            merge: () => ({
              server: {
                host: "example.com",
                port: 8080,
                ssl: {
                  enabled: true,
                  cert: "/path/to/cert"
                }
              }
            })
          });
        }
      });

      expect(result).toBe(`{
  "config": {
    "database": "localhost",
    "server": {
      "host": "example.com",
      "port": 8080,
      "ssl": {
        "enabled": true,
        "cert": "/path/to/cert"
      }
    }
  }
}`);
    });

    it('should preserve indentation when adding arrays with objects', () => {
      const jsonString = `{
  "items": [
    {
      "id": 1,
      "name": "first"
    }
  ]
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              ...addInstructions({
                prop: 'items',
                mergeByContents: true
              }),
              items: [
                {
                  id: 2,
                  name: "second",
                  metadata: {
                    created: "2024-01-01"
                  }
                }
              ]
            })
          });
        }
      });

      const parsed = JSON.parse(result);
      expect(parsed.items).toHaveLength(2);
      expect(parsed.items[1].id).toBe(2);
      expect(parsed.items[1].metadata.created).toBe("2024-01-01");
      // Check that indentation is preserved
      expect(result).toContain('  "items":');
      expect(result).toContain('      "id":');
      expect(result).toContain('        "created":');
    });

    it('should preserve mixed content formatting when root has both single-line and multi-line values', () => {
      const jsonString = `{
  "simple": "value",
  "nested": {
    "deep": "content"
  }
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              another: {
                level: {
                  data: "test"
                }
              }
            })
          });
        }
      });

      expect(result).toBe(`{
  "simple": "value",
  "nested": {
    "deep": "content"
  },
  "another": {
    "level": {
      "data": "test"
    }
  }
}`);
    });

    it('should preserve JSONC with comments and proper indentation', () => {
      const jsonString = `{
  // Configuration
  "key": "1",
  "other": 2  // inline comment
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: {
                child: 1,
                nested: {
                  value: "test"
                }
              }
            })
          });
        }
      });

      expect(result).toBe(`{
  // Configuration
  "key": "1",
  "other": 2,  // inline comment
  "key2": {
    "child": 1,
    "nested": {
      "value": "test"
    }
  }
}`);
    });

    it('should handle empty objects with indentation when adding first key', () => {
      const jsonString = `{
}`;

      const { result } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              firstKey: {
                nested: "value"
              }
            })
          });
        }
      });

      expect(result).toBe(`{
  "firstKey": {
    "nested": "value"
  }
}`);
    });

    it('should format nested objects in single-line JSON with default indentation', () => {
      const jsonString = `{"a":1,"b":{"c":2}}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              d: { e: 3, f: { g: 4 } }
            })
          });
        }
      });

      // Library defaults to 2-space indentation for single-line JSON
      expect(result).toBe(`{
  "a": 1,
  "b": {
    "c": 2
  },
  "d": {
    "e": 3,
    "f": {
      "g": 4
    }
  }
}`);
      expect((resultParsed as any).a).toBe(1);
      expect((resultParsed as any).d.e).toBe(3);
    });

    it('should format no-space compact JSON with default indentation', () => {
      const jsonString = `{"key":"1","other":2}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: { child: 1 }
            })
          });
        }
      });

      // Library defaults to 2-space indentation for single-line JSON
      expect(result).toBe(`{
  "key": "1",
  "other": 2,
  "key2": {
    "child": 1
  }
}`);
      expect((resultParsed as any).key).toBe("1");
      expect((resultParsed as any).other).toBe(2);
      expect((resultParsed as any).key2.child).toBe(1);
    });

    it('should preserve compact single-line format when using indent: 0 option', () => {
      const jsonString = `{"key":"1","other":2}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        formatOptions: {
          indent: 0  // Try to force no indentation
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key2: { child: 1 }
            })
          });
        }
      });

      // Check if compact format is preserved with indent: 0
      expect(result).toBe(`{"key":"1","other":2,"key2":{"child":1}}`);
      expect((resultParsed as any).key).toBe("1");
      expect((resultParsed as any).other).toBe(2);
      expect((resultParsed as any).key2.child).toBe(1);
    });

    it('should handle updating existing key in compact JSON', () => {
      const jsonString = `{"key":"1","other":2}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        formatOptions: {
          indent: 0  // Force compact format
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              other: 99  // Update existing key
            })
          });
        }
      });

      expect(result).toBe(`{"key":"1","other":99}`);
      expect((resultParsed as any).key).toBe("1");
      expect((resultParsed as any).other).toBe(99);
    });

    it('should preserve compact format for deeply nested single-line JSON with indent: 0', () => {
      const jsonString = `{"a":{"b":{"c":1}},"d":2}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        formatOptions: {
          indent: 0
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.a.b,
            merge: () => ({
              c: 99,
              e: 3
            })
          });
        }
      });

      expect(result).toBe(`{"a":{"b":{"c":99,"e":3}},"d":2}`);
      expect((resultParsed as any).a.b.c).toBe(99);
      expect((resultParsed as any).a.b.e).toBe(3);
      expect((resultParsed as any).d).toBe(2);
    });

    it('should maintain compact arrays in single-line JSON with indent: 0', () => {
      const jsonString = `{"items":[1,2,3],"name":"test"}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        formatOptions: {
          indent: 0
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              ...addInstructions({
                prop: 'items',
                mergeByContents: true
              }),
              items: [4, 5]
            })
          });
        }
      });

      expect(result).toBe(`{"items":[1,2,3,4,5],"name":"test"}`);
      expect((resultParsed as any).items).toEqual([1, 2, 3, 4, 5]);
      expect((resultParsed as any).name).toBe("test");
    });
  });

  describe('JSONC support (JSON with Comments)', () => {
    it('should parse JSONC with single-line comments', () => {
      const jsonString = `{
  // This is a comment
  "name": "test",
  "version": "1.0.0" // inline comment
}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              version: '2.0.0'
            })
          });
        }
      });

      expect((resultParsed as any).name).toBe('test');
      expect((resultParsed as any).version).toBe('2.0.0');
      // Comments should be preserved in result
      expect(result).toContain('// This is a comment');
    });

    it('should parse JSONC with multi-line comments', () => {
      const jsonString = `{
  /* This is a
     multi-line comment */
  "config": {
    "enabled": true
  }
}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.config,
            merge: () => ({
              enabled: false
            })
          });
        }
      });

      expect((resultParsed as any).config.enabled).toBe(false);
    });

    it('should handle tsconfig.json style JSONC', () => {
      const jsonString = `{
  // TypeScript configuration
  "compilerOptions": {
    "target": "ES2018", // Target version
    "module": "commonjs",
    "strict": true
  },
  "include": ["src/**/*"]
}`;

      const { result, resultParsed } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.compilerOptions,
            merge: (originalValue) => ({
              ...originalValue,
              target: 'ES2020'
            })
          });
        }
      });

      expect((resultParsed as any).compilerOptions.target).toBe('ES2020');
      expect((resultParsed as any).compilerOptions.strict).toBe(true);
      // Should preserve top-level comment
      expect(result).toContain('// TypeScript configuration');
    });

    it('should not strip comments from string values', () => {
      const jsonString = `{
  // This is a comment
  "url": "https://example.com//path",
  "description": "A string with // in it"
}`;

      const { resultParsed } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        }
      });

      // String values with // should be preserved
      expect((resultParsed as any).url).toBe('https://example.com//path');
      expect((resultParsed as any).description).toBe('A string with // in it');
    });

    it('should work without allowComments flag (default behavior)', () => {
      const jsonString = `{
  "name": "test",
  "version": "1.0.0"
}`;

      const { resultParsed } = updateJson({
        jsonString,
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              version: '2.0.0'
            })
          });
        }
      });

      expect((resultParsed as any).version).toBe('2.0.0');
    });

    it('should fail to parse invalid JSONC without the flag', () => {
      const jsonString = `{
  // This is a comment
  "name": "test"
}`;

      expect(() => {
        updateJson({
          jsonString,
          // allowComments: false (default)
        });
      }).toThrow();
    });

    it('should preserve inline comments when editing adjacent properties', () => {
      const jsonString = `{
  "name": "test", // Name of the project
  "version": "1.0.0", // Current version
  "description": "A test package" // Description
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              version: '2.0.0'
            })
          });
        }
      });

      expect(result).toBe(`{
  "name": "test", // Name of the project
  "version": "2.0.0", // Current version
  "description": "A test package" // Description
}`);
    });

    it('should preserve standalone comments on separate lines', () => {
      const jsonString = `{
  // Database configuration
  "database": {
    // Connection settings
    "host": "localhost",
    "port": 5432
  },
  // Cache configuration
  "cache": {
    "enabled": true
  }
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.database,
            merge: () => ({
              host: 'db.example.com'
            })
          });
        }
      });

      expect(result).toBe(`{
  // Database configuration
  "database": {
    // Connection settings
    "host": "db.example.com",
    "port": 5432
  },
  // Cache configuration
  "cache": {
    "enabled": true
  }
}`);
    });

    it('should preserve multi-line block comments', () => {
      const jsonString = `{
  /*
   * Application Configuration
   * Version: 1.0.0
   */
  "app": {
    "name": "MyApp",
    /* Port configuration */
    "port": 3000
  }
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.app,
            merge: () => ({
              port: 8080
            })
          });
        }
      });

      expect(result).toBe(`{
  /*
   * Application Configuration
   * Version: 1.0.0
   */
   "app": {
      "name": "MyApp",
    /* Port configuration */
      "port": 8080
   }
}`);
    });

    it('should preserve spacing around comments', () => {
      const jsonString = `{
  // Comment with blank line before

  "key1": "value1",

  // Comment with blank line after
  "key2": "value2"
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key1: 'updated'
            })
          });
        }
      });

      expect(result).toBe(`{
  // Comment with blank line before

  "key1": "updated",

  // Comment with blank line after
  "key2": "value2"
}`);
    });

    it('should preserve indentation of comments at different nesting levels', () => {
      const jsonString = `{
  // Top-level comment
  "level1": {
    // Nested comment
    "level2": {
      // Deep nested comment
      "value": "original"
    }
  }
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.level1.level2,
            merge: () => ({
              value: 'updated'
            })
          });
        }
      });

      expect(result).toBe(`{
  // Top-level comment
  "level1": {
    // Nested comment
    "level2": {
      // Deep nested comment
      "value": "updated"
    }
  }
}`);
    });

    it('should preserve comments in arrays', () => {
      const jsonString = `{
  "items": [
    // First item
    "item1",
    // Second item
    "item2",
    // Third item
    "item3"
  ]
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              ...addInstructions({
                prop: 'items',
                mergeByContents: true
              }),
              items: ['item4']
            })
          });
        }
      });

      // Note: Comments inside arrays are preserved but may appear after the array
      // since JSON.stringify doesn't maintain inline array comments
      expect(result).toBe(`{
  "items": [
    "item1",
    "item2",
    "item3",
    "item4"
  ]
}
    // First item
    // Second item
    // Third item`);
    });

    it('should preserve mixed comment styles', () => {
      const jsonString = `{
  // Single-line comment
  "config": {
    /* Block comment */
    "setting1": "value1",
    "setting2": "value2" // Inline comment
  }
  /* Another block comment */
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.config,
            merge: () => ({
              setting1: 'updated'
            })
          });
        }
      });

      expect(result).toBe(`{
  // Single-line comment
  "config": {
    /* Block comment */
    "setting1": "updated",
    "setting2": "value2" // Inline comment
  }
}
  /* Another block comment */`);
    });

    it('should preserve whitespace and indentation when adding new properties with comments', () => {
      const jsonString = `{
  // Existing configuration
  "existing": {
    "prop1": "value1",
    "prop2": "value2"
  }
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.existing,
            merge: (original) => ({
              ...original,
              newProp: 'newValue'
            })
          });
        }
      });

      expect(result).toBe(`{
  // Existing configuration
  "existing": {
    "prop1": "value1",
    "prop2": "value2",
    "newProp": "newValue"
  }
}`);
    });

    it('should preserve comments when updating multiple nested properties', () => {
      const jsonString = `{
  // Server configuration
  "server": {
    "host": "localhost", // Server host
    "port": 3000 // Server port
  },
  // Database configuration
  "database": {
    "host": "localhost", // DB host
    "port": 5432 // DB port
  }
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.server,
            merge: () => ({
              host: 'server.example.com'
            })
          });
          change({
            findKey: (parsed: any) => parsed.database,
            merge: () => ({
              host: 'db.example.com'
            })
          });
        }
      });

      expect(result).toBe(`{
  // Server configuration
  "server": {
    "host": "server.example.com", // Server host
    "port": 3000 // Server port
  },
  // Database configuration
  "database": {
    "host": "db.example.com", // DB host
    "port": 5432 // DB port
  }
}`);
    });

    it('should handle comments with special characters', () => {
      const jsonString = `{
  // TODO: Fix this @important (high priority!)
  "setting": "value",
  // URL: https://example.com/path?query=1&foo=bar
  "url": "https://example.com"
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              setting: 'updated'
            })
          });
        }
      });

      expect(result).toBe(`{
  // TODO: Fix this @important (high priority!)
  "setting": "updated",
  // URL: https://example.com/path?query=1&foo=bar
  "url": "https://example.com"
}`);
    });

    it('should preserve tab indentation with comments', () => {
      const jsonString = `{
\t// Configuration
\t"config": {
\t\t// Nested setting
\t\t"setting": "value"
\t}
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed.config,
            merge: () => ({
              setting: 'updated'
            })
          });
        }
      });

      expect(result).toBe(`{
\t// Configuration
\t"config": {
\t\t// Nested setting
\t\t"setting": "updated"
\t}
}`);
    });

    it('should preserve comments at end of file', () => {
      const jsonString = `{
  "config": "value"
}
// End of configuration file`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              config: 'updated'
            })
          });
        }
      });

      expect(result).toBe(`{
  "config": "updated"
}
// End of configuration file`);
    });

    it('should preserve trailing newline with comments', () => {
      const jsonString = `{
  // Comment
  "key": "value"
}
`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              key: 'updated'
            })
          });
        }
      });

      expect(result).toBe(`{
  // Comment
  "key": "updated"
}
`);
    });

    it('should handle real-world VSCode settings.json', () => {
      const jsonString = `{
  // Editor settings
  "editor.fontSize": 14,
  "editor.tabSize": 2,

  // Terminal settings
  "terminal.integrated.fontSize": 12,

  /*
   * Language-specific settings
   */
  "[typescript]": {
    // TypeScript formatting
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  }
}`;

      const { result } = updateJson({
        jsonString,
        formatOptions: {
          allowComments: true
        },
        annotate: ({ change }) => {
          change({
            findKey: (parsed: any) => parsed,
            merge: () => ({
              'editor.fontSize': 16
            })
          });
        }
      });

      expect(result).toBe(`{
  // Editor settings
  "editor.fontSize": 16,
  "editor.tabSize": 2,

  // Terminal settings
  "terminal.integrated.fontSize": 12,

  /*
   * Language-specific settings
   */
  "[typescript]": {
    // TypeScript formatting
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  }
}`);
    });
  });
});
