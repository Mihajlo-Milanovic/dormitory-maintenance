import { Module } from '@nestjs/common';
import { DiscoveryModule, DiscoveryService, MetadataScanner } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { expect, test } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { ACCESS_RULE } from '../src/auth/access.decorator.js';
import { useTestApp } from './support/app.js';

const app = useTestApp();

@Module({ imports: [DiscoveryModule] })
class ScanModule {}

test('every endpoint says who can use it', async () => {
  const module = await Test.createTestingModule({
    imports: [AppModule.register(app().config), ScanModule],
  }).compile();
  const scanner = new MetadataScanner();

  const endpoints = module
    .get(DiscoveryService)
    .getControllers()
    .flatMap(({ metatype, instance }) => {
      const prototype = Object.getPrototypeOf(instance) as Record<string, object>;
      return scanner
        .getAllMethodNames(prototype)
        .map((name) => ({ name, handler: prototype[name] }))
        .filter(({ handler }) => handler && Reflect.hasMetadata('method', handler))
        .map(({ name, handler }) => ({
          name: `${metatype?.name}.${name}`,
          hasRule: [handler, metatype].some(
            (target) => target && Reflect.hasMetadata(ACCESS_RULE, target),
          ),
        }));
    });
  await module.close();

  expect(endpoints.map(({ name }) => name)).toContain('HealthController.check');
  expect(endpoints.filter(({ hasRule }) => !hasRule).map(({ name }) => name)).toEqual([]);
});
