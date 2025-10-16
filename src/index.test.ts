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
});
