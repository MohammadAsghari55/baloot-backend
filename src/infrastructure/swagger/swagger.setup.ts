import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { Express } from "express";
import swaggerUi from "swagger-ui-express";
import SwaggerParser from "@apidevtools/swagger-parser";
import YAML from "yaml";
import { logger } from "../logger/winston.index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SWAGGER_DIR = __dirname;
const PATHS_DIR = path.join(SWAGGER_DIR, "paths");
const SCHEMAS_DIR = path.join(SWAGGER_DIR, "schemas");

interface OpenApiSpec {
  paths: Record<string, unknown>;
  components: {
    schemas: Record<string, unknown>;
    securitySchemes?: Record<string, unknown>;
  };
  [key: string]: unknown;
}

function loadYamlFiles(dir: string): Record<string, unknown> {
  const merged: Record<string, unknown> = {};

  if (!fs.existsSync(dir)) {
    return merged;
  }

  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".yaml"));

  for (const file of files) {
    const filePath = path.join(dir, file);
    const content = fs.readFileSync(filePath, "utf-8");
    const parsed = YAML.parse(content) as Record<string, unknown>;

    Object.assign(merged, parsed);
  }

  return merged;
}

function buildOpenApiSpec(): OpenApiSpec {
  const mainPath = path.join(SWAGGER_DIR, "openapi.yaml");
  const mainContent = fs.readFileSync(mainPath, "utf-8");
  const spec = YAML.parse(mainContent) as OpenApiSpec;

  const paths = loadYamlFiles(PATHS_DIR);
  spec.paths = { ...spec.paths, ...paths };

  const schemas = loadYamlFiles(SCHEMAS_DIR);
  spec.components.schemas = { ...spec.components.schemas, ...schemas };

  return spec;
}

export async function setupSwagger(app: Express): Promise<void> {
  try {
    const spec = buildOpenApiSpec();

    const bundled = await SwaggerParser.bundle(spec as never);

    app.use(
      "/api-docs",
      swaggerUi.serve,
      swaggerUi.setup(bundled, {
        customSiteTitle: "Baloot API Docs",
        swaggerOptions: {
          persistAuthorization: true,
          displayRequestDuration: true,
          filter: true,
          docExpansion: "none",
          defaultModelsExpandDepth: -1,
          tryItOutEnabled: true,
          deepLinking: true,
          requestSnippetsEnabled: true,
          withCredentials: true,
        },
      }),
    );

    logger.info("Swagger UI available at /api-docs");
  } catch (error) {
    logger.error("Failed to setup Swagger:", error);
  }
}
