/**
 * Comprehensive examples of using focused-json-updater
 *
 * This file demonstrates real-world usage patterns for manipulating JSON configuration files
 * in a DevOps/SRE context.
 */

import { updateJson, addInstructions } from './src/index';

// Example 1: Update package.json dependencies
const example1_UpdatePackageDependencies = () => {
  const packageJson = `{
  "name": "my-service",
  "version": "1.0.0",
  "dependencies": {
    "express": "^4.18.0",
    "lodash": "^4.17.21"
  },
  "devDependencies": {
    "typescript": "^5.0.0"
  }
}`;

  interface PackageJson {
    name: string;
    version: string;
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  }

  const { result } = updateJson<PackageJson>({
    jsonString: packageJson,
    annotate: ({ change }) => {
      // Update dependencies
      change({
        findKey: (parsed) => parsed.dependencies,
        merge: (originalValue) => ({
          ...originalValue,
          express: '^4.19.0',  // Patch update
          axios: '^1.6.0'      // Add new dependency
        })
      });
    }
  });

  console.log('Updated package.json:', result);
};

// Example 2: Increment version (semantic versioning)
const example2_BumpVersion = () => {
  const configJson = `{
  "version": "1.2.3",
  "buildNumber": 42
}`;

  const { result } = updateJson({
    jsonString: configJson,
    annotate: ({ change }) => {
      // Increment patch version
      change({
        findKey: (parsed: any) => parsed,
        merge: (originalValue) => {
          const [major, minor, patch] = originalValue.version.split('.').map(Number);
          return {
            version: `${major}.${minor}.${patch + 1}`,
            buildNumber: originalValue.buildNumber + 1
          };
        }
      });
    }
  });

  console.log('Bumped version:', result);
};

// Example 3: Update Kubernetes JSON manifests (rare but possible)
const example3_UpdateK8sManifest = () => {
  const deploymentJson = `{
  "apiVersion": "apps/v1",
  "kind": "Deployment",
  "metadata": {
    "name": "nginx-deployment"
  },
  "spec": {
    "replicas": 3,
    "template": {
      "spec": {
        "containers": [
          {
            "name": "nginx",
            "image": "nginx:1.14.2",
            "ports": [
              {
                "containerPort": 80
              }
            ]
          }
        ]
      }
    }
  }
}`;

  interface K8sDeployment {
    apiVersion: string;
    kind: string;
    metadata: {
      name: string;
    };
    spec: {
      replicas: number;
      template: {
        spec: {
          containers: Array<{
            name: string;
            image: string;
            ports?: Array<{ containerPort: number }>;
          }>;
        };
      };
    };
  }

  const { result } = updateJson<K8sDeployment>({
    jsonString: deploymentJson,
    annotate: ({ change }) => {
      // Scale up replicas
      change({
        findKey: (parsed) => parsed.spec,
        merge: (originalValue) => ({
          replicas: originalValue.replicas + 2
        })
      });

      // Update container image using mergeByName
      change({
        findKey: (parsed) => parsed.spec.template.spec,
        merge: () => ({
          ...addInstructions({
            prop: 'containers',
            mergeByName: true
          }),
          containers: [
            {
              name: 'nginx',
              image: 'nginx:1.25.0'  // Update to newer version
            }
          ]
        })
      });
    }
  });

  console.log('Updated deployment:', result);
};

// Example 4: Update Terraform JSON configuration
const example4_UpdateTerraformJson = () => {
  const terraformJson = `{
  "terraform": {
    "required_version": ">= 1.0.0",
    "required_providers": {
      "aws": {
        "source": "hashicorp/aws",
        "version": "~> 5.0"
      }
    }
  },
  "provider": {
    "aws": {
      "region": "us-east-1"
    }
  },
  "resource": {
    "aws_instance": {
      "web": {
        "ami": "ami-0c55b159cbfafe1f0",
        "instance_type": "t2.micro",
        "tags": {
          "Name": "WebServer",
          "Environment": "dev"
        }
      }
    }
  }
}`;

  const { result } = updateJson({
    jsonString: terraformJson,
    annotate: ({ change }) => {
      // Update provider region
      change({
        findKey: (parsed: any) => parsed.provider.aws,
        merge: () => ({
          region: 'us-west-2'
        })
      });

      // Update instance type and tags
      change({
        findKey: (parsed: any) => parsed.resource.aws_instance.web,
        merge: (originalValue) => ({
          instance_type: 't3.small',  // Upgrade instance
          tags: {
            ...originalValue.tags,
            Environment: 'production',
            ManagedBy: 'terraform'
          }
        })
      });
    }
  });

  console.log('Updated terraform.json:', result);
};

// Example 5: Update Docker Compose JSON (alternative format)
const example5_UpdateDockerComposeJson = () => {
  const dockerComposeJson = `{
  "version": "3.8",
  "services": {
    "web": {
      "image": "nginx:alpine",
      "ports": ["80:80"],
      "environment": {
        "NODE_ENV": "development"
      }
    },
    "db": {
      "image": "postgres:14",
      "environment": {
        "POSTGRES_PASSWORD": "secret"
      }
    }
  }
}`;

  const { result } = updateJson({
    jsonString: dockerComposeJson,
    annotate: ({ change }) => {
      // Update web service
      change({
        findKey: (parsed: any) => parsed.services.web,
        merge: (originalValue) => ({
          ...originalValue,
          image: 'nginx:1.25-alpine',
          environment: {
            ...originalValue.environment,
            NODE_ENV: 'production'
          }
        })
      });

      // Add new service
      change({
        findKey: (parsed: any) => parsed.services,
        merge: (originalValue) => ({
          ...originalValue,
          redis: {
            image: 'redis:7-alpine',
            ports: ['6379:6379']
          }
        })
      });
    }
  });

  console.log('Updated docker-compose.json:', result);
};

// Example 6: Update CI/CD configuration (GitHub Actions, GitLab CI JSON format)
const example6_UpdateCIConfig = () => {
  const ciConfigJson = `{
  "name": "CI Pipeline",
  "on": ["push", "pull_request"],
  "jobs": {
    "build": {
      "runs-on": "ubuntu-latest",
      "steps": [
        {
          "name": "Checkout",
          "uses": "actions/checkout@v3"
        },
        {
          "name": "Build",
          "run": "npm run build"
        }
      ]
    },
    "test": {
      "runs-on": "ubuntu-latest",
      "steps": [
        {
          "name": "Test",
          "run": "npm test"
        }
      ]
    }
  }
}`;

  const { result } = updateJson({
    jsonString: ciConfigJson,
    annotate: ({ change }) => {
      // Add deployment job
      change({
        findKey: (parsed: any) => parsed.jobs,
        merge: (originalValue) => ({
          ...originalValue,
          deploy: {
            'runs-on': 'ubuntu-latest',
            needs: ['build', 'test'],
            steps: [
              {
                name: 'Deploy to production',
                run: 'npm run deploy'
              }
            ]
          }
        })
      });

      // Update checkout action version
      change({
        findKey: (parsed: any) => parsed.jobs.build,
        merge: (originalValue) => ({
          ...originalValue,
          steps: originalValue.steps.map((step: any) =>
            step.uses?.startsWith('actions/checkout')
              ? { ...step, uses: 'actions/checkout@v4' }
              : step
          )
        })
      });
    }
  });

  console.log('Updated CI config:', result);
};

// Example 7: Feature flags configuration
const example7_UpdateFeatureFlags = () => {
  const featureFlagsJson = `{
  "features": {
    "newUI": {
      "enabled": false,
      "rollout": 0
    },
    "betaFeatures": {
      "enabled": true,
      "rollout": 50,
      "allowedUsers": ["user1", "user2"]
    }
  }
}`;

  const { result } = updateJson({
    jsonString: featureFlagsJson,
    annotate: ({ change }) => {
      // Enable feature and increase rollout
      change({
        findKey: (parsed: any) => parsed.features.newUI,
        merge: (originalValue) => ({
          enabled: true,
          rollout: 25
        })
      });

      // Add new users to beta
      change({
        findKey: (parsed: any) => parsed.features.betaFeatures,
        merge: (originalValue) => ({
          ...originalValue,
          ...addInstructions({
            prop: 'allowedUsers',
            mergeByContents: true
          }),
          allowedUsers: ['user3', 'user4']
        })
      });
    }
  });

  console.log('Updated feature flags:', result);
};

// Example 8: API configuration with custom formatting
const example8_ApiConfigWithFormatting = () => {
  const apiConfigJson = `{
\t"endpoints": {
\t\t"users": "/api/v1/users",
\t\t"posts": "/api/v1/posts"
\t},
\t"timeout": 5000,
\t"retries": 3
}
`;

  // This JSON uses tabs and has a trailing newline
  const { result } = updateJson({
    jsonString: apiConfigJson,
    annotate: ({ change }) => {
      // Add new endpoint
      change({
        findKey: (parsed: any) => parsed.endpoints,
        merge: (originalValue) => ({
          ...originalValue,
          comments: '/api/v2/comments'
        })
      });

      // Increase timeout
      change({
        findKey: (parsed: any) => parsed,
        merge: (originalValue) => ({
          timeout: originalValue.timeout + 5000
        })
      });
    }
  });

  // Result will preserve tab indentation and trailing newline
  console.log('Updated API config:', result);
};

// Run all examples
export const runAllExamples = () => {
  console.log('=== Example 1: Update Package Dependencies ===');
  example1_UpdatePackageDependencies();

  console.log('\n=== Example 2: Bump Version ===');
  example2_BumpVersion();

  console.log('\n=== Example 3: Update K8s Manifest ===');
  example3_UpdateK8sManifest();

  console.log('\n=== Example 4: Update Terraform JSON ===');
  example4_UpdateTerraformJson();

  console.log('\n=== Example 5: Update Docker Compose JSON ===');
  example5_UpdateDockerComposeJson();

  console.log('\n=== Example 6: Update CI Config ===');
  example6_UpdateCIConfig();

  console.log('\n=== Example 7: Update Feature Flags ===');
  example7_UpdateFeatureFlags();

  console.log('\n=== Example 8: API Config with Formatting ===');
  example8_ApiConfigWithFormatting();
};
