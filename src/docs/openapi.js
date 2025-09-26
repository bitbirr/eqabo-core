/**
 * OpenAPI 3.0.0 Specification for eQabo Core API
 * This file contains the complete API documentation structure
 */

export const openApiSpec = {
  openapi: '3.0.0',
  info: {
    title: 'eQabo Core API',
    version: '1.0.0',
    description: `
      A comprehensive Node.js Express API built with ES Modules, featuring:
      - JWT Authentication & Authorization
      - Rate Limiting & Security Middleware
      - Database Integration with PostgreSQL
      - Comprehensive Logging with Pino & Winston
      - API Documentation with Swagger
      - Health Monitoring & Metrics
      - File Upload & Processing
      - Email Services
      - External API Integration
    `,
    contact: {
      name: 'eQabo Development Team',
      email: 'dev@eqabo.com',
      url: 'https://eqabo.com'
    },
    license: {
      name: 'MIT',
      url: 'https://opensource.org/licenses/MIT'
    },
    termsOfService: 'https://eqabo.com/terms'
  },
  servers: [
    {
      url: 'http://localhost:3000',
      description: 'Development server'
    },
    {
      url: 'https://api-staging.eqabo.com',
      description: 'Staging server'
    },
    {
      url: 'https://api.eqabo.com',
      description: 'Production server'
    }
  ],
  tags: [
    {
      name: 'General',
      description: 'General API endpoints'
    },
    {
      name: 'Health',
      description: 'Health check and monitoring endpoints'
    },
    {
      name: 'Authentication',
      description: 'User authentication and authorization'
    },
    {
      name: 'Users',
      description: 'User management operations'
    },
    {
      name: 'Files',
      description: 'File upload and management'
    },
    {
      name: 'Admin',
      description: 'Administrative operations'
    }
  ],
  paths: {
    '/api': {
      get: {
        summary: 'API Root',
        description: 'Get API information and available endpoints',
        tags: ['General'],
        responses: {
          '200': {
            description: 'API information retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiResponse'
                }
              }
            }
          }
        }
      }
    },
    '/api/status': {
      get: {
        summary: 'API Status',
        description: 'Get current API status and metrics',
        tags: ['General'],
        responses: {
          '200': {
            description: 'API status retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ApiResponse'
                }
              }
            }
          }
        }
      }
    }
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT token for user authentication'
      },
      apiKey: {
        type: 'apiKey',
        in: 'header',
        name: 'X-API-Key',
        description: 'API key for service-to-service authentication'
      },
      refreshToken: {
        type: 'apiKey',
        in: 'header',
        name: 'X-Refresh-Token',
        description: 'Refresh token for obtaining new access tokens'
      }
    },
    schemas: {
      ApiResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            description: 'Indicates if the request was successful'
          },
          message: {
            type: 'string',
            description: 'Human-readable message describing the result'
          },
          data: {
            type: 'object',
            description: 'Response data (can be any type)',
            nullable: true
          },
          statusCode: {
            type: 'integer',
            description: 'HTTP status code'
          },
          timestamp: {
            type: 'string',
            format: 'date-time',
            description: 'ISO timestamp of the response'
          }
        },
        required: ['success', 'message', 'statusCode', 'timestamp']
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: false
          },
          message: {
            type: 'string',
            description: 'Error message'
          },
          data: {
            type: 'object',
            description: 'Additional error details',
            nullable: true,
            properties: {
              errors: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    field: {
                      type: 'string'
                    },
                    message: {
                      type: 'string'
                    },
                    code: {
                      type: 'string'
                    }
                  }
                }
              },
              stack: {
                type: 'string',
                description: 'Error stack trace (development only)'
              }
            }
          },
          statusCode: {
            type: 'integer',
            description: 'HTTP status code'
          },
          timestamp: {
            type: 'string',
            format: 'date-time'
          }
        },
        required: ['success', 'message', 'statusCode', 'timestamp']
      },
      HealthResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: true
          },
          message: {
            type: 'string',
            example: 'Service is healthy'
          },
          data: {
            type: 'object',
            properties: {
              status: {
                type: 'string',
                example: 'OK'
              },
              timestamp: {
                type: 'string',
                format: 'date-time'
              },
              uptime: {
                type: 'number',
                description: 'Application uptime in seconds'
              },
              environment: {
                type: 'string',
                example: 'development'
              },
              version: {
                type: 'string',
                example: '1.0.0'
              },
              memory: {
                type: 'object',
                properties: {
                  used: {
                    type: 'number',
                    description: 'Used memory in MB'
                  },
                  total: {
                    type: 'number',
                    description: 'Total memory in MB'
                  },
                  external: {
                    type: 'number',
                    description: 'External memory in MB'
                  },
                  rss: {
                    type: 'number',
                    description: 'RSS memory in MB'
                  }
                }
              },
              cpu: {
                type: 'object',
                properties: {
                  usage: {
                    type: 'object'
                  },
                  platform: {
                    type: 'string'
                  },
                  arch: {
                    type: 'string'
                  }
                }
              }
            }
          },
          statusCode: {
            type: 'integer',
            example: 200
          },
          timestamp: {
            type: 'string',
            format: 'date-time'
          }
        }
      },
      DetailedHealthResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean'
          },
          message: {
            type: 'string'
          },
          data: {
            type: 'object',
            properties: {
              status: {
                type: 'string',
                enum: ['OK', 'WARNING', 'ERROR']
              },
              timestamp: {
                type: 'string',
                format: 'date-time'
              },
              uptime: {
                type: 'number'
              },
              environment: {
                type: 'string'
              },
              version: {
                type: 'string'
              },
              response_time: {
                type: 'number',
                description: 'Response time in milliseconds'
              },
              checks: {
                type: 'object',
                properties: {
                  database: {
                    type: 'object',
                    properties: {
                      status: {
                        type: 'string',
                        enum: ['OK', 'WARNING', 'ERROR']
                      },
                      responseTime: {
                        type: 'number'
                      },
                      message: {
                        type: 'string'
                      }
                    }
                  },
                  memory: {
                    type: 'object',
                    properties: {
                      status: {
                        type: 'string',
                        enum: ['OK', 'WARNING', 'ERROR']
                      },
                      usage: {
                        type: 'object',
                        properties: {
                          used: {
                            type: 'number'
                          },
                          total: {
                            type: 'number'
                          },
                          percentage: {
                            type: 'number'
                          }
                        }
                      },
                      message: {
                        type: 'string'
                      }
                    }
                  },
                  disk: {
                    type: 'object',
                    properties: {
                      status: {
                        type: 'string'
                      },
                      message: {
                        type: 'string'
                      }
                    }
                  },
                  external_services: {
                    type: 'object',
                    properties: {
                      status: {
                        type: 'string'
                      },
                      message: {
                        type: 'string'
                      }
                    }
                  }
                }
              }
            }
          },
          statusCode: {
            type: 'integer'
          },
          timestamp: {
            type: 'string',
            format: 'date-time'
          }
        }
      },
      User: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
            description: 'Unique user identifier'
          },
          email: {
            type: 'string',
            format: 'email',
            description: 'User email address'
          },
          username: {
            type: 'string',
            description: 'Unique username'
          },
          firstName: {
            type: 'string',
            description: 'User first name'
          },
          lastName: {
            type: 'string',
            description: 'User last name'
          },
          role: {
            type: 'string',
            enum: ['user', 'admin', 'moderator'],
            description: 'User role'
          },
          isActive: {
            type: 'boolean',
            description: 'Whether the user account is active'
          },
          isVerified: {
            type: 'boolean',
            description: 'Whether the user email is verified'
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          },
          updatedAt: {
            type: 'string',
            format: 'date-time'
          }
        },
        required: ['id', 'email', 'username', 'role', 'isActive', 'isVerified']
      },
      PaginationMeta: {
        type: 'object',
        properties: {
          page: {
            type: 'integer',
            minimum: 1,
            description: 'Current page number'
          },
          limit: {
            type: 'integer',
            minimum: 1,
            maximum: 100,
            description: 'Number of items per page'
          },
          total: {
            type: 'integer',
            minimum: 0,
            description: 'Total number of items'
          },
          totalPages: {
            type: 'integer',
            minimum: 0,
            description: 'Total number of pages'
          },
          hasNext: {
            type: 'boolean',
            description: 'Whether there is a next page'
          },
          hasPrev: {
            type: 'boolean',
            description: 'Whether there is a previous page'
          }
        },
        required: ['page', 'limit', 'total', 'totalPages', 'hasNext', 'hasPrev']
      },
      PaginatedResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean'
          },
          message: {
            type: 'string'
          },
          data: {
            type: 'object',
            properties: {
              items: {
                type: 'array',
                items: {
                  type: 'object'
                }
              },
              pagination: {
                $ref: '#/components/schemas/PaginationMeta'
              }
            }
          },
          statusCode: {
            type: 'integer'
          },
          timestamp: {
            type: 'string',
            format: 'date-time'
          }
        }
      }
    },
    responses: {
      BadRequest: {
        description: 'Bad request - invalid input',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      Unauthorized: {
        description: 'Unauthorized - authentication required',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      Forbidden: {
        description: 'Forbidden - insufficient permissions',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      NotFound: {
        description: 'Resource not found',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      Conflict: {
        description: 'Resource conflict',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      UnprocessableEntity: {
        description: 'Unprocessable entity - validation failed',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      TooManyRequests: {
        description: 'Too many requests - rate limit exceeded',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      InternalServerError: {
        description: 'Internal server error',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      ServiceUnavailable: {
        description: 'Service unavailable',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      }
    },
    parameters: {
      PageParam: {
        name: 'page',
        in: 'query',
        description: 'Page number for pagination',
        required: false,
        schema: {
          type: 'integer',
          minimum: 1,
          default: 1
        }
      },
      LimitParam: {
        name: 'limit',
        in: 'query',
        description: 'Number of items per page',
        required: false,
        schema: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 10
        }
      },
      SortParam: {
        name: 'sort',
        in: 'query',
        description: 'Sort field and direction (e.g., "createdAt:desc")',
        required: false,
        schema: {
          type: 'string',
          pattern: '^[a-zA-Z_][a-zA-Z0-9_]*:(asc|desc)$'
        }
      },
      SearchParam: {
        name: 'search',
        in: 'query',
        description: 'Search query string',
        required: false,
        schema: {
          type: 'string',
          minLength: 1,
          maxLength: 100
        }
      }
    }
  },
  security: [
    {
      bearerAuth: []
    }
  ]
};

export default openApiSpec;