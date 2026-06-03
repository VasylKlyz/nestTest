import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { CallbacksController } from './callbacks/callbacks.controller';
import { CallbacksService } from './callbacks/callbacks.service';
import { IdentityController } from './identity/identity.controller';
import { IdentityService } from './identity/identity.service';

type JsonContent = {
  schema?: { $ref?: string };
  examples?: Record<string, { value?: unknown }>;
};

type OpenApiParameter = {
  name?: unknown;
  in?: unknown;
  required?: unknown;
  example?: unknown;
  schema?: {
    example?: unknown;
  };
};

type OperationWithDocs = {
  parameters?: OpenApiParameter[];
  requestBody?: {
    content?: Record<string, JsonContent>;
  };
};

type SchemaProperty = {
  example?: unknown;
  minLength?: unknown;
  type?: unknown;
};

describe('Swagger document', () => {
  let app: INestApplication;
  let document: ReturnType<typeof SwaggerModule.createDocument>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [IdentityController, CallbacksController],
      providers: [
        {
          provide: IdentityService,
          useValue: {
            register: jest.fn(),
            login: jest.fn(),
            validateAccessToken: jest.fn(),
          },
        },
        {
          provide: CallbacksService,
          useValue: {
            storeCallback: jest.fn(),
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();

    document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('test').setVersion('1.0').build(),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  function operation(path: string, method: 'post' | 'get'): OperationWithDocs {
    return document.paths[path]?.[method] as OperationWithDocs;
  }

  function jsonRequest(path: string): JsonContent {
    return (
      operation(path, 'post').requestBody?.content?.['application/json'] ?? {}
    );
  }

  function schemaProperties(schemaName: string): Record<string, unknown> {
    const schema = document.components?.schemas?.[schemaName] as
      | { properties?: Record<string, unknown> }
      | undefined;

    return schema?.properties ?? {};
  }

  function schemaProperty(
    schemaName: string,
    propertyName: string,
  ): SchemaProperty {
    const property = schemaProperties(schemaName)[propertyName];

    return typeof property === 'object' && property !== null ? property : {};
  }

  function documentedParameter(
    path: string,
    name: string,
    location: string,
  ): OpenApiParameter {
    const parameter = operation(path, 'post').parameters?.find(
      (item) => item.name === name && item.in === location,
    );

    expect(parameter).toBeDefined();

    return parameter ?? {};
  }

  function parameterExample(parameter: OpenApiParameter): unknown {
    return parameter.example ?? parameter.schema?.example;
  }

  it('documents identity request fields and ready-to-use examples', () => {
    expect(schemaProperty('RegisterDto', 'brandId').example).toBe('acme-eu');
    expect(schemaProperty('RegisterDto', 'email').example).toBe(
      'owner@acme.example',
    );
    expect(schemaProperty('RegisterDto', 'password').minLength).toBe(8);

    expect(jsonRequest('/auth/register').examples?.newUser.value).toEqual({
      brandId: 'acme-eu',
      email: 'owner@acme.example',
      password: 'Str0ngPass!',
    });

    expect(jsonRequest('/auth/login').examples?.existingUser.value).toEqual({
      brandId: 'acme-eu',
      email: 'owner@acme.example',
      password: 'Str0ngPass!',
    });
  });

  it('documents callback params, headers, payload fields, and request examples', () => {
    const provider = documentedParameter(
      '/webhooks/psp/{provider}',
      'provider',
      'path',
    );
    expect(provider).toMatchObject({
      required: true,
    });
    expect(parameterExample(provider)).toBe('stripe');

    const brandHeader = documentedParameter(
      '/webhooks/psp/{provider}',
      'x-brand-id',
      'header',
    );
    expect(brandHeader).toMatchObject({
      required: true,
    });
    expect(parameterExample(brandHeader)).toBe('acme-eu');

    const idempotencyHeader = documentedParameter(
      '/webhooks/psp/{provider}',
      'x-idempotency-key',
      'header',
    );
    expect(idempotencyHeader).toMatchObject({
      required: false,
    });
    expect(parameterExample(idempotencyHeader)).toBe(
      'evt_01JZ8N9R6W3Q4P5Q2K3M4N5P6R',
    );

    expect(schemaProperty('WebhookCallbackDto', 'eventId').example).toBe(
      'evt_01JZ8N9R6W3Q4P5Q2K3M4N5P6R',
    );
    expect(schemaProperty('WebhookCallbackDto', 'eventType').example).toBe(
      'payment.succeeded',
    );
    expect(schemaProperty('WebhookCallbackDto', 'payload').type).toBe('object');

    expect(
      jsonRequest('/webhooks/psp/{provider}').examples?.pspPayment.value,
    ).toEqual({
      eventId: 'evt_01JZ8N9R6W3Q4P5Q2K3M4N5P6R',
      eventType: 'payment.succeeded',
      payload: {
        amount: 4999,
        currency: 'EUR',
        status: 'succeeded',
        customerId: 'cus_12345',
      },
    });
  });
});
